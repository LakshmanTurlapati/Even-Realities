---
phase: 10
slug: object-finder-and-tonights-highlights
status: approved
created: 2026-06-27
---

# Phase 10 UI Design Contract

## Display Constraints

| Constraint | Contract |
|------------|----------|
| Glasses canvas | 576x288 px |
| Color | `#00ff00` on `#000000` |
| Typography | Canvas `monospace` only |
| TextContainers | Do not add TextContainers for finder, arrow, rise/set, or highlights |
| Phone UI | Compact target selector only; no marketing or onboarding page |

## Glasses HUD

| Element | Placement | Copy |
|---------|-----------|------|
| Existing mode HUD | `(4, 10)` | unchanged |
| Existing moon HUD | `(4, 22)` | unchanged |
| Finder target | `(4, 34)` | `TGT {Name}` |
| Rise/set | `(4, 46)` | `R HH:mm S HH:mm` |
| Tonight highlights | bottom-left near y=284 | `Tonight {A} {B} {C}` |

Rules:
- Omit rise/set line for non-solar-system targets.
- Keep all canvas labels terse.
- Do not render explanatory instructions on the glasses.

## Guide Arrow

| Property | Contract |
|----------|----------|
| Trigger | Selected target outside current FOV |
| Placement | Nearest relevant screen edge |
| Visual | Green arrow glyph plus compact target name |
| In-FOV state | Ring/label selected target instead of edge arrow |

## Phone Selector

| Element | Contract |
|---------|----------|
| Container | `finder-controls`, hidden before startup |
| Selector | Native `select#target-select` |
| Info | `p#target-info` with target name and optional rise/set |

Rules:
- Keep the phone UI small and utilitarian.
- Do not change existing calibration controls.
- Do not steal Phase 8 tap/scroll gestures.

## Checker Sign-Off

- [x] Copywriting: PASS
- [x] Visuals: PASS
- [x] Color: PASS
- [x] Typography: PASS
- [x] Spacing: PASS
- [x] Registry safety: PASS
