---
phase: 02-imu-head-pitch
plan: 01
subsystem: sensors
tags: [imu, accelerometer, pitch, complementary-filter, deadband, even-hub-sdk]

requires:
  - phase: 01-canvas-pipeline-and-hardware-validation
    provides: canvas rendering pipeline, tile splitting, BLE push, projectAllSky, star catalog

provides:
  - IMU pitch extraction from G2 accelerometer gravity vector (computePitch)
  - Complementary filter for pitch smoothing (alpha 0.2)
  - Deadband filter to suppress micro-movement re-renders (0.5 degree threshold)
  - Continuous IMU streaming at 100ms interval with event-driven viewport updates
  - renderInFlight guard preventing BLE backpressure from overlapping render cycles

affects: [phase-03-compass-gps, phase-04-live-tracking]

tech-stack:
  added: []
  patterns: [IMU event-driven render loop, complementary filter state machine, deadband suppression, renderInFlight guard]

key-files:
  created: [src/sensors.ts, src/__tests__/sensors.test.ts]
  modified: [src/main.ts]

key-decisions:
  - "Negate y-axis in atan2 formula: atan2(-y, sqrt(x*x + z*z)) produces positive pitch for looking up on G2 glasses"
  - "Cache star positions from initial computation; only viewport projection recalculated on IMU updates (Phase 4 adds 1Hz recomputation)"
  - "Async IIFE pattern inside synchronous event handler for tile push pipeline"

patterns-established:
  - "Sensor pipeline: raw data -> validation -> filter -> deadband -> render (if passed)"
  - "renderInFlight guard: boolean flag prevents overlapping async render/push cycles"
  - "IMU cleanup: bridge.imuControl(false) called on both double-tap exit and system exit"

requirements-completed: [SENS-01]

duration: 4min
completed: 2026-06-27
---

# Phase 02 Plan 01: IMU Head Pitch Summary

**Continuous G2 IMU pitch tracking with complementary filter and deadband, driving real-time vertical viewport shifts in the star field display**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-06-27T00:31:03Z
- **Completed:** 2026-06-27T00:34:34Z
- **Tasks:** 2 (1 TDD + 1 auto)
- **Files modified:** 3

## Accomplishments
- Pure sensor math module (computePitch, complementaryFilter, createDeadband) with 17 unit tests
- Star field viewport shifts vertically in response to head pitch changes via IMU accelerometer
- renderInFlight guard prevents BLE backpressure from queueing overlapping render cycles
- IMU data validated with Number.isFinite before computation (T-02-01 threat mitigation)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create sensors module (TDD)**
   - `3e32c85` (test) - Failing tests for pitch computation, complementary filter, deadband
   - `974428c` (feat) - Implement sensors.ts to pass all 17 tests
2. **Task 2: Wire IMU streaming into main.ts** - `ea3a5d9` (feat)

## TDD Gate Compliance

- RED gate: `3e32c85` (test commit exists, tests failed before implementation)
- GREEN gate: `974428c` (feat commit exists after test commit, all tests pass)
- REFACTOR gate: skipped (code already clean, no refactoring needed)

## Files Created/Modified
- `src/sensors.ts` - Pure math functions: computePitch, complementaryFilter, createDeadband with PitchState and DeadbandFilter types
- `src/__tests__/sensors.test.ts` - 17 tests across 3 describe blocks covering pitch extraction, filter convergence, deadband suppression
- `src/main.ts` - Replaced Phase 1 magnetometer probe with continuous IMU streaming, pitch-driven viewport updates, renderInFlight guard, IMU cleanup on exit

## Decisions Made
- Used atan2(-y, sqrt(x*x + z*z)) with negated y for G2 glasses orientation (positive pitch = looking up)
- Cached star positions from initial computeStarPositions call; IMU updates only re-project viewport offset (Phase 4 adds 1Hz sky recomputation)
- Used async IIFE pattern inside synchronous onEvenHubEvent callback to handle the async tile push pipeline

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 2 complete: star field responds to head pitch via IMU accelerometer
- 50/50 tests passing (33 from Phase 1 + 17 new sensor tests), build clean
- Ready for Phase 3 (Compass, GPS, and Sensor Fusion) -- will add phone compass heading for horizontal panning
- Sensor pipeline pattern (validate -> filter -> deadband -> render) established for reuse with compass heading

---
*Phase: 02-imu-head-pitch*
*Completed: 2026-06-27*
