# Phase 1: Canvas Pipeline and Hardware Validation - Research

**Researched:** 2026-06-26
**Domain:** Even Hub app scaffolding, Canvas 2D rendering pipeline, G2 display constraints
**Confidence:** HIGH

## Summary

Phase 1 scaffolds the Even Hub app from the minimal template and proves the full canvas-to-G2-display pipeline: canvas drawing, PNG export, ImageContainer push, and visible star field on the G2 glasses. The research uncovered a critical constraint that reshapes the implementation strategy: the SDK's `ImageContainerProperty` enforces a maximum width of 288px and height of 144px, meaning a single ImageContainer CANNOT fill the 576x288 display. A 2x2 tiling grid (4 tiles of 288x144) is required, which exactly fills the 4 image container maximum per page.

The official image template demonstrates the correct pipeline: draw on a Canvas 2D context, export via `canvas.toBlob('image/png')` (async, non-blocking), convert the Blob to `Uint8Array`, and push via `bridge.updateImageRawData()`. The SDK internally decodes the PNG and converts to 4-bit greyscale. The CONTEXT.md decision to use `canvas.toDataURL()` should be revised -- `toBlob()` is the pattern used by Even's own templates and is async (non-blocking), directly satisfying success criterion 5.

The IMU data model (`IMU_Report_Data`) provides only `x`, `y`, `z` accelerometer fields -- no magnetometer data. The magnetometer probe will confirm this is not available through the SDK.

**Primary recommendation:** Scaffold from the image template (not minimal), which already has the canvas-to-PNG pipeline wired. Add 2x2 tile splitting, star data, and magnitude-proportional rendering on top.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Use Even Hub minimal template as starting point
- TypeScript 5.8 for type safety
- Flat module structure: `src/main.ts`, `src/renderer.ts`, `src/stars.ts`, `src/types.ts`
- Canvas resolution: 576x288 pixels, single canvas
- Star dot sizing: `radius = max(1, 3.5 - 0.6 * magnitude)`
- Bundle full Hipparcos mag <= 4.0 catalog (~500 stars), static render with hardcoded observer
- Green dots on black background
- Start with single 576x288 ImageContainer, fall back to 2x1 tiles (288x288) if rejected
- Use canvas.toDataURL('image/png') for PNG export
- Single static push on app start
- GPS fallback: San Francisco (37.7749N, 122.4194W)
- Magnetometer probe: try bridge.imuControl() and inspect response fields
- Observer time: use current system Date

### Claude's Discretion
- Exact star catalog JSON format and field names
- Canvas rendering order (background, dots, debug overlays)
- Error handling strategy for SDK bridge initialization
- Console logging verbosity and format

### Deferred Ideas (OUT OF SCOPE)
None
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SKY-02 | Stars displayed as dots sized proportionally to visual magnitude (brighter = larger) | Star dot formula decided: `radius = max(1, 3.5 - 0.6 * magnitude)`. Hipparcos catalog filtered to mag <= 4.0 provides ~500 stars with Vmag data. astronomy-engine `Horizon()` computes alt/az for viewport projection. Canvas 2D `arc()` draws dots with magnitude-proportional radii. |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Star position computation | Browser / Client (JS) | -- | astronomy-engine runs in-browser; 100% offline, no backend |
| Canvas star field rendering | Browser / Client (Canvas 2D) | -- | Draw dots/lines on 576x288 canvas, export as PNG |
| PNG tiling and display push | Browser / Client (SDK bridge) | BLE transport (opaque) | 4 tiles of 288x144 pushed via bridge.updateImageRawData() over BLE |
| GPS fallback | Browser / Client | Phone native (via SDK bridge) | bridge.getAppLocation() delegates to phone; hardcoded fallback for dev |
| Magnetometer probe | Browser / Client | G2 hardware (via SDK bridge) | bridge.imuControl() returns IMU_Report_Data with x/y/z only |
| Star catalog data | CDN / Static (bundled JSON) | -- | ~20-30KB JSON bundled at build time, no runtime fetch |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @evenrealities/even_hub_sdk | 0.0.11 | G2 glasses communication (BLE bridge) | Only SDK for G2. Provides EvenAppBridge, ImageContainer, IMU, GPS. [VERIFIED: npm registry + official README] |
| astronomy-engine | 2.1.19 | Celestial position computation (alt/az from RA/Dec) | Pure JS, zero deps, ~116KB. `Horizon()` takes RA/Dec directly. [VERIFIED: npm registry + GitHub cosinekitty/astronomy] |
| TypeScript | ~5.8 | Type safety | Per locked decision. Latest 5.8.x. [VERIFIED: npm registry] |
| Vite | 6.x | Build tool and dev server | Per locked decision. Templates ship ^5.4.0 but CLAUDE.md locks 6.x. Use latest 6.4.3. [VERIFIED: npm registry] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @evenrealities/evenhub-cli | 0.1.13 | Packaging (.ehpk) and sideloading (QR) | Build and deploy. [VERIFIED: npm registry] |
| @evenrealities/evenhub-simulator | 0.7.3 | Desktop G2 simulator | Development without hardware. [VERIFIED: npm registry] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Vite 6.x | Vite 5.4.x (template default) | Templates ship ^5.4.0. Vite 6.x is the locked decision. Upgrade path is clean -- no breaking Vite config changes between 5.4 and 6.x for this simple project. |
| canvas.toBlob() | canvas.toDataURL() | toDataURL() is synchronous and blocks main thread. toBlob() is async and the pattern used by Even's own image template. Research recommends toBlob(). |

