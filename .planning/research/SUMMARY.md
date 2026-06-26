# Project Research Summary

**Project:** Stargazer (Even Realities G2 smart glasses stargazing app)
**Domain:** Real-time celestial overlay for wearable AR display
**Researched:** 2026-06-26
**Confidence:** HIGH

## Executive Summary

Stargazer is a stargazing identification app for the Even Realities G2 smart glasses. The core experience -- look up, see labeled stars, planets, and constellations overlaid on the night sky -- is well within the platform's capabilities, but demands a carefully ordered build that front-loads hardware constraint validation. The research converges on a lean architecture: a vanilla TypeScript app with no UI framework, using `astronomy-engine` for celestial math, a filtered Hipparcos catalog (~500 stars), and Canvas 2D rendering pushed to the G2 display as tiled PNG images over BLE. The stack is small, stable, and purpose-built.

The recommended approach is a five-subsystem pipeline (sensors, orientation fusion, sky engine, renderer, display push) with strict separation of concerns between slow sky computation (once per second) and fast viewport projection (on head movement). The phone provides compass heading via DeviceOrientationEvent; the G2 IMU provides head pitch from its accelerometer. This sensor split is the app's defining architectural constraint: the phone is in the user's pocket, so compass accuracy depends on body-facing direction, not head direction. A calibration flow is essential, not optional.

The three highest risks are: (1) the ImageContainer size cap (288x144 max per container) forces a 2x2 tiling strategy that limits effective frame rate to 2.5-5 fps, (2) phone-in-pocket compass heading degrades when the phone tilts past 90 degrees, and (3) GPS/location permissions do not work during sideloaded development. All three must be validated empirically in the first development session before investing in the rendering pipeline. The G2 hardware includes a magnetometer, and if the SDK exposes it, the phone compass becomes unnecessary -- this is the single highest-value unknown to resolve early.

## Key Findings

### Recommended Stack

The stack is intentionally minimal. No UI framework (React/Vue/Svelte are unnecessary -- the "UI" is a canvas image pushed over BLE, not a DOM tree). Vite 6.x LTS for build tooling, TypeScript 5.8 for type safety, and the Even Hub SDK ecosystem (@evenrealities/even_hub_sdk, evenhub-cli, evenhub-simulator) for glasses communication. See [STACK.md](./STACK.md) for full details.

**Core technologies:**
- **Vite 6.x + TypeScript 5.8**: Build tooling matched to Even Hub ecosystem -- Vite 8 (Rolldown) is too new for this WebView target
- **astronomy-engine 2.1.19**: Pure JS celestial position computation (~116KB, zero deps) -- "unmaintained" means "finished," not abandoned
- **Hipparcos catalog (mag <= 4.0)**: ~500 stars in ~25KB JSON, cross-referenced with Stellarium constellation line pairs via HIP IDs
- **Canvas 2D API**: Draw stars/lines on offscreen canvas, export as PNG tiles for ImageContainer -- WebGL and SVG are overkill
- **Custom sensor fusion (~30 lines)**: Complementary filter + deadband -- AHRS libraries require gyroscope data the G2 does not provide

### Expected Features

See [FEATURES.md](./FEATURES.md) for the full competitive analysis and dependency graph.

**Must have (table stakes):**
- Real-time star field matching look direction (sensor-fused head tracking)
- Planet positions (Mercury through Saturn) + Sun and Moon
- Bright star labels (~20-30 named stars)
- Constellation line patterns and names
- Magnitude-proportional star sizing
- GPS-based sky computation
- Smooth head tracking with deadband filtering

**Should have (differentiators):**
- Layer toggle via temple tap (cycle stars/constellations/labels/planets)
- Calibration wizard (phone-to-glasses compass alignment)
- Magnitude limit adjustment via scroll (adapt to sky conditions)
- Compass/cardinal direction markers (N/S/E/W at display edges)
- Moon phase indicator

**Defer (v2+):**
- Object finder with guide arrow
- Rise/set times for selected objects
- "Tonight's highlights" launch screen
- "What am I looking at?" auto-highlight
- Deep sky objects, satellite tracking, time travel, camera AR, astrophotography, AI, social, 3D orbit mode, search/text input

### Architecture Approach

A unidirectional data pipeline: SensorManager feeds OrientationFuser, which feeds SkyEngine, which feeds RendererPipeline, which pushes tiled PNG frames to the G2 display. AppState manages display mode and calibration. Input events flow through a hidden TextContainer (the established G2 pattern for capturing taps on image-based apps). The most critical architectural insight is the **two-speed update loop**: sky positions recompute every 1-60 seconds (stars barely move), but viewport projection recalculates on every meaningful head movement. This separation is what makes 500 stars feasible on a 100ms IMU tick. See [ARCHITECTURE.md](./ARCHITECTURE.md) for component details and code patterns.

