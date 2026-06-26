# Architecture Patterns

**Domain:** Real-time stargazing overlay for Even Realities G2 smart glasses
**Researched:** 2026-06-26

## Recommended Architecture

A single-page web app running in Even Hub's phone WebView, structured as five cooperating subsystems with a unidirectional data flow: Sensors feed Orientation, Orientation feeds the Sky Engine, Sky Engine feeds the Renderer, and the Renderer pushes frames to the G2 display via BLE.

```
+------------------------------------------------------------------+
|  Phone WebView (Even Hub Plugin)                                  |
|                                                                   |
|  +-----------+   +-------------+   +-----------+   +----------+  |
|  |  Sensor   |-->| Orientation |-->|    Sky     |-->| Renderer |  |
|  |  Manager  |   |   Fuser     |   |   Engine   |   | Pipeline |  |
|  +-----------+   +-------------+   +-----------+   +----------+  |
|   IMU (BLE)        pitch/az/roll    alt/az per      canvas->PNG   |
|   Compass (phone)  deadband filter  visible object  tile->push    |
|   GPS (phone)                                                     |
|                                                                   |
|  +-------------+   +----------+                                   |
|  |    Input     |   |   App    |                                  |
|  |   Handler    |-->|  State   |<-- (drives mode/layer changes)   |
|  +-------------+   +----------+                                   |
|   tap/scroll                                                      |
+------------------------------------------------------------------+
           |  BLE (updateImageRawData x4, textContainerUpgrade)
           v
+------------------------------------------------------------------+
|  G2 Glasses                                                       |
|  576x288 monochrome green display                                 |
|  4 ImageContainers (2x2 tile grid) + text overlays                |
+------------------------------------------------------------------+
```

### Component Boundaries

| Component | Responsibility | Communicates With | Data Format |
|-----------|---------------|-------------------|-------------|
| **SensorManager** | Starts/stops IMU, listens to DeviceOrientationEvent, acquires GPS | OrientationFuser | Raw {x,y,z} accel, {alpha,beta,gamma} orientation, {lat,lon} location |
| **OrientationFuser** | Computes pitch from IMU gravity vector, azimuth from phone compass, applies deadband filter, emits stable look direction | SkyEngine | {altitude, azimuth, roll} in degrees |
| **SkyEngine** | Pre-computes alt/az for all catalog objects, projects visible objects into viewport pixel coordinates | RendererPipeline | Array of {x, y, size, label, type} for visible objects + constellation line segments |
| **RendererPipeline** | Draws star field on offscreen canvas, slices into 4 tiles, converts to PNG, pushes via BLE sequentially | G2 Display (via SDK) | PNG binary data per tile |
| **InputHandler** | Listens to CLICK, DOUBLE_CLICK, SCROLL events from hidden text container | AppState | Event type enum |
| **AppState** | Manages display mode (stars-only, labels, constellations), calibration state, brightness level | All components read from it | Reactive state object |
| **StarCatalog** | Static data: Hipparcos stars, constellation lines, planet names | SkyEngine reads at init | JSON arrays |

### Data Flow

**Initialization sequence:**
1. App loads, imports star catalog JSON and constellation line data (bundled, offline)
2. Requests GPS via `bridge.location()` -- creates Observer for astronomy-engine
3. Calls `createStartUpPageContainer` with 4 ImageContainer placeholders (2x2 grid) + 1 hidden TextContainer for event capture + up to 3 visible TextContainers for labels
4. Starts IMU via `bridge.imuControl(true, 100ms)`
5. Requests DeviceOrientationEvent permission (iOS requires user gesture)
6. Enters main render loop

**Main render loop (continuous):**
```
Every 100ms (IMU tick):
  1. SensorManager receives IMU data {x,y,z} and latest compass {alpha}
  2. OrientationFuser computes:
     - pitch = atan2(z, sqrt(x^2 + y^2)) --> altitude in degrees
     - azimuth = phone compass heading (webkitCompassHeading on iOS, abs(alpha-360) on Android)
     - roll = atan2(y, x) --> optional head tilt correction
  3. Deadband filter: if |delta_pitch| < 0.5 deg AND |delta_azimuth| < 0.5 deg --> skip re-render
  4. If movement exceeds deadband:
     a. Re-project pre-computed alt/az positions into viewport pixel coords
     b. Renderer draws to offscreen canvas
     c. Canvas sliced into 4 tiles (288x144 each)
     d. Each tile exported as PNG blob
     e. Tiles pushed sequentially via updateImageRawData (4 calls, queued)

Every 1 second (sky update):
  1. SkyEngine recomputes alt/az for all planets + Sun + Moon using astronomy-engine Horizon()
  2. Stars use fixed RA/Dec (no recomputation needed -- sidereal motion is negligible within a session)
  3. Actually: compute sidereal time offset once per minute, apply rotation to all star positions
  4. Update label TextContainers for brightest visible objects
```

