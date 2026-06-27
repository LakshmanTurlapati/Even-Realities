---
phase: 05-compass-calibration-wizard
plan: 01
subsystem: sensors
tags: [compass-calibration, offset-correction, localStorage-persistence, calibration-wizard]

requires:
  - phase: 03-compass-gps-and-sensor-fusion
    provides: extractCompassHeading, complementaryFilter, applyDeadband for compass pipeline

provides:
  - computeCompassOffset single-point calibration offset computation with wrap-around normalization
  - applyCompassOffset offset application with [0, 360) normalization
  - saveCalibration/loadCalibration localStorage persistence with T-05-01 validation
  - Calibration wizard UI on phone screen with live heading and skip option

affects: [all-subsequent-compass-heading-consumers]

tech-stack:
  added: []
  patterns: [single-point calibration (face-north-tap-confirm), offset-before-filter compass pipeline, localStorage calibration persistence]

key-files:
  created: [src/calibration.ts, src/__tests__/calibration.test.ts]
  modified: [src/main.ts, index.html]

key-decisions:
  - "Offset normalized to [-180, 180] using ((expected - actual + 540) % 360) - 180 for shortest angular difference"
  - "Offset applied before complementary filter and deadband in compass pipeline for consistent corrected heading"
  - "Bridge checked early in calibration flow to skip calibration when no glasses connected"
  - "loadCalibration validates offset with Number.isFinite per T-05-01 threat model"

patterns-established:
  - "Calibration offset applied at pipeline entry: rawHeading -> applyCompassOffset -> filter -> deadband -> render"
  - "One-shot bridge event handler pattern for glasses tap confirmation"
  - "Temporary compass listeners for calibration UI, cleaned up before pipeline start"

requirements-completed: [SENS-06]

duration: 3min
completed: 2026-06-27
---

# Phase 05 Plan 01: Compass Calibration Wizard Summary

**Single-point compass calibration with face-north-tap-confirm flow, localStorage persistence, and offset applied before filter/deadband in heading pipeline**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-06-27T01:13:37Z
- **Completed:** 2026-06-27T01:17:11Z
- **Tasks:** 2 (1 TDD + 1 auto)
- **Files created:** 2
- **Files modified:** 2

## Accomplishments
- computeCompassOffset computes the phone-to-glasses compass offset normalized to [-180, 180] with correct wrap-around
- applyCompassOffset applies the offset to raw heading readings and normalizes to [0, 360)
- saveCalibration/loadCalibration persists offset to localStorage with JSON validation and Number.isFinite checks (T-05-01)
- Calibration wizard UI shows live heading readout, "Face North and tap" instruction, and skip button
- Glasses CLICK_EVENT triggers calibration confirmation and saves offset
- Saved calibration loads automatically on app restart (skips calibration screen)
- No-bridge fallback gracefully skips calibration
- Offset applied before complementary filter and deadband in compass pipeline

## Task Commits

Each task was committed atomically:

1. **Task 1: Calibration module with TDD**
   - `4b9386d` (test) - Failing tests for compass calibration (22 new tests)
   - `590f0ed` (feat) - Implement calibration module; all 102 tests pass
2. **Task 2: Wire calibration into app flow and phone UI** - `244be03` (feat)

## TDD Gate Compliance

- RED gate: `4b9386d` (test commit exists, 22 new tests failed before implementation)
- GREEN gate: `590f0ed` (feat commit exists after test commit, all 102 tests pass)
- REFACTOR gate: skipped (code already clean, no refactoring needed)

## Files Created/Modified
- `src/calibration.ts` - New module: computeCompassOffset, applyCompassOffset, saveCalibration, loadCalibration, CALIBRATION_STORAGE_KEY
- `src/__tests__/calibration.test.ts` - 22 tests: offset computation with wrap-around, offset application, localStorage round-trip, corrupt data handling, T-05-01 validation
- `src/main.ts` - Calibration flow inserted between iOS permission and pipeline start; compassOffset applied before filter/deadband; bridge-null fallback
- `index.html` - Calibration screen div with heading display, instruction text, tip, and skip button; CSS for calibration UI

## Decisions Made
- Offset normalized to [-180, 180] for consistent shortest-angular-difference semantics
- Offset applied at pipeline entry (before filter/deadband) so corrected heading flows through the entire pipeline
- Bridge availability checked early to skip calibration when no glasses connected
- loadCalibration uses try/catch + Number.isFinite per T-05-01 threat model

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 5 Plan 01 complete: compass calibration wizard operational
- 102/102 tests passing, TypeScript clean, production build succeeds
- compassOffset applied to all heading readings in the live tracking pipeline
- Ready for next phase plans

---
*Phase: 05-compass-calibration-wizard*
*Completed: 2026-06-27*
