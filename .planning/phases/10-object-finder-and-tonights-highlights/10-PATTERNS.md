---
phase: 10
slug: object-finder-and-tonights-highlights
status: complete
created: 2026-06-27
---

# Phase 10 Pattern Map

## Target Files

| File | Role | Existing Pattern |
|------|------|------------------|
| `src/finder.ts` | Finder targets, guide arrow, rise/set, highlights | `src/highlight.ts`, `src/interactions.ts`, `src/planets.ts` |
| `src/__tests__/finder.test.ts` | Pure helper tests | `src/__tests__/highlight.test.ts` |
| `src/renderer.ts` | Finder HUD and guide arrow renderers | `renderHud`, `renderMoonHud`, `renderHighlight` |
| `src/main.ts` | Phone selector and render-loop wiring | Calibration/startup DOM wiring and `renderSkyFrame()` |
| `index.html` | Compact phone selector markup | Existing start/calibration controls |

## Data Flow

```text
visibleStars + solarSystemPositions + constellationData
  -> src/finder.ts buildFinderTargets()
  -> phone select options
  -> selected target state
  -> guide arrow / target ring / rise-set HUD

finderTargets
  -> computeTonightHighlights()
  -> renderTonightHighlights()
```

## Constraints

- Preserve Phase 8 gesture behavior.
- Keep finder UI canvas-rendered on glasses.
- Keep phone selector hidden before pipeline start.
- Keep helper logic deterministic and tested.
