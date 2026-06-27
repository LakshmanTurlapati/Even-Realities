---
phase: 04-live-star-field-tracking
plan: 01
subsystem: rendering
tags: [viewport-projection, fov-culling, azimuth-wrap, cosine-correction, sky-recomputation, setinterval]

requires:
  - phase: 03-compass-gps-and-sensor-fusion
    provides: Dual-axis sensor pipeline (compass heading + IMU pitch), deadband filtering, shared triggerRender pattern

provides:
  - projectToViewport FOV-based viewport projection with cosine correction and azimuth wrap-around
  - PX_PER_DEG constant (576/27.5 = ~20.95 px/deg) for display FOV calculations
  - 1Hz sky recomputation loop tracking Earth rotation in real-time
  - Timer cleanup on app exit (double-tap and system exit handlers)

affects: [phase-05-constellation-overlay, phase-06-planet-labels]

tech-stack:
  added: []
  patterns: [FOV-based viewport projection replacing all-sky linear projection, two-speed update loop (1Hz recompute + sensor-driven re-project), shortest angular difference for azimuth wrap-around]

key-files:
  created: []
  modified: [src/stars.ts, src/__tests__/stars.test.ts, src/main.ts]

key-decisions:
  - "PX_PER_DEG = 576/27.5 gives 27.5-degree horizontal FOV matching the G2 display field of view"
  - "Cosine correction applied to lookAlt (not starAlt) for consistent viewport behavior across altitude range"
  - "setInterval placed before function declaration (relies on JS hoisting) per plan structure"

patterns-established:
  - "FOV projection: projectToViewport(starAz, starAlt, lookAz, lookAlt, w, h) returns {x,y}|null"
  - "Two-speed loop: 1Hz computeStarPositions (expensive astronomy) + sensor-triggered projectToViewport (cheap math)"
  - "Azimuth wrap-around: ((starAz - lookAz + 540) % 360) - 180 for shortest angular difference in [-180, 180]"

requirements-completed: [SKY-01, SENS-05]

duration: 3min
completed: 2026-06-27
---

# Phase 04 Plan 01: Live Star Field Tracking Summary

**FOV-based viewport projection with azimuth wrap-around, cosine correction, and 1Hz sky recomputation loop for real-time head-tracked stargazing**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-06-27T01:02:23Z
- **Completed:** 2026-06-27T01:05:52Z
- **Tasks:** 2 (1 TDD + 1 auto)
- **Files modified:** 3

## Accomplishments
- projectToViewport function maps star alt/az to canvas pixels relative to current look direction with FOV culling and cosine correction
- Azimuth wrap-around at 0/360 boundary works correctly in both directions (shortest angular difference formula)
- 1Hz setInterval recomputes sky positions from astronomy-engine with fresh Date() to track Earth rotation
- triggerRender replaced all-sky linear projection with FOV-based projection for accurate head-tracked rendering
- Timer cleaned up on double-tap exit and system exit events

## Task Commits

Each task was committed atomically:

1. **Task 1: FOV-based viewport projection function (TDD)**
   - `46923fb` (test) - Failing tests for projectToViewport (10 new tests)
   - `ac7a678` (feat) - Implement projectToViewport with PX_PER_DEG, azimuth wrap, cosine correction; all 80 tests pass
2. **Task 2: Wire 1Hz recomputation loop and FOV-based triggerRender** - `b482b69` (feat)

## TDD Gate Compliance

- RED gate: `46923fb` (test commit exists, 10 new tests failed before implementation)
- GREEN gate: `ac7a678` (feat commit exists after test commit, all 80 tests pass)
- REFACTOR gate: skipped (code already clean, no refactoring needed)

## Files Created/Modified
- `src/stars.ts` - Added projectToViewport function and PX_PER_DEG constant; projectAllSky preserved unchanged
- `src/__tests__/stars.test.ts` - 10 new tests: center projection, offset projection, horizontal/vertical FOV culling, azimuth wrap-around (both directions), FOV edge inclusion, cosine correction at high altitude, below-horizon rejection
- `src/main.ts` - Replaced projectAllSky with projectToViewport in initial render and triggerRender; added 1Hz recomputation timer; clearInterval on exit; updated console messages

## Decisions Made
- PX_PER_DEG = 576/27.5 chosen to match the G2 display's 27.5-degree horizontal field of view
- Cosine correction uses lookAlt (the look direction altitude) rather than starAlt for consistent viewport behavior
- setInterval references triggerRender via JS function hoisting, placed before the function declaration per plan structure
- projectAllSky import removed from main.ts (no longer used in render paths) but function preserved in stars.ts for existing tests

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 4 complete: star field tracks head movement with FOV-based projection and 1Hz sky recomputation
- 80/80 tests passing, TypeScript clean, production build succeeds
- projectToViewport and PX_PER_DEG exported for use by constellation overlay (Phase 5)
- Ready for Phase 5 (constellation line overlay using same projection pipeline)

---
*Phase: 04-live-star-field-tracking*
*Completed: 2026-06-27*
