# Phase 1: Canvas Pipeline and Hardware Validation - Context

**Gathered:** 2026-06-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Scaffold the Even Hub app from the minimal template and prove the full rendering pipeline end-to-end: canvas drawing → PNG export → ImageContainer push → visible star field on G2 glasses display. Validate hardware constraints (ImageContainer max dimensions, magnetometer availability, GPS fallback) and document findings. Delivers requirement SKY-02 (magnitude-proportional star dots).

</domain>

<decisions>
## Implementation Decisions

### Project Scaffolding
- Use Even Hub minimal template as starting point — lightest base, add canvas rendering ourselves
- TypeScript 5.8 for type safety on astronomy math and SDK bridge calls (per tech stack decision)
- Flat module structure: `src/main.ts`, `src/renderer.ts`, `src/stars.ts`, `src/types.ts` — vanilla TS, no framework
- Vite 6.x build tool + evenhub-simulator for desktop testing + evenhub qr for device sideloading

### Star Rendering
- Canvas resolution: 576×288 pixels — full G2 display, single canvas, one ImageContainer
- Star dot sizing: `radius = max(1, 3.5 - 0.6 × magnitude)` — ~3.5px for mag 0 (Sirius) down to 1px for mag 4
- Bundle full Hipparcos mag ≤ 4.0 catalog (~500 stars) from the start — real data, static render with hardcoded observer
- Green dots on black background — matches G2 native monochrome green aesthetic

### Image Pipeline & Container Strategy
- Start with single 576×288 ImageContainer — test if SDK accepts full-display images; fall back to 2×1 tiles (288×288) if rejected
- Use canvas.toDataURL('image/png') for PNG export — synchronous, simple, SDK expects data URL/base64
- Single static push on app start — Phase 1 proves pipeline works, not real-time updates
- ImageContainer anchored at (0,0) covering full display — adjust if SDK rejects dimensions

### Hardware Probes & Dev Fallbacks
- GPS fallback: San Francisco (37.7749°N, 122.4194°W) hardcoded when GPS unavailable during sideloaded dev
- Magnetometer probe: try bridge.imuControl() and inspect response fields for magnetometer data (mx/my/mz), document result
- Observer time: use current system Date — `new Date()` gives the real sky for immediate visual verification
- Build for real device, degrade gracefully in simulator — wrap SDK calls in try/catch, log to console in simulator

### Claude's Discretion
- Exact star catalog JSON format and field names
- Canvas rendering order (background → dots → any debug overlays)
- Error handling strategy for SDK bridge initialization
- Console logging verbosity and format

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- No existing codebase — greenfield project. All code will be new.

### Established Patterns
- Even Hub SDK pattern: `waitForEvenAppBridge()` → `bridge.createStartUpPageContainer()` → container setup → content push
- Even Hub templates demonstrate vanilla TS + Vite pattern with single `main.ts` entry point
- Container lifecycle: create → upgrade/update → shutDownPageContainer(1) on exit

### Integration Points
- Entry point: `src/main.ts` → Vite bundles to `dist/`
- SDK bridge: `@evenrealities/even_hub_sdk` provides `EvenAppBridge`, `ImageContainer`, `TextContainer`
- App manifest: `app.json` with package_id, permissions, entrypoint
- Build output: `evenhub pack app.json dist -o stargazer.ehpk`

</code_context>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches for the scaffolding and pipeline validation.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>
