/**
 * Stargazer -- Even Hub app entry point.
 *
 * Orchestrates the star field rendering pipeline with continuous IMU updates:
 * 1. Bridge initialization
 * 2. Experimental single-container attempt (576x288), fallback to 2x2 tiles
 * 3. GPS location (with San Francisco fallback)
 * 4. IMU streaming and continuous viewport updates
 * 5. Star position computation
 * 6. Canvas rendering (initial static frame)
 * 7. Display push (single or tiled)
 * 8. Event handling (double-tap exit, IMU cleanup)
 */

import {
  waitForEvenAppBridge,
  TextContainerProperty,
  ImageContainerProperty,
  CreateStartUpPageContainer,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  OsEventTypeList,
  StartUpPageCreateResult,
  ImuReportPace,
  AppLocationAccuracy,
} from '@evenrealities/even_hub_sdk'
import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import { Observer } from 'astronomy-engine'
import { loadCatalog, computeStarPositions, projectAllSky } from './stars'
import { renderStarField, splitToTiles, tileToBytes } from './renderer'
import { starRadius } from './types'
import type { RenderedStar, TileConfig } from './types'
import { computePitch, complementaryFilter, createDeadband } from './sensors'
import type { PitchState, DeadbandFilter } from './sensors'

async function main(): Promise<void> {
  // ── Step 1: Bridge initialization ──────────────────────────────────────
  let bridge: EvenAppBridge | null = null
  try {
    bridge = await waitForEvenAppBridge()
    console.log('Bridge initialized successfully')
  } catch (err) {
    console.warn(
      'Bridge unavailable (running without glasses/simulator):',
      err instanceof Error ? err.message : err,
    )
    console.warn('Continuing with canvas-only rendering (no BLE push)')
  }

  // ── Step 2: Experimental single-container attempt ─────────────────────
  // Per CONTEXT.md locked decision: "Start with single 576x288 ImageContainer,
  // fall back to tiles if rejected"
  let useSingleContainer = false

  if (bridge) {
    const eventLayer = new TextContainerProperty({
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 288,
      borderWidth: 0,
      borderColor: 0,
      paddingLength: 0,
      containerID: 1,
      containerName: 'eventLayer',
      content: ' ',
      isEventCapture: 1,
    })

    const singleImage = new ImageContainerProperty({
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 288,
      containerID: 2,
      containerName: 'starfield-full',
    })

    const singleResult = await bridge.createStartUpPageContainer(
      new CreateStartUpPageContainer({
        containerTotalNum: 2,
        textObject: [eventLayer],
        imageObject: [singleImage],
      }),
    )

    if (singleResult === StartUpPageCreateResult.success) {
      console.log(
        'SINGLE CONTAINER: 576x288 accepted by SDK -- using single ImageContainer',
      )
      useSingleContainer = true
    } else {
      console.log(
        `SINGLE CONTAINER: 576x288 REJECTED by SDK (result: ${singleResult}). ` +
        'SDK enforces max width 288px, max height 144px per ImageContainerProperty type constraints. ' +
        "User's fallback of 2x1 tiles at 288x288 is also impossible because 288 exceeds the SDK max height of 144px. " +
        'Falling back to 2x2 tiling at 288x144 -- the only configuration that fills the 576x288 display within SDK constraints.',
      )

      // ── Step 2b: Tile container setup (fallback path) ──────────────────
      await bridge.shutDownPageContainer(1)

      const tileEventLayer = new TextContainerProperty({
        xPosition: 0,
        yPosition: 0,
        width: 576,
        height: 288,
        borderWidth: 0,
        borderColor: 0,
        paddingLength: 0,
        containerID: 1,
        containerName: 'eventLayer',
        content: ' ',
        isEventCapture: 1,
      })

      const tiles: ImageContainerProperty[] = []
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 2; col++) {
          tiles.push(
            new ImageContainerProperty({
              xPosition: col * 288,
              yPosition: row * 144,
              width: 288,
              height: 144,
              containerID: 2 + row * 2 + col,
              containerName: `tile-${col}-${row}`,
            }),
          )
        }
      }

      const tileResult = await bridge.createStartUpPageContainer(
        new CreateStartUpPageContainer({
          containerTotalNum: 5,
          textObject: [tileEventLayer],
          imageObject: tiles,
        }),
      )

      if (tileResult === StartUpPageCreateResult.success) {
        console.log(
          'TILE SETUP: 2x2 tiling (288x144 each) created successfully',
        )
      } else {
        console.error(
          `TILE SETUP FAILED: createStartUpPageContainer returned ${tileResult}. ` +
          'Cannot display star field. Aborting pipeline.',
        )
        return
      }
    }
  }

  // ── Step 3: GPS fallback ───────────────────────────────────────────────
  let latitude = 37.7749
  let longitude = -122.4194
  const elevation = 0

  if (bridge) {
    try {
      const location = await bridge.getAppLocation({
        accuracy: AppLocationAccuracy.High,
        timeoutMs: 5000,
      })
      if (
        location &&
        Number.isFinite(location.latitude) &&
        Number.isFinite(location.longitude)
      ) {
        latitude = location.latitude
        longitude = location.longitude
        console.log(
          `Using bridge GPS: lat=${latitude.toFixed(4)}, lon=${longitude.toFixed(4)}`,
        )
      } else {
        console.log(
          'GPS returned null/invalid. Using hardcoded GPS fallback: San Francisco ' +
          `(lat=${latitude}, lon=${longitude})`,
        )
      }
    } catch (err) {
      console.log(
        'GPS unavailable (sideloaded dev). Using hardcoded GPS fallback: San Francisco ' +
        `(lat=${latitude}, lon=${longitude}). Error: ${err instanceof Error ? err.message : err}`,
      )
    }
  } else {
    console.log(
      `No bridge. Using hardcoded GPS fallback: San Francisco (lat=${latitude}, lon=${longitude})`,
    )
  }

  const observer = new Observer(latitude, longitude, elevation)

  // ── Step 4: IMU streaming state ─────────────────────────────────────────
  // Mutable state for the IMU-driven pitch pipeline.
  // Initialized here so it is available to both the initial render and the
  // continuous IMU event handler set up after the first frame push.
  let pitchState: PitchState | null = null
  let deadbandFilter: DeadbandFilter = { lastEmittedPitch: null }
  let renderInFlight = false

  // ── Step 5: Compute star positions ─────────────────────────────────────
  const catalog = loadCatalog()
  const time = new Date()
  const visibleStars = computeStarPositions(catalog, observer, time)
  console.log(
    `Computed positions for ${visibleStars.length} visible stars out of ${catalog.length} catalog entries`,
  )

  // ── Step 6: Project and render ─────────────────────────────────────────
  const canvas = document.getElementById('starfield') as HTMLCanvasElement
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    console.error('Cannot get 2D context from starfield canvas')
    return
  }

  const CANVAS_W = 576
  const CANVAS_H = 288

  const renderedStars: RenderedStar[] = []
  for (const pos of visibleStars) {
    const projected = projectAllSky(pos.azimuth, pos.altitude, CANVAS_W, CANVAS_H)
    if (projected) {
      renderedStars.push({
        x: projected.x,
        y: projected.y,
        radius: starRadius(pos.star.vmag),
        vmag: pos.star.vmag,
        name: pos.star.name,
      })
    }
  }

  renderStarField(ctx, renderedStars, CANVAS_W, CANVAS_H)
  console.log(`Rendered ${renderedStars.length} stars on ${CANVAS_W}x${CANVAS_H} canvas`)

  // ── Step 7: Push to display ────────────────────────────────────────────
  if (bridge) {
    const pushStart = performance.now()

    if (useSingleContainer) {
      // Single-container path (if SDK accepted 576x288)
      try {
        const bytes = await tileToBytes(canvas)
        const result = await bridge.updateImageRawData(
          new ImageRawDataUpdate({
            containerID: 2,
            containerName: 'starfield-full',
            imageData: bytes,
          }),
        )
        if (result === ImageRawDataUpdateResult.success) {
          const elapsed = (performance.now() - pushStart).toFixed(1)
          console.log(`Pushed 1 tile(s) to G2 in ${elapsed}ms`)
        } else {
          console.error(`Single container push failed: ${result}`)
        }
      } catch (err) {
        console.error(
          'Single container push error:',
          err instanceof Error ? err.message : err,
        )
      }
    } else {
      // Tile path (expected: 2x2 at 288x144)
      const tileConfig: TileConfig = {
        width: 288,
        height: 144,
        cols: 2,
        rows: 2,
        containerIdStart: 2,
      }

      const tileCanvases = splitToTiles(canvas, tileConfig)
      let pushSuccessCount = 0

      // Push tiles sequentially (not parallel -- per Anti-Pattern from RESEARCH.md)
      for (let i = 0; i < tileCanvases.length; i++) {
        try {
          const bytes = await tileToBytes(tileCanvases[i])
          const row = Math.floor(i / tileConfig.cols)
          const col = i % tileConfig.cols
          const containerID = tileConfig.containerIdStart + i
          const result = await bridge.updateImageRawData(
            new ImageRawDataUpdate({
              containerID,
              containerName: `tile-${col}-${row}`,
              imageData: bytes,
            }),
          )
          if (result === ImageRawDataUpdateResult.success) {
            pushSuccessCount++
          } else {
            console.error(
              `Tile ${col},${row} (containerID ${containerID}) push failed: ${result}`,
            )
          }
        } catch (err) {
          console.error(
            `Tile ${i} push error:`,
            err instanceof Error ? err.message : err,
          )
        }
      }

      const elapsed = (performance.now() - pushStart).toFixed(1)
      console.log(
        `Pushed ${pushSuccessCount} tile(s) to G2 in ${elapsed}ms`,
      )
    }
  } else {
    console.log(
      'No bridge. Star field rendered to canvas but not pushed to G2 display.',
    )
  }

  // ── Step 8: IMU streaming and continuous viewport updates ──────────────
  if (bridge) {
    const imuBridge = bridge

    try {
      await bridge.imuControl(true, ImuReportPace.P100)
      console.log('IMU streaming started at 100ms interval')
    } catch (err) {
      console.warn(
        'IMU control failed to start:',
        err instanceof Error ? err.message : err,
      )
    }

    bridge.onEvenHubEvent((event) => {
      // Guard: only handle IMU data reports
      if (event.sysEvent?.eventType !== OsEventTypeList.IMU_DATA_REPORT) return
      if (!event.sysEvent.imuData) return

      const { x, y, z } = event.sysEvent.imuData

      // 1. Extract pitch (T-02-01: returns null for NaN/Infinity)
      const rawPitch = computePitch(x, y, z)
      if (rawPitch === null) {
        console.warn('IMU data invalid (non-finite values). Skipping.')
        return
      }

      // 2. Smooth with complementary filter (alpha 0.2)
      pitchState = complementaryFilter(rawPitch, pitchState, 0.2)

      // 3. Apply deadband (0.5 degree threshold)
      const dbResult = createDeadband(pitchState.filteredPitch, deadbandFilter)
      deadbandFilter = dbResult.filter
      if (dbResult.passed === null) return // within deadband, no re-render

      // 4. Guard against overlapping render cycles (T-02-02)
      if (renderInFlight) {
        console.debug('Skipping render -- previous push still in flight')
        return
      }

      renderInFlight = true
      const pitch = dbResult.passed

      // 5. Re-project stars at the new pitch offset and push tiles
      // Star positions (alt/az) are cached from the initial computation.
      // Only the viewport projection changes with pitch.
      void (async () => {
        try {
          // Convert pitch to viewport offset
          // pitch=0 -> horizon centered, pitch=45 -> mid-sky centered
          const pitchOffsetPx = (pitch / 90) * CANVAS_H

          const updatedStars: RenderedStar[] = []
          for (const pos of visibleStars) {
            const projected = projectAllSky(
              pos.azimuth,
              pos.altitude,
              CANVAS_W,
              CANVAS_H,
            )
            if (projected) {
              // Shift y coordinate based on pitch offset
              const adjustedY =
                projected.y + CANVAS_H / 2 - pitchOffsetPx
              if (adjustedY >= 0 && adjustedY <= CANVAS_H) {
                updatedStars.push({
                  x: projected.x,
                  y: adjustedY,
                  radius: starRadius(pos.star.vmag),
                  vmag: pos.star.vmag,
                  name: pos.star.name,
                })
              }
            }
          }

          // Re-render canvas
          renderStarField(ctx, updatedStars, CANVAS_W, CANVAS_H)

          // Push tiles sequentially (reuse Phase 1 tile pipeline)
          if (!useSingleContainer) {
            const tileConfig: TileConfig = {
              width: 288,
              height: 144,
              cols: 2,
              rows: 2,
              containerIdStart: 2,
            }
            const tileCanvases = splitToTiles(canvas, tileConfig)
            for (let i = 0; i < tileCanvases.length; i++) {
              const bytes = await tileToBytes(tileCanvases[i])
              const row = Math.floor(i / tileConfig.cols)
              const col = i % tileConfig.cols
              const containerID = tileConfig.containerIdStart + i
              await imuBridge.updateImageRawData(
                new ImageRawDataUpdate({
                  containerID,
                  containerName: `tile-${col}-${row}`,
                  imageData: bytes,
                }),
              )
            }
          } else {
            const bytes = await tileToBytes(canvas)
            await imuBridge.updateImageRawData(
              new ImageRawDataUpdate({
                containerID: 2,
                containerName: 'starfield-full',
                imageData: bytes,
              }),
            )
          }
        } catch (err) {
          console.error(
            'IMU render/push error:',
            err instanceof Error ? err.message : err,
          )
        } finally {
          renderInFlight = false
        }
      })()
    })
  }

  // ── Step 9: Event handling ─────────────────────────────────────────────
  if (bridge) {
    const eventBridge = bridge
    bridge.onEvenHubEvent((event) => {
      const sysType = event.sysEvent?.eventType ?? null
      const textType = event.textEvent?.eventType ?? null

      // Double-tap exit -- stop IMU and shut down
      if (
        sysType === OsEventTypeList.DOUBLE_CLICK_EVENT ||
        textType === OsEventTypeList.DOUBLE_CLICK_EVENT
      ) {
        console.log('Double-tap detected. Stopping IMU and shutting down.')
        void eventBridge.imuControl(false)
        eventBridge.shutDownPageContainer(1)
        return
      }

      // System exit and abnormal exit cleanup -- stop IMU
      if (
        sysType === OsEventTypeList.SYSTEM_EXIT_EVENT ||
        sysType === OsEventTypeList.ABNORMAL_EXIT_EVENT
      ) {
        console.log(`System event: ${sysType}. Stopping IMU and cleaning up.`)
        void eventBridge.imuControl(false)
      }
    })
  }

  console.log(
    'Stargazer Phase 2 pipeline complete. IMU streaming active, star field responds to head pitch.',
  )
}

main().catch((err) => {
  console.error(
    'Stargazer fatal error:',
    err instanceof Error ? err.message : err,
  )
})
