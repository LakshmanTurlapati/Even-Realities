# Roadmap: Stargazer

## Overview

Stargazer delivers a real-time celestial overlay for Even Realities G2 smart glasses in 10 phases. The build order front-loads hardware validation and sensor integration -- the two highest-risk areas -- before layering in celestial objects, constellations, interaction modes, and informational features. Each phase delivers an end-to-end user capability that can be verified on the actual glasses. The dependency chain is strict: rendering pipeline before sensors, sensors before sky computation, sky computation before feature layers.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Canvas Pipeline and Hardware Validation** - Scaffold the Even Hub app, render magnitude-proportional star dots on G2 via canvas-to-PNG tiling, and validate hardware constraints
- [x] **Phase 2: IMU Head Pitch** - Integrate G2 accelerometer to track head pitch so the star field viewport moves vertically when the user looks up or down
- [x] **Phase 3: Compass, GPS, and Sensor Fusion** - Add phone compass heading and GPS positioning to produce a fused look direction that matches the real sky
- [x] **Phase 4: Live Star Field Tracking** - Deliver real-time star field rendering that updates smoothly as the user moves their head, with deadband filtering to prevent jitter
- [x] **Phase 5: Compass Calibration Wizard** - Guide the user through phone-to-glasses compass alignment so azimuth accuracy is reliable
- [x] **Phase 6: Planets, Sun, and Moon** - Compute and render solar system objects (5 planets, Sun, Moon) with correct positions and labels
- [x] **Phase 7: Constellations and Star Labels** - Draw constellation line patterns, label constellation names, and label bright named stars
- [x] **Phase 8: Interaction Modes** - Add temple tap layer toggling, scroll-based magnitude adjustment, and cardinal direction markers
- [x] **Phase 9: Moon Phase and Auto-Highlight** - Show moon phase information and auto-highlight the nearest bright object to the user's gaze center
- [x] **Phase 10: Object Finder and Tonight's Highlights** - Object finder with guide arrow, rise/set times for celestial objects, and a launch-time highlights summary (completed 2026-06-27)

## Phase Details

### Phase 1: Canvas Pipeline and Hardware Validation
**Goal**: User sees a static star field rendered on the G2 glasses with correctly-sized star dots, proving the full rendering pipeline works end-to-end
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: SKY-02
**Success Criteria** (what must be TRUE):
  1. A canvas-rendered star field with magnitude-proportional dot sizes is visible on the G2 display
  2. ImageContainer tile dimensions are empirically verified (288x144 or actual limit documented)
  3. G2 magnetometer accessibility is tested and result documented (available or not via SDK)
  4. GPS fallback with hardcoded lat/lon works for sideloaded development
  5. Canvas-to-PNG pipeline runs without blocking the main thread (toBlob or equivalent)
**Plans:** 2 plans
Plans:
**Wave 1**
- [x] 01-01-PLAN.md -- Scaffold project with dependencies, types, star catalog, and test infrastructure

**Wave 2**
- [x] 01-02-PLAN.md -- Implement full canvas-to-G2 pipeline with hardware probes and visual verification
**UI hint**: yes

### Phase 2: IMU Head Pitch
**Goal**: User can look up and down and the star field viewport shifts vertically to follow their head pitch
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: SENS-01
**Success Criteria** (what must be TRUE):
  1. G2 IMU accelerometer data is received via bridge.imuControl() at the configured interval
  2. Head pitch angle is computed from the accelerometer gravity vector (atan2 formula)
  3. The rendered star field viewport shifts vertically in response to pitch changes with perceptible responsiveness
**Plans:** 1 plan
Plans:
**Wave 1**
- [x] 02-01-PLAN.md -- IMU streaming, pitch computation with filtering, and viewport-driven re-rendering

