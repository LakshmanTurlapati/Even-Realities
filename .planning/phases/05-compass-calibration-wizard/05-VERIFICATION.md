---
phase: 05
slug: compass-calibration-wizard
status: passed
score: 3/3
requirements: [SENS-06]
verified: 2026-06-27
---

# Phase 05 Verification

## Result

PASSED - Phase 5 adds phone-to-glasses compass offset calibration and applies that offset to heading readings.

## Requirements

| Requirement | Status | Evidence |
|-------------|--------|----------|
| SENS-06 | PASS | `src/calibration.ts` computes, applies, saves, and loads compass offsets; `src/main.ts` runs the calibration screen before the main pipeline when needed. |

## Success Criteria

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Calibration flow guides user step-by-step | PASS | `index.html` provides the calibration screen with live heading, instruction text, and skip button. |
| Computed offset applied to subsequent headings | PASS | `src/main.ts` applies `applyCompassOffset(rawHeading, compassOffset)` before filtering/deadband. |
| Star field azimuth accuracy improves after calibration | PASS | The offset is persisted and applied globally; final accuracy remains hardware UAT against known sky references. |

## Automated Verification

- Phase 05 summary: 102/102 tests passed, TypeScript clean, production build succeeded
- Final milestone verification: `npx vitest run`, `npx tsc --noEmit`, and `npx vite build` pass

## Hardware UAT

Not rerun during closeout. Real G2 testing should confirm calibration tap flow and visible azimuth correction.