**Installation:**
```bash
# Scaffold from Even Hub minimal template
npx degit even-realities/evenhub-templates/minimal stargazer
cd stargazer && npm install

# Override Vite to 6.x (template ships ^5.4.0)
npm install vite@^6.4.0 --save-dev

# Core dependencies
npm install astronomy-engine@2.1.19

# SDK is already included via template (@evenrealities/even_hub_sdk ^0.0.10)
# Will resolve to 0.0.11 (latest) automatically
```

**Version verification:**

| Package | Verified Version | Registry Date | Source |
|---------|-----------------|---------------|--------|
| @evenrealities/even_hub_sdk | 0.0.11 | 2026-06-22 | npm registry |
| @evenrealities/evenhub-cli | 0.1.13 | npm registry | npm registry |
| @evenrealities/evenhub-simulator | 0.7.3 | npm registry | npm registry |
| astronomy-engine | 2.1.19 | npm registry | npm registry |
| Vite | 6.4.3 (latest 6.x) | npm registry | npm registry |
| TypeScript | 5.8.3 (latest 5.8.x) | npm registry | npm registry |

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| @evenrealities/even_hub_sdk | npm | ~5 mo (Jan 2026) | Low (niche hardware SDK) | N/A (scoped Even Realities) | N/A (scoped) | Approved -- first-party SDK, required |
| astronomy-engine | npm | ~5 yrs (since v1.0.0) | ~37K/wk | github.com/cosinekitty/astronomy | [OK] (via PyPI check) | Approved |
| @evenrealities/evenhub-cli | npm | ~5 mo | Low (niche) | N/A (scoped Even Realities) | N/A (scoped) | Approved -- first-party tooling |
| @evenrealities/evenhub-simulator | npm | ~5 mo | Low (niche) | N/A (scoped Even Realities) | N/A (scoped) | Approved -- first-party tooling |
| vite | npm | ~5 yrs | Millions/wk | github.com/vitejs/vite | N/A (well-known) | Approved |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*Note: slopcheck was run against PyPI equivalents (where available). The @evenrealities scoped packages are first-party vendor SDKs from the hardware manufacturer and were verified via npm registry and official GitHub templates.*

## Architecture Patterns

### System Architecture Diagram

