# Feature Landscape

**Domain:** Stargazing / Planetarium app for smart glasses (Even Realities G2)
**Researched:** 2026-06-26
**Confidence:** HIGH (well-established domain with mature competitors; constraints are hardware-driven and well-understood)

## Methodology

Analyzed feature sets from: Stellarium (desktop/mobile), Star Walk 2, Sky Tonight, Night Sky, Sky Guide, SkySafari, SkyView, Sky Map (Google), and Apple Watch astronomy apps. Mapped each feature against G2 hardware constraints (576x288 monochrome green, temple tap/scroll only, ~3-5fps BLE, 100% offline, no camera).

---

## Table Stakes

Features users expect from any stargazing app. Missing = product feels broken or pointless.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Real-time star field matching look direction | Core value prop of every stargazing app (Stellarium, Sky Map, Star Walk all do this) | High | Requires sensor fusion (G2 IMU pitch + phone compass heading), coordinate transforms, canvas rendering. The single hardest feature. |
| Planet positions (Mercury through Saturn) | Every app shows naked-eye planets; users specifically want to know "what is that bright thing?" | Low | `astronomy-engine` computes alt/az directly via `Horizon()`. Only 5-7 bodies to compute. |
| Sun and Moon position | Users need to know where the Moon is and when sunset/sunrise occurs | Low | Same `Horizon()` call. Moon is the most-asked-about object. |
| Bright star labels | Users want to identify what they see. Naming Sirius, Vega, Polaris, etc. is fundamental | Low | ~20-30 named stars from Hipparcos catalog. TextContainer overlays or canvas text. |
| Constellation line patterns | Visual constellation outlines are the defining feature of planetarium apps (every competitor has them) | Medium | Pre-defined star-pair line segments. Render as line draws on canvas. ~88 constellations but only ~15-20 visible at once. |
| Constellation names | Labels for the constellation patterns currently visible | Low | TextContainer or canvas text placed at constellation centroid positions. |
| Magnitude-proportional star sizing | Stars should appear brighter/larger by magnitude. Every app does this; flat dots look wrong | Low | Map magnitude to dot radius (e.g., mag 0 = 4px, mag 4 = 1px). Standard technique. |
| GPS-based location | Position determines which sky the user sees. Every app uses device GPS | Low | `bridge.location()` one-shot. Already in Even Hub SDK. |
| Smooth head tracking | Movement of the sky display must follow head movement without jarring jumps | High | Deadband filtering, interpolation. Critical for "AR-like" feel even though it isn't true AR. |

## Differentiators

Features that would set this apart from phone apps. Not expected by default, but valuable on smart glasses.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Hands-free, heads-up identification | The killer feature of glasses vs phone: look at the sky naturally without holding a device up. No other consumer product does this for stargazing except Unistellar ENVISION binoculars (~$999). | N/A (inherent) | This is the platform advantage, not a feature to build -- it comes free from being on smart glasses. |
| "What am I looking at?" auto-highlight | When the user looks at a region, automatically highlight and label the brightest object in the FOV center. No tap needed -- just look and learn. | Medium | Compute which bright object is nearest FOV center, display info. Unlike phone apps which require tap-to-identify. |
| Object finder / guide arrow | Search for an object (e.g., "Mars"), see a directional arrow guiding you to look in the right direction. Sky Guide and Star Walk have this on phones; on glasses it becomes a genuine heads-up navigation experience. | Medium | Compute target alt/az, compare to current look direction, render arrow pointing toward target. Temple tap to select next target from a short list. |
| Layer toggle via temple tap | Cycle through display modes: stars only, constellations, planets only, labels on/off. Clean interaction model that works with the limited input (tap = next mode, scroll = brightness). | Low | State machine with 3-4 modes. Tap cycles modes, scroll adjusts magnitude limit or label density. |
| Moon phase display | Show current moon phase as a simple icon or text ("Waxing Gibbous 86%"). Every phone app has this, but on glasses it's a quick glance piece of ambient info. | Low | `astronomy-engine` `MoonPhase()` computes phase angle. Map to phase name + simple graphic. |
| Rise/set times for key objects | "Mars rises at 10:23 PM" -- useful planning info shown as text when an object is selected | Low | `astronomy-engine` `SearchRiseSet()` for planets, Sun, Moon. Display as text overlay. |
| Compass/cardinal direction markers | Show N/S/E/W markers at edges of the display as orientation reference | Low | Derived from current azimuth. Render as edge text. Helps user orient in the sky. |
| Calibration wizard | Interactive flow to align phone-in-pocket compass with head direction. Critical for accuracy and first-run experience. Differentiator because no other app has this specific phone+glasses calibration problem. | Medium | Step-by-step instructions rendered on glasses: "Face North", "Confirm with tap". Store offset. |
| Tonight's highlights | On app launch, show 2-3 notable things visible tonight: "Jupiter is bright in the SW", "Perseid meteors peak tonight" | Medium | Pre-compute visible planets above horizon, sort by brightness. Meteor shower data would need a bundled calendar (small JSON). |
| Magnitude limit adjustment via scroll | Scroll up/down to show more or fewer stars. Useful in light-polluted areas (show only bright stars) vs dark sites (show more) | Low | Scroll events adjust magnitude cutoff. Re-render star field with filtered catalog. |