## Critical Display Constraint: The Tiling Problem

**The single most important architectural decision.** The G2 SDK limits ImageContainers to a maximum of 288x144 pixels each (confirmed by community documentation). The full display is 576x288 pixels. A single ImageContainer cannot fill the screen.

**Solution: 2x2 tile grid using all 4 allowed ImageContainers.**

```
+---------------------------+---------------------------+
|  ImageContainer 0         |  ImageContainer 1         |
|  288x144 px               |  288x144 px               |
|  pos: (0, 0)              |  pos: (288, 0)            |
+---------------------------+---------------------------+
|  ImageContainer 2         |  ImageContainer 3         |
|  288x144 px               |  288x144 px               |
|  pos: (0, 144)            |  pos: (288, 144)          |
+---------------------------+---------------------------+
```

**Rendering pipeline for tiling:**
1. Draw full star field on a single offscreen 576x288 canvas
2. Use `ctx.getImageData()` to extract 4 quadrants (288x144 each)
3. Write each quadrant to a temporary canvas
4. Export each as PNG via `canvas.toBlob()` or `canvas.toDataURL()`
5. Push tiles sequentially (SDK prohibits concurrent image sends)

**Performance implication:** 4 sequential BLE image pushes per frame. At ~50-100ms per push, that is 200-400ms per full frame update, yielding 2.5-5 fps. This is acceptable for stargazing (the sky moves slowly) but requires aggressive deadband filtering to avoid unnecessary updates.

**Alternative approach considered and rejected:** Using unicode block characters in a TextContainer (like the Pong/Snake games do). This cannot render arbitrary dot positions, variable-sized stars, or smooth constellation lines. Image-based rendering is the only viable path for a star chart.

## Patterns to Follow

### Pattern 1: Two-Speed Update Loop

**What:** Decouple sensor polling (fast) from sky computation (slow) and display push (slowest).

**When:** Always -- this is the core architecture.

**Rationale:** Star positions change imperceptibly over seconds. Sensor data arrives every 100ms. BLE image push takes 200-400ms. Running everything at the same rate wastes computation or starves the display.

```
Tier 1 -- Sensor sampling:     100ms  (IMU callbacks)
Tier 2 -- Viewport projection: on-demand (only when deadband exceeded)
Tier 3 -- Sky recomputation:   1000ms (planet positions via astronomy-engine)
Tier 4 -- Full catalog update: 60s    (sidereal rotation for star RA/Dec)
```

### Pattern 2: Pre-Compute, Then Project

**What:** Separate "where is this object in the sky" (alt/az, computed rarely) from "where is this object on screen" (pixel coords, computed on every head movement).

**When:** Every render cycle.

```typescript
// Tier 3: Compute once per second
const skyObjects = catalog.map(star => ({
  ...star,
  alt: computeAltitude(star.ra, star.dec, observer, time),
  az: computeAzimuth(star.ra, star.dec, observer, time),
}));

// Tier 2: Project on head movement (fast -- just math)
const visible = skyObjects
  .filter(obj => isInFOV(obj.alt, obj.az, lookAlt, lookAz, FOV_H, FOV_V))
  .map(obj => ({
    ...obj,
    px: (obj.az - lookAz) * PX_PER_DEG + SCREEN_W / 2,
    py: (lookAlt - obj.alt) * PX_PER_DEG + SCREEN_H / 2,
  }));
```

### Pattern 3: Deadband Filter for Render Gating

**What:** Only re-render and push frames when the user's look direction has changed by a meaningful amount (e.g., >0.5 degrees). Micro-jitter from the IMU should not trigger BLE pushes.

**Why:** BLE bandwidth is the bottleneck. Every unnecessary frame update wastes 200-400ms of BLE time that could be used for a real update.

