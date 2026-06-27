# Phase 8: Interaction Modes - Context

**Gathered:** 2026-06-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Add on-glasses interaction controls for display-layer modes, star-density adjustment, and cardinal direction orientation markers. This phase delivers INTR-01, INTR-02, and INTR-03 without adding backend services, network calls, or TextContainer-heavy UI.

</domain>

<decisions>
## Implementation Decisions

### Display Mode Cycle
- Temple tap cycles through four modes in this order: `all` -> `stars` -> `constellations` -> `planets` -> `all`.
- `all` shows stars, constellation lines/names, star labels, and solar system objects.
- `stars` shows star dots and named star labels only; constellation lines/names and solar system objects are hidden.
- `constellations` shows star dots, constellation lines, constellation names, and named star labels; solar system objects are hidden.
- `planets` shows star dots and solar system objects; constellation lines/names and star labels are hidden unless the star dots are needed as sky context.

### Tap Handling
- Reuse Even Hub `CLICK_EVENT` from both `sysEvent` and `textEvent` for the mode cycle.
- Preserve existing calibration tap behavior; display-mode taps should only be active after the main sky pipeline starts.
- Preserve double-tap exit behavior as higher priority than single-tap mode cycling.
- Each mode change triggers `triggerRender()` immediately so the display reflects the selected layer state.

### Star Density
- Scroll up increases visible star density by raising the magnitude limit in small steps.
- Scroll down decreases visible star density by lowering the magnitude limit in small steps.
- Use a bounded magnitude range of 1.0 through 4.0 with 0.5 magnitude steps, defaulting to the existing catalog limit of 4.0.
- The catalog remains bundled as-is; density filtering happens in-memory before projection and rendering.

### Visual Indicators
- Current mode and magnitude limit are canvas-rendered as compact HUD text, not TextContainers.
- HUD position: top-left, 8px monospace, green, drawn after sky layers so it remains readable.
- Indicator text stays terse, e.g. `ALL m4.0`, `STARS m2.5`, `CONST m4.0`, `PLANETS m4.0`.
- Indicators should not describe controls or shortcuts; they only show current state.

### Cardinal Direction Markers
- Render `N`, `E`, `S`, and `W` on the appropriate horizontal screen edge/position based on current heading.
- Use the same azimuth-to-viewport math as stars where possible: each cardinal marker is a virtual object at current pitch/altitude so it appears when its azimuth falls in the current horizontal FOV.
- Draw markers as canvas text in 9px monospace, green, near the top or edge of the display without occluding the HUD.
- Cardinal markers are visible in all display modes because they support orientation rather than a celestial layer.

### Architecture
- Extend `src/types.ts` with display-mode and render-state types if useful.
- Add pure helpers for mode cycling, magnitude adjustment, star filtering, HUD label formatting, and cardinal marker projection.
- Add tests for mode cycle order, magnitude clamping, filtering behavior, and cardinal marker placement.
- Keep `src/main.ts` responsible for bridge events and render orchestration; keep canvas drawing helpers in `src/renderer.ts`.

### the agent's Discretion
- Exact helper module name and type shape.
- Whether cardinal marker helpers live with interaction helpers or rendering helpers.
- Minor HUD positioning and alpha details, as long as text is compact and canvas-rendered.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/main.ts` already receives `CLICK_EVENT` and `DOUBLE_CLICK_EVENT` from `bridge.onEvenHubEvent`.
- `src/main.ts` already has `currentHeading`, `currentPitch`, `visibleStars`, and shared `triggerRender()`.
- `src/types.ts` has `RenderedStar`, `CatalogStar`, and `starRadius()`.
- `src/renderer.ts` has canvas text patterns for solar system labels, constellation labels, and star labels.
- `src/stars.ts` has `projectToViewport()` and `PX_PER_DEG` for FOV mapping.

### Established Patterns
- Canvas layers are drawn in `main.ts` by computing render-ready data and calling renderer helpers.
- Sensor updates apply deadband filters, mutate current heading/pitch, then call `triggerRender()`.
- All user-visible sky labels are canvas-rendered to avoid container count and flicker problems.
- Tests are Vitest unit tests under `src/__tests__`.

### Integration Points
- Layer toggles gate calls to `renderConstellationLines`, `renderConstellationLabels`, `renderStarLabels`, and `renderSolarSystemObjects`.
- Magnitude limit filters `visibleStars` before projection to `RenderedStar[]`.
- Scroll events should use Even Hub SDK event constants if exposed by `OsEventTypeList`; otherwise use the string event names documented in PROJECT.md.
- Cardinal markers need current heading and the fixed canvas size used in `main.ts`.

</code_context>

<specifics>
## Specific Ideas

Use tiny HUD labels that communicate state only. Do not add explanatory on-screen help text, menus, or modal flows; the G2 display is too small and interaction is limited to tap/scroll.

</specifics>

<deferred>
## Deferred Ideas

- Full settings menu for layer visibility.
- Per-layer opacity adjustment.
- Custom constellation-only target selection; Phase 10 owns object finder behavior.
- Any keyboard/text search interaction.

</deferred>