**Major components:**
1. **SensorManager** -- starts/stops IMU, listens to DeviceOrientationEvent, acquires GPS
2. **OrientationFuser** -- computes pitch from IMU gravity vector, azimuth from phone compass, applies deadband filter
3. **SkyEngine** -- pre-computes alt/az for all catalog objects, projects visible objects into viewport pixel coordinates
4. **RendererPipeline** -- draws star field on offscreen canvas, slices into 4 tiles (288x144 each), pushes via BLE sequentially
5. **AppState** -- manages display mode, calibration state, brightness level; all components read from it
6. **InputHandler** -- captures tap/scroll events from hidden TextContainer, dispatches mode changes

### Critical Pitfalls

See [PITFALLS.md](./PITFALLS.md) for all 15 pitfalls with prevention strategies.

1. **ImageContainer size cap (288x144 max)** -- Cannot push a single 576x288 image. Must tile 4 ImageContainers in a 2x2 grid. Verify exact SDK limit empirically on day one. This is a gating constraint.
2. **Phone-in-pocket compass unreliability** -- DeviceOrientationEvent heading degrades when phone tilts past 90 degrees. Investigate whether the G2's onboard magnetometer is exposed via SDK. If so, phone compass becomes unnecessary. If not, implement calibration flow with accuracy monitoring.
3. **GPS unavailable during sideloaded development** -- bridge.location() only works for Hub-uploaded apps. Hardcode a fallback lat/lon with a compile-time flag from day one.
4. **iOS DeviceOrientationEvent permission gate** -- Must call requestPermission() from a user gesture. Build a "Start Stargazing" button into the initialization flow.
5. **BLE latency causes stale frames during fast head movement** -- 200-400ms total pipeline latency at 2.5-5 fps. Mitigate with aggressive deadband filtering, pre-computed positions, and stale-frame dropping.

## Implications for Roadmap

Based on combined research, the build order must validate hardware constraints before investing in computation or rendering. The dependency chain is strict: sensors before sky engine before renderer before display push. Each phase should deliver a testable artifact.

### Phase 1: Hardware Validation and Static Sky

**Rationale:** The ImageContainer size limit, GPS availability, and compass sensor source are all unknowns that must be resolved before any rendering pipeline design is final. Combine hardware probing with the astronomy computation foundation so the phase delivers a visible result.
**Delivers:** A static star chart rendered to canvas and pushed to G2 glasses as tiled images. Hardcoded observer location and look direction. Verified tile dimensions, BLE transfer timing, and event capture.
**Features addressed:** Star catalog loading, astronomy-engine integration, canvas rendering, magnitude-proportional dot sizing
**Pitfalls addressed:** #1 (ImageContainer size cap), #3 (GPS in sideloaded dev), #15 (toDataURL blocking)

### Phase 2: Sensor Integration and Live Head Tracking

**Rationale:** Once the rendering pipeline is proven, add real-time sensor input. This is the single hardest integration -- phone compass + G2 IMU + deadband filtering + viewport re-projection. Must work before any feature layering.
**Delivers:** A live star field that updates as the user moves their head. IMU pitch drives altitude, phone compass drives azimuth. Deadband filtering prevents jitter.
**Features addressed:** Sensor fusion, smooth head tracking, GPS-based positioning
**Pitfalls addressed:** #2 (compass reliability), #4 (iOS permission), #5 (BLE latency), #8 (computation burn), #10 (gimbal lock at zenith)

### Phase 3: Calibration and Constellation Lines

**Rationale:** Accuracy depends on calibration (phone-compass-to-head-direction offset). Constellation lines require the rendering pipeline and accurate positioning to be in place. These are the last pieces needed for a complete stargazing experience.
**Delivers:** Calibration wizard flow, constellation line patterns, constellation names, planet/star labels rendered on canvas, layer toggle via temple tap
**Features addressed:** Calibration flow, constellation lines + names, bright star labels, planet labels, layer toggle
**Pitfalls addressed:** #6 (gnomonic projection), #7 (magnitude scaling), #9 (refraction consistency), #12 (constellation line ID mismatch)

### Phase 4: Interaction and Polish

**Rationale:** After core stargazing works, add interaction refinements and prepare for Even Hub submission. Scroll-based magnitude adjustment, cardinal direction markers, moon phase, and display brightness tuning.
**Delivers:** Production-ready app with polished interaction, brightness control, and Even Hub submission readiness
**Features addressed:** Magnitude limit via scroll, compass/cardinal markers, moon phase indicator, brightness control
**Pitfalls addressed:** #13 (app review rejection), #14 (night vision disruption)

### Phase 5: Enhanced Features (v2)

**Rationale:** After launch validation, add features that enhance but do not define the experience.
**Delivers:** Object finder with guide arrows, rise/set times, tonight's highlights, auto-highlight of nearest bright object
**Features addressed:** All "Nice to Have" features from FEATURES.md

### Phase Ordering Rationale