```typescript
const DEADBAND_DEG = 0.5;

function shouldRender(newAlt: number, newAz: number): boolean {
  const dAlt = Math.abs(newAlt - lastRenderedAlt);
  const dAz = Math.abs(newAz - lastRenderedAz);
  // Handle azimuth wraparound at 0/360
  const dAzWrapped = Math.min(dAz, 360 - dAz);
  return dAlt > DEADBAND_DEG || dAzWrapped > DEADBAND_DEG;
}
```

### Pattern 4: Sequential BLE Queue

**What:** The SDK prohibits concurrent `updateImageRawData` calls. Wrap all image pushes in a queue that waits for each to complete before sending the next.

```typescript
class BLEQueue {
  private pending: Promise<void> = Promise.resolve();

  push(containerId: number, data: Uint8Array): Promise<void> {
    this.pending = this.pending.then(() =>
      bridge.updateImageRawData(containerId, data)
    );
    return this.pending;
  }

  async pushFrame(tiles: Uint8Array[]): Promise<void> {
    for (let i = 0; i < tiles.length; i++) {
      await this.push(i, tiles[i]);
    }
  }
}
```

### Pattern 5: Stale-Frame Dropping

**What:** If a new head position arrives while a frame is still being pushed to BLE, discard the in-progress frame's remaining tiles and start rendering the new position instead.

**Why:** Pushing an outdated frame wastes BLE bandwidth. The user has already moved past that position.

```typescript
let currentFrameId = 0;

async function pushFrame(tiles: Uint8Array[]): Promise<void> {
  const frameId = ++currentFrameId;
  for (let i = 0; i < tiles.length; i++) {
    if (frameId !== currentFrameId) return; // newer frame superseded this one
    await bleQueue.push(i, tiles[i]);
  }
}
```

### Pattern 6: Hidden TextContainer for Event Capture

**What:** Place a full-screen TextContainer (content: single space) behind the image tiles with `isEventCapture: 1` to receive tap/scroll events. Image containers do not capture events natively.

**Why:** Without this, the app has no way to detect user input. This is the established pattern used by all G2 image-based apps.

## Anti-Patterns to Avoid

### Anti-Pattern 1: Full Page Rebuild on Every Frame

**What:** Calling `rebuildPageContainer` to update the display.

**Why bad:** Causes a visible screen flash/flicker. Destroys and recreates all containers.

**Instead:** Call `createStartUpPageContainer` once at init. Use `updateImageRawData` for image tiles and `textContainerUpgrade` for label text. Never rebuild unless switching major app modes (e.g., calibration screen vs star view).

### Anti-Pattern 2: Computing Star Positions Every Frame

**What:** Running `astronomy-engine.Horizon()` for 500+ stars on every IMU tick.

**Why bad:** At 100ms intervals, that is 5000+ Horizon() calls per second. Unnecessary because stars move imperceptibly over seconds.

**Instead:** Pre-compute all star alt/az once per second. On each IMU tick, only re-project the pre-computed positions into viewport pixel coordinates (simple subtraction and scaling).

### Anti-Pattern 3: Rendering at Full Resolution Unconditionally

**What:** Always drawing and pushing all 4 tiles even when only part of the viewport changed.

**Why bad:** Wastes BLE bandwidth. If the user only tilted slightly, perhaps only 1-2 tiles actually changed.

**Instead:** Track which tiles have dirty regions. Only push tiles whose content actually differs from the last pushed frame. For v1, start simple (always push all 4), but design the interface to support selective tile updates in v2.

### Anti-Pattern 4: Storing Sensor State Globally

**What:** Scattering `lastAlt`, `lastAz`, `lastGPS` across module-level variables.

**Why bad:** Hard to test, hard to reason about timing, race conditions between IMU callbacks and render loop.

**Instead:** Centralize in an AppState object with clear read/write boundaries. Sensor callbacks write; render loop reads a snapshot.

## Component Detail: SkyEngine

The computational core. Handles all astronomy math.

### Data Sources (bundled offline)

| Data | Format | Size | Contents |
|------|--------|------|----------|
| Hipparcos bright stars (mag <= 4.0) | JSON array | ~25KB | ~500 entries: {hip, ra, dec, mag, name?} |
| Constellation lines | JSON array | ~10KB | ~600 line segments: [{hip1, hip2}, ...] per constellation |
| Planet list | Hardcoded enum | 0KB | Mercury, Venus, Mars, Jupiter, Saturn + Sun, Moon |

### Coordinate Pipeline

