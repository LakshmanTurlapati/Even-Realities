---
phase: 09
slug: moon-phase-and-auto-highlight
status: approved
shadcn_initialized: false
preset: none
created: 2026-06-27
---

# Phase 09 — UI Design Contract

Visual and interaction contract for moon phase information and automatic nearest-object highlight on the G2 canvas.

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
| Rendering primitive | Canvas 2D only for Phase 9 UI |
| TextContainers | Do not add TextContainers for moon phase or highlight labels |
| Interaction | No new interaction controls in Phase 9 |
| On-screen help | Do not render control instructions or explanatory copy |

---

## Spacing Scale

Declared values:

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | HUD edge inset |
| sm | 8px | Star/object label offset and compact HUD separation |
| md | 12px | Separation between first and second HUD rows |
| lg | 16px | Highlight ring padding upper bound |

Exceptions: astronomy projection positions are data-driven rather than spacing-token driven.

---

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Primary HUD | 8px | normal | 1 |
| Moon phase HUD | 8px | normal | 1 |
| Highlight label | 8px | normal | 1 |
| Existing labels | inherited from Phase 7/8 | normal | 1 |

Rules:
- Keep letter spacing at the canvas default.
- Keep moon phase copy short enough for the 576px top HUD region.
- Use title case for moon phase names and existing object names.

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Background | `#000000` | Canvas fill |
| Primary green | `#00ff00` | Stars, labels, HUD, markers, highlight ring |
| Subtle green alpha | `globalAlpha 0.4` | Constellation lines |
| Secondary green alpha | `globalAlpha 0.7` | Constellation labels and low-emphasis overlays |

Accent reserved for: none. The display remains intentionally monochrome.

---

## Moon Phase HUD

| Element | Contract |
|---------|----------|
| Copy format | `Moon {Phase Name} {illumination}%` |
| Example | `Moon Waxing Gibbous 86%` |
| Placement | Top-left HUD stack, below or adjacent to the Phase 8 mode/magnitude HUD |
| Font | `8px monospace` |
| Color | `#00ff00` |

Rules:
- Illumination rounds to the nearest whole percent.
- Do not show decimal percentages.
- Do not show phase angle.
- If phase data cannot be computed, omit the moon phase HUD rather than rendering an error on the glasses.

---

## Auto-Highlight

| Property | Contract |
|----------|----------|
| Candidate set | On-screen bright named stars and visible solar system objects from currently active layers |
| Selection rule | Nearest candidate to canvas center wins |
| Visual treatment | Thin green ring or outline around selected object |
| Label | Existing object name, canvas-rendered, compact |
| No candidate state | Render nothing extra |

Rules:
- Highlight updates on every render as heading/pitch changes.
- Highlight must not introduce a manual selection mode.
- Highlight must not obscure the Phase 8 HUD or cardinal markers.
- Highlight should be visible without overpowering existing star/planet/label layers.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Moon phase HUD | `Moon {Phase Name} {N}%` |
| New moon | `New Moon` |
| First quarter | `First Quarter` |
| Full moon | `Full Moon` |
| Last quarter | `Last Quarter` |
| Highlight label | Existing object name |
| Error state | Console warnings only; do not display end-user error text |

---

## Interaction Contract

- No new gesture is assigned in Phase 9.
- Existing Phase 8 tap mode cycle remains unchanged.
- Existing Phase 8 scroll star-density control remains unchanged.
- Auto-highlight is passive and updates as the user pans.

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
