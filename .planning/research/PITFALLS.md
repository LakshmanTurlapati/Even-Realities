# Domain Pitfalls

**Domain:** Smart glasses stargazing app (Even Realities G2)
**Researched:** 2026-06-26

---

## Critical Pitfalls

Mistakes that cause rewrites, broken core functionality, or app rejection.

---

### Pitfall 1: ImageContainer Size Cap Invalidates Full-Canvas Rendering Strategy

**What goes wrong:** The PROJECT.md assumes rendering a 576x288 canvas and pushing it as a single ImageContainer. The SDK caps ImageContainer at 288x144 pixels (per even-toolkit docs) or possibly 200x100 pixels (per SDK verification notes from bigdra). Either way, a single full-display image push is impossible through the SDK's container API. The entire rendering pipeline concept breaks.

**Why it happens:** The G2 display itself is 576x288, which leads developers to assume they can push images at full display resolution. But the SDK's ImageContainer abstraction imposes a much smaller maximum, and concurrent image sends are not possible (must wait for previous transmission to complete). The raw BLE protocol supports 576x136 1-bit BMP images, but that bypasses the SDK and is undocumented/unsupported.

**Consequences:** If you build the entire rendering pipeline around canvas-to-PNG at 576x288, you discover at integration time that the image simply will not display. You must either: (a) tile 2-4 ImageContainers to cover the display, suffering sequential BLE transfer delays and synchronization issues, or (b) render into a single smaller ImageContainer (288x144 or 200x100) and accept reduced resolution, or (c) explore the raw BLE protocol (risky, undocumented, may break with firmware updates).

**Prevention:**
- In Phase 1, build a proof-of-concept that pushes a test image via ImageContainer and measures the actual maximum accepted dimensions.
- Determine the exact current SDK limit (288x144 vs 200x100) empirically -- SDK versions may have changed this.
- If the limit is 288x144, a single centered image may be sufficient for a star field (covers half the display area but most of the useful FOV).
- If tiling is required (2 images at 288x144 = full 576x288), measure sequential BLE transfer time to determine if the combined latency is tolerable.
- Design the canvas rendering at the actual supported resolution from day one, not 576x288.

**Detection:** Test image push in the first development session. If updateImageRawData silently fails or shows a cropped image, you have hit this limit.

**Phase:** Must be resolved in Phase 1 (foundation/proof-of-concept). This is a gating constraint.

**Confidence:** HIGH -- multiple independent sources confirm sub-display image size limits, though the exact current limit needs empirical verification.

---

### Pitfall 2: Phone-in-Pocket Compass Heading Is Unreliable Past 90-Degree Tilt

**What goes wrong:** DeviceOrientationEvent.alpha provides compass heading, but it requires the phone to be roughly upright (portrait or landscape). When the phone tilts past 90 degrees (e.g., lying flat in a pocket, or upside-down in a bag), the compass heading jumps wildly and may report the opposite direction. Stargazing users pocket their phones in unpredictable orientations.

**Why it happens:** The magnetometer-to-heading calculation depends on knowing which way is "up" to project the magnetic field vector onto the horizontal plane. When the phone is near horizontal, the projection becomes degenerate -- small accelerometer noise produces large heading swings. The phone's orientation relative to the user's body also creates a fixed azimuth offset that varies per pocket (front-left, front-right, back, jacket breast pocket).

**Consequences:** Stars render 30-180 degrees off from their actual positions. The user sees Polaris to the south. Constellations appear in the wrong part of the sky. The entire value proposition ("see what you're looking at") collapses.

**Prevention:**
- The G2 has a geomagnetic sensor (magnetometer) added in the G2 hardware revision. Investigate whether the SDK's imuData exposes compass/heading data from the glasses themselves. If it does, use that instead of the phone -- it is always on the user's head and always roughly level.
- If the G2 magnetometer data is accessible, the phone compass becomes unnecessary and the phone can stay in any orientation.
- If the G2 magnetometer is NOT exposed via SDK, implement a calibration flow: (1) user faces a known direction (e.g., a bright planet or Polaris), (2) app records the offset between phone compass and actual heading, (3) apply correction. Require re-calibration if compass accuracy property drops below threshold.
- Use webkitCompassAccuracy (iOS) to detect when heading data is unreliable and show a warning.
- Add a deadband on heading changes to filter compass jitter.