```
Star Catalog (RA/Dec J2000, fixed)
  --> apply sidereal time rotation (once/minute)
  --> Horizon(time, observer, ra, dec) --> alt/az
  --> FOV filter (is alt/az within lookDir +/- FOV/2?)
  --> viewport projection (alt/az --> pixel x,y)
  --> draw to canvas

Planet (computed by astronomy-engine)
  --> Equator(body, time) --> RA/Dec
  --> Horizon(time, observer, ra, dec) --> alt/az
  --> same pipeline as stars from here
```

### FOV Geometry

```
Display: 576 x 288 pixels
FOV: 27.5 deg horizontal x ~13.75 deg vertical
Scale: ~20.9 px/deg horizontal, ~20.9 px/deg vertical

Viewport center = user's look direction (lookAlt, lookAz)
Object screen position:
  x = (objAz - lookAz) * 20.9 + 288    // centered on 576/2
  y = (lookAlt - objAlt) * 20.9 + 144   // centered on 288/2
  (with azimuth wraparound handling)
```

## Component Detail: OrientationFuser

### Sensor Sources

| Sensor | Source | Data | Rate | Purpose |
|--------|--------|------|------|---------|
| Accelerometer | G2 IMU via `bridge.imuControl()` | x, y, z (gravity + motion) | 100ms | Head pitch (altitude) and roll |
| Compass | Phone DeviceOrientationEvent | alpha (+ beta, gamma) | ~60Hz | Azimuth (compass heading) |
| GPS | Phone `bridge.location()` | lat, lon | One-shot or slow continuous | Observer position for astronomy-engine |

### Pitch from Accelerometer

```typescript
// G2 IMU axes: x=right, y=forward, z=up (when glasses level)
// Pitch angle = how far user is looking up/down
function pitchFromAccel(x: number, y: number, z: number): number {
  // Returns degrees above horizon (positive = looking up)
  return Math.atan2(z, Math.sqrt(x * x + y * y)) * (180 / Math.PI);
}
```

**Calibration note:** The user must calibrate what "level" means. When wearing glasses and looking straight ahead at the horizon, record the baseline pitch. Subtract this offset from subsequent readings.

### Azimuth from Compass

```typescript
function getCompassHeading(event: DeviceOrientationEvent): number {
  // iOS: webkitCompassHeading is degrees from north, clockwise
  if ('webkitCompassHeading' in event) {
    return (event as any).webkitCompassHeading;
  }
  // Android: alpha is degrees from north, counterclockwise
  return (360 - (event.alpha || 0)) % 360;
}
```

**Critical constraint:** The phone is in the user's pocket. Its compass heading approximates the user's body facing direction, which approximates the head facing direction. This works well for slow sky scanning but cannot track fast head turns. The calibration flow must let the user align "phone north" with "glasses north."

### Smoothing and Filtering

Apply exponential moving average to reduce jitter:

```typescript
const ALPHA_SMOOTH = 0.3; // higher = more responsive, lower = smoother
smoothedPitch = ALPHA_SMOOTH * rawPitch + (1 - ALPHA_SMOOTH) * smoothedPitch;
smoothedAzimuth = circularSmooth(ALPHA_SMOOTH, rawAzimuth, smoothedAzimuth);
```

## Component Detail: RendererPipeline

### Canvas Rendering

```typescript
const canvas = new OffscreenCanvas(576, 288);  // or document.createElement('canvas')
const ctx = canvas.getContext('2d');

function renderFrame(visibleObjects: VisibleObject[], constellationLines: Line[]): void {
  // Black background
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 576, 288);

  // Constellation lines (dim green)
  ctx.strokeStyle = '#336633';
  ctx.lineWidth = 1;
  for (const line of constellationLines) {
    ctx.beginPath();
    ctx.moveTo(line.x1, line.y1);
    ctx.lineTo(line.x2, line.y2);
    ctx.stroke();
  }

  // Stars (white/green dots, sized by magnitude)
  for (const obj of visibleObjects) {
    ctx.fillStyle = '#00FF00';
    ctx.beginPath();
    const radius = magnitudeToRadius(obj.mag); // brighter = larger
    ctx.arc(obj.px, obj.py, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
```

### Magnitude to Dot Size Mapping

```
Mag -1.5 (Sirius)  --> 4px radius
Mag  0.0 (Vega)    --> 3px radius
Mag  1.0           --> 2.5px radius
Mag  2.0           --> 2px radius
Mag  3.0           --> 1.5px radius
Mag  4.0           --> 1px radius
```

