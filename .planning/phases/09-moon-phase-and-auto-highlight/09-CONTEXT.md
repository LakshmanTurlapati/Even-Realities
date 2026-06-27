# Phase 9: Moon Phase and Auto-Highlight - Context

**Gathered:** 2026-06-27
**Status:** Ready for planning
**Mode:** Autonomous defaults

<domain>
## Phase Boundary

Add moon phase information and automatic nearest-object emphasis to the existing G2 canvas render pipeline. This phase delivers INFO-01 and INFO-05 without adding network calls, menus, target selection, rise/set times, or new TextContainers.

</domain>

<decisions>
## Implementation Decisions

### Moon Phase Display
- Use `astronomy-engine` lunar APIs already installed in the project: `MoonPhase(date)` for phase angle and `Illumination(Body.Moon, date).phase_fraction` for illumination percentage.
- Convert lunar angle into the eight common phase names: New Moon, Waxing Crescent, First Quarter, Waxing Gibbous, Full Moon, Waning Gibbous, Last Quarter, Waning Crescent.
- Render moon phase as terse canvas HUD text near the existing Phase 8 HUD, e.g. `Moon Waxing Gibbous 86%`.
- Keep phase text informational only; do not add explanatory copy, controls, or modal UI.

### Auto-Highlight Target Set
- Auto-highlight considers currently projected bright named stars and visible solar system objects.
- The nearest object to the canvas center wins, using Euclidean screen distance after projection.
- Candidate objects must be on-screen; off-screen objects are ignored.
- If no candidates are visible, no highlight is rendered and no placeholder text is shown.

### Highlight Visual Treatment
- Highlight uses canvas primitives only: a thin green ring or slightly heavier outline around the selected object.
- Highlight label remains compact and reuses the object's existing display name.
- Do not introduce a target-selection state or guide arrow; Phase 10 owns object finder behavior.
- Keep highlight visible in all display modes when a candidate object from the active visible layers is available.

### Render Integration
- Compute moon phase data during the same 1Hz sky recomputation cadence as stars and solar system objects.
- Re-project and re-evaluate highlight candidates on every `triggerRender()` so the selected object updates as heading/pitch changes.
- Keep pure moon/highlight helpers outside `main.ts` and cover them with Vitest tests before wiring into the render loop.
- Preserve existing Phase 8 display mode gating, HUD, cardinal markers, and tap/scroll behavior.

### the agent's Discretion
- Exact helper module names and type shapes.
- Exact highlight ring radius/padding, as long as the selected object is visually distinct without cluttering the 576x288 canvas.
- Whether moon phase HUD is appended to the existing HUD renderer as a second line or drawn by a dedicated renderer helper.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/planets.ts` computes Sun/Moon/planet positions with astronomy-engine `Equator()` and `Horizon()`.
- `src/main.ts` already keeps `solarSystemPositions`, `visibleStars`, `currentHeading`, `currentPitch`, and a shared `renderSkyFrame()` for every redraw.
- `src/interactions.ts` provides HUD label formatting and display mode state helpers from Phase 8.
- `src/renderer.ts` owns canvas drawing helpers and already includes non-clearing overlay helpers.
- `src/types.ts` defines `RenderedStar` and `SolarSystemPosition`.

### Established Patterns
- Pure helpers live in dedicated modules with focused Vitest tests.
- Renderers draw on the existing canvas unless they are `renderStarField()`, which owns clearing/background fill.
- The live render loop computes render-ready data in `main.ts`, then delegates drawing to `renderer.ts`.
- All on-glasses UI text is canvas-rendered to avoid TextContainer count and flicker constraints.

### Integration Points
- Moon phase state should be initialized near `visibleStars` and `solarSystemPositions`, then refreshed in the 1Hz timer.
- Highlight candidate computation should consume projected stars and projected solar system objects after display-mode filtering.
- Highlight drawing should occur after sky objects and before final HUD/cardinal overlays, or after labels if the ring needs to sit above labels.
- The implementation should continue to pass `npx vitest run`, `npx tsc --noEmit`, and `npx vite build`.

</code_context>

<specifics>
## Specific Ideas

Use a compact state overlay such as `Moon Waxing Gibbous 86%`, but keep the exact placement conservative so it does not collide with the Phase 8 top-left mode/magnitude HUD.

</specifics>

<deferred>
## Deferred Ideas

- Manual object selection and guide arrow.
- Rise/set times.
- Tonight's highlights at launch.
- Time travel phase preview.
- Deep-sky object highlighting.

</deferred>