**Detection:** During testing, place phone in different pocket positions and orientations. If heading jumps by more than 30 degrees when you rotate the phone 90 degrees in your pocket (without moving your body), the compass data is unusable in that orientation.

**Phase:** Phase 1 (sensor integration proof-of-concept). Must determine whether G2 magnetometer data is SDK-accessible before committing to the phone-compass approach.

**Confidence:** HIGH -- well-documented issue in cgeo, compass apps, and DeviceOrientationEvent spec discussions.

---

### Pitfall 3: GPS/Location Permission Fails During Sideloaded Development

**What goes wrong:** navigator.geolocation and bridge.location() only work after the app is uploaded to Even Hub. Sideloaded apps (via QR code during development) receive a "Host app does not grant location to WebView" error. You cannot test location-dependent features during normal development.

**Why it happens:** The Even Hub app (host WebView) must grant geolocation permission to the embedded WebView. This permission is only configured for published/uploaded apps, not sideloaded ones.

**Consequences:** You build the entire astronomy computation pipeline, deploy for testing, and get no GPS data. All star positions default to some fallback location (or crash). You cannot iterate on location-dependent features locally.

**Prevention:**
- Hardcode a test location (lat/lon) with a compile-time flag for sideloaded development. Switch to bridge.location() only for Hub-uploaded builds.
- Implement a location input fallback: if GPS fails, allow manual city/location selection or last-known-location from localStorage.
- Plan for a "Hub upload" testing step early in development to validate GPS flow works end-to-end.
- Store last successful GPS fix in localStorage so the app can function even if GPS is temporarily unavailable.

**Detection:** First attempt to call bridge.location() or navigator.geolocation during sideloaded development will return an error.

**Phase:** Phase 1 (setup). Implement the hardcoded fallback location immediately.

**Confidence:** HIGH -- documented by bigdra in SDK verification notes.

---

### Pitfall 4: DeviceOrientationEvent Requires User Gesture Permission on iOS

**What goes wrong:** Since iOS 13, DeviceOrientationEvent.requestPermission() must be called from a user gesture (tap/click). Without this, the compass heading events never fire. The app starts, sensors appear to work (IMU from glasses), but azimuth is always zero or undefined.

**Why it happens:** Apple added a privacy gate requiring explicit user consent via a gesture-triggered permission prompt. If you try to start listening on page load, the permission request is silently ignored.

**Consequences:** The app renders a star field but it never rotates as the user turns. Or worse, it renders correctly for altitude (G2 IMU) but always shows the same slice of sky regardless of compass direction.