Formula: `radius = Math.max(1, 4 - (mag + 1.5) * 0.55)`

### Tile Extraction and BLE Push

```typescript
async function pushToGlasses(canvas: OffscreenCanvas): Promise<void> {
  const tileConfigs = [
    { x: 0,   y: 0,   containerId: 0 },  // top-left
    { x: 288, y: 0,   containerId: 1 },  // top-right
    { x: 0,   y: 144, containerId: 2 },  // bottom-left
    { x: 288, y: 144, containerId: 3 },  // bottom-right
  ];

  for (const tile of tileConfigs) {
    const tileCanvas = new OffscreenCanvas(288, 144);
    const tileCtx = tileCanvas.getContext('2d');
    tileCtx.drawImage(canvas, tile.x, tile.y, 288, 144, 0, 0, 288, 144);
    const blob = await tileCanvas.convertToBlob({ type: 'image/png' });
    const buffer = await blob.arrayBuffer();
    await bridge.updateImageRawData(tile.containerId, new Uint8Array(buffer));
  }
}
```

## App State Machine

```
[INIT] --> [REQUESTING_PERMISSIONS]
  GPS acquired? --> [CALIBRATING]
  
[CALIBRATING]
  User looks at horizon + taps --> record pitch offset
  User faces known direction + taps --> record azimuth offset
  Calibration complete --> [STARGAZING]

[STARGAZING]  (main mode)
  tap --> cycle through display layers:
    stars only --> stars + labels --> stars + labels + constellations --> stars only
  double tap --> re-enter [CALIBRATING]
  scroll up --> increase label brightness/count
  scroll down --> decrease label brightness/count

[ERROR]
  GPS denied or unavailable --> show error message via TextContainer
  IMU unavailable --> show error message
```

## Page Container Layout

```
createStartUpPageContainer([
  // Hidden event capture layer (behind everything)
  TextContainer {
    id: 0,
    text: ' ',
    xPosition: 0, yPosition: 0,
    width: 576, height: 288,
    isEventCapture: 1
  },
  
  // Star field tiles (4 ImageContainers in 2x2 grid)
  ImageContainer { id: 1, xPosition: 0,   yPosition: 0,   width: 288, height: 144 },
  ImageContainer { id: 2, xPosition: 288, yPosition: 0,   width: 288, height: 144 },
  ImageContainer { id: 3, xPosition: 0,   yPosition: 144, width: 288, height: 144 },
  ImageContainer { id: 4, xPosition: 288, yPosition: 144, width: 288, height: 144 },
  
  // Label overlays (up to 3 TextContainers for brightest objects)
  // Positioned dynamically near objects via textContainerUpgrade
  TextContainer { id: 5, text: '', xPosition: 0, yPosition: 0 },
  TextContainer { id: 6, text: '', xPosition: 0, yPosition: 0 },
  TextContainer { id: 7, text: '', xPosition: 0, yPosition: 0 },
]);
```

**Note:** TextContainers for labels are positioned at (0,0) initially. Their position cannot be changed after creation without `rebuildPageContainer` (which causes flicker). Therefore, labels should either use fixed positions (e.g., bottom bar showing "Looking: Orion | Sirius 22deg above") or be rendered directly onto the canvas image alongside the star dots.

**Revised approach for labels:** Render all labels (star names, constellation names) directly onto the canvas. This avoids the TextContainer repositioning problem and gives pixel-perfect placement next to the star dots. Use the TextContainers only for a persistent HUD bar (e.g., compass heading, mode indicator).

## Suggested Build Order

Build order is driven by dependency chains and testability at each stage.

### Phase 1: Static Sky Rendering (Foundation)

