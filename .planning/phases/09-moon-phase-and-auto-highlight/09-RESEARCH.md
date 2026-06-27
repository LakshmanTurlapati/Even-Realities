---
phase: 09
slug: moon-phase-and-auto-highlight
status: complete
created: 2026-06-27
---

# Phase 09 Research: Moon Phase and Auto-Highlight

## Research Complete

Phase 9 can be implemented with existing project dependencies and render patterns. No new SDK surface, network access, DOM UI, or TextContainer allocation is required.

## Sources Checked

- `node_modules/astronomy-engine/astronomy.d.ts`
- `src/planets.ts`
- `src/constellations.ts`
- `src/interactions.ts`
- `src/renderer.ts`
- `src/main.ts`
- `.planning/phases/09-moon-phase-and-auto-highlight/09-CONTEXT.md`
- `.planning/phases/09-moon-phase-and-auto-highlight/09-UI-SPEC.md`

## Astronomy API Findings

`astronomy-engine` already exposes the required lunar APIs:

```ts
export declare function MoonPhase(date: FlexibleDateTime): number
export declare function Illumination(body: Body, date: FlexibleDateTime): IlluminationInfo
```

`MoonPhase(date)` returns an angle in `[0, 360)`:

- `0`: New Moon
- `90`: First Quarter
- `180`: Full Moon
- `270`: Third/Last Quarter

`Illumination(Body.Moon, date).phase_fraction` returns a value from `0` to `1`. Phase 9 should multiply by 100 and round to the nearest integer for the HUD.

## Implementation Approach

### Moon Phase Helpers

Create `src/moon.ts` with pure helpers:

- `getMoonPhaseName(angle: number): MoonPhaseName`
- `getMoonPhaseInfo(date: Date): MoonPhaseInfo`
- `formatMoonHudLabel(info: MoonPhaseInfo): string`

Use eight equal 45-degree sectors centered on conventional phase angles. Normalize angles before indexing so wrap-around values such as `359.9` still map to `New Moon`.

### Auto-Highlight Helpers

Create `src/highlight.ts` with pure helpers:

- `HighlightCandidate`
- `HighlightedObject`
- `findNearestHighlightCandidate(candidates, width, height)`

The helper should:

- Ignore candidates outside the canvas bounds.
- Ignore candidates with non-finite coordinates.
- Use squared Euclidean distance to the canvas center.
- Return `null` when no candidates are available.

### Rendering

Extend `src/renderer.ts` with:

- `renderMoonHud(ctx, label)` at `(4, 22)` using `8px monospace`, `#00ff00`.
- `renderHighlight(ctx, highlighted)` using a thin green ring around the selected object and an `8px monospace` label.

These functions must not clear the canvas.

### Main Loop Integration

Update `src/main.ts`:

- Compute initial `moonPhaseInfo` with `getMoonPhaseInfo(time)`.
- Refresh `moonPhaseInfo` in the existing 1Hz sky recomputation timer.
- Build highlight candidates after star and solar system projection.
- Respect active Phase 8 display layers:
  - `all`: named stars and solar system objects.
  - `stars`: named stars only.
  - `constellations`: named stars only.
  - `planets`: solar system objects only.
- Recompute highlight selection on every `renderSkyFrame()` so panning changes the selected object.

## Validation Architecture

Validation should be split into pure unit tests plus integration/build checks.

Unit tests:

- Moon phase name boundaries and wrap-around.
- Moon phase label formatting.
- Moon phase info shape and illumination clamp.
- Highlight nearest-candidate selection.
- Highlight offscreen/non-finite filtering.
- Empty candidate fallback.

Integration/build checks:

- `npx vitest run`
- `npx tsc --noEmit`
- `npx vite build`

Manual/code inspection:

- `src/main.ts` calls `getMoonPhaseInfo`.
- `src/main.ts` calls `findNearestHighlightCandidate`.
- `src/main.ts` renders both `renderMoonHud` and `renderHighlight`.
- No new TextContainer is added for Phase 9 UI.

## Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Moon phase label collides with Phase 8 HUD | Draw second HUD row at y=22 and keep terse copy |
| Highlight clutters display | Draw one selected object only, with thin ring and compact label |
| Highlight selects hidden objects | Build candidates only from active display layers |
| Offscreen objects win selection | Filter candidates by canvas bounds before distance comparison |
| Runtime CPU overhead | Highlight candidate count is small and computed once per render |

## Deferred

- Manual object selection.
- Guide arrows.
- Rise/set times.
- Tonight's highlights.
- Detailed lunar explanations.