```
                    Phase 1 Data Flow
                    ==================

[Hipparcos JSON]     [System Date]     [Hardcoded GPS]
  ~500 stars           new Date()      37.77N, 122.42W
      |                    |                  |
      v                    v                  v
+--------------------------------------------------+
|              Star Position Engine                  |
|  astronomy-engine.Horizon(time, observer, ra, dec) |
|  -> altitude, azimuth for each star               |
+--------------------------------------------------+
                       |
                       v
+--------------------------------------------------+
|              Viewport Projection                   |
|  Filter: altitude > 0 (above horizon)             |
|  Project: (az, alt) -> (x, y) on 576x288 canvas  |
|  Size: radius = max(1, 3.5 - 0.6 * magnitude)    |
+--------------------------------------------------+
                       |
                       v
+--------------------------------------------------+
|              Canvas 2D Rendering                   |
|  576x288 canvas, black background                 |
|  Green arc() calls for each visible star          |
+--------------------------------------------------+
                       |
                       v
+--------------------------------------------------+
|              Tile Splitting (2x2)                  |
|  Canvas -> 4 sub-canvases (288x144 each)          |
|  Each: toBlob('image/png') -> Uint8Array          |
+--------------------------------------------------+
           |        |        |        |
           v        v        v        v
    +--------+ +--------+ +--------+ +--------+
    |Tile 0,0| |Tile 1,0| |Tile 0,1| |Tile 1,1|
    | (0,0)  | |(288,0) | |(0,144) | |(288,144)|
    +--------+ +--------+ +--------+ +--------+
           |        |        |        |
           v        v        v        v
+--------------------------------------------------+
|      bridge.updateImageRawData() x 4              |
|      (sequential, one at a time)                  |
+--------------------------------------------------+
                       |
                       v
                  [G2 Display]
              576x288 monochrome green
```

### Recommended Project Structure
```
stargazer/
├── app.json               # Even Hub manifest
├── index.html             # Entry HTML (minimal, phone-side)
├── package.json           # Dependencies
├── tsconfig.json          # TypeScript config
├── vite.config.ts         # Vite config
├── public/                # Static assets (if any)
├── data/                  # Build-time data processing
│   └── prepare-stars.ts   # Script to filter Hipparcos catalog
└── src/
    ├── main.ts            # Entry point: bridge init, startup, event loop
    ├── renderer.ts        # Canvas 2D rendering + tile splitting + PNG export
    ├── stars.ts           # Star catalog loading, position computation
    ├── types.ts           # Shared TypeScript interfaces
    └── data/
        └── stars.json     # Pre-filtered Hipparcos catalog (mag <= 4.0)
```

### Pattern 1: Bridge Initialization and Startup Page
**What:** Initialize the SDK bridge, create startup page with 4 image containers and 1 event-capture text container.
**When to use:** App startup -- must be the first thing that happens.
**Example:**
```typescript
// Source: Even Hub SDK README + image template
import {
  waitForEvenAppBridge,
  TextContainerProperty,
  ImageContainerProperty,
  CreateStartUpPageContainer,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  OsEventTypeList,
} from '@evenrealities/even_hub_sdk'

const bridge = await waitForEvenAppBridge()

// Event-capture text layer (required for input; image containers can't capture events)
const eventLayer = new TextContainerProperty({
  xPosition: 0, yPosition: 0,
  width: 576, height: 288,
  borderWidth: 0, borderColor: 0, paddingLength: 0,
  containerID: 1, containerName: 'eventLayer',
  content: ' ',
  isEventCapture: 1,
})

// 4 image tiles covering full 576x288 display
const TILE_W = 288
const TILE_H = 144
const tiles: ImageContainerProperty[] = []
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 2; col++) {
    tiles.push(new ImageContainerProperty({
      xPosition: col * TILE_W,
      yPosition: row * TILE_H,
      width: TILE_W,
      height: TILE_H,
      containerID: 2 + row * 2 + col, // IDs 2-5
      containerName: `tile-${col}-${row}`,
    }))
  }
}

const result = await bridge.createStartUpPageContainer(
  new CreateStartUpPageContainer({
    containerTotalNum: 5, // 1 text + 4 image
    textObject: [eventLayer],
    imageObject: tiles,
  }),
)
// result === 0 means success
```

