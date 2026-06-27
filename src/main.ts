/**
 * Stargazer -- Even Hub app entry point.
 *
 * Orchestrates the star field rendering pipeline with continuous sensor updates:
 * 1. iOS DeviceOrientationEvent permission via "Start Stargazer" button
 * 2. Bridge initialization
 * 3. Experimental single-container attempt (576x288), fallback to 2x2 tiles
 * 4. GPS location (with San Francisco fallback)
 * 5. Star position computation and initial render
 * 6. Display push (single or tiled)
 * 7. IMU streaming for head pitch (vertical viewport)
 * 8. Compass heading for azimuth (horizontal viewport)
 * 9. Shared triggerRender() with FOV-based viewport projection
 * 10. 1Hz sky recomputation timer for Earth rotation tracking
 * 11. Event handling (double-tap exit, IMU cleanup, timer cleanup)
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
import { loadCatalog, computeStarPositions, projectToViewport } from './stars'
import {
  renderConstellationLabels,
  renderConstellationLines,
  renderCardinalMarkers,
  renderFinderHud,
  renderGuideArrow,
  renderHighlight,
  renderHud,
  renderMoonHud,
  renderStarField,
  renderStarLabels,
  renderSolarSystemObjects,
  renderTonightHighlights,
  splitToTiles,
  tileToBytes,
} from './renderer'
import type { RenderedSolarSystemObject } from './renderer'
import { computeSolarSystemPositions } from './planets'
import { findNearestHighlightCandidate } from './highlight'
import type { HighlightCandidate, HighlightedObject } from './highlight'
import { formatMoonHudLabel, getMoonPhaseInfo } from './moon'
import {
  buildFinderTargets,
  computeGuideArrow,
  computeRiseSetInfo,
  computeTonightHighlights,
  formatRiseSetLabel,
} from './finder'
import type { FinderTarget } from './finder'
import {
  computeConstellationCentroids,
  getNamedStars,
  getVisibleSegments,
  loadConstellations,
} from './constellations'
import { starRadius } from './types'
import type { RenderedStar, TileConfig } from './types'
import {
  computePitch,
  complementaryFilter,
  createDeadband,
  extractCompassHeading,
  applyDeadband,
} from './sensors'
import type { PitchState, DeadbandFilter, DeadbandState, CompassEvent } from './sensors'
import {
  computeCompassOffset,
  applyCompassOffset,
  saveCalibration,
  loadCalibration,
} from './calibration'
import {
  adjustMagnitudeLimit,
  filterStarsByMagnitude,
  formatHudLabel,
  getVisibleCardinalMarkers,
  nextDisplayMode,
} from './interactions'
import type { DisplayMode } from './interactions'

// Module-level compass calibration offset applied to all heading readings.
let compassOffset = 0

async function main(): Promise<void> {
  // ── iOS permission flow via Start button ──────────────────────────────
  const startBtn = document.getElementById('start-btn') as HTMLButtonElement | null
  const statusText = document.getElementById('status-text') as HTMLSpanElement | null
  const calibrationScreen = document.getElementById('calibration-screen') as HTMLDivElement | null
  const calibrationHeadingDisplay = document.getElementById('calibration-heading-display') as HTMLParagraphElement | null
  const skipCalibrationBtn = document.getElementById('skip-calibration-btn') as HTMLButtonElement | null

  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      // Request DeviceOrientationEvent permission on iOS 13+
      const DOE = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<string>
      }
      if (typeof DOE.requestPermission === 'function') {
        try {
          const permission = await DOE.requestPermission()
          if (permission === 'granted') {
            console.log('DeviceOrientationEvent permission granted (iOS)')
          } else {
            console.warn(
              `DeviceOrientationEvent permission ${permission} (iOS). ` +
              'Compass heading unavailable -- continuing with pitch-only mode.',
            )
          }
        } catch (err) {
          console.warn(
            'DeviceOrientationEvent.requestPermission() failed:',
            err instanceof Error ? err.message : err,
            '-- continuing with pitch-only mode.',
          )
        }
      }

      // Hide start button
      startBtn.classList.add('hidden')

      // Check for saved calibration
      const savedOffset = loadCalibration()
      if (savedOffset !== null) {
        compassOffset = savedOffset
        console.log(`Loaded saved calibration offset: ${compassOffset} degrees`)
        if (statusText) statusText.classList.remove('hidden')
        await startPipeline()
        return
      }

      // ── Calibration flow ────────────────────────────────────────────────
      // Initialize bridge early to check if glasses are connected
      let calibrationBridge: EvenAppBridge | null = null
      try {
        calibrationBridge = await waitForEvenAppBridge()
      } catch {
        calibrationBridge = null
      }

      // No bridge (simulator/no glasses) -- skip calibration
      if (!calibrationBridge) {
        console.log('No bridge available, skipping calibration')
        if (statusText) statusText.classList.remove('hidden')
        await startPipeline()
        return
      }

      // Show calibration screen
      if (calibrationScreen) calibrationScreen.classList.remove('hidden')

      // Track latest heading from compass for calibration
      let latestHeading: number | null = null

      // Temporary compass handler for live heading display during calibration
      const calibrationCompassHandler = (event: Event): void => {
        const heading = extractCompassHeading(event as unknown as CompassEvent)
        if (heading === null) return
        latestHeading = heading
        if (calibrationHeadingDisplay) {
          calibrationHeadingDisplay.textContent = `Current heading: ${Math.round(heading)} deg`
        }
      }

      // Track absolute availability for calibration listeners
      let calibrationAbsoluteAvailable = false

      const calibrationAbsoluteHandler = (event: Event): void => {
        calibrationAbsoluteAvailable = true
        calibrationCompassHandler(event)
      }

      const calibrationOrientationHandler = (event: Event): void => {
        if (calibrationAbsoluteAvailable) return
        calibrationCompassHandler(event)
      }

      // Start temporary compass listeners
      window.addEventListener('deviceorientationabsolute', calibrationAbsoluteHandler)
      window.addEventListener('deviceorientation', calibrationOrientationHandler)

      // Helper to clean up calibration UI and listeners
      const cleanupCalibration = (): void => {
        window.removeEventListener('deviceorientationabsolute', calibrationAbsoluteHandler)
        window.removeEventListener('deviceorientation', calibrationOrientationHandler)
        if (calibrationScreen) calibrationScreen.classList.add('hidden')
        if (statusText) statusText.classList.remove('hidden')
      }

      // Wait for glasses tap (CLICK_EVENT) to confirm calibration
      const calibrationPromise = new Promise<void>((resolve) => {
        // Skip button handler
        if (skipCalibrationBtn) {
          skipCalibrationBtn.addEventListener('click', () => {
            compassOffset = 0
            console.log('Calibration skipped.')
            cleanupCalibration()
            resolve()
          })
        }

        // Glasses tap handler
        calibrationBridge!.onEvenHubEvent((event) => {
          const sysType = event.sysEvent?.eventType ?? null
          const textType = event.textEvent?.eventType ?? null

          if (
            sysType === OsEventTypeList.CLICK_EVENT ||
            textType === OsEventTypeList.CLICK_EVENT
          ) {
            if (latestHeading !== null) {
              const offset = computeCompassOffset(0, latestHeading)
              saveCalibration(offset)
              compassOffset = offset
              console.log(`Calibration complete: offset = ${offset} degrees`)
              cleanupCalibration()
              resolve()
            }
          }
        })
      })

      await calibrationPromise
      await startPipeline()
    })
  } else {
    // No button found (e.g., test environment) -- start directly
    await startPipeline()
  }
}

async function startPipeline(): Promise<void> {
  const finderControls = document.getElementById('finder-controls') as HTMLDivElement | null
  const targetSelect = document.getElementById('target-select') as HTMLSelectElement | null
  const targetInfo = document.getElementById('target-info') as HTMLParagraphElement | null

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

  // ── Step 4: Sensor state ──────────────────────────────────────────────
  // Mutable state for the IMU-driven pitch pipeline.
  let pitchState: PitchState | null = null
  let deadbandFilter: DeadbandFilter = { lastEmittedPitch: null }
  let renderInFlight = false

  // Mutable state for compass heading pipeline.
  let headingFilterState: PitchState | null = null
  let headingDeadband: DeadbandState = { lastEmitted: null }

  // Current sensor values for dual-axis viewport projection.
  let currentPitch = 0
  let currentHeading = 0

  // Current glasses interaction state.
  let displayMode: DisplayMode = 'all'
  let magnitudeLimit = 4.0

  // ── Step 5: Compute star positions ─────────────────────────────────────
  const catalog = loadCatalog()
  const constellationData = loadConstellations()
  const totalConstellationSegments = Object.values(constellationData.lines)
    .reduce((total, pairs) => total + pairs.length, 0)
  console.log(
    `Loaded ${Object.keys(constellationData.names).length} constellations ` +
    `with ${totalConstellationSegments} total line segments`,
  )

  const time = new Date()
  let visibleStars = computeStarPositions(catalog, observer, time)
  let solarSystemPositions = computeSolarSystemPositions(observer, time)
  let moonPhaseInfo = getMoonPhaseInfo(time)
  let finderTargets: FinderTarget[] = []
  let selectedFinderTargetId: string | null = null
  let selectedFinderTarget: FinderTarget | null = null
  let selectedRiseSetLabel: string | null = null
  let tonightHighlights: string[] = []
  console.log(
    `Computed positions for ${visibleStars.length} visible stars out of ${catalog.length} catalog entries`,
  )
  console.log(
    `Computed positions for ${solarSystemPositions.length} solar system objects above horizon`,
  )

  // ── Step 6: Project and render ─────────────────────────────────────────
  const canvas = document.getElementById('starfield') as HTMLCanvasElement
  const ctxOrNull = canvas.getContext('2d')
  if (!ctxOrNull) {
    console.error('Cannot get 2D context from starfield canvas')
    return
  }
  const ctx: CanvasRenderingContext2D = ctxOrNull

  const CANVAS_W = 576
  const CANVAS_H = 288

  function syncFinderControls(): void {
    if (!finderControls || !targetSelect) return

    finderControls.classList.toggle('hidden', finderTargets.length === 0)

    const signature = finderTargets.map((target) => target.id).join('|')
    if (targetSelect.dataset.signature !== signature) {
      targetSelect.replaceChildren(
        ...finderTargets.map((target) => {
          const option = document.createElement('option')
          option.value = target.id
          option.textContent = target.name
          return option
        }),
      )
      targetSelect.dataset.signature = signature
    }

    targetSelect.value = selectedFinderTargetId ?? ''

    if (targetInfo) {
      if (selectedFinderTarget) {
        const riseSetSuffix = selectedRiseSetLabel ? ` ${selectedRiseSetLabel}` : ''
        targetInfo.textContent = `${selectedFinderTarget.name}${riseSetSuffix}`
      } else {
        targetInfo.textContent = ''
      }
    }
  }

  function resolveSelectedFinderTarget(now: Date): void {
    if (finderTargets.length === 0) {
      selectedFinderTargetId = null
      selectedFinderTarget = null
      selectedRiseSetLabel = null
      return
    }

    let target = finderTargets.find((item) => item.id === selectedFinderTargetId)
    if (!target) {
      const highlightTarget = finderTargets.find((item) => item.name === tonightHighlights[0])
      target = highlightTarget ?? finderTargets[0]
      selectedFinderTargetId = target.id
    }

    selectedFinderTarget = target
    selectedRiseSetLabel = formatRiseSetLabel(
      computeRiseSetInfo(selectedFinderTarget, observer, now),
    )
  }

  function refreshFinderTargets(now: Date): void {
    finderTargets = buildFinderTargets(
      visibleStars,
      solarSystemPositions,
      constellationData,
    )
    tonightHighlights = computeTonightHighlights(finderTargets, 3)
    resolveSelectedFinderTarget(now)
    syncFinderControls()
  }

  function renderStarDots(ctx: CanvasRenderingContext2D, stars: RenderedStar[]): void {
    ctx.fillStyle = '#00ff00'
    for (const star of stars) {
      ctx.beginPath()
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  function projectStarsForFrame(
    starPositions: ReturnType<typeof filterStarsByMagnitude>,
  ): RenderedStar[] {
    const renderedStars: RenderedStar[] = []

    for (const pos of starPositions) {
      const projected = projectToViewport(
        pos.azimuth,
        pos.altitude,
        currentHeading,
        currentPitch,
        CANVAS_W,
        CANVAS_H,
      )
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

    return renderedStars
  }

  function projectSolarSystemObjectsForFrame(): RenderedSolarSystemObject[] {
    return solarSystemPositions
      .map((pos) => {
        const projected = projectToViewport(
          pos.azimuth,
          pos.altitude,
          currentHeading,
          currentPitch,
          CANVAS_W,
          CANVAS_H,
        )
        if (!projected) return null
        return {
          x: projected.x,
          y: projected.y,
          radius: pos.radius,
          symbol: pos.symbol,
          name: pos.body,
        }
      })
      .filter((p): p is RenderedSolarSystemObject => p !== null)
  }

  function projectSelectedTargetForFrame(): HighlightedObject | null {
    if (selectedFinderTarget === null) return null

    const projected = projectToViewport(
      selectedFinderTarget.azimuth,
      selectedFinderTarget.altitude,
      currentHeading,
      currentPitch,
      CANVAS_W,
      CANVAS_H,
    )
    if (!projected) return null

    return {
      name: selectedFinderTarget.name,
      x: projected.x,
      y: projected.y,
      radius: selectedFinderTarget.radius,
      kind: selectedFinderTarget.kind === 'solar-system' ? 'solar-system' : 'star',
      distanceSquared: 0,
    }
  }

  refreshFinderTargets(time)

  if (targetSelect) {
    targetSelect.addEventListener('change', () => {
      selectedFinderTargetId = targetSelect.value || null
      resolveSelectedFinderTarget(new Date())
      syncFinderControls()
      triggerRender()
    })
  }

  function renderSkyFrame(): {
    stars: number
    constellationSegments: number
    constellationLabels: number
    planets: number
    cardinalMarkers: number
    highlighted: number
    guideArrow: number
  } {
    const densityFilteredStars = filterStarsByMagnitude(visibleStars, magnitudeLimit)
    const renderedStars = projectStarsForFrame(densityFilteredStars)
    const namedStarLabels = getNamedStars(renderedStars)
    const showConstellations = displayMode === 'all' || displayMode === 'constellations'
    const showPlanets = displayMode === 'all' || displayMode === 'planets'
    const showStarLabels =
      displayMode === 'all' ||
      displayMode === 'stars' ||
      displayMode === 'constellations'
    const projectedPlanets = showPlanets ? projectSolarSystemObjectsForFrame() : []

    renderStarField(ctx, renderedStars, CANVAS_W, CANVAS_H)

    let constellationSegmentCount = 0
    let constellationLabelCount = 0
    let planetCount = 0

    if (showConstellations) {
      const constellationSegments = getVisibleSegments(
        constellationData.lines,
        densityFilteredStars,
        currentHeading,
        currentPitch,
        CANVAS_W,
        CANVAS_H,
      )
      renderConstellationLines(ctx, constellationSegments)
      renderStarDots(ctx, renderedStars)
      constellationSegmentCount = constellationSegments.length

      const constellationCentroids = computeConstellationCentroids(
        constellationData.lines,
        constellationData.names,
        densityFilteredStars,
        currentHeading,
        currentPitch,
        CANVAS_W,
        CANVAS_H,
      )
      renderConstellationLabels(ctx, constellationCentroids)
      constellationLabelCount = constellationCentroids.length
    }

    if (showPlanets) {
      renderSolarSystemObjects(ctx, projectedPlanets)
      planetCount = projectedPlanets.length
    }

    if (showStarLabels) {
      renderStarLabels(ctx, namedStarLabels)
    }

    const highlightCandidates: HighlightCandidate[] = []

    if (showStarLabels) {
      highlightCandidates.push(
        ...namedStarLabels.map((star) => ({
          name: star.name,
          x: star.x,
          y: star.y,
          radius: 5,
          kind: 'star' as const,
        })),
      )
    }

    if (showPlanets) {
      highlightCandidates.push(
        ...projectedPlanets.map((object) => ({
          name: object.name,
          x: object.x,
          y: object.y,
          radius: object.radius,
          kind: 'solar-system' as const,
        })),
      )
    }

    const highlighted = findNearestHighlightCandidate(
      highlightCandidates,
      CANVAS_W,
      CANVAS_H,
    )
    renderHighlight(ctx, highlighted)

    const selectedTargetHighlight = projectSelectedTargetForFrame()
    const guideArrow = selectedFinderTarget && selectedTargetHighlight === null
      ? computeGuideArrow(
        selectedFinderTarget,
        currentHeading,
        currentPitch,
        CANVAS_W,
        CANVAS_H,
      )
      : null
    renderHighlight(ctx, selectedTargetHighlight)
    renderGuideArrow(ctx, guideArrow)

    const cardinalMarkers = getVisibleCardinalMarkers(
      currentHeading,
      currentPitch,
      CANVAS_W,
      CANVAS_H,
    )
    renderCardinalMarkers(ctx, cardinalMarkers)
    renderHud(ctx, formatHudLabel(displayMode, magnitudeLimit))
    renderMoonHud(ctx, formatMoonHudLabel(moonPhaseInfo))
    renderFinderHud(
      ctx,
      selectedFinderTarget?.name ?? null,
      selectedRiseSetLabel,
    )
    renderTonightHighlights(ctx, tonightHighlights)

    return {
      stars: renderedStars.length,
      constellationSegments: constellationSegmentCount,
      constellationLabels: constellationLabelCount,
      planets: planetCount,
      cardinalMarkers: cardinalMarkers.length,
      highlighted: highlighted ? 1 : 0,
      guideArrow: guideArrow ? 1 : 0,
    }
  }

  const initialFrame = renderSkyFrame()

  console.log(
    `Rendered ${initialFrame.stars} stars, ${initialFrame.constellationSegments} ` +
    `constellation segments, ${initialFrame.constellationLabels} constellation labels, ` +
    `${initialFrame.planets} solar system objects, and ` +
    `${initialFrame.cardinalMarkers} cardinal markers with ` +
    `${initialFrame.highlighted} highlighted object, ${initialFrame.guideArrow} ` +
    `guide arrow, and ${tonightHighlights.length} tonight highlights on ` +
    `${CANVAS_W}x${CANVAS_H} canvas`,
  )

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

  // ── 1Hz sky recomputation timer ────────────────────────────────────────
  // Recomputes star positions from the astronomy engine every second
  // to account for Earth rotation and observer time change.
  const SKY_RECOMPUTE_MS = 1000
  const recomputeTimer = setInterval(() => {
    const now = new Date()
    visibleStars = computeStarPositions(catalog, observer, now)
    solarSystemPositions = computeSolarSystemPositions(observer, now)
    moonPhaseInfo = getMoonPhaseInfo(now)
    refreshFinderTargets(now)
    triggerRender()
  }, SKY_RECOMPUTE_MS)

  // ── Shared triggerRender: FOV-based viewport projection ───────────────
  // Re-projects stars using projectToViewport with current heading/pitch,
  // re-renders canvas, and pushes tiles.
  // Called when EITHER sensor passes its deadband threshold, or on 1Hz timer.
  const sensorBridge = bridge

  function triggerRender(): void {
    if (renderInFlight) {
      console.debug('Skipping render -- previous push still in flight')
      return
    }

    renderInFlight = true

    void (async () => {
      try {
        renderSkyFrame()

        // Push tiles sequentially (reuse Phase 1 tile pipeline)
        if (sensorBridge) {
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
              await sensorBridge.updateImageRawData(
                new ImageRawDataUpdate({
                  containerID,
                  containerName: `tile-${col}-${row}`,
                  imageData: bytes,
                }),
              )
            }
          } else {
            const bytes = await tileToBytes(canvas)
            await sensorBridge.updateImageRawData(
              new ImageRawDataUpdate({
                containerID: 2,
                containerName: 'starfield-full',
                imageData: bytes,
              }),
            )
          }
        }
      } catch (err) {
        console.error(
          'Sensor render/push error:',
          err instanceof Error ? err.message : err,
        )
      } finally {
        renderInFlight = false
      }
    })()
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

      const imuData = event.sysEvent.imuData
      const x = imuData.x ?? NaN
      const y = imuData.y ?? NaN
      const z = imuData.z ?? NaN

      // 1. Extract pitch (T-02-01: returns null for NaN/Infinity/undefined)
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

      // 4. Update current pitch and trigger shared render
      currentPitch = dbResult.passed
      triggerRender()
    })

    // Keep imuBridge reference alive for cleanup
    void imuBridge
  }

  // ── Step 9: Compass heading via DeviceOrientationEvent ────────────────
  let compassLoggedSource = false

  const compassHandler = (event: Event): void => {
    const rawHeading = extractCompassHeading(event as unknown as CompassEvent)
    if (rawHeading === null) return
    const heading = applyCompassOffset(rawHeading, compassOffset)

    // Log compass source on first valid reading
    if (!compassLoggedSource) {
      const hasWebkit = 'webkitCompassHeading' in event
      console.log(
        `Compass heading source: ${hasWebkit ? 'iOS webkitCompassHeading' : 'Android alpha (absolute)'}`,
      )
      compassLoggedSource = true
    }

    // Smooth with complementary filter (alpha 0.2)
    headingFilterState = complementaryFilter(heading, headingFilterState, 0.2)

    // Apply deadband (1.0 degree threshold for compass -- T-03-02)
    const dbResult = applyDeadband(
      headingFilterState.filteredPitch,
      headingDeadband,
      1.0,
    )
    headingDeadband = dbResult.filter
    if (dbResult.passed === null) return // within deadband, no re-render

    // Update current heading and trigger shared render
    currentHeading = dbResult.passed
    triggerRender()
  }

  // Try absolute orientation first (Android provides true north heading)
  // then fall back to relative orientation (iOS provides webkitCompassHeading
  // in the regular 'deviceorientation' event)
  let absoluteAvailable = false

  window.addEventListener('deviceorientationabsolute', (event: Event) => {
    absoluteAvailable = true
    compassHandler(event)
  })

  window.addEventListener('deviceorientation', (event: Event) => {
    // Skip if absolute orientation is available (avoid double-processing)
    if (absoluteAvailable) return
    compassHandler(event)
  })

  // ── Step 10: Event handling ────────────────────────────────────────────
  if (bridge) {
    const eventBridge = bridge
    bridge.onEvenHubEvent((event) => {
      const sysType = event.sysEvent?.eventType ?? null
      const textType = event.textEvent?.eventType ?? null

      // Double-tap exit -- stop IMU, clear recompute timer, and shut down
      if (
        sysType === OsEventTypeList.DOUBLE_CLICK_EVENT ||
        textType === OsEventTypeList.DOUBLE_CLICK_EVENT
      ) {
        console.log('Double-tap detected. Stopping IMU, clearing sky timer, and shutting down.')
        clearInterval(recomputeTimer)
        void eventBridge.imuControl(false)
        eventBridge.shutDownPageContainer(1)
        return
      }

      // System exit and abnormal exit cleanup -- stop IMU and clear timer
      if (
        sysType === OsEventTypeList.SYSTEM_EXIT_EVENT ||
        sysType === OsEventTypeList.ABNORMAL_EXIT_EVENT
      ) {
        console.log(`System event: ${sysType}. Stopping IMU, clearing sky timer, and cleaning up.`)
        clearInterval(recomputeTimer)
        void eventBridge.imuControl(false)
        return
      }

      if (
        sysType === OsEventTypeList.CLICK_EVENT ||
        textType === OsEventTypeList.CLICK_EVENT
      ) {
        displayMode = nextDisplayMode(displayMode)
        console.log(`Display mode: ${displayMode}`)
        triggerRender()
        return
      }

      if (
        sysType === OsEventTypeList.SCROLL_TOP_EVENT ||
        textType === OsEventTypeList.SCROLL_TOP_EVENT
      ) {
        magnitudeLimit = adjustMagnitudeLimit(magnitudeLimit, 'more')
        console.log(`Magnitude limit: ${magnitudeLimit.toFixed(1)}`)
        triggerRender()
        return
      }

      if (
        sysType === OsEventTypeList.SCROLL_BOTTOM_EVENT ||
        textType === OsEventTypeList.SCROLL_BOTTOM_EVENT
      ) {
        magnitudeLimit = adjustMagnitudeLimit(magnitudeLimit, 'fewer')
        console.log(`Magnitude limit: ${magnitudeLimit.toFixed(1)}`)
        triggerRender()
      }
    })
  }

  console.log(
    `Phase 10 pipeline complete. Object finder, rise/set HUD, tonight highlights, moon phase, interaction modes, cardinal markers, and compass offset: ${compassOffset} degrees.`,
  )
}

main().catch((err) => {
  console.error(
    'Stargazer fatal error:',
    err instanceof Error ? err.message : err,
  )
})