**Build:** StarCatalog + SkyEngine (alt/az computation) + RendererPipeline (canvas drawing)
**Test:** Hardcode observer location (e.g., user's city) and look direction (e.g., azimuth=180, altitude=45). Render a single frame to canvas. Verify stars appear in correct positions by comparing with Stellarium.
**Dependencies:** None -- pure computation + canvas drawing
**Deliverable:** A static star chart image rendered to canvas, viewable in browser

### Phase 2: Display Push (Glasses Integration)

**Build:** Tile slicing + BLE queue + page container setup + hidden event capture TextContainer
**Test:** Push the static star chart from Phase 1 to actual G2 glasses. Verify all 4 tiles align without gaps or overlaps. Verify event capture works (tap logs to console).
**Dependencies:** Phase 1 (needs a rendered canvas to push)
**Deliverable:** Static star chart visible on G2 glasses

### Phase 3: Sensor Integration (Head Tracking)

**Build:** SensorManager + OrientationFuser + deadband filter
**Test:** IMU data drives pitch, phone compass drives azimuth. Move head and verify pitch/azimuth values are reasonable. Log values to console or render as debug text on glasses.
**Dependencies:** Phase 2 (needs display push to verify visually)
**Deliverable:** Head movement updates the star chart in real-time on glasses

### Phase 4: Calibration Flow

**Build:** Calibration state machine + pitch offset + azimuth offset + GPS acquisition
**Test:** Run through calibration. Verify that after calibration, looking north shows Polaris near the top of the display (from northern hemisphere).
**Dependencies:** Phase 3 (needs sensor data to calibrate)
**Deliverable:** Calibrated, accurate star overlay

### Phase 5: Constellation Lines + Labels

**Build:** Constellation line data integration + line rendering on canvas + star/planet name labels rendered on canvas + HUD bar text
**Test:** Verify constellation patterns are recognizable. Toggle layers with tap.
**Dependencies:** Phase 1 (catalog data), Phase 2 (display), Phase 4 (accuracy)
**Deliverable:** Full-featured stargazing experience

### Phase 6: Polish and Performance

**Build:** Stale-frame dropping + selective tile updates + smoothing tuning + edge cases (polar regions, azimuth wraparound at 0/360, looking straight up)
**Test:** Extended outdoor testing. Verify no crashes, no memory leaks, smooth experience during sustained use.
**Dependencies:** All previous phases
**Deliverable:** Production-ready app for Even Hub submission

## Scalability Considerations

| Concern | Current Design (~500 stars) | If Extended (1000+ stars) | If Extended (deep sky) |
|---------|---------------------------|--------------------------|----------------------|
| Catalog size | ~25KB JSON, loads instantly | ~100KB, still fast | 500KB+, may need lazy loading |
| Computation | 500 Horizon() calls/sec (manageable) | 1000+/sec (may need web worker) | Not applicable (out of scope) |
| Canvas rendering | 500 arcs + 600 lines per frame | May need spatial indexing for FOV culling | N/A |
| BLE bandwidth | 4 tiles at ~50-100ms each | Same (display unchanged) | Same |
| Memory | Minimal | Minimal | N/A |

The architecture handles the current scope comfortably. The main bottleneck is BLE push time, which is hardware-fixed and cannot be improved through software.

## Sources

- [Even G2 SDK Feature Verification (zenn.dev/bigdra)](https://zenn.dev/bigdra/articles/eveng2-sdk-features?locale=en) - ImageContainer limits, IMU data format, rendering constraints
- [Even G2 Notes (github.com/nickustinov)](https://github.com/nickustinov/even-g2-notes) - Display specs, container positioning, image size limits (288x144 max), tiling strategy
- [Even G2 UI Patterns (github.com/nickustinov)](https://github.com/nickustinov/even-g2-notes/blob/main/docs/ui-patterns.md) - Hidden TextContainer for event capture, full-screen image workaround
- [Even Hub Templates (github.com/even-realities)](https://github.com/even-realities/evenhub-templates) - Official starter templates, image template pattern
- [Even Toolkit (github.com/fabioglimb)](https://github.com/fabioglimb/even-toolkit) - Max image 288x144, layout utilities
- [Astronomy Engine JS (github.com/cosinekitty)](https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md) - Horizon(), MakeObserver, coordinate conversions
- [Astronomy Engine npm](https://www.npmjs.com/package/astronomy-engine) - Browser-compatible, pure JS, ~116KB
- [d3-celestial (github.com/ofrohn)](https://github.com/ofrohn/d3-celestial) - Constellation line data format, GeoJSON star catalogs
- [Pong for G2 (github.com/nickustinov)](https://github.com/nickustinov/pong-even-g2) - Unicode rendering approach (rejected for our use case)
- [DeviceOrientationEvent MDN](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent) - Compass heading API
- [DeviceOrientation Quirks](https://gist.github.com/mattdsteele/5615925) - iOS vs Android alpha differences
- [Canvas Optimization MDN](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) - OffscreenCanvas, toBlob performance
- [Accelerometer Tilt Sensing](https://atadiat.com/en/e-towards-understanding-imu-basics-of-accelerometer-and-gyroscope-sensors/) - Pitch from gravity vector math