## Anti-Features

Features to deliberately NOT build on the G2. Building these would waste effort, degrade the experience, or violate platform constraints.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Deep sky objects (nebulae, galaxies, clusters) | G2's monochrome 576x288 display cannot render faint fuzzy patches meaningfully. DSOs are invisible to naked eye in most conditions. Adds catalog bloat (~110K objects in Messier+NGC) for zero user value. | Stick to mag <= 4.0 stars (~500), planets, Sun, Moon. If a user asks "what's that faint smudge," it's beyond the display's purpose. |
| Camera AR overlay | G2 has no outward-facing camera. Phone camera passthrough is technically possible but defeats the purpose (user would need to hold phone up). | The glasses display IS the overlay. Sensor-fused positioning replaces camera-based AR. |
| Time travel / date picker | "Show sky on Dec 25, 2025" adds significant UI complexity with only scroll+tap input. Complex date/time selection is miserable without a keyboard or touch screen. | Show only the current sky. Defer to v2 if users request it, and even then consider "fast forward/rewind" via scroll rather than a date picker. |
| Satellite / ISS tracking | Requires live TLE (Two-Line Element) data from the internet. TLE data goes stale within days. Breaks the 100% offline model. | Omit entirely. Users who want ISS passes already use dedicated apps (ISS Detector, Heavens-Above). |
| Detailed object information pages | Phone apps show paragraphs of text, photos, Wikipedia links for each object. The 576x288 display cannot render readable paragraphs. 8 TextContainers max. | Show only: object name, type, magnitude, rise/set time. 2-3 lines max. Keep it glanceable. |
| Astrophotography features | G2 has no camera. Phone camera integration is out of scope. | Omit entirely. This is an identification tool, not a photography tool. |
| Social features (sharing, community) | No network access. No screen capture API on Even Hub. No value for solo stargazing. | Omit entirely. |
| Zoom / pinch-to-zoom | No touch screen on glasses. Scroll could theoretically zoom, but at 27.5 degrees FOV and 576px width, zooming in shows fewer objects and zooming out cannot show more FOV than the physical display allows. | Fixed FOV matching the display's 27.5 degree view. Scroll is better used for magnitude limit or mode cycling. |
| 3D orbit mode / solar system explorer | Phone apps like SkySafari have 3D orbit visualization. Impossible to render meaningfully on a monochrome 576x288 display with no touch interaction for 3D rotation. | Flat 2D sky projection only. If users want solar system exploration, they should use their phone. |
| AI assistant / chatbot | Night Sky has "Aura" AI assistant. Requires network access, complex UI, voice input (not available on G2 v1). | Omit entirely. The app should be self-explanatory through its visual interface. |
| Constellation artwork / mythology stories | Beautiful on a phone's color Retina display. Unrenderable on 576x288 monochrome. Text stories require paragraph rendering the display can't handle. | Show constellation lines and names only. The beauty is in the real sky above, not the display. |
| Light pollution map / Bortle scale | Requires map tiles (network or large offline data), complex map UI. Useful on phone, not on a heads-up display. | Omit. Users can check a phone app for sky quality assessment before going out. |
| Search / text input | G2 has no keyboard, no voice input for v1. A search UI with temple tap would be extremely tedious (scrolling through alphabet). | Instead: offer a short curated list of findable objects (planets, bright stars, constellations). Scroll through the list, tap to select. ~50 items max. |

## Feature Dependencies

```
GPS Location ──────────────────────────────┐
                                           v
Phone Compass (DeviceOrientation) ──> Sensor Fusion ──> Sky Viewport Projection
                                           ^
G2 IMU (accelerometer pitch) ─────────────┘
                                                              │
                                                              v
Star Catalog (Hipparcos) ──────────────> Star Field Rendering ──> Canvas-to-PNG ──> ImageContainer
                                              ^        │
astronomy-engine (planet positions) ──────────┘        │
                                                       v
                                              Label Rendering ──> TextContainers (2-4)
                                                       ^
Constellation Line Data ──────────────────────────────┘

Layer Toggle (tap) ──> Controls which layers render (stars / constellations / labels / planets)

Object Finder ──> Requires: sensor fusion + astronomy-engine + tap/scroll list navigation

Rise/Set Times ──> Requires: astronomy-engine SearchRiseSet() + GPS location

Moon Phase ──> Requires: astronomy-engine MoonPhase() (standalone, no sensor dependency)

Calibration Wizard ──> Requires: sensor fusion framework exists first

Tonight's Highlights ──> Requires: astronomy-engine + GPS + moon phase + planet visibility
```

