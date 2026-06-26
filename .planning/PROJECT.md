# Stargazer

## What This Is

A stargazing app for Even Realities G2 smart glasses that overlays labeled stars, planets, and constellations onto the user's view of the night sky. When you look up, the 576×288 monochrome green display shows what's actually above you — dots for stars (sized by magnitude), labels for bright objects, and constellation line patterns — all updating in real-time as you move your head. Runs 100% offline with no backend server.

## Core Value

When the user looks up at the sky, they see correctly-positioned, labeled celestial objects on the glasses display that match their actual view.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Real-time star field rendered on G2 display matching user's look direction
- [ ] Bright stars displayed with magnitude-proportional dot sizes
- [ ] Planets (Mercury, Venus, Mars, Jupiter, Saturn) displayed and labeled
- [ ] Sun and Moon displayed and labeled
- [ ] Named bright stars labeled (Sirius, Betelgeuse, Polaris, Vega, etc.)
- [ ] Constellation line patterns drawn between star pairs
- [ ] Constellation names labeled
- [ ] Sensor fusion: G2 IMU accelerometer for head pitch + phone DeviceOrientationEvent for compass heading
- [ ] GPS-based positioning via bridge.location() for accurate sky computation
- [ ] Calibration flow for phone-in-pocket compass alignment
- [ ] Smooth viewport tracking with deadband filtering (skip re-renders on micro-movements)
- [ ] Temple tap interaction for toggling labels/info layers
- [ ] Scroll interaction for adjusting display modes or brightness

### Out of Scope

- Deep sky objects (nebulae, galaxies) — too faint to matter on this display, adds catalog bloat
- Satellite/ISS tracking — requires live TLE data and network access, breaks offline model
- Time travel mode (show sky at different dates) — adds UI complexity, defer to v2
- AR camera overlay — G2 has no outward camera for visual alignment
- Social features (share sky view) — unnecessary for v1
- Backend server — everything computes on-device for zero latency and offline use

## Context

**Platform**: Even Realities G2 smart glasses via Even Hub SDK (EvenAppBridge)
- Display: 576×288 px, monochrome green (4-bit greyscale), 60Hz panel, 27.5° FOV
- Rendering: Container-based (max 4 ImageContainer + 8 TextContainer per page)
- Input: CLICK_EVENT (temple tap), DOUBLE_CLICK_EVENT, SCROLL_TOP_EVENT, SCROLL_BOTTOM_EVENT
- Sensors: G2 IMU accelerometer via bridge.imuControl() at 100ms/500ms/1000ms intervals (x, y, z)
- Location: bridge.location() one-shot or continuous GPS
- BLE bottleneck: realistic content update rate is ~3-5 fps (image push latency 50-200ms)

**Key Libraries**:
- `astronomy-engine` (~116KB, pure JS, works in browser) — computes altitude/azimuth for planets and arbitrary RA/Dec coordinates via Horizon(time, observer, ra, dec, refraction)
- Hipparcos bright-star catalog (JSON, ~20-30KB for magnitude ≤ 4.0, ~500 stars) — provides RA, Dec, magnitude, name for each star
- Constellation line data (pre-defined star-pair segments)

**Sensor Fusion Strategy**:
- Azimuth (compass heading): Phone DeviceOrientationEvent.alpha — body facing direction ≈ head facing direction (phone in pocket)
- Altitude (looking up/down): G2 IMU accelerometer pitch from gravity vector — atan2(z, sqrt(x² + y²))
- Roll (head tilt): G2 IMU accelerometer roll (optional, for display rotation correction)

**Rendering Strategy**:
- Draw star field on an offscreen `<canvas>` (576×288, black bg, white/green dots)
- Export as PNG, push via ImageContainer (1 image container for star field)
- Overlay 2-4 TextContainers for brightest object labels
- Re-render only on meaningful head movement (deadband filter)
- Pre-compute all alt/az once per second (stars move slowly), re-project on head movement

**FOV Mapping**:
- 27.5° horizontal across 576px → ~21 px per degree
- ~13.75° vertical across 288px → ~21 px per degree

## Constraints

- **Display**: 576×288 monochrome green, max 4 image + 8 text containers per page — star field must be a single canvas-to-PNG image
- **Update Rate**: BLE-bound ~3-5 fps — acceptable for slow sky scanning, not for fast head whipping
- **Input**: Only tap and scroll — no keyboard, no pointer, no voice input for v1
- **Offline**: No network calls — all computation and data bundled in the app package
- **Even Hub Review**: App name ≤20 chars, cannot contain "Even", must pass Even Hub app review
- **Permissions**: Only `location` needed (no network, no mic, no camera)
- **Compass Accuracy**: Phone-in-pocket compass heading is approximate — calibration step required, and accuracy degrades if phone is horizontal (lying flat in bag)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Use astronomy-engine (client-side) over API calls | 100% offline, ~116KB, computes all positions locally | — Pending |
| Hipparcos catalog ≤ mag 4.0 (~500 stars) | Balances visual richness with JSON file size and computation load | — Pending |
| Canvas-to-PNG via ImageContainer for star field | Only way to render arbitrary dot/line patterns on G2 (container primitives can't do this) | — Pending |
| Phone compass for azimuth (not G2 IMU) | G2 IMU provides accelerometer only (no magnetometer for heading); phone provides compass via DeviceOrientationEvent | — Pending |
| No backend server | Zero latency, offline use, simpler Even Hub permissions, no whitelist needed | — Pending |
| Green dots on black background | Matches the display's native monochrome green aesthetic — looks like a night-vision star chart | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-06-26 after initialization*
