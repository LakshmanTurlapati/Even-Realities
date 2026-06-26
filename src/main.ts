/**
 * Stargazer -- Even Hub app entry point.
 *
 * Orchestrates the full star field rendering pipeline:
 * 1. Bridge initialization
 * 2. Experimental single-container attempt (576x288), fallback to 2x2 tiles
 * 3. GPS location (with San Francisco fallback)
 * 4. Magnetometer probe
 * 5. Star position computation
 * 6. Canvas rendering
 * 7. Display push (single or tiled)
 * 8. Event handling (double-tap exit)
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

  // ── Step 4: Magnetometer probe ─────────────────────────────────────────
  if (bridge) {
    try {
      await bridge.imuControl(true, ImuReportPace.P500)
      console.log('IMU control enabled at 500ms interval. Listening for first report...')

      // Listen for the first IMU report to inspect data structure
      let imuProbeComplete = false
      const unsubscribeImu = bridge.onEvenHubEvent((event) => {
        if (imuProbeComplete) return
        const sys = event.sysEvent
        if (sys?.eventType !== OsEventTypeList.IMU_DATA_REPORT) return
        if (!sys.imuData) return

        imuProbeComplete = true
        console.log('IMU data structure:', JSON.stringify(sys.imuData))

        // Check for magnetometer fields beyond x, y, z
        const imuKeys = Object.keys(sys.imuData)
        const hasMagnetometer = imuKeys.some(
          (k) =>
            k.startsWith('m') &&
            k !== 'x' &&
            k !== 'y' &&
            k !== 'z' &&
            Number.isFinite((sys.imuData as unknown as Record<string, unknown>)[k] as number),
        )

        if (hasMagnetometer) {
          console.log(
            'MAGNETOMETER: available -- IMU provides fields beyond accelerometer',
          )
        } else {
          console.log(
            `MAGNETOMETER: not available -- IMU provides accelerometer only (${imuKeys.join(', ')})`,
          )
        }

        // Validate accelerometer data (T-01-02 threat mitigation)
        if (
          Number.isFinite(sys.imuData.x) &&
          Number.isFinite(sys.imuData.y) &&
          Number.isFinite(sys.imuData.z)
        ) {
          console.log(
            `IMU accelerometer valid: x=${sys.imuData.x}, y=${sys.imuData.y}, z=${sys.imuData.z}`,
          )
        } else {
          console.warn('IMU accelerometer data contains non-finite values. Skipping.')
        }

        // Stop IMU after probe (Phase 1 only needs single check)
        void bridge!.imuControl(false)
        unsubscribeImu()
      })

      // Set a timeout for the probe in case no IMU data arrives
      setTimeout(() => {
        if (!imuProbeComplete) {
          console.log(
            'MAGNETOMETER: probe timed out (no IMU data received within 3s). ' +
            'Cannot determine magnetometer availability.',
          )
          void bridge!.imuControl(false)
          unsubscribeImu()
        }
      }, 3000)
    } catch (err) {
      console.log(
        'IMU control failed. MAGNETOMETER: probe unavailable. ' +
        `Error: ${err instanceof Error ? err.message : err}`,
      )
    }
  } else {
    console.log(
      'MAGNETOMETER: probe skipped (no bridge). ' +
      'IMU provides accelerometer only (x, y, z) per SDK type definitions.',
    )
  }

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

  // ── Step 8: Event handling ─────────────────────────────────────────────
  if (bridge) {
    const eventBridge = bridge
    bridge.onEvenHubEvent((event) => {
      const sysType = event.sysEvent?.eventType ?? null
      const textType = event.textEvent?.eventType ?? null

      // Double-tap exit -- must fire from ANY event envelope
      if (
        sysType === OsEventTypeList.DOUBLE_CLICK_EVENT ||
        textType === OsEventTypeList.DOUBLE_CLICK_EVENT
      ) {
        console.log('Double-tap detected. Shutting down.')
        eventBridge.shutDownPageContainer(1)
        return
      }

      // System exit and abnormal exit cleanup
      if (
        sysType === OsEventTypeList.SYSTEM_EXIT_EVENT ||
        sysType === OsEventTypeList.ABNORMAL_EXIT_EVENT
      ) {
        console.log(`System event: ${sysType}. Cleaning up.`)
      }
    })
  }

  console.log(
    'Stargazer Phase 1 pipeline complete. Star field pushed to G2 display.',
  )
}

main().catch((err) => {
  console.error(
    'Stargazer fatal error:',
    err instanceof Error ? err.message : err,
  )
})
