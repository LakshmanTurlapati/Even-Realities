# Walking Skeleton -- Stargazer

**Phase:** 1
**Generated:** 2026-06-26

## Capability Proven End-to-End

A magnitude-proportional star field rendered on a 576x288 canvas is pushed to the G2 glasses display via 2x2 ImageContainer tiles, proving the full data-to-display pipeline works.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Platform | Even Hub WebView app (vanilla TypeScript) | G2 glasses require Even Hub SDK. No DOM UI needed -- all rendering is canvas-to-PNG pushed over BLE. |
| Build tool | Vite 6.x | Even Hub templates use Vite. 6.x is LTS. Project CLAUDE.md locks this choice. |
| Language | TypeScript 5.8 | Type safety for astronomy math and SDK bridge calls. Locked decision from CONTEXT.md. |
| Astronomy library | astronomy-engine 2.1.19 | Pure JS, zero deps, ~116KB. Horizon() computes alt/az from RA/Dec. No viable alternative at this size/accuracy tradeoff. |
| Star data | Pre-filtered Hipparcos JSON (mag <= 4.0, ~500 stars) | Static data bundled at build time. ~20-30KB. Sufficient for naked-eye stargazing. |
| Rendering | Canvas 2D API (576x288) | Only approach that works for arbitrary dot/line patterns on G2. WebGL/SVG are overkill. |
| Display pipeline | 2x2 ImageContainer tiles (288x144 each) + canvas.toDataURL() | SDK enforces max 288x144 per ImageContainer. 4 tiles fill the display using all 4 available image container slots. |
| Test framework | Vitest | Standard for Vite projects. Fast, TypeScript-native. |
| Directory layout | Flat src/ modules: main.ts, renderer.ts, stars.ts, types.ts | Locked decision from CONTEXT.md. Vanilla TS with no framework. |
| Deployment | Even Hub simulator (dev) + evenhub-cli QR sideloading (device) | evenhub-simulator for desktop testing, evenhub qr for real device. |

## Stack Touched in Phase 1

- [x] Project scaffold (Vite 6.x, TypeScript 5.8, Vitest, Even Hub SDK)
- [x] Data layer -- star catalog JSON loaded at startup (replaces DB read)
- [x] Computation -- astronomy-engine Horizon() for star positions
- [x] Rendering -- Canvas 2D star field with magnitude-proportional dots
- [x] Display push -- 2x2 tile PNG export via ImageContainer to G2 over BLE
- [x] Event handling -- double-tap exit (mandatory Even Hub pattern)
- [x] Hardware probes -- magnetometer availability, ImageContainer size limits, GPS fallback

## Out of Scope (Deferred to Later Slices)

- Real-time head tracking updates (Phase 2-4)
- Phone compass / DeviceOrientationEvent (Phase 3)
- GPS from bridge.location() (Phase 3; Phase 1 uses hardcoded fallback)
- Constellation lines and labels (Phase 7)
- Planet/Sun/Moon rendering (Phase 6)
- User interaction (tap/scroll) beyond double-tap exit (Phase 8)
- Any network calls (always out of scope -- 100% offline)
- OffscreenCanvas / Web Worker optimization (v2 if needed)
- Real FOV-based azimuthal projection (Phase 4; Phase 1 uses all-sky linear mapping)

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- Phase 2: IMU head pitch -- star field viewport shifts vertically when user looks up/down
- Phase 3: Compass + GPS + sensor fusion -- star field matches real sky at user's location and facing direction
- Phase 4: Live tracking -- smooth real-time updates with deadband filtering as user scans the sky
- Phase 5: Calibration wizard -- phone-to-glasses compass alignment for reliable azimuth
- Phase 6: Planets, Sun, Moon -- solar system objects at correct positions with labels
- Phase 7: Constellations + star labels -- line patterns and named star labels
- Phase 8: Interaction modes -- tap to toggle layers, scroll to adjust magnitude, cardinal markers
- Phase 9: Moon phase + auto-highlight -- phase info and nearest-object emphasis
- Phase 10: Object finder + tonight's highlights -- guide arrow, rise/set times, launch summary
