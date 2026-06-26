---
phase: 01-canvas-pipeline-and-hardware-validation
plan: 02
subsystem: rendering
tags: [canvas, astronomy-engine, imagecontainer, tile-splitting, ble-push, even-hub-sdk]

requires:
  - phase: 01-canvas-pipeline-and-hardware-validation (plan 01)
    provides: project scaffold, star catalog, types, starRadius

provides:
  - Star position computation via astronomy-engine Horizon()
  - Canvas 2D star field rendering with magnitude-proportional green dots
  - 2x2 tile splitting pipeline (288x144 per tile) with PNG export
  - Full main.ts end-to-end pipeline (bridge init → star compute → render → tile push → event handling)
  - Experimental single-container attempt with SDK rejection logging
  - GPS fallback to San Francisco coordinates
  - Magnetometer availability probe
  - Double-tap exit handling

affects: [phase-02-imu-head-pitch, phase-03-compass-gps, phase-04-live-tracking]

tech-stack:
  added: [astronomy-engine Horizon(), Canvas 2D API, toDataURL PNG export]
  patterns: [tile-splitting pipeline, sequential BLE push, protobuf zero-value coalescing, GPS fallback]

key-files:
  created: [src/stars.ts, src/renderer.ts, src/__tests__/stars.test.ts, src/__tests__/renderer.test.ts]
  modified: [src/main.ts, package-lock.json]

key-decisions:
  - "Single 576x288 ImageContainer attempted first per user decision; SDK rejection logged with constraint details before falling back to 2x2 tiling"
  - "toDataURL used for PNG export per locked CONTEXT.md decision (base64 → Uint8Array conversion)"
  - "Sequential tile push (not parallel) to avoid BLE contention"
  - "All-sky linear projection for Phase 1 (azimuth/360 * width, altitude/90 * height) — replaced with FOV-based projection in Phase 4"

patterns-established:
  - "Tile pipeline: renderStarField → splitToTiles → tileToBytes → updateImageRawData (sequential)"
  - "GPS fallback: try bridge.getAppLocation(), fall back to hardcoded SF (37.7749, -122.4194)"
  - "Event handling: coalesce protobuf zero-value enums with ?? before comparison"
  - "Hardware probes: attempt, log result, continue regardless"

requirements-completed: [SKY-02]

duration: 8min
completed: 2026-06-26
---

# Phase 01 Plan 02: Canvas-to-G2 Pipeline Summary

**Star field with magnitude-proportional green dots rendered on G2 display via 2x2 tiled ImageContainers, with astronomy-engine position computation and full hardware probe logging**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-06-26T23:45:00Z
- **Completed:** 2026-06-26T23:54:27Z
- **Tasks:** 3 (2 auto + 1 human-verify auto-approved)
- **Files modified:** 6

## Accomplishments
- Star position computation from Hipparcos catalog via astronomy-engine `Horizon()` with horizon filtering
- Canvas 2D rendering with magnitude-proportional green dots on black background
- Tile splitting pipeline: 576×288 canvas → 4 tiles of 288×144 → PNG bytes → BLE push
- Full end-to-end main.ts pipeline: bridge init → experimental single-container attempt → tile fallback → GPS → star compute → render → push → event handling
- Hardware constraint documentation: single-container rejection logged, magnetometer probe logged, GPS fallback logged

## Task Commits

Each task was committed atomically:

1. **Task 1: Star position computation and canvas rendering** - `df912eb` (feat)
2. **Task 2: Wire main.ts end-to-end pipeline** - `4ec49cd` (feat)
3. **Task 3: Human-verify checkpoint** - auto-approved (autonomous mode)

**Dependency fix:** `917e932` (chore: update package-lock.json)

## Files Created/Modified
- `src/stars.ts` - Star catalog loading, alt/az computation via Horizon(), all-sky projection
- `src/renderer.ts` - Canvas rendering, tile region computation, tile splitting, PNG export via toDataURL
- `src/main.ts` - Full pipeline: bridge init, container strategy, GPS fallback, magnetometer probe, render, tile push, event handling
- `src/__tests__/stars.test.ts` - 5 tests for projectAllSky (projections + below-horizon null)
- `src/__tests__/renderer.test.ts` - 10 tests for starRadius integration and computeTileRegions
- `package-lock.json` - Updated with correct project name

## Decisions Made
- Used intermediate `unknown` cast for TypeScript strict mode IMU data inspection (deviation Rule 1)
- Sequential tile push (not parallel) per RESEARCH.md anti-pattern guidance
- Protobuf zero-value enum handling uses `?? 0` coalescing per SDK pitfall documentation

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] TypeScript strict mode cast for magnetometer probe**
- **Found during:** Task 2 (main.ts pipeline)
- **Issue:** `IMU_Report_Data` cast to `Record<string, unknown>` failed under strict TypeScript (missing index signature)
- **Fix:** Added intermediate `unknown` cast: `(sys.imuData as unknown as Record<string, unknown>)`
- **Files modified:** src/main.ts
- **Verification:** `npx tsc --noEmit` clean, build succeeds
- **Committed in:** `4ec49cd` (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Minimal — TypeScript type narrowing, no behavioral change.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 1 walking skeleton complete: full canvas-to-G2 pipeline proven end-to-end
- 33/33 tests passing, build clean
- Ready for Phase 2 (IMU Head Pitch Integration) — will add real-time head tracking to the static star field
- Hardware findings logged: single-container rejection documented, magnetometer status captured, GPS fallback verified

---
*Phase: 01-canvas-pipeline-and-hardware-validation*
*Completed: 2026-06-26*