### Pattern 2: Canvas to PNG Tile Pipeline
**What:** Render a full 576x288 canvas, split into 4 tiles, export each as PNG bytes, push sequentially.
**When to use:** Every time the star field needs to be displayed/updated.
**Example:**
```typescript
// Source: Even Hub image template renderer.ts pattern
async function canvasToTileBytes(
  canvas: HTMLCanvasElement,
  tileX: number, tileY: number,
  tileW: number, tileH: number
): Promise<Uint8Array> {
  const tileCanvas = document.createElement('canvas')
  tileCanvas.width = tileW
  tileCanvas.height = tileH
  const ctx = tileCanvas.getContext('2d')!
  ctx.drawImage(canvas, tileX, tileY, tileW, tileH, 0, 0, tileW, tileH)

  const blob: Blob = await new Promise((resolve, reject) => {
    tileCanvas.toBlob(
      b => (b ? resolve(b) : reject(new Error('toBlob failed'))),
      'image/png'
    )
  })
  return new Uint8Array(await blob.arrayBuffer())
}

// Push tiles sequentially (SDK requires serial updates)
async function pushStarField(canvas: HTMLCanvasElement): Promise<void> {
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const bytes = await canvasToTileBytes(canvas, col * 288, row * 144, 288, 144)
      const result = await bridge.updateImageRawData(
        new ImageRawDataUpdate({
          containerID: 2 + row * 2 + col,
          containerName: `tile-${col}-${row}`,
          imageData: bytes,
        })
      )
      if (result !== ImageRawDataUpdateResult.success) {
        console.error(`Tile ${col},${row} failed:`, result)
      }
    }
  }
}
```

### Pattern 3: Star Position Computation with astronomy-engine
**What:** Compute horizontal coordinates (altitude/azimuth) for catalog stars.
**When to use:** Once per second (or once for static Phase 1 render).
**Example:**
```typescript
// Source: astronomy-engine type definitions + GitHub README
import { Horizon, Observer, MakeTime } from 'astronomy-engine'

interface CatalogStar {
  hip: number
  ra: number   // right ascension in hours (0-24)
  dec: number  // declination in degrees (-90 to +90)
  vmag: number // visual magnitude
  name?: string
}

function computeStarPositions(
  stars: CatalogStar[],
  observer: Observer,
  time: Date
): Array<{ star: CatalogStar; altitude: number; azimuth: number }> {
  const results = []
  for (const star of stars) {
    const horiz = Horizon(time, observer, star.ra, star.dec, 'normal')
    if (horiz.altitude > 0) { // above horizon
      results.push({
        star,
        altitude: horiz.altitude,
        azimuth: horiz.azimuth,
      })
    }
  }
  return results
}

// Usage
const observer = new Observer(37.7749, -122.4194, 0) // San Francisco
const positions = computeStarPositions(starCatalog, observer, new Date())
```

### Pattern 4: Event Handling (Double-Tap Exit)
**What:** Handle G2 input events, especially the mandatory double-tap exit.
**When to use:** Always -- every Even Hub app must support double-tap exit.
**Example:**
```typescript
// Source: Even Hub minimal template + image template
// Critical: CLICK_EVENT is protobuf enum 0, arrives as `undefined`.
// Always coalesce with ?? null before comparing.
const unsubscribe = bridge.onEvenHubEvent(event => {
  const sysType = event.sysEvent?.eventType ?? null
  const textType = event.textEvent?.eventType ?? null

  // Double-tap exit must fire from ANY event envelope
  if (sysType === OsEventTypeList.DOUBLE_CLICK_EVENT ||
      textType === OsEventTypeList.DOUBLE_CLICK_EVENT) {
    bridge.shutDownPageContainer(1)
    return
  }

  if (sysType === OsEventTypeList.SYSTEM_EXIT_EVENT ||
      sysType === OsEventTypeList.ABNORMAL_EXIT_EVENT) {
    cleanup()
  }
})
```

