---
phase: 10
slug: object-finder-and-tonights-highlights
status: complete
created: 2026-06-27
---

# Phase 10 Research: Object Finder and Tonight's Highlights

## Research Complete

Phase 10 can be implemented with existing local data and `astronomy-engine`.

## Findings

- The G2 SDK `OsEventTypeList` supports click, scroll top/bottom, double-click, foreground/background, abnormal/system exit, and IMU data. There is no long-press or menu event.
- `astronomy-engine` exposes `SearchRiseSet(body, observer, direction, dateStart, limitDays)`.
- `SearchRiseSet` supports Sun, Moon, and planets other than Earth. It returns `AstroTime | null`, so null cases must be handled.
- Existing star and planet position helpers already compute above-horizon targets; no new catalog is needed.

## Approach

- Use phone UI for target selection to avoid gesture conflicts.
- Generate target lists from above-horizon solar system objects, named stars, and constellation member averages.
- Use canvas-only overlays for target HUD, guide arrow, and tonight highlights.
- Keep all computations bounded: current catalog is small and solar system body count is 7.

## Validation Architecture

Unit tests:

- Target list creation from solar system positions and named stars.
- Constellation center computation from above-horizon members.
- Target index selection/wrapping.
- Guide arrow edge selection for left/right/up/down offscreen targets.
- In-FOV target projection returns no arrow.
- Rise/set label formatting and null fallback.
- Highlight scoring excludes Sun and returns at most 3 names.

Integration checks:

- `npx vitest run`
- `npx tsc --noEmit`
- `npx vite build`
- local Vite HTTP 200 check

## Risks

| Risk | Mitigation |
|------|------------|
| Gesture conflict | Use phone selector; do not change glasses click/scroll handlers |
| Too much HUD text | Terse labels and omit unsupported rise/set lines |
| Rise/set unavailable | Return null and omit line |
| Constellation centroid wrap-around | Use circular mean for azimuth |
