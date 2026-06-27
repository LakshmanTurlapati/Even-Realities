---
phase: 09
slug: moon-phase-and-auto-highlight
status: complete
created: 2026-06-27
---

# Phase 09 Pattern Map

## Target Files

| File | Role | Existing Pattern |
|------|------|------------------|
| `src/moon.ts` | Pure astronomy data helper | `src/planets.ts` |
| `src/highlight.ts` | Pure screen-space selection helper | `src/interactions.ts`, `src/constellations.ts` |
| `src/__tests__/moon.test.ts` | Unit tests for lunar helper | `src/__tests__/planets.test.ts` |
| `src/__tests__/highlight.test.ts` | Unit tests for highlight helper | `src/__tests__/interactions.test.ts` |
| `src/renderer.ts` | Canvas overlay render helpers | `renderHud`, `renderCardinalMarkers`, `renderSolarSystemObjects` |
| `src/main.ts` | Live render-loop integration | Phase 8 `renderSkyFrame()` layer gating |

## Reusable Code Patterns

### Astronomy Computation

`src/planets.ts` imports astronomy-engine APIs directly and exposes a pure compute function. Phase 9 should follow the same module boundary for moon phase data.

```ts
import { Body, Equator, Horizon, Observer } from 'astronomy-engine'
```

Phase 9 should import:

```ts
import { Body, Illumination, MoonPhase } from 'astronomy-engine'
```

### Pure Helper Testing

`src/interactions.ts` keeps state transitions and projection helpers independent of DOM, bridge, and canvas APIs. Phase 9 highlight selection should follow that approach.

### Canvas Overlay Rendering

`src/renderer.ts` overlay helpers set font/fill/stroke state and do not clear the canvas. Existing examples:

- `renderHud(ctx, label)` draws at `(4, 10)`.
- `renderCardinalMarkers(ctx, markers)` draws supplied text positions.
- `renderSolarSystemObjects(ctx, objects)` draws objects and labels without clearing.

Phase 9 renderers should use the same non-clearing behavior.

### Main Render Flow

`src/main.ts` centralizes rendering in `renderSkyFrame()`:

1. Filter and project star positions.
2. Compute display mode gates.
3. Render star field.
4. Conditionally render constellations, planets, and labels.
5. Render cardinal markers and HUD overlays.

Phase 9 should add highlight and moon phase overlays inside this function, preserving Phase 8 gates and event behavior.

## Data Flow

```text
astronomy-engine MoonPhase/Illumination
  -> src/moon.ts MoonPhaseInfo
  -> src/main.ts moonPhaseInfo state
  -> src/renderer.ts renderMoonHud

rendered named stars + projected solar system objects
  -> src/highlight.ts HighlightCandidate[]
  -> findNearestHighlightCandidate()
  -> src/renderer.ts renderHighlight
```

## Constraints

- Keep all on-glasses UI canvas-rendered.
- Do not add new bridge event handling.
- Do not add TextContainers.
- Keep render functions non-clearing except `renderStarField`.
- Keep helper modules pure and covered by Vitest tests.