### Dependency Chain (Build Order)

1. **GPS + Sensor Fusion** -- everything else depends on knowing where the user is and where they're looking
2. **Star catalog loading + astronomy-engine integration** -- need position data before rendering
3. **Star field rendering pipeline** (canvas -> PNG -> ImageContainer) -- core visual output
4. **Constellation lines + planet dots** -- layers on top of star field
5. **Label rendering** (TextContainers) -- names for what's displayed
6. **Layer toggle** (tap interaction) -- control over what's shown
7. **Object finder** -- requires all above plus directional computation
8. **Rise/set times, moon phase, tonight's highlights** -- informational features that layer on top

## MVP Recommendation

### Must Ship (Phase 1)

1. **Real-time star field** -- dots sized by magnitude, matching user's look direction
2. **Planet positions** -- Mercury through Saturn as labeled dots
3. **Sun and Moon** -- positioned and labeled
4. **Bright star labels** -- top 20-30 named stars
5. **Constellation lines** -- the iconic line patterns
6. **Constellation names** -- labels at pattern centroids
7. **Sensor fusion** -- G2 IMU pitch + phone compass heading
8. **GPS location** -- one-shot position for sky computation
9. **Head tracking with deadband** -- smooth, non-jittery viewport updates

This delivers the core value: "look up and see what's there, labeled."

### Should Ship (Phase 2)

10. **Layer toggle via temple tap** -- cycle stars / constellations / planets / all
11. **Magnitude limit via scroll** -- adjust star density for sky conditions
12. **Calibration wizard** -- guided phone-to-glasses compass alignment
13. **Compass/cardinal markers** -- N/S/E/W at display edges
14. **Moon phase indicator** -- current phase text

### Nice to Have (Phase 3)

15. **Object finder with guide arrow** -- select target, follow arrow
16. **Rise/set times** -- for selected objects
17. **Tonight's highlights** -- launch screen with notable visible objects
18. **"What am I looking at?" auto-highlight** -- nearest bright object to FOV center gets extra emphasis

### Defer Indefinitely

- Deep sky objects, satellite tracking, time travel, camera AR, astrophotography, AI assistant, social features, 3D orbit mode, light pollution maps, search/text input

## Competitive Positioning

| Capability | Phone Apps (Stellarium, Star Walk, etc.) | Unistellar ENVISION ($999) | Stargazer on G2 |
|---|---|---|---|
| Hands-free viewing | No (must hold phone up) | Yes (binoculars) | Yes (glasses) |
| Naked-eye sky identification | Yes (full catalog) | Yes (1000+ targets) | Yes (~500 stars, planets, constellations) |
| Display quality | Color, high-res, large | Color AR overlay in eyepiece | Monochrome green, 576x288 |
| Deep sky objects | Yes (thousands) | Yes (augmented view) | No (display limitation) |
| Price point | Free-$30 | $999 | G2 glasses cost + free app |
| Portability | Pocket (but must hold up) | Handheld binoculars | Worn on face, no hands |
| Offline capability | Most support offline | Yes | Yes (100% offline) |
| Learning curve | Low | Medium | Low (look up, see labels) |

The G2 app's unique position: **the most effortless stargazing identification experience**. You don't hold anything up, you don't look through anything -- you just look at the sky and see labels. The trade-off is display fidelity, which is acceptable because the real sky is the visual, and the display is just annotation.

## Sources

- [Stellarium](https://stellarium.org/) -- open source planetarium, feature reference
- [Star Walk 2](https://vitotechnology.com/apps/star-walk-2) -- consumer stargazing app features
- [Sky Tonight](https://vitotechnology.com/apps/sky-tonight) -- "what to see tonight" feature model
- [Night Sky](https://icandiapps.com/night-sky-4/) -- Apple ecosystem features, Watch integration
- [Sky Guide](https://apps.apple.com/us/app/sky-guide/id576588894) -- guide arrow, tap interaction model
- [SkySafari](https://skysafariastronomy.com/) -- pro features, magnitude filter, layer controls
- [SkyView Lite](https://apps.apple.com/us/app/skyview-lite/id413936865) -- night mode, magnitude adjustment
- [Sky Map (Google)](https://play.google.com/store/apps/details?id=com.google.android.stardroid) -- minimal feature set reference
- [astronomy-engine](https://github.com/cosinekitty/astronomy) -- technical capability verification for Horizon, SearchRiseSet, MoonPhase APIs
- [Unistellar ENVISION](https://www.unistellar.com/envision/) -- smart optics competitor reference
- [Space.com best stargazing apps 2026](https://www.space.com/best-stargazing-apps) -- competitive landscape
- [Apple Watch astronomy apps](https://www.wareable.com/smartwatches/best-stargazing-apps-apple-watch-android-wear-285) -- small-screen wearable feature precedent