### Anti-Patterns to Avoid
- **Using canvas.toDataURL() instead of toBlob():** `toDataURL()` is synchronous and blocks the main thread. The official Even Hub image template uses `toBlob()` (async). The SDK accepts `Uint8Array` of encoded PNG bytes, not base64 data URL strings.
- **Assuming a single ImageContainer can fill 576x288:** The SDK enforces width 20-288 and height 20-144. A single full-display ImageContainer will fail with `oversize` or `imageSizeInvalid`.
- **Passing base64 strings to updateImageRawData:** While the `imageData` field accepts `string | number[] | Uint8Array | ArrayBuffer`, the template pattern uses `Uint8Array` from `toBlob()`. Base64 strings add ~33% overhead and are not the recommended path.
- **Not serializing updateImageRawData calls:** The image template explicitly serializes image updates (one in flight at a time). Parallel tile pushes will likely fail or produce corrupt display.
- **Forgetting the event-capture text layer:** Image containers cannot set `isEventCapture`. A hidden text container must be included to receive tap/scroll events.
- **Comparing CLICK_EVENT with strict equality without null coalescing:** Protobuf omits zero-value fields, so `eventType` for CLICK_EVENT (0) arrives as `undefined`. Always use `?? null` before comparison.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Star alt/az computation | Custom spherical trig | astronomy-engine `Horizon()` | Handles precession, nutation, aberration, refraction. Getting this right from scratch is a month of work. |
| G2 display communication | WebSocket/BLE protocol | Even Hub SDK `updateImageRawData()` | Proprietary BLE protocol. SDK is the only interface. |
| PNG encoding | Manual PNG byte construction | Canvas `toBlob('image/png')` | Browser's built-in PNG encoder is optimized and correct. |
| Greyscale conversion | Manual pixel manipulation for G2 | Let SDK handle it | SDK decodes PNG and converts to 4-bit greyscale internally. Only add dithering if output looks muddy. |
| Star catalog | Scraping star data at runtime | Pre-filtered Hipparcos JSON at build time | Static data. Bundle once, load instantly. |

**Key insight:** The G2 display pipeline has a clear separation -- the app provides encoded PNG image bytes, and the SDK handles decode + greyscale + BLE transport. Don't try to optimize the greyscale step unless the SDK's built-in conversion produces visibly poor results.

## Common Pitfalls

### Pitfall 1: ImageContainer Size Limits
**What goes wrong:** Creating a 576x288 ImageContainer fails silently or returns `oversize`/`imageSizeInvalid`.
**Why it happens:** SDK enforces PB-level constraints: width 20-288, height 20-144. This is documented in the SDK type comments but easy to miss.
**How to avoid:** Use 2x2 tile grid from the start. 4 tiles of 288x144 exactly fills the display and uses all 4 available image container slots.
**Warning signs:** `createStartUpPageContainer` returns `StartUpPageCreateResult.oversize` (2) or `StartUpPageCreateResult.invalid` (1).

### Pitfall 2: Synchronous Canvas Export Blocking Main Thread
**What goes wrong:** Using `canvas.toDataURL()` blocks the main thread during PNG encoding, causing jank.
**Why it happens:** `toDataURL()` is synchronous. For a 576x288 canvas, encoding takes ~5-15ms, which is fine for a single frame but accumulates with 4 tiles.
**How to avoid:** Use `canvas.toBlob()` which is asynchronous. This is the pattern used by Even Hub's own image template.
**Warning signs:** Frame timing exceeds budget, UI becomes unresponsive during render.

### Pitfall 3: Protobuf Zero-Value Field Omission
**What goes wrong:** `event.sysEvent.eventType === OsEventTypeList.CLICK_EVENT` never matches.
**Why it happens:** CLICK_EVENT has protobuf enum value 0. Zero-value fields are omitted on the wire, so `eventType` arrives as `undefined`, not `0`.
**How to avoid:** Always coalesce: `event.sysEvent?.eventType ?? null` and compare against `null` for absence.
**Warning signs:** Tap events seem to be "lost" -- double-tap works but single-tap doesn't.

### Pitfall 4: GPS Permissions in Sideloaded Dev
**What goes wrong:** `bridge.getAppLocation()` returns null or throws during sideloaded development.
**Why it happens:** Sideloaded apps may not have location permissions granted through the normal Even Hub flow.
**How to avoid:** Wrap in try/catch with hardcoded fallback. San Francisco (37.7749, -122.4194) is the agreed dev fallback.
**Warning signs:** `getAppLocation` returns null, location is undefined.