### Phase 3: Compass, GPS, and Sensor Fusion
**Goal**: User sees a star field positioned to match the actual sky at their real-world location and facing direction
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: SENS-02, SENS-03, SENS-04
**Success Criteria** (what must be TRUE):
  1. Phone DeviceOrientationEvent provides compass heading (with iOS permission request handled via user gesture)
  2. GPS coordinates are acquired via bridge.location() (or hardcoded fallback in dev)
  3. Sensor fusion combines G2 pitch and phone compass into a single look direction (altitude + azimuth)
  4. The rendered star field matches the real sky when the user faces a known direction (e.g., Polaris appears when facing north and looking up)
**Plans:** 1 plan
Plans:
**Wave 1**
- [x] 03-01-PLAN.md -- Compass heading extraction (TDD), iOS permission flow, dual-axis viewport projection with sensor fusion

### Phase 4: Live Star Field Tracking
**Goal**: User experiences smooth, real-time star field updates as they scan across the sky -- the core stargazing experience works
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: SKY-01, SENS-05
**Success Criteria** (what must be TRUE):
  1. The star field updates in real-time as the user moves their head (both pitch and azimuth)
  2. Deadband filtering prevents jittery re-renders during micro-movements (display stays stable when holding still)
  3. The two-speed update loop is working: sky positions recompute at ~1Hz, viewport projection updates on head movement
  4. Fast head sweeps degrade gracefully (stale frames are acceptable, no crashes or freezes)
**Plans:** 1 plan
Plans:
**Wave 1**
- [x] 04-01-PLAN.md -- FOV-based viewport projection (TDD) and 1Hz recomputation loop wiring

### Phase 5: Compass Calibration Wizard
**Goal**: User can calibrate the phone-to-glasses compass offset so that azimuth accuracy is reliable for their carrying position
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: SENS-06
**Success Criteria** (what must be TRUE):
  1. A calibration flow guides the user step-by-step ("face north, tap to confirm" or similar)
  2. The computed compass offset is applied to all subsequent heading readings
  3. Star field azimuth accuracy visibly improves after calibration (Polaris is near north, known bright stars align)
**Plans:** 1 plan
Plans:
**Wave 1**
- [x] 05-01-PLAN.md -- Calibration module (TDD) and phone-screen calibration wizard wired into app flow

### Phase 6: Planets, Sun, and Moon
**Goal**: User sees the five naked-eye planets, Sun, and Moon rendered at their correct sky positions with labels
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: SKY-03, SKY-04
**Success Criteria** (what must be TRUE):
  1. Mercury, Venus, Mars, Jupiter, and Saturn are displayed at correct computed positions using astronomy-engine
  2. Sun and Moon are displayed at correct computed positions
  3. Each solar system object has a visible label (name text rendered on the canvas)
  4. Solar system objects are visually distinct from background stars (different dot size or symbol)
**Plans:** 1 plan
Plans:
**Wave 1**
- [x] 06-01-PLAN.md -- Solar system position computation (TDD) and rendering with labels

### Phase 7: Constellations and Star Labels
**Goal**: User sees constellation line patterns connecting stars, constellation names at pattern centers, and named bright stars labeled
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: SKY-05, SKY-06, SKY-07
**Success Criteria** (what must be TRUE):
  1. Constellation line patterns are drawn between the correct star pairs for all visible constellations
  2. Constellation names appear near the centroid of their line patterns
  3. 20-30 bright named stars (Sirius, Polaris, Vega, Betelgeuse, etc.) display their names as labels
  4. Labels are canvas-rendered (not TextContainers) to avoid flicker and container count limits
**Plans:** 2 plans
Plans:
**Wave 1**
- [x] 07-01-PLAN.md -- Constellation data loading, visible line segment computation, centroid computation, and named star extraction
**Wave 2**
- [x] 07-02-PLAN.md -- Canvas render functions and main loop wiring for constellation lines, constellation names, and star labels
**UI hint**: yes

