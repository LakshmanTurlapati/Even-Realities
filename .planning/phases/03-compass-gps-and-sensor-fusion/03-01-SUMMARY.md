---
phase: 03-compass-gps-and-sensor-fusion
plan: 01
subsystem: sensors
tags: [compass, deviceorientation, heading, deadband, sensor-fusion, ios-permission]

requires:
  - phase: 02-imu-head-pitch
    provides: IMU pitch pipeline (computePitch, complementaryFilter, createDeadband), renderInFlight guard, star field viewport shifting

provides:
  - Phone compass heading extraction from DeviceOrientationEvent (iOS webkitCompassHeading and Android alpha)
  - Generalized deadband filter with configurable threshold (applyDeadband)
  - Dual-axis viewport projection (heading horizontal + pitch vertical)
  - iOS DeviceOrientationEvent permission flow via Start Stargazer button
  - LookDirection interface for fused sensor output

affects: [phase-04-live-tracking, phase-05-constellation-overlay]

tech-stack:
  added: []
  patterns: [dual-axis viewport projection, shared triggerRender for multi-sensor input, iOS permission gate via user gesture, deviceorientationabsolute with deviceorientation fallback]

key-files:
  created: []
  modified: [src/sensors.ts, src/__tests__/sensors.test.ts, src/main.ts, index.html, src/types.ts]

key-decisions:
  - "Reuse PitchState for heading filter state since complementaryFilter is generic math (filteredPitch field name is a misnomer but functionally correct)"
  - "deviceorientationabsolute listener registered first with absoluteAvailable flag to prevent double-processing when both events fire"
  - "createDeadband kept as backward-compatible wrapper delegating to applyDeadband internally to preserve all 17 existing tests unchanged"

patterns-established:
  - "Multi-sensor render trigger: each sensor pipeline independently calls shared triggerRender() when its deadband passes"
  - "iOS permission pattern: user gesture (button click) -> requestPermission() -> start pipeline"
  - "Horizontal viewport wrapping: adjustedX wraps around canvas width for seamless 360-degree panning"

requirements-completed: [SENS-02, SENS-03, SENS-04]

duration: 5min
completed: 2026-06-27
---

# Phase 03 Plan 01: Compass, GPS, and Sensor Fusion Summary

**Phone compass heading with iOS permission gate, dual-axis viewport projection (heading + pitch), and generalized deadband filter with configurable thresholds**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-06-27T00:45:28Z
- **Completed:** 2026-06-27T00:51:28Z
- **Tasks:** 2 (1 TDD + 1 auto)
- **Files modified:** 5

## Accomplishments
- Compass heading extraction from both iOS (webkitCompassHeading) and Android (360 - alpha with absolute=true) DeviceOrientationEvent sources
- Generalized applyDeadband with configurable threshold (1.0 deg for compass, 0.5 deg for pitch) while maintaining backward-compatible createDeadband wrapper
- Star field viewport now shifts both horizontally (compass heading) and vertically (IMU pitch) with x-axis wrapping for seamless 360-degree panning
- iOS DeviceOrientationEvent permission handled via Start Stargazer button with graceful fallback to pitch-only mode if denied
- All numeric inputs validated with Number.isFinite (T-03-01 threat mitigation)

## Task Commits

Each task was committed atomically:

1. **Task 1: Compass heading extraction and generalized sensor filters (TDD)**
   - `a007e3c` (test) - Failing tests for extractCompassHeading and applyDeadband (20 new tests)
   - `745c530` (feat) - Implement extractCompassHeading, applyDeadband, CompassEvent, DeadbandState; all 37 tests pass
2. **Task 2: Wire compass events, iOS permission, and dual-axis viewport projection** - `71574ee` (feat)

## TDD Gate Compliance

- RED gate: `a007e3c` (test commit exists, 18 new tests failed before implementation)
- GREEN gate: `745c530` (feat commit exists after test commit, all 37 tests pass)
- REFACTOR gate: skipped (code already clean, no refactoring needed)

## Files Created/Modified
- `src/sensors.ts` - Added extractCompassHeading, applyDeadband, CompassEvent interface, DeadbandState interface; refactored createDeadband as wrapper
- `src/__tests__/sensors.test.ts` - 20 new tests: 12 for extractCompassHeading, 6 for applyDeadband, 2 for complementaryFilter with heading values
- `src/main.ts` - iOS permission flow via Start button, compass event listeners (absolute + fallback), shared triggerRender() with dual-axis projection, IMU handler delegates to triggerRender
- `index.html` - Start Stargazer button (#start-btn), hidden status text (#status-text), CSS for button and .hidden class
- `src/types.ts` - Added LookDirection interface (azimuth + altitude)

## Decisions Made
- Reused PitchState interface for heading filter state since complementaryFilter is generic math operating on a single numeric value
- Registered both deviceorientationabsolute (Android) and deviceorientation (iOS) listeners with an absoluteAvailable flag to prevent double-processing
- Kept createDeadband as a thin wrapper around applyDeadband to avoid breaking the 17 existing Phase 2 tests
- Used `event as unknown as CompassEvent` cast in main.ts to bridge the real DeviceOrientationEvent to the test-friendly CompassEvent interface

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TypeScript errors from SDK types and closure null tracking**
- **Found during:** Task 2 (verification step)
- **Issue:** Two TypeScript errors: (1) ctx could be null inside triggerRender closure even though startPipeline returns early if null; (2) IMU_Report_Data.x/y/z are typed as optional (number | undefined) in the SDK
- **Fix:** (1) Assigned canvas context to a non-null typed const after the null check; (2) Used `?? NaN` fallback for x/y/z which computePitch correctly rejects via Number.isFinite
- **Files modified:** src/main.ts
- **Verification:** `npx tsc --noEmit` passes with zero errors
- **Committed in:** 71574ee (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug fix)
**Impact on plan:** TypeScript strictness fix needed for correct compilation. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 3 complete: star field responds to both compass heading (horizontal) and IMU pitch (vertical)
- 70/70 tests passing, TypeScript clean, production build succeeds
- Sensor pipeline pattern extended: validate -> filter -> deadband -> triggerRender (shared across sensors)
- Ready for Phase 4 (live tracking with periodic sky recomputation)

---
*Phase: 03-compass-gps-and-sensor-fusion*
*Completed: 2026-06-27*
