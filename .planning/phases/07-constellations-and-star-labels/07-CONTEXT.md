# Phase 7: Constellations and Star Labels - Context

**Gathered:** 2026-06-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Draw constellation line patterns connecting stars, label constellation names at pattern centers, and label the ~20-30 brightest named stars. All rendering is canvas-based (not TextContainers) to avoid flicker and container count limits. Delivers requirements SKY-05, SKY-06, SKY-07.

</domain>

<decisions>
## Implementation Decisions

### Constellation Line Data
- Use Stellarium's constellationship.fab format converted to JSON at build time
- Format: { "Ori": [[26727, 26311], [26311, 25336], ...], ... } — HIP ID pairs defining line segments
- 88 constellations, ~700 line segments, ~5-8KB as JSON
- Source from Stellarium skycultures/western/ or celestialprogramming.com
- Bundle as src/data/constellations.json

### Constellation Name Data
- Map abbreviation to English name: { "Ori": "Orion", "UMa": "Ursa Major", ... }
- Use the `constellations` npm package or build a manual mapping (~88 entries)
- Bundle inline or as separate small JSON

### Line Rendering
- Draw lines between star pairs using Canvas 2D lineTo
- Both stars in a pair must be in the current FOV to draw the line (if either is outside viewport, skip that segment)
- Line color: green (same as stars), thin stroke (1px lineWidth)
- Lines drawn UNDER star dots (render lines first, then dots on top)

### Constellation Name Labels
- Compute centroid of each constellation's visible star positions
- Render name at centroid using ctx.fillText, ~9px font
- Only label constellations that have at least 2 visible line segments (avoid labeling barely-visible constellations)

### Bright Star Labels (SKY-05)
- The star catalog already has `name` field for named stars (Sirius, Polaris, Vega, etc.)
- ~20-30 stars have names in the Hipparcos catalog subset
- Render star name as canvas fillText next to the star dot (similar to planet label positioning)
- Label offset: 8px right, 2px up from the dot center

### Architecture
- Add src/data/constellations.json — build-time constellation line data
- Add src/constellations.ts module — load constellation data, compute visible segments, compute centroids
- Modify src/renderer.ts — add renderConstellationLines, renderConstellationLabels, renderStarLabels
- Modify src/main.ts — load constellation data, compute visible segments at 1Hz, render in triggerRender

### Claude's Discretion
- Whether to create the constellations.json by hand or write a build script to convert .fab format
- Exact font size and style for constellation and star labels
- Label collision avoidance strategy (or accept overlaps for Phase 7)
- Whether to show all 88 constellation names or only the most prominent ~20

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- src/data/stars.json — 515-star catalog with HIP IDs, used for constellation line lookup
- src/stars.ts — projectToViewport for projecting star positions into viewport
- src/renderer.ts — renderStarField, renderSolarSystemObjects patterns
- src/types.ts — CatalogStar (has hip field for matching constellation segments)

### Established Patterns
- Canvas rendering: beginPath, arc, fill for dots; fillText for labels
- 1Hz recomputation of positions, sensor-triggered viewport re-projection
- Static data loaded at startup (same as star catalog)

### Integration Points
- Constellation lines connect stars that are already computed in computeStarPositions
- Need to match HIP IDs from constellation data to stars in the catalog
- Lines rendered in the same canvas frame as stars and planets
- Rendering order: black fill → constellation lines → star dots → planet dots → labels

</code_context>

<specifics>
## Specific Ideas

No specific requirements beyond standard approaches.

</specifics>

<deferred>
## Deferred Ideas

- Constellation boundary rendering
- Constellation artwork/illustrations (impossible on monochrome display)
- Constellation selection/highlighting (Phase 8 interaction modes)

</deferred>