### Phase 8: Interaction Modes
**Goal**: User can toggle display layers with temple tap, adjust visible star density with scroll, and see cardinal direction markers for orientation
**Mode:** mvp
**Depends on**: Phase 7
**Requirements**: INTR-01, INTR-02, INTR-03
**Success Criteria** (what must be TRUE):
  1. Temple tap cycles through display modes (all / stars only / constellations / planets only)
  2. Scroll up/down adjusts the star magnitude limit (more stars / fewer stars visible)
  3. Cardinal direction markers (N/S/E/W) appear at the appropriate screen edges based on current heading
  4. Current display mode and magnitude limit are visually indicated to the user
**Plans:** 2 plans
Plans:
**Wave 1**
- [x] 08-01-PLAN.md -- Interaction state helpers for mode cycling, magnitude filtering, HUD labels, and cardinal marker projection
**Wave 2**
- [x] 08-02-PLAN.md -- Canvas HUD/cardinal renderers and Even Hub tap/scroll wiring in the live render loop
**UI hint**: yes

### Phase 9: Moon Phase and Auto-Highlight
**Goal**: User sees moon phase information and the nearest bright object to their gaze center is automatically emphasized
**Mode:** mvp
**Depends on**: Phase 6
**Requirements**: INFO-01, INFO-05
**Success Criteria** (what must be TRUE):
  1. Moon phase name and illumination percentage are displayed (e.g., "Waxing Gibbous 86%")
  2. The bright object nearest to the FOV center is automatically emphasized with extra visual weight and its label
  3. Auto-highlight updates as the user pans across the sky (different objects highlight as gaze moves)
**Plans:** 2/2 plans complete
Plans:
**Wave 1**
- [x] 09-01-PLAN.md -- Moon phase and highlight selection pure helpers

**Wave 2**
- [x] 09-02-PLAN.md -- Canvas moon HUD, highlight renderer, and live render-loop wiring
**UI hint**: yes

### Phase 10: Object Finder and Tonight's Highlights
**Goal**: User can select a target object and be guided toward it, view rise/set times, and see notable objects at app launch
**Mode:** mvp
**Depends on**: Phase 8, Phase 9
**Requirements**: INFO-02, INFO-03, INFO-04
**Success Criteria** (what must be TRUE):
  1. User can select a target from a curated list of objects (planets, bright stars, constellations)
  2. A guide arrow points the user toward the selected target when it is outside the current FOV
  3. Rise and set times are displayed for planets, Sun, and Moon
  4. At app launch, 2-3 notable visible objects are shown as "tonight's highlights"
**Plans:** 2/2 plans complete
Plans:
**Wave 1**
- [x] 10-01-PLAN.md -- Finder target, guide arrow, rise/set, and tonight highlight helpers

**Wave 2**
- [x] 10-02-PLAN.md -- Phone selector, guide arrow rendering, rise/set HUD, and launch highlights wiring
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10
Note: Phases 5, 6, and 7 all depend on Phase 4 and could execute in parallel.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Canvas Pipeline and Hardware Validation | 2/2 | Complete | 2026-06-26 |
| 2. IMU Head Pitch | 1/1 | Complete | 2026-06-27 |
| 3. Compass, GPS, and Sensor Fusion | 1/1 | Complete | 2026-06-27 |
| 4. Live Star Field Tracking | 1/1 | Complete | 2026-06-27 |
| 5. Compass Calibration Wizard | 1/1 | Complete | 2026-06-27 |
| 6. Planets, Sun, and Moon | 1/1 | Complete | 2026-06-27 |
| 7. Constellations and Star Labels | 2/2 | Complete | 2026-06-27 |
| 8. Interaction Modes | 2/2 | Complete | 2026-06-27 |
| 9. Moon Phase and Auto-Highlight | 2/2 | Complete | 2026-06-27 |
| 10. Object Finder and Tonight's Highlights | 2/2 | Complete    | 2026-06-27 |
