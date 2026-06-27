# Requirements: Stargazer

**Defined:** 2026-06-26
**Core Value:** When the user looks up at the sky, they see correctly-positioned, labeled celestial objects on the glasses display that match their actual view.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Sky Rendering

- [x] **SKY-01**: User sees a real-time star field on the G2 display matching their current look direction
- [x] **SKY-02**: Stars are displayed as dots sized proportionally to their visual magnitude (brighter = larger)
- [x] **SKY-03**: Planets (Mercury, Venus, Mars, Jupiter, Saturn) are displayed and labeled on the star field
- [x] **SKY-04**: Sun and Moon are displayed and labeled with correct positions
- [x] **SKY-05**: Bright stars (~20-30 named stars: Sirius, Polaris, Vega, Betelgeuse, etc.) are labeled
- [x] **SKY-06**: Constellation line patterns are drawn between star pairs for all visible constellations
- [x] **SKY-07**: Constellation names are labeled at pattern centroid positions

### Sensors & Positioning

- [x] **SENS-01**: G2 IMU accelerometer provides head pitch (looking up/down) via bridge.imuControl()
- [x] **SENS-02**: Phone DeviceOrientationEvent provides compass heading (azimuth) for body facing direction
- [x] **SENS-03**: Sensor fusion combines G2 pitch + phone compass into a unified look direction
- [x] **SENS-04**: GPS position acquired via bridge.location() for accurate sky computation
- [x] **SENS-05**: Smooth head tracking with deadband filtering prevents jittery display updates
- [x] **SENS-06**: Calibration wizard guides user through phone-to-glasses compass alignment ("face north, tap to confirm")

### Interaction

- [x] **INTR-01**: Temple tap cycles through display layer modes (all / stars only / constellations / planets only)
- [x] **INTR-02**: Scroll adjusts star magnitude limit (show more/fewer stars for sky conditions)
- [x] **INTR-03**: Compass/cardinal direction markers (N/S/E/W) displayed at screen edges for orientation

### Information

- [x] **INFO-01**: Moon phase indicator shows current phase name and percentage (e.g., "Waxing Gibbous 86%")
- [x] **INFO-02**: Object finder allows selecting a target from a curated list; guide arrow points toward it
- [x] **INFO-03**: Rise/set times displayed for selected objects (planets, Sun, Moon)
- [x] **INFO-04**: Tonight's highlights shown at app launch (2-3 notable visible objects)
- [x] **INFO-05**: Auto-highlight nearest bright object to FOV center with extra emphasis/label

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Enhanced Features

- **ENH-01**: Time travel mode — show sky at different dates/times via scroll-based fast-forward/rewind
- **ENH-02**: Meteor shower calendar with peak dates and radiant positions
- **ENH-03**: Deep sky object markers for Messier catalog objects (M31, M42, etc.) when at dark sites

## Out of Scope

| Feature | Reason |
|---------|--------|
| Camera AR overlay | G2 has no outward-facing camera; sensor-fused positioning replaces camera AR |
| Satellite / ISS tracking | Requires live TLE data and network access; breaks 100% offline model |
| Astrophotography | G2 has no camera; this is an identification tool |
| AI assistant / chatbot | Requires network, complex UI, voice input not available on G2 |
| Social features (sharing) | No network access, no screen capture API, no value for solo stargazing |
| 3D orbit / solar system explorer | Cannot render meaningfully on 576x288 monochrome with no touch input |
| Constellation artwork / mythology | Unrenderable on monochrome display; text stories require paragraph rendering |
| Light pollution map | Requires map tiles (network or large offline data); not suited for HUD |
| Text search / keyboard input | G2 has no keyboard; scrolling through alphabet via tap would be miserable |
| Deep sky objects (v1) | Too faint for naked eye, adds catalog bloat, display can't render faint fuzzy patches |
| Backend server | Everything computes on-device for zero latency and offline use |
| Zoom / pinch-to-zoom | No touch screen; FOV is fixed by optics at 27.5°; scroll better used for magnitude |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SKY-01 | Phase 4: Live Star Field Tracking | Complete |
| SKY-02 | Phase 1: Canvas Pipeline and Hardware Validation | Complete |
| SKY-03 | Phase 6: Planets, Sun, and Moon | Complete |
| SKY-04 | Phase 6: Planets, Sun, and Moon | Complete |
| SKY-05 | Phase 7: Constellations and Star Labels | Complete |
| SKY-06 | Phase 7: Constellations and Star Labels | Complete |
| SKY-07 | Phase 7: Constellations and Star Labels | Complete |
| SENS-01 | Phase 2: IMU Head Pitch | Complete |
| SENS-02 | Phase 3: Compass, GPS, and Sensor Fusion | Complete |
| SENS-03 | Phase 3: Compass, GPS, and Sensor Fusion | Complete |
| SENS-04 | Phase 3: Compass, GPS, and Sensor Fusion | Complete |
| SENS-05 | Phase 4: Live Star Field Tracking | Complete |
| SENS-06 | Phase 5: Compass Calibration Wizard | Complete |
| INTR-01 | Phase 8: Interaction Modes | Complete |
| INTR-02 | Phase 8: Interaction Modes | Complete |
| INTR-03 | Phase 8: Interaction Modes | Complete |
| INFO-01 | Phase 9: Moon Phase and Auto-Highlight | Complete |
| INFO-02 | Phase 10: Object Finder and Tonight's Highlights | Complete |
| INFO-03 | Phase 10: Object Finder and Tonight's Highlights | Complete |
| INFO-04 | Phase 10: Object Finder and Tonight's Highlights | Complete |
| INFO-05 | Phase 9: Moon Phase and Auto-Highlight | Complete |

**Coverage:**
- v1 requirements: 21 total
- Mapped to phases: 21
- Unmapped: 0

---
*Requirements defined: 2026-06-26*
*Last updated: 2026-06-27 after Phase 02 completion*