### Pitfall 5: Vite Version Mismatch with Template
**What goes wrong:** Template's `^5.4.0` resolves to Vite 5 but CLAUDE.md requires Vite 6.x.
**Why it happens:** Template was authored before Vite 6 was released.
**How to avoid:** Explicitly install `vite@^6.4.0` after scaffolding. The Vite config (`defineConfig`, `server.host`, `build.target`) is compatible across 5.x and 6.x.
**Warning signs:** Version check shows Vite 5.x installed.

### Pitfall 6: SDK Version Drift
**What goes wrong:** Template pins `^0.0.10` but latest is `0.0.11`.
**Why it happens:** Semver caret on `0.0.x` does NOT auto-upgrade (^0.0.10 means exactly 0.0.10).
**How to avoid:** Explicitly update to `^0.0.11` in package.json after scaffolding, or use `npm install @evenrealities/even_hub_sdk@latest`.
**Warning signs:** SDK version is 0.0.10 instead of 0.0.11 after install.

## Code Examples

### Star Catalog JSON Format
```json
// Source: Hipparcos catalog fields from gmiller123456/hip2000
// Pre-filtered to mag <= 4.0, ~500 entries
[
  {
    "hip": 11767,
    "ra": 2.5303,
    "dec": 89.2641,
    "vmag": 2.02,
    "name": "Polaris"
  },
  {
    "hip": 32349,
    "ra": 6.7525,
    "dec": -16.7161,
    "vmag": -1.46,
    "name": "Sirius"
  }
]
```
Fields: `hip` (Hipparcos ID), `ra` (right ascension in hours, 0-24), `dec` (declination in degrees, -90 to +90), `vmag` (visual magnitude), `name` (optional proper name for bright stars).

### Canvas Star Field Rendering
```typescript
// Source: Canvas 2D API (MDN) + project CLAUDE.md star sizing formula
function renderStarField(
  ctx: CanvasRenderingContext2D,
  stars: Array<{ x: number; y: number; vmag: number }>,
  width: number,
  height: number
): void {
  // Black background
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, width, height)

  // Green star dots, sized by magnitude
  ctx.fillStyle = '#00ff00'
  for (const star of stars) {
    const radius = Math.max(1, 3.5 - 0.6 * star.vmag)
    ctx.beginPath()
    ctx.arc(star.x, star.y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
}
```

### Viewport Projection (Alt/Az to Canvas Pixels)
```typescript
// Source: Standard azimuthal projection math [ASSUMED]
// FOV: 27.5 degrees horizontal -> 576px => ~20.95 px/degree
// For Phase 1 static render: project all-sky to full canvas
const CANVAS_W = 576
const CANVAS_H = 288
const DEG_PER_PX_H = 360 / CANVAS_W  // ~0.625 deg/px for all-sky
const DEG_PER_PX_V = 180 / CANVAS_H  // ~0.625 deg/px for all-sky

function projectAllSky(
  azimuth: number,  // 0-360, 0=north, 90=east
  altitude: number  // 0-90 above horizon
): { x: number; y: number } | null {
  if (altitude < 0) return null // below horizon
  const x = (azimuth / 360) * CANVAS_W
  const y = CANVAS_H - (altitude / 90) * CANVAS_H
  return { x, y }
}
```

### app.json Manifest for Stargazer
```json
{
  "package_id": "com.stargazer.app",
  "edition": "202601",
  "name": "Stargazer",
  "version": "0.1.0",
  "min_app_version": "2.0.0",
  "min_sdk_version": "0.0.10",
  "entrypoint": "index.html",
  "permissions": ["location"],
  "supported_languages": ["en"]
}
```
Note: App name must be <= 20 chars and cannot contain "Even". "Stargazer" (9 chars) satisfies both constraints.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| SDK 0.0.10 | SDK 0.0.11 | June 2026 | Minor update; template still pins ^0.0.10. Update to get latest fixes. |
| Vite 5.x (template default) | Vite 6.x (project decision) | 2025 | Vite 6.4.3 is latest stable 6.x. Config compatible with 5.x. |
| toDataURL (CONTEXT.md decision) | toBlob (template pattern) | N/A | toBlob is async (non-blocking), returns Uint8Array directly. Recommended over toDataURL. |
| Stellarium constellationship.fab | Stellarium skycultures index.json | 2024+ | .fab file moved; index.json provides same data as polyline arrays of HIP IDs. Not needed for Phase 1 but noted for Phase 7. |