- **Hardware validation first** because both the tiling strategy and sensor source are unknowns that affect every subsequent decision. Building a rendering pipeline against assumed dimensions wastes effort if the assumption is wrong.
- **Sensors before features** because every feature depends on knowing where the user is looking. A beautiful constellation renderer is worthless if it shows the wrong part of the sky.
- **Calibration with constellations** because constellation patterns are the best visual reference for verifying calibration accuracy (compare rendered Orion against the actual sky).
- **Interaction polish last** because tap/scroll behaviors are trivial to add once the core pipeline exists, and tuning them requires the full experience to be running.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 1:** Needs empirical hardware testing -- exact ImageContainer max dimensions, BLE transfer timing, tile alignment behavior. Also needs to determine whether G2 magnetometer data is SDK-accessible.
- **Phase 2:** Complex sensor integration with iOS-specific permission behavior in Even Hub's WebView context. May need research into WebView-specific DeviceOrientationEvent quirks.
- **Phase 3:** Gnomonic projection math and refraction policy need careful implementation -- well-documented patterns exist but misapplication causes subtle visual errors.

Phases with standard patterns (can skip deep research):
- **Phase 4:** Layer toggles, scroll handling, and moon phase computation are straightforward with established code patterns from the Even Hub templates and astronomy-engine docs.
- **Phase 5:** Object finder and rise/set times are standard astronomy-engine API calls with simple UI.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All libraries verified on npm, versions confirmed, Even Hub ecosystem is the only option for G2 development. No ambiguity. |
| Features | HIGH | Well-established domain with mature competitors (Stellarium, Star Walk, Sky Guide). Feature expectations are clear. Anti-features are clear from hardware constraints. |
| Architecture | HIGH | Multiple community sources confirm the tiling pattern, hidden TextContainer for events, and sequential BLE push. Architecture patterns are proven by existing G2 apps. |
| Pitfalls | HIGH | Critical pitfalls are confirmed by multiple independent sources (SDK verification blogs, even-toolkit, MDN docs). The exact ImageContainer size limit needs empirical verification (288x144 vs 200x100). |

**Overall confidence:** HIGH

### Gaps to Address

- **G2 magnetometer SDK access**: The G2 hardware includes a geomagnetic sensor, but it is unknown whether the SDK exposes this data via imuControl() or another API. If accessible, it eliminates the phone-compass dependency entirely. This is the highest-value unknown. Resolve by testing in the first development session.
- **Exact ImageContainer maximum dimensions**: Sources disagree (288x144 vs 200x100). Must be determined empirically. Affects whether the app uses 2x2 tiling (288x144 tiles = full display) or a single centered image (200x100 = partial display).
- **Even Hub WebView DeviceOrientationEvent behavior**: iOS Safari requires requestPermission() from a user gesture, but Even Hub's WebView may handle permissions differently (pre-grant, deny, or require separate flow). Needs testing on an actual iOS device running Even Hub.
- **BLE transfer time for 288x144 PNG tiles**: The 4fps measurement was for 50x50 images. Larger tiles may transfer significantly slower. Must measure actual throughput to determine if 2.5 fps (4 tiles) or faster is achievable.

## Sources

### Primary (HIGH confidence)
- [Even Hub Developer Documentation](https://hub.evenrealities.com/docs/getting-started/overview) -- SDK APIs, app manifest, permissions
- [Even Hub Templates](https://github.com/even-realities/evenhub-templates) -- official starter scaffolds, image template pattern
- [astronomy-engine](https://github.com/cosinekitty/astronomy) -- Horizon(), MakeObserver, coordinate conversions, MoonPhase
- [Stellarium Sky Cultures](https://github.com/Stellarium/stellarium-skycultures) -- constellation line segment data (HIP pairs)
- [MDN DeviceOrientationEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent) -- compass heading API, iOS permissions
- [MDN Canvas Optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) -- toBlob vs toDataURL, OffscreenCanvas

### Secondary (MEDIUM confidence)
- [Even G2 SDK Feature Verification (bigdra)](https://zenn.dev/bigdra/articles/eveng2-sdk-features?locale=en) -- image size limits, BLE FPS, GPS permission issue
- [Even G2 Notes (nickustinov)](https://github.com/nickustinov/even-g2-notes) -- display specs, container positioning, 288x144 max
- [even-toolkit (fabioglimb)](https://github.com/fabioglimb/even-toolkit) -- max image 288x144, layout utilities
- [Even G2 Hardware Blog](https://www.evenrealities.com/blogs/even-insider/how-we-shaped-even-g2-from-the-outside-in) -- geomagnetic sensor confirmation
- [Hipparcos catalog sources (celestialprogramming.com)](https://www.celestialprogramming.com/starcatalog/starcatalogs.html) -- catalog data
- [constellations npm](https://www.npmjs.com/package/constellations) -- constellation name metadata

### Tertiary (needs validation)
- G2 magnetometer SDK accessibility -- unconfirmed, needs empirical testing
- Exact ImageContainer size cap in current SDK version -- sources disagree, needs empirical testing
- Even Hub WebView DeviceOrientationEvent permission behavior -- needs iOS device testing

---
*Research completed: 2026-06-26*
*Ready for roadmap: yes*
