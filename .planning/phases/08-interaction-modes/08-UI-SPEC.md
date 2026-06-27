---
phase: 08
slug: interaction-modes
status: approved
shadcn_initialized: false
preset: none
created: 2026-06-27
---

# Phase 08 — UI Design Contract

Visual and interaction contract for the G2 canvas interaction layer: display modes, star-density state, cardinal direction markers, and compact HUD state.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none |
| Preset | not applicable |
| Component library | none |
| Icon library | none |
| Font | Canvas `monospace` only |

---

## Display Constraints

| Constraint | Contract |
|------------|----------|
| Canvas | 576x288 px |
| Color model | Monochrome green on black |
| Rendering primitive | Canvas 2D only for Phase 8 UI |
| TextContainers | Do not add TextContainers for mode, magnitude, or cardinal markers |
| Interaction | Temple tap and scroll only |
| On-screen help | Do not render control instructions or explanatory copy |

---

## Spacing Scale

Declared values:

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | HUD edge inset and compact label padding |
| sm | 8px | Star label offset and marker inset |
| md | 12px | Separation between HUD and cardinal markers |
| lg | 16px | Reserved for future compact screen group spacing |

Exceptions: the existing star-label vertical offset remains 2px to match Phase 7 label placement; astronomy projection positions are data-driven rather than spacing-token driven.

---

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| HUD | 8px | normal | 1 |
| Cardinal marker | 9px | normal | 1 |
| Star label | 8px | normal | 1 |
| Constellation label | 9px | normal | 1 |

Rules:
- Keep letter spacing at the canvas default.
- Use uppercase for HUD mode codes and cardinal markers.
- Keep mode labels short enough to fit in the top-left HUD area.

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Background | `#000000` | Canvas fill |
| Primary green | `#00ff00` | Stars, labels, HUD, markers |
| Subtle green alpha | `globalAlpha 0.4` | Constellation lines |
| Secondary green alpha | `globalAlpha 0.7` | Constellation labels and non-primary overlays |

Accent reserved for: none. The display is intentionally monochrome.

---

## Display Modes

| Mode | HUD Copy | Visible Layers |
|------|----------|----------------|
| `all` | `ALL m{limit}` | stars, constellation lines, constellation names, named star labels, solar system objects, cardinal markers |
| `stars` | `STARS m{limit}` | stars, named star labels, cardinal markers |
| `constellations` | `CONST m{limit}` | stars, constellation lines, constellation names, named star labels, cardinal markers |
| `planets` | `PLANETS m{limit}` | stars, solar system objects, cardinal markers |

Interaction:
- Single temple tap cycles modes in the table order.
- Double tap remains exit/shutdown and must not be repurposed.
- Mode changes trigger a render immediately.

---

## Star Density

| Property | Contract |
|----------|----------|
| Default | `4.0` |
| Minimum | `1.0` |
| Maximum | `4.0` |
| Step | `0.5` |
| Scroll up | Increase magnitude limit, showing more stars |
| Scroll down | Decrease magnitude limit, showing fewer stars |
| Filtering | Apply before projection/rendering; do not mutate the bundled catalog |

HUD copy always includes the active magnitude limit, formatted with one decimal place.

---

## Cardinal Markers

| Marker | Azimuth |
|--------|---------|
| N | 0 deg |
| E | 90 deg |
| S | 180 deg |
| W | 270 deg |

Rules:
- Markers are canvas text, not DOM or TextContainers.
- Markers appear only when their azimuth falls within the current horizontal FOV.
- Markers sit near the top edge or horizontal edge and should not overlap the HUD.
- Markers are visible in every display mode.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| HUD all mode | `ALL m4.0` |
| HUD stars mode | `STARS m4.0` |
| HUD constellations mode | `CONST m4.0` |
| HUD planets mode | `PLANETS m4.0` |
| Cardinal markers | `N`, `E`, `S`, `W` |
| Error state | Console warnings only; do not display end-user error text for missing scroll/tap events |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| none | none | not required |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-06-27
