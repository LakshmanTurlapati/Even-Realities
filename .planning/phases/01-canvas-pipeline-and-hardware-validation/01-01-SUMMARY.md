---
phase: 01-canvas-pipeline-and-hardware-validation
plan: 01
subsystem: project-scaffold
tags: [scaffold, vite, typescript, star-catalog, unit-tests]
dependency_graph:
  requires: []
  provides: [project-build, star-catalog, type-contracts, test-infrastructure]
  affects: [01-02-PLAN]
tech_stack:
  added: [vite@6.4.3, typescript@5.9.3, astronomy-engine@2.1.19, "@evenrealities/even_hub_sdk@0.0.11", vitest@4.1.9, "@evenrealities/evenhub-cli@0.1.13"]
  patterns: [even-hub-minimal-template, vanilla-ts-modules, vitest-unit-testing]
key_files:
  created:
    - package.json
    - tsconfig.json
    - vite.config.ts
    - vitest.config.ts
    - app.json
    - index.html
    - .gitignore
    - src/types.ts
    - src/data/stars.json
    - src/__tests__/star-sizing.test.ts
    - src/__tests__/catalog.test.ts
  modified:
    - src/main.ts (from template, unchanged)
decisions:
  - "Used Even Hub minimal template via degit for scaffolding base"
  - "Vite 6.4.3 installed over template default 5.4.0 per locked decision"
  - "SDK upgraded to 0.0.11 (template pins ^0.0.10, caret on 0.0.x does not auto-upgrade)"
  - "Star catalog sourced from gmiller123456/hip2000 hipparcos_4_concise.js with RA converted from degrees to hours"
  - "515 stars included after magnitude <= 4.0 filter (within expected 400-600 range)"
  - "96 named bright stars with proper names from manual name mapping"
metrics:
  duration: "6m 12s"
  completed: "2026-06-26T23:41:30Z"
  tasks_completed: 2
  tasks_total: 2
  test_count: 18
  test_pass: 18
---

# Phase 01 Plan 01: Project Scaffold and Star Catalog Summary

Vite 6.4.3 + TypeScript project scaffolded from Even Hub minimal template with astronomy-engine 2.1.19, 515-star Hipparcos catalog at mag <= 4.0, typed interfaces for the rendering pipeline, and 18 passing unit tests for star sizing and catalog validation.

## What Was Done

### Task 1: Scaffold Even Hub project with all dependencies and build config
- Scaffolded from `even-realities/evenhub-templates/minimal` using degit
- Installed and configured: Vite 6.4.3, TypeScript 5.9.3, astronomy-engine 2.1.19, SDK 0.0.11, Vitest 4.1.9
- Created vitest.config.ts with node environment and test directory pattern
- Configured app.json manifest: "Stargazer" (9 chars, no "Even"), location permission, com.stargazer.app
- Added hidden canvas element (576x288) to index.html for star field rendering pipeline
- Added .gitignore for node_modules, dist, and .ehpk artifacts
- Verified: `npm run build` (tsc --noEmit + vite build) completes successfully

### Task 2: Create shared types, star catalog data, and unit tests
- Created src/types.ts with CatalogStar, RenderedStar, TileConfig, ViewportBounds interfaces
- Exported starRadius(vmag) pure function implementing `max(1, 3.5 - 0.6 * vmag)`
- Built src/data/stars.json from Hipparcos catalog (gmiller123456/hip2000): 515 stars, RA in hours, mag <= 4.0
- 96 named stars with proper names (Sirius, Polaris, Vega, Betelgeuse, etc.)
- 9 star-sizing tests: edge cases for brightest, faintest, clamp boundaries, monotonicity
- 9 catalog validation tests: count range, field types, RA/dec ranges, magnitude filter, known stars
- Verified: all 18 tests pass

## Verification Results

| Check | Result |
|-------|--------|
| `npm run build` | Pass (vite v6.4.3, 5 modules, 108ms) |
| `npx vitest run` | 18/18 tests pass (137ms) |
| Star catalog count | 515 entries (target: 400-600) |
| Max vmag in catalog | 3.99 (all <= 4.0) |
| RA range | 0.14 - 23.66 hours (valid) |
| Dec range | -79.04 - 89.26 degrees (valid) |
| Polaris RA | 2.5303 hours (expected ~2.53) |
| Sirius vmag | -1.44 (expected ~-1.46) |
| starRadius(-1.46) | 4.376 (> 4.0, brightest get largest dots) |
| starRadius(5.0) | 1.0 (faint stars clamped to minimum) |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Created .gitignore for generated artifacts**
- **Found during:** Task 1
- **Issue:** Template scaffold produced node_modules/ and vite build produced dist/ which should not be committed
- **Fix:** Created .gitignore with node_modules/, dist/, *.ehpk patterns
- **Files modified:** .gitignore (new)
- **Commit:** 41f4f73

### Notes

- Template overwrote README.md with its default content (minimal template README). Not fixed as README is out of plan scope.
- Hipparcos catalog reports Sirius vmag as -1.44 (plan expected -1.46) and Polaris vmag as 1.97 (plan expected 2.02). These are within tolerance for `toBeCloseTo` assertions. The differences reflect the actual Hipparcos catalog values vs commonly-cited rounded values.
- TypeScript resolved to 5.9.3 (latest 5.x). Plan specified "~5.8" but npm semver resolves ^5.7.0 from template to latest 5.x. Compatible with all project requirements.

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 41f4f73 | feat(01-01): scaffold Even Hub project with Vite 6.x, TypeScript, and test infrastructure |
| 2 | 6fef14f | feat(01-01): add shared types, star catalog, and unit tests |

## Self-Check: PASSED

All 11 created files verified present. Both commit hashes (41f4f73, 6fef14f) confirmed in git log. SUMMARY.md exists at expected path.