**Deprecated/outdated:**
- `canvas.toDataURL()` for image pipeline: Still functional but synchronous. The Even Hub image template uses `toBlob()` instead.
- SDK `ImageRawDataUpdateFields` class: Marked as "not currently needed" in SDK types. Use `ImageRawDataUpdate` instead.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Viewport projection uses simple linear all-sky mapping for Phase 1 static render (not the real 27.5-degree FOV projection) | Code Examples - Viewport Projection | Visual distortion at edges; acceptable for Phase 1 proof-of-concept, corrected in Phase 4 |
| A2 | Star catalog RA is in hours (0-24) in the Hipparcos JSON files from gmiller123456/hip2000 | Code Examples - Star Catalog JSON | If RA is in degrees, Horizon() calls will produce wrong positions. Verify when downloading catalog. |
| A3 | The display is 4-bit greyscale (16 shades of green) based on template comments | Architecture Patterns | If it's fewer shades, star dots may not show magnitude differentiation. SDK handles conversion regardless. |
| A4 | canvas.toBlob() is available in the Even Hub WebView runtime | Anti-Patterns | If unavailable, fall back to toDataURL() + base64-to-Uint8Array conversion. Highly likely available in modern WebViews. |

## Open Questions

1. **Does the 2x2 tile grid produce visible seam artifacts?**
   - What we know: Each tile is an independent ImageContainer rendered adjacently. The SDK positions them at exact pixel coordinates.
   - What's unclear: Whether there's a 1px gap, overlap, or anti-aliasing artifact at tile boundaries on the physical G2 display.
   - Recommendation: Test on real hardware. If seams appear, try: (a) overlapping tiles by 1px, (b) ensuring star dots don't straddle tile boundaries, (c) rendering each tile with 1px of context from adjacent tiles.

2. **What is the actual BLE transfer time for 4 PNG tiles?**
   - What we know: BLE bandwidth limits updates to ~3-5 fps. Each tile is a 288x144 PNG (~5-15KB for sparse star dots).
   - What's unclear: Whether 4 sequential updateImageRawData calls complete within a reasonable time for the static Phase 1 push.
   - Recommendation: Measure and log timing. For Phase 1 (single push), even 2-3 seconds total is acceptable.

3. **Does Hipparcos JSON from gmiller123456/hip2000 use hours or degrees for RA?**
   - What we know: The repository description says "J2000 coordinates." Standard catalogs use both conventions.
   - What's unclear: The exact field name and unit in the concise JSON files.
   - Recommendation: Download `hipparcos_4_concise.js` and inspect the first few entries. astronomy-engine `Horizon()` expects RA in hours (0-24).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Build tooling, Vite dev server | Yes | v24.14.1 | -- |
| npm | Package management | Yes | 11.11.0 | -- |
| Even Hub Simulator | Desktop testing without hardware | Yes (installable) | 0.7.3 | Manual testing on real glasses |
| Even Hub CLI | .ehpk packaging, QR sideloading | Yes (installable) | 0.1.13 | -- |
| G2 glasses hardware | Physical display validation | Unknown (user-dependent) | -- | Simulator for development, real glasses for final validation |

**Missing dependencies with no fallback:**
- None -- all development dependencies are available.