**Prevention:**
- Add a "Start Stargazing" button or use the calibration flow as the permission-granting gesture. Call DeviceOrientationEvent.requestPermission() inside the tap handler.
- Test on actual iOS device early -- this does not manifest in desktop browser testing.
- Show a clear error message if permission is denied, explaining that compass access is required.
- Check whether the app runs in a WebView context that might have different permission behavior from Safari (Even Hub's WebView may pre-grant or require separate handling).

**Detection:** Test on iOS with DeviceOrientationEvent listener. If alpha/beta/gamma are always null, permission was never granted.

**Phase:** Phase 1 (sensor integration). Must be part of the app initialization flow.

**Confidence:** HIGH -- well-documented iOS 13+ requirement.

---

### Pitfall 5: BLE Update Rate Makes Fast Head Movements Show Stale Sky

**What goes wrong:** The rendering pipeline is canvas draw (5-20ms) then PNG encode (10-50ms) then BLE transfer (50-200ms). Total latency: 65-270ms per frame. At 3-5 fps, fast head panning shows a sky view 200-300ms behind reality. The star field visibly lags the user's head movement, creating a disorienting "swimming" effect.

**Why it happens:** BLE bandwidth is the hard bottleneck. Each image must be packetized and sent sequentially. Concurrent image sends are not possible. Larger images (288x144) take longer than smaller ones (50x50 tested at 4fps by bigdra).

**Consequences:** Users feel the display is broken during any head movement faster than a slow scan. Quick looks left/right show the wrong sky for a perceivable duration. This fundamentally undermines the "look at the sky and see labels" experience.

**Prevention:**
- Implement aggressive deadband filtering: only re-render when head movement exceeds a meaningful threshold (e.g., 2-3 degrees). Stars move slowly enough that micro-movements do not require updates.
- Pre-compute all star alt/az positions once per second (they change negligibly in that interval), then only re-project the viewport on head movement.
- Reduce image size to the minimum acceptable resolution. A 144x72 image at 4-bit depth transfers much faster than 288x144.
- Consider predictive rendering: if the head is moving right, pre-render slightly ahead of current heading.
- Accept the constraint and design around it: the app is for "slow scanning" not rapid head-whipping. Communicate this to users through onboarding.
- Use canvas.toBlob() instead of canvas.toDataURL() for async non-blocking PNG encoding.

**Detection:** Time the full pipeline from sensor event to display update confirmation during development. If round-trip exceeds 200ms, head tracking will feel laggy.

**Phase:** Phase 2 (rendering optimization). Initial implementation in Phase 1 should measure actual latency.

**Confidence:** HIGH -- measured 4fps at 50x50px in SDK verification tests.

---

## Moderate Pitfalls

---

### Pitfall 6: Gnomonic Projection Distortion at FOV Edges

**What goes wrong:** Using a simple linear mapping (degrees-to-pixels) for the alt/az-to-screen projection produces visible distortion at the edges of the 27.5-degree FOV. Stars near the edge appear slightly misaligned relative to what the user actually sees. Constellation lines that cross the viewport appear curved or misshapen.

**Why it happens:** The G2 optics project the real world onto the display with a specific projection (likely gnomonic, as most eyepiece optics approximate this). If your software uses a different projection (e.g., equirectangular/linear), the rendered star positions will not match the optical positions. At 27.5 degrees, the error is small (gnomonic vs. linear differs by ~0.5% at 14 degrees from center), but it is perceptible for constellation lines.

**Prevention:**
- Use gnomonic projection for the viewport mapping. For the narrow 27.5-degree FOV, the formula simplifies to: for each star, compute angular offset from viewport center, then x = tan(delta_azimuth) * scale, y = tan(delta_altitude) * scale.
- At this narrow FOV, gnomonic and stereographic projections are nearly identical. Either works. Linear mapping is the trap to avoid.
- Test by rendering known constellation patterns (e.g., Orion's belt) and comparing against a reference app.

**Detection:** Render the Big Dipper or Orion and compare on-screen star spacing against a reference star chart. If the outer stars are visibly displaced, your projection is wrong.

**Phase:** Phase 2 (rendering). Get it right before constellation lines are added.

**Confidence:** MEDIUM -- the error at 27.5 degrees is small but matters for visual accuracy.

---

### Pitfall 7: Magnitude-to-Dot-Size Mapping Looks Wrong Without Logarithmic Scaling

**What goes wrong:** Mapping star magnitude linearly to dot size (e.g., mag 0 = 5px, mag 4 = 1px) produces a star field where all stars look roughly the same brightness. The visual hierarchy is flat. Bright stars like Sirius do not visually "pop."

**Why it happens:** The magnitude scale is already logarithmic (each magnitude step = 2.512x brightness ratio). A linear pixel mapping underrepresents the perceived brightness difference. On a 1-bit monochrome display, you cannot vary brightness at all -- only dot size and possibly dithered halo effects convey "brightness."

**Consequences:** The star field looks like uniform noise. Users cannot distinguish navigation stars from dim background stars. The display feels cluttered and unreadable.

**Prevention:**
- Use an exponential/power-law mapping for dot radius: radius = base_radius * pow(2.512, (limit_magnitude - star_magnitude) / 2.5). Tweak constants empirically.
- On a 1-bit display, limit to 3-4 distinct dot sizes (1px, 2px, 3px, 4px). More is indistinguishable.
- If the display supports 4-bit grayscale through the image pipeline, combine dot size with brightness level for richer hierarchy.
- Test with the actual display -- what looks good on a computer monitor will look different on a tiny monochrome green display viewed at night.

**Detection:** Render the star field and ask: "Can I immediately spot Sirius, Vega, and Arcturus without labels?" If no, the magnitude scaling is wrong.

**Phase:** Phase 2 (star rendering). Requires iterative tuning on actual hardware.

**Confidence:** MEDIUM -- standard star chart rendering knowledge.

---

### Pitfall 8: Astronomical Position Computation Burn on Every Frame

**What goes wrong:** Calling astronomy-engine's Horizon() function for 500 stars on every IMU tick (every 100ms) creates a compute spike that drops the already-low framerate further. Each Horizon() call involves coordinate transformations, precession/nutation corrections, and optional refraction -- nontrivial math per star.

**Why it happens:** Developers treat the render loop as "compute positions then draw" without separating the two concerns. Star positions in alt/az change imperceptibly over seconds (Earth rotates 0.004 degrees per second), but head movement changes the viewport rapidly.

**Consequences:** CPU spikes every 100ms causing jank. Battery drain accelerates. The WebView may throttle JavaScript execution. Total pipeline latency increases, compounding the BLE lag problem.

**Prevention:**
- Separate position computation from viewport projection: compute all star alt/az once every 5-30 seconds (stars barely move). Cache results.
- On head movement, only re-project cached alt/az positions to screen coordinates (trivial math: subtract viewport center, apply gnomonic projection, multiply by scale).
- For planets and Moon (which move faster), recompute every 30-60 seconds. Sun moves ~1 degree in 4 minutes.
- Use a spatial index (simple grid bucketing of alt/az ranges) to skip projection for stars far outside the viewport.
- Profile on an actual iPhone in the Even Hub WebView. Desktop browser performance is misleadingly fast.

**Detection:** Add timing instrumentation around the position computation loop. If it exceeds 20ms for 500 stars, it is too slow for the 100ms IMU interval.

**Phase:** Phase 2 (rendering optimization). Architect the separation in Phase 1.

**Confidence:** HIGH -- standard real-time rendering optimization.

---

### Pitfall 9: Atmospheric Refraction Correction Applied Inconsistently

**What goes wrong:** astronomy-engine's Horizon() function supports optional atmospheric refraction correction, which shifts objects near the horizon upward by 0.5-1 degree. If you enable refraction for planets (via Horizon) but compute star positions from raw RA/Dec without refraction, planets and nearby stars will not align correctly near the horizon.

**Why it happens:** Planets use Horizon() directly (which can include refraction), but stars from the Hipparcos catalog might be projected using a manual RA/Dec-to-AltAz conversion that skips refraction. The inconsistency is subtle and only visible for objects within ~10 degrees of the horizon.

**Consequences:** A planet label appears 0.5 degrees above its "correct" position relative to neighboring stars. Near the horizon, where refraction is strongest, the sky looks slightly wrong but in a hard-to-diagnose way.

**Prevention:**
- Route ALL celestial objects through the same alt/az computation path, with identical refraction settings.
- For stars, use astronomy-engine's Horizon() with RA/Dec inputs rather than a custom transformation. It handles refraction consistently.
- Alternatively, disable refraction entirely for all objects -- at this display's resolution (21 px/degree), 0.5 degrees is about 10 pixels, which is noticeable but arguably acceptable to omit uniformly.
- Pick one approach and apply it everywhere.

**Detection:** Render a known conjunction (planet near a bright star) near the horizon. If they are offset by ~10px when they should be adjacent, refraction handling is inconsistent.

**Phase:** Phase 2 (astronomy computation). Decide on refraction policy early.

**Confidence:** MEDIUM -- requires understanding astronomy-engine's refraction parameter.

---

### Pitfall 10: Gimbal Lock at Zenith (Looking Straight Up)

**What goes wrong:** When the user looks straight up (altitude ~90 degrees), azimuth becomes mathematically degenerate. A tiny change in head position can cause azimuth to jump 180 degrees. The star field flickers wildly or spins when looking near the zenith.

**Why it happens:** At the north/south celestial pole, azimuth is undefined (all directions are "south" when looking straight up from the North Pole). The atan2 formula for pitch from the accelerometer also has a singularity when the glasses are perfectly level (looking at the horizon) and the x-axis aligns with gravity, though this is less likely in practice.

**Consequences:** The user looks up at the most interesting part of the sky (the zenith) and the display goes haywire. This is exactly the orientation most stargazers will use.

**Prevention:**
- When altitude exceeds ~80 degrees, switch to a zenith-centered polar projection mode where azimuth maps to angle-around-center rather than left-right panning.
- Apply an azimuth damping filter near the zenith: increase the deadband threshold for azimuth changes as altitude increases.
- Clamp altitude to a maximum of ~88 degrees and smoothly interpolate through the singularity.
- Test extensively at near-zenith orientations.

**Detection:** Slowly tilt the glasses from 60 degrees altitude to 90 degrees while holding azimuth steady. If the star field rotates or jumps, you have a gimbal lock issue.

**Phase:** Phase 2-3 (rendering refinement). The issue can be deferred from MVP but must be addressed before release.

**Confidence:** HIGH -- fundamental trigonometric singularity, well-known in orientation tracking.

---

## Minor Pitfalls

---

### Pitfall 11: Star Catalog JSON Bloat from Over-Inclusive Magnitude Cutoff

**What goes wrong:** Including stars dimmer than magnitude 4.0-4.5 adds hundreds of objects that are invisible or indistinguishable on the small display, increasing JSON parse time, computation load, and initial load time for no visible benefit.

**Prevention:**
- Start with magnitude <= 4.0 (~500 stars). Only increase if the display feels sparse.
- For the 27.5-degree FOV, typically 5-15 stars will be visible at any time. 500 total is more than enough.
- Lazy-load or spatially index the catalog if expanding to magnitude 5.0+ later.

**Phase:** Phase 1 (data preparation).

**Confidence:** HIGH.

---

### Pitfall 12: Constellation Line Data Mismatched to Star Catalog IDs

**What goes wrong:** Constellation line segment data references star IDs (Hipparcos HIP numbers, Henry Draper HD numbers, or Bayer designations). If your star catalog uses a different ID scheme, the join fails and constellation lines connect to wrong stars or render nothing.

**Prevention:**
- Ensure constellation line data and star catalog use the same identifier (HIP numbers are the standard for Hipparcos-based catalogs).
- Validate by rendering all constellation lines and checking that endpoints visually match named stars.
- Pre-process and bundle constellation data with verified HIP-to-position lookups.

**Phase:** Phase 2 (constellation rendering).

**Confidence:** HIGH -- common integration bug in star chart projects.

---

### Pitfall 13: Even Hub App Review Rejection for Naming or Permission Violations

**What goes wrong:** App name exceeds 20 characters, contains "Even", or requests unnecessary permissions. The app gets rejected at the review gate.

**Prevention:**
- App name: "Stargazer" (9 chars). Do not use "Even" anywhere in the name.
- Request only the `location` permission. No network, mic, or camera.
- Test the complete submission flow before investing in polish.

**Phase:** Phase 3 (submission). But name the project correctly from day one.

**Confidence:** HIGH -- documented in Even Hub guidelines.

---

### Pitfall 14: Night Vision Disruption from Display Brightness

**What goes wrong:** The green monochrome display, while less disruptive than white/blue, still emits enough light to partially compromise dark-adapted night vision. Users complain of seeing afterimages or losing ability to see dim stars with their naked eyes.

**Prevention:**
- Provide a brightness/intensity control via scroll interaction.
- Use the minimum dot intensity that remains readable.
- Consider a "dim" mode that reduces the number of displayed objects and line weight.
- The 4-bit grayscale may help -- render dots at lower intensity levels rather than maximum green.

**Phase:** Phase 3 (polish). Not critical for MVP but important for the stargazing use case.

**Confidence:** MEDIUM -- depends on actual display brightness levels.

---

### Pitfall 15: canvas.toDataURL() Synchronous Blocking on Main Thread

**What goes wrong:** toDataURL() is synchronous and blocks the main thread during PNG encoding. For a 288x144 image, this may take 10-30ms, which combined with all other processing creates jank and missed IMU events.

**Prevention:**
- Use canvas.toBlob() instead, which is asynchronous and non-blocking.
- If the SDK requires a data URL string, convert the Blob to a data URL via FileReader.readAsDataURL() -- still async.
- If the SDK accepts ArrayBuffer/Uint8Array, use canvas.toBlob() then blob.arrayBuffer() -- avoids the 33% base64 size overhead entirely.
- Profile both approaches in the Even Hub WebView.

**Phase:** Phase 1-2 (rendering pipeline).

**Confidence:** HIGH -- well-documented performance difference.

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|---|---|---|
| SDK Integration (Phase 1) | ImageContainer size cap (#1) | Empirical test of max image dimensions on day one |
| SDK Integration (Phase 1) | GPS unavailable in sideloaded dev (#3) | Hardcode fallback lat/lon immediately |
| Sensor Fusion (Phase 1) | Phone compass unreliable in pocket (#2) | Investigate G2 magnetometer SDK access first |
| Sensor Fusion (Phase 1) | iOS DeviceOrientation permission (#4) | User-gesture-triggered permission request |
| Rendering Pipeline (Phase 2) | BLE latency makes fast panning laggy (#5) | Deadband filtering, minimize image size |
| Rendering Pipeline (Phase 2) | Compute burn from per-frame Horizon() (#8) | Separate position compute from viewport projection |
| Star Rendering (Phase 2) | Magnitude scaling looks flat (#7) | Exponential dot-size mapping, test on hardware |
| Sky Projection (Phase 2) | Linear projection distortion (#6) | Use gnomonic projection from the start |
| Sky Projection (Phase 2) | Refraction inconsistency (#9) | Uniform refraction policy for all objects |
| Head Tracking (Phase 2-3) | Gimbal lock at zenith (#10) | Polar projection mode above 80 degrees altitude |
| Submission (Phase 3) | App review rejection (#13) | Name = "Stargazer", location-only permission |

---

## Sources

- [Even G2 SDK Feature Verification (bigdra)](https://zenn.dev/bigdra/articles/eveng2-sdk-features?locale=en) -- image size limits, BLE FPS measurements, GPS permission issue
- [even-toolkit (fabioglimb)](https://github.com/fabioglimb/even-toolkit) -- 288x144 max image size, display architecture
- [Even G2 Hardware Design Blog](https://www.evenrealities.com/blogs/even-insider/how-we-shaped-even-g2-from-the-outside-in) -- geomagnetic sensor confirmation
- [DeviceOrientationEvent MDN](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent) -- iOS permission requirements
- [cgeo compass issue #5889](https://github.com/cgeo/cgeo/issues/5889) -- phone vertical position compass failure
- [W3C DeviceOrientation issue #137](https://github.com/w3c/deviceorientation/issues/137) -- compass heading acquisition challenges
- [MDN Canvas Optimization](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) -- toDataURL vs toBlob
- [html2canvas toDataURL slow issue #1158](https://github.com/niklasvh/html2canvas/issues/1158) -- synchronous blocking evidence
- [Project Pluto Star Chart Projections](https://www.projectpluto.com/project.htm) -- gnomonic vs stereographic for star charts
- [Gnomonic Projection Wikipedia](https://en.wikipedia.org/wiki/Gnomonic_projection) -- projection mathematics
- [NXP Tilt Sensing AN3461](https://www.nxp.com/docs/en/application-note/AN3461.pdf) -- accelerometer gimbal lock documentation
- [astronomy-engine GitHub](https://github.com/cosinekitty/astronomy) -- Horizon function, refraction parameter
- [Stellarium common problems](https://github.com/Stellarium/stellarium/wiki/Common-Problems-for-the-current-version) -- coordinate transformation bugs
- [Even Realities Developer Docs](https://hub.evenrealities.com/docs) -- SDK documentation portal
- [Even Hub Templates](https://github.com/even-realities/evenhub-templates) -- official starter scaffolds
- [iOS DeviceOrientation Permission Guide](https://dev.to/li/how-to-requestpermission-for-devicemotion-and-deviceorientation-events-in-ios-13-46g2) -- requestPermission implementation
- [Apparent Magnitude Wikipedia](https://en.wikipedia.org/wiki/Apparent_magnitude) -- logarithmic magnitude scale
