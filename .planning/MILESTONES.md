# Milestones

## v1.0 Stargazer (Shipped: 2026-06-27)

**Phases completed:** 10 phases, 15 plans, 28 tasks

**Key accomplishments:**

- Star field with magnitude-proportional green dots rendered on G2 display via 2x2 tiled ImageContainers, with astronomy-engine position computation and full hardware probe logging
- Continuous G2 IMU pitch tracking with complementary filter and deadband, driving real-time vertical viewport shifts in the star field display
- Phone compass heading with iOS permission gate, dual-axis viewport projection (heading + pitch), and generalized deadband filter with configurable thresholds
- FOV-based viewport projection with azimuth wrap-around, cosine correction, and 1Hz sky recomputation loop for real-time head-tracked stargazing
- Single-point compass calibration with face-north-tap-confirm flow, localStorage persistence, and offset applied before filter/deadband in heading pipeline
- Solar system position computation via astronomy-engine Equator+Horizon pipeline with symbol-differentiated canvas rendering for 7 bodies
- Western constellation HIP line data with pure helpers for visible line segments, centroids, and named star labels
- Canvas-rendered constellation lines, constellation names, and bright star labels wired into the live tracking loop
- Pure interaction-state helpers for tap display modes, scroll density, HUD labels, and cardinal marker projection
- Tap and scroll interaction modes wired into the G2 canvas render loop with HUD and cardinal marker overlays
- Pure moon phase and nearest-highlight helpers with focused Vitest coverage
- Moon phase HUD and passive nearest-object highlight integrated into the live canvas pipeline
- Pure object finder helpers for target generation, guide arrows, rise/set labels, and tonight highlights
- Object finder, guide arrow, rise/set HUD, and tonight highlights integrated into the live app

---
