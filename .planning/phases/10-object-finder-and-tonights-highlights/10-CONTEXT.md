# Phase 10: Object Finder and Tonight's Highlights - Context

**Gathered:** 2026-06-27
**Status:** Ready for planning
**Mode:** Autonomous defaults

<domain>
## Phase Boundary

Add an object finder, selected-target guide arrow, rise/set display for solar system targets, and launch-time highlights. This phase delivers INFO-02, INFO-03, and INFO-04 without adding network calls or unsupported glasses gestures.

</domain>

<decisions>
## Implementation Decisions

### Target Selection
- Use the phone page for target selection because the G2 SDK event set has no spare long-press/menu event beyond click, scroll, double-click, foreground/background, system exit, and IMU data.
- Preserve Phase 8 glasses gestures: click continues cycling display modes and scroll continues changing magnitude.
- Add a compact phone-side target selector after startup. The glasses display remains canvas-rendered.

### Finder Target Set
- Build a curated target list from currently above-horizon objects:
  - Solar system objects from `computeSolarSystemPositions()`.
  - Bright named stars from `visibleStars`.
  - Visible constellation centers computed from above-horizon constellation member stars.
- Keep targets bounded and deterministic; do not add network catalogs or deep-sky objects.

### Guide Arrow
- If the selected target is outside the current FOV, render a small canvas arrow at the relevant screen edge.
- If the selected target is inside the FOV, render a compact target ring/label.
- The arrow is directional only; it is not a turn-by-turn navigation UI.

### Rise/Set Display
- Use `astronomy-engine` `SearchRiseSet(body, observer, direction, dateStart, limitDays)` for planets, Sun, and Moon.
- Display compact local-time labels such as `R 21:04 S 05:12`.
- For stars/constellations, omit rise/set text rather than showing placeholder copy.

### Tonight's Highlights
- Compute 2-3 launch highlights from above-horizon targets.
- Prioritize Moon/planets and very bright named stars; exclude Sun from "tonight" highlights.
- Render as compact canvas text at launch and keep it visible as a low-cost status row.

### the agent's Discretion
- Exact helper names and target scoring weights.
- Exact phone selector styling as long as it remains small and functional.
- Exact arrow glyph shape as long as it is legible on the monochrome 576x288 canvas.

</decisions>

<code_context>
## Existing Code Insights

- `src/planets.ts` computes above-horizon solar system positions and keeps the `SOLAR_SYSTEM_BODIES` mapping to astronomy-engine bodies.
- `src/stars.ts` computes above-horizon star positions and provides `projectToViewport()` plus `PX_PER_DEG`.
- `src/constellations.ts` already maps constellation HIP line members and names.
- `src/highlight.ts` can select nearest projected candidates, but Phase 10 needs target selection and offscreen guidance.
- `src/renderer.ts` owns all canvas overlays.
- `src/main.ts` owns phone DOM startup/calibration UI, render-loop state, and Even Hub events.

</code_context>

<specifics>
## Specific Ideas

- Phone selector IDs: `finder-controls`, `target-select`, `target-info`.
- Canvas HUD rows:
  - y=34: selected target label, e.g. `TGT Mars`
  - y=46: rise/set label, e.g. `R 21:04 S 05:12`
  - y=284: launch highlights, e.g. `Tonight Moon Jupiter Sirius`

</specifics>

<deferred>
## Deferred Ideas

- Keyboard/text search.
- Network object catalogs.
- Rich list UI on the glasses.
- Rise/set support for arbitrary stars and constellations.
- Persistent user favorites.

</deferred>
