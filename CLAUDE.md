<!-- GSD:project-start source:PROJECT.md -->
## Project

**Stargazer**

A stargazing app for Even Realities G2 smart glasses that overlays labeled stars, planets, and constellations onto the user's view of the night sky. When you look up, the 576×288 monochrome green display shows what's actually above you — dots for stars (sized by magnitude), labels for bright objects, and constellation line patterns — all updating in real-time as you move your head. Runs 100% offline with no backend server.

**Core Value:** When the user looks up at the sky, they see correctly-positioned, labeled celestial objects on the glasses display that match their actual view.

### Constraints

- **Display**: 576×288 monochrome green, max 4 image + 8 text containers per page — star field must be a single canvas-to-PNG image
- **Update Rate**: BLE-bound ~3-5 fps — acceptable for slow sky scanning, not for fast head whipping
- **Input**: Only tap and scroll — no keyboard, no pointer, no voice input for v1
- **Offline**: No network calls — all computation and data bundled in the app package
- **Even Hub Review**: App name ≤20 chars, cannot contain "Even", must pass Even Hub app review
- **Permissions**: Only `location` needed (no network, no mic, no camera)
- **Compass Accuracy**: Phone-in-pocket compass heading is approximate — calibration step required, and accuracy degrades if phone is horizontal (lying flat in bag)
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Recommended Stack
### Build Tooling & Platform
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Vite | 6.x (LTS) | Build tool, dev server, bundler | Even Hub templates use Vite. Vite 8 ships Rolldown (Rust bundler) which is faster but only 3 months old and carries risk of edge-case plugin compat issues in WebView. Vite 6 is the stable LTS branch the Even Hub ecosystem was built against. Upgrade to 8 later when the Even Hub simulator and CLI have validated against it. | HIGH |
| TypeScript | ~5.8 | Type safety | TS 6.0 exists but 5.8 is the last widely-tested version with Vite 6. Provides type safety for astronomy math, SDK bridge calls, and sensor data structures without bleeding-edge risk. | HIGH |
| @evenrealities/even_hub_sdk | 0.0.10 | Glasses communication (BLE bridge) | The only SDK for G2 glasses. Provides EvenAppBridge for ImageContainer, TextContainer, IMU control, GPS, and input events. No alternative exists. | HIGH |
| @evenrealities/evenhub-cli | 0.1.13 | Packaging (.ehpk), sideloading, QR dev | Official CLI for `evenhub pack`, `evenhub qr`, device management. Required for packaging and deployment. | HIGH |
| @evenrealities/evenhub-simulator | 0.7.3 | Desktop glasses simulator | Simulates G2 display, input events, and sensor data without physical hardware. Essential for rapid iteration. | HIGH |
| Node.js | 20 LTS or 22+ | Runtime for dev tooling | Even Hub docs specify Node 20 LTS minimum. Use 20 for stability. | HIGH |
### Astronomy & Celestial Data
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| astronomy-engine | 2.1.19 | Celestial position computation | Pure JS, zero dependencies, ~116KB, works in browser. Computes altitude/azimuth for any RA/Dec via `Horizon()`, plus built-in planet/Sun/Moon ephemeris. Accuracy within 1 arcminute. In maintenance mode (last release ~2023) but astronomically stable -- orbital mechanics don't change. 37K weekly npm downloads shows continued community use. No viable alternative at this size/accuracy tradeoff for browser use. | HIGH |
| Hipparcos bright star catalog (custom JSON) | N/A (static data) | Star positions, magnitudes, names | Filter to magnitude <= 4.0 (~500 stars). Source from gmiller123456/hip2000 or celestialprogramming.com Hipparcos data, then trim to needed fields: HIP ID, RA (J2000), Dec (J2000), Vmag, proper name. Bundle as a ~20-30KB JSON file in the app. Do NOT use a full 118K-star catalog -- wastes memory and computation for invisible faint stars on a 576x288 display. | HIGH |
| Stellarium constellationship data (custom JSON) | N/A (static data) | Constellation line segments | Use Stellarium's `constellationship.fab` format: pairs of HIP catalog numbers defining line segments. 88 constellations, ~700 line segments. Convert the Stellarium `.fab` file to JSON at build time. This is the canonical source used by Stellarium, planetarium software, and d3-celestial. Format: `{ "Ori": [[26727, 26311], [26311, 25336], ...], ... }` mapping constellation abbreviation to arrays of HIP ID pairs. ~5-8KB as JSON. | HIGH |
| constellations (npm) | latest | Constellation name metadata | Provides abbreviation, full name, genitive form, English name for all 88 constellations. Tiny package. Use for label text (e.g., HIP pair matches "Ori" -> display "Orion"). | MEDIUM |
### Sensor & Orientation
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| DeviceOrientationEvent (Web API) | Browser built-in | Phone compass heading (azimuth) | The ONLY way to get compass heading in a WebView. Use `webkitCompassHeading` on iOS Safari/WebView (absolute heading in degrees, 0=north). On Android WebView, use `deviceorientationabsolute` event's `alpha` value. Requires HTTPS and user permission via `DeviceOrientationEvent.requestPermission()` on iOS 13+. No npm library needed -- this is a raw browser API. | HIGH |
| G2 IMU via bridge.imuControl() | SDK built-in | Head pitch from accelerometer | Provides x, y, z accelerometer at 100ms/500ms/1000ms. Compute pitch as `atan2(z, sqrt(x*x + y*y))` to get look-up/down angle from gravity vector. No gyroscope or magnetometer available from G2 -- that's why phone provides compass. | HIGH |
| Custom complementary filter (inline code) | N/A | Smooth pitch from noisy IMU | Do NOT use the `ahrs` npm package -- it requires gyroscope + magnetometer data we don't have from the G2 IMU. Instead, write a simple low-pass / complementary filter inline (~15 lines): `filteredPitch = alpha * newPitch + (1 - alpha) * filteredPitch` with alpha ~0.15-0.3. The G2 only provides accelerometer, so a full AHRS (Madgwick/Mahony) filter is unnecessary and would error without gyro input. | HIGH |
| Custom deadband filter (inline code) | N/A | Skip re-renders on micro-movements | Threshold-based: only trigger re-render when heading changes > 1 degree or pitch changes > 0.5 degrees. Prevents BLE thrashing on hand tremor. ~10 lines of code, no library needed. | HIGH |
### Canvas & Rendering
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Canvas 2D API | Browser built-in | Star field rendering | Draw stars as `arc()` calls with magnitude-proportional radii, constellation lines as `lineTo()` paths, all on a 576x288 canvas with black background and white/green foreground. The only rendering approach that works for arbitrary dot/line patterns on G2 (container primitives can't do this). | HIGH |
| canvas.toDataURL('image/png') | Browser built-in | Export canvas to PNG for ImageContainer | Converts canvas to base64 PNG string for pushing to G2 via `ImageContainer`. Use `toDataURL` (not `toBlob`) because the Even Hub SDK's ImageContainer expects a data URL or base64 string, not a Blob. For a 576x288 monochrome image, the base64 overhead is manageable (~50-100KB). | MEDIUM |
| OffscreenCanvas | Browser built-in | Off-main-thread rendering (future optimization) | Available in modern WebViews. Could move star field rendering to a Web Worker for smoother UI. However, for v1, a synchronous on-main-thread canvas is simpler and the 576x288 resolution is small enough that rendering completes in <5ms. Defer OffscreenCanvas to v2 if frame drops occur. | MEDIUM |
### Project Structure
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Vanilla TypeScript (no framework) | N/A | Application code | React/Vue/Svelte are unnecessary overhead for an app with zero DOM UI -- the "UI" is a canvas image pushed over BLE. No routing, no component trees, no reactivity needed. The phone screen shows at most a calibration prompt and start button. A single `main.ts` entry point with modules for astronomy, sensors, and rendering is the right architecture. Even Hub templates demonstrate this pattern. | HIGH |
| CSS (minimal) | N/A | Phone-side calibration UI only | Only needed for the calibration/setup screen shown on the phone. The glasses display is entirely canvas-rendered. Keep it in a single `style.css`. | HIGH |
## Alternatives Considered
| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Build tool | Vite 6.x | Vite 8.x | Vite 8 uses Rolldown (Rust bundler), only 3 months old. Even Hub ecosystem tested against Vite 6. Upgrade path is clean later. |
| Build tool | Vite 6.x | Webpack | Even Hub templates and CLI are built around Vite. Webpack is slower and adds unnecessary config complexity. |
| TypeScript | 5.8 | 6.0 | TS 6 is the last JS-based version before Go rewrite. 5.8 is battle-tested with Vite 6. |
| Astronomy lib | astronomy-engine | Solar System JS (solarSystemJS) | Less accurate, smaller community, no RA/Dec -> alt/az conversion built in. |
| Astronomy lib | astronomy-engine | Stellarium Web (stellarium-web-engine) | Full WASM planetarium engine -- massive overkill (~5MB+). We need position math, not a renderer. |
| Astronomy lib | astronomy-engine | Celestia.js | Abandoned, no npm package. |
| Star catalog | Hipparcos (mag <= 4.0) | Yale Bright Star Catalog | 9096 stars (too many for our use case). Hipparcos has cleaner HIP IDs that cross-reference with constellation line data. |
| Star catalog | Hipparcos (mag <= 4.0) | Tycho-2 | 2.5 million stars. Absurd overkill. |
| Constellation data | Stellarium constellationship.fab -> JSON | d3-celestial constellations.lines.json | d3-celestial uses GeoJSON with lon/lat coordinates (converted from RA/Dec). We need HIP ID pairs to match our star catalog, not pre-converted coordinates. Stellarium's format gives us HIP pairs directly, which we look up in our Hipparcos catalog for positions. Simpler data flow. |
| Constellation data | Stellarium constellationship.fab -> JSON | doinab/constellation-lines | Uses SIMBAD IDs instead of HIP numbers. Would require an extra cross-reference step. Stellarium format is more direct. |
| Sensor fusion | Custom complementary filter | ahrs npm package | ahrs requires gyroscope + magnetometer. G2 IMU only provides accelerometer. The library would error or produce garbage. |
| Sensor fusion | Custom complementary filter | sensor-zoo | Overkill. Designed for full 9-DOF IMU fusion. We have 3-DOF accelerometer from glasses + 1-DOF compass from phone. |
| Rendering | Canvas 2D API | WebGL | WebGL is overkill for drawing ~500 dots and ~700 lines on a 576x288 canvas. Canvas 2D is simpler, faster to develop, and the rendering budget is trivially met. |
| Rendering | Canvas 2D API | SVG | SVG DOM manipulation is slower than canvas for frequent re-renders. Also can't easily export to PNG for ImageContainer. |
| UI framework | Vanilla TS | React | No DOM UI to manage. React's reconciliation, virtual DOM, and bundle size (~40KB min) add overhead with zero benefit. The phone screen is a calibration prompt, not an app. |
| UI framework | Vanilla TS | Preact | Even at ~3KB, still unnecessary abstraction over a canvas-only app. |
## Data Pipeline (Build-time vs Runtime)
### Build-time (pre-process once, bundle as JSON)
| Data | Source | Processing | Output |
|------|--------|------------|--------|
| Star catalog | Hipparcos catalog (gmiller123456/hip2000 or celestialprogramming.com) | Filter to mag <= 4.0, extract HIP, RA, Dec, Vmag, proper name | `stars.json` (~20-30KB, ~500 entries) |
| Constellation lines | Stellarium `constellationship.fab` (skycultures/western/) | Parse pairs, convert to JSON map of abbreviation -> HIP ID pair arrays | `constellations.json` (~5-8KB, 88 entries) |
| Constellation names | `constellations` npm package or manual | Map abbreviation -> English name | Inline in `constellations.json` or separate `names.json` (<2KB) |
### Runtime (compute each frame or each second)
| Computation | Library | Frequency | Notes |
|-------------|---------|-----------|-------|
| Planet/Sun/Moon alt/az | astronomy-engine `Horizon()` | 1/second | 7 bodies x Horizon() call. Cheap. |
| Star alt/az | astronomy-engine `Horizon()` | 1/second | ~500 stars x Horizon() call. Batch once per second. Cache results. |
| Viewport projection | Custom math (inline) | On head movement | Project cached alt/az to 576x288 px using FOV mapping (21 px/degree). Only re-project, don't recompute positions. |
| Canvas render | Canvas 2D API | On meaningful head movement | Clear, draw dots, draw lines, draw labels. Export PNG. Push to glasses. |
| Sensor read | DeviceOrientationEvent + bridge.imuControl() | Continuous (100ms IMU, 60Hz compass) | Filter, deadband, trigger re-render if threshold exceeded. |
## Installation
# Initialize from Even Hub template
# Core dependencies
# Dev dependencies (Even Hub tooling)
# The SDK (@evenrealities/even_hub_sdk) is included via the template
### Key Config Notes
## Version Verification
| Package | Claimed Version | Verification Source | Date Checked |
|---------|----------------|--------------------|-----------  |
| astronomy-engine | 2.1.19 | npm registry, Libraries.io | 2026-06-26 |
| @evenrealities/even_hub_sdk | 0.0.10 | npm registry | 2026-06-26 |
| @evenrealities/evenhub-cli | 0.1.13 | npm registry | 2026-06-26 |
| @evenrealities/evenhub-simulator | 0.7.3 | npm registry | 2026-06-26 |
| Vite | 6.x LTS (latest 6.x) | vite.dev/releases | 2026-06-26 |
| TypeScript | 5.8.3 | typescriptlang.org | 2026-06-26 |
| Vite latest | 8.1.0 | vite.dev (NOT recommended for this project yet) | 2026-06-26 |
## Key Decisions Log
### Why NOT use d3-celestial for constellation data
### Why custom sensor fusion instead of a library
### Why astronomy-engine despite being "unmaintained"
## Sources
- [Even Hub Developer Documentation](https://hub.evenrealities.com/docs/getting-started/overview) - HIGH confidence
- [Even Hub Templates (GitHub)](https://github.com/even-realities/evenhub-templates) - HIGH confidence
- [@evenrealities/even_hub_sdk on npm](https://www.npmjs.com/package/@evenrealities/even_hub_sdk) - HIGH confidence
- [@evenrealities/evenhub-cli on npm](https://www.npmjs.com/package/@evenrealities/evenhub-cli) - HIGH confidence
- [@evenrealities/evenhub-simulator on npm](https://www.npmjs.com/package/@evenrealities/evenhub-simulator) - HIGH confidence
- [astronomy-engine on npm](https://www.npmjs.com/package/astronomy-engine) - HIGH confidence
- [astronomy-engine GitHub (cosinekitty/astronomy)](https://github.com/cosinekitty/astronomy) - HIGH confidence
- [Stellarium Sky Cultures (constellation data)](https://github.com/Stellarium/stellarium-skycultures) - HIGH confidence
- [Constellation Stick Figures (celestialprogramming.com)](https://celestialprogramming.com/snippets/ConstellationStickFigures/constellationStickFigures.html) - HIGH confidence
- [d3-celestial constellation data](https://github.com/ofrohn/d3-celestial/tree/master/data) - HIGH confidence (evaluated, not recommended)
- [doinab/constellation-lines](https://github.com/doinab/constellation-lines) - MEDIUM confidence (evaluated, not recommended)
- [Hipparcos star catalog sources (celestialprogramming.com)](https://www.celestialprogramming.com/starcatalog/starcatalogs.html) - HIGH confidence
- [MDN DeviceOrientationEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent) - HIGH confidence
- [WebKit DeviceOrientation in WebView (bug 221399)](https://bugs.webkit.org/show_bug.cgi?id=221399) - MEDIUM confidence
- [MDN Canvas Optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) - HIGH confidence
- [Vite Releases](https://vite.dev/releases) - HIGH confidence
- [ahrs npm package](https://www.npmjs.com/package/ahrs) - MEDIUM confidence (evaluated, not recommended)
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