**Missing dependencies with fallback:**
- G2 glasses hardware: Use `evenhub-simulator` for development. Real hardware needed only for final tile-seam and display validation.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (standard for Vite projects) [ASSUMED] |
| Config file | none -- see Wave 0 |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SKY-02 | Star dots sized by magnitude | unit | `npx vitest run src/__tests__/renderer.test.ts -t "magnitude"` | No -- Wave 0 |
| SC-1 | Canvas rendered star field visible on G2 | manual-only | Visual inspection on simulator/glasses | N/A |
| SC-2 | ImageContainer tile dimensions verified | unit | `npx vitest run src/__tests__/tiles.test.ts -t "dimensions"` | No -- Wave 0 |
| SC-3 | Magnetometer probe documented | manual-only | Run app, inspect console logs for IMU data fields | N/A |
| SC-4 | GPS fallback works | unit | `npx vitest run src/__tests__/location.test.ts -t "fallback"` | No -- Wave 0 |
| SC-5 | Canvas-to-PNG non-blocking | unit | `npx vitest run src/__tests__/renderer.test.ts -t "toBlob"` | No -- Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `vitest` -- install: `npm install -D vitest`
- [ ] `vitest.config.ts` -- Vite-compatible test config
- [ ] `src/__tests__/renderer.test.ts` -- star sizing formula, tile splitting
- [ ] `src/__tests__/tiles.test.ts` -- tile dimension validation
- [ ] `src/__tests__/location.test.ts` -- GPS fallback logic

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No | N/A -- offline app, no user accounts |
| V3 Session Management | No | N/A -- no sessions |
| V4 Access Control | No | N/A -- single-user device app |
| V5 Input Validation | Yes (minimal) | Validate GPS coordinates are in valid range; validate IMU data is numeric |
| V6 Cryptography | No | N/A -- no secrets, no encryption |

### Known Threat Patterns for Even Hub WebView Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malformed IMU data from bridge | Tampering | Validate x/y/z are finite numbers before computation |
| GPS spoofing | Tampering | Accept as-is -- sky computation tolerates inaccurate GPS within ~50km |
| WebView JS injection | Tampering | Mitigated by Even Hub platform -- app runs in sandboxed WebView |

## Project Constraints (from CLAUDE.md)

- **Display**: 576x288 monochrome green, max 4 image + 8 text containers per page
- **Update Rate**: BLE-bound ~3-5 fps
- **Input**: Only tap and scroll (no keyboard, no pointer, no voice for v1)
- **Offline**: No network calls -- all computation and data bundled
- **Even Hub Review**: App name <= 20 chars, cannot contain "Even"
- **Permissions**: Only `location` needed
- **Commit Rules**: NEVER add "Co-Authored-By" or AI attribution to commit messages

## Sources

### Primary (HIGH confidence)
- [@evenrealities/even_hub_sdk v0.0.11 type definitions](https://www.npmjs.com/package/@evenrealities/even_hub_sdk) -- complete API surface inspected from unpacked npm package. ImageContainerProperty width 20-288, height 20-144 confirmed from PB field comments.
- [Even Hub image template (GitHub)](https://github.com/even-realities/evenhub-templates/tree/main/image) -- canvas.toBlob() pipeline, ImageRawDataUpdate pattern, event handling, full main.ts and renderer.ts inspected.
- [Even Hub minimal template (GitHub)](https://github.com/even-realities/evenhub-templates/tree/main/minimal) -- bridge initialization, TextContainerProperty, event routing, app lifecycle.
- [Even Hub SDK README](https://www.npmjs.com/package/@evenrealities/even_hub_sdk) -- getAppLocation, imuControl, IMU_Report_Data (x/y/z only), full API map.
- [astronomy-engine v2.1.19 type definitions](https://www.npmjs.com/package/astronomy-engine) -- Horizon(date, observer, ra, dec, refraction), Observer class, MakeTime, Body enum, DefineStar (8 star limit).

### Secondary (MEDIUM confidence)
- [Stellarium skycultures western/index.json](https://github.com/Stellarium/stellarium-skycultures) -- 88 constellations, 680 line segments, polyline format with HIP IDs. Verified by direct inspection of cloned repo.
- [gmiller123456/hip2000 (GitHub)](https://github.com/gmiller123456/hip2000) -- Hipparcos catalog in JSON, magnitude-filtered versions available. Structure confirmed via WebFetch.

### Tertiary (LOW confidence)
- Viewport projection math (all-sky linear mapping) -- standard approach but simplified for Phase 1. Will need proper azimuthal projection in Phase 4.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- all packages verified on npm registry, SDK types inspected directly
- Architecture: HIGH -- tiling constraint discovered from SDK source, pipeline pattern from official template
- Pitfalls: HIGH -- protobuf zero-value issue documented in template comments, size limits from SDK type annotations
- Viewport projection: LOW -- simplified all-sky mapping for Phase 1, not the real FOV-based projection

**Research date:** 2026-06-26
**Valid until:** 2026-07-26 (30 days -- stable domain, SDK updates infrequent)
