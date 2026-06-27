---
phase: 07-constellations-and-star-labels
plan: 01
subsystem: astronomy
tags: [constellations, hipparcos, stellarium, canvas-labels, viewport-projection]

requires:
  - phase: 04-live-star-field-tracking
    provides: "FOV-based projectToViewport helper and live visible star positions"
  - phase: 01-foundation
    provides: "CatalogStar, RenderedStar, static JSON import support, and Vitest setup"
provides:
  - "Bundled 88-constellation western line dataset keyed by IAU abbreviation"
  - "Constellation line segment computation from visible StarPosition values"
  - "Constellation centroid computation for visible line patterns"
  - "Named star canvas label extraction"
affects: [07-constellation-rendering, 08-interaction-modes, 10-object-finder]

tech-stack:
  added: []
  patterns: [static-json-astronomy-data, hip-id-map-lookup, pure-render-input-functions]

key-files:
  created:
    - src/data/constellations.json
    - src/constellations.ts
    - src/__tests__/constellations.test.ts
  modified: []

key-decisions:
  - "Converted Stellarium western skyculture polylines into adjacent HIP ID pair arrays at build time"
  - "Used IAU Latin names from Stellarium native constellation names for compact labels such as Orion and Ursa Major"
  - "Kept constellation logic pure: no DOM or canvas access, only projected render input generation"

patterns-established:
  - "Build a HIP ID Map once per computation for O(1) line endpoint lookup"
  - "Return render-ready data from astronomy helpers and leave canvas drawing to renderer.ts"
  - "Label constellation names only when at least two visible line segments establish a recognizable pattern"

requirements-completed: [SKY-05, SKY-06, SKY-07]

duration: 3min
completed: 2026-06-27
---

# Phase 7 Plan 1: Constellation Data and Computation Summary

**Western constellation HIP line data with pure helpers for visible line segments, centroids, and named star labels**

## Performance

- **Duration:** 3 min
- **Started:** 2026-06-27T08:23:45Z
- **Completed:** 2026-06-27T08:26:26Z
- **Tasks:** 1
- **Files modified:** 3

## Accomplishments
- Added a bundled `constellations.json` dataset with 88 western constellations and 674 HIP ID line pairs
- Created `src/constellations.ts` with typed loaders and pure projection helpers
- Added tests for loader shape, Orion HIP pairs, FOV segment filtering, centroid averaging, and named star labels
- Verified all existing suites still pass with the new module

## Task Commits

Each task was committed atomically:

1. **Task 1: Create constellation data file and computation module (TDD RED)** - `10a4afa` (test)
2. **Task 1: Create constellation data file and computation module (TDD GREEN)** - `305de92` (feat)

## Files Created/Modified
- `src/data/constellations.json` - 88 western constellation line maps and IAU name map sourced from Stellarium skyculture data
- `src/constellations.ts` - loadConstellations, getVisibleSegments, computeConstellationCentroids, and getNamedStars
- `src/__tests__/constellations.test.ts` - 6 tests for data loading and pure helper behavior

## Decisions Made
- Used the current Stellarium western skyculture `index.json` source because `constellationship.fab` has moved out of the current repository layout
- Converted each Stellarium line polyline into adjacent `[hip1, hip2]` pairs so render code can treat every segment uniformly
- Used unique projected HIP members for centroid averaging to avoid overweighting stars shared by multiple line segments

## Deviations from Plan

None - plan executed exactly as written.

---

**Total deviations:** 0 auto-fixed.
**Impact on plan:** No scope change.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Verification Results
- `npx vitest run src/__tests__/constellations.test.ts` - 6 tests pass
- `npx vitest run` - 116 tests pass across 8 suites
- `npx tsc --noEmit` - TypeScript compiles cleanly
- `node -e ...` JSON validation - 88 constellation line entries, 88 names, Orion HIP pair present

## Next Phase Readiness
- Plan 02 can import `loadConstellations`, compute visible segments and centroids per frame, and render named star labels
- Constellation logic is isolated from canvas concerns and ready for renderer integration

---
*Phase: 07-constellations-and-star-labels*
*Completed: 2026-06-27*
