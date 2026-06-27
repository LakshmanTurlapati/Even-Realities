---
phase: 09
slug: moon-phase-and-auto-highlight
status: approved
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-27
---

# Phase 09 Validation Strategy

Per-phase validation contract for feedback sampling during execution.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run src/__tests__/moon.test.ts src/__tests__/highlight.test.ts` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~10 seconds |

## Sampling Rate

- **After every task commit:** Run the task-specific Vitest command from the plan.
- **After every plan wave:** Run `npx vitest run`.
- **Before verification:** Run `npx vitest run`, `npx tsc --noEmit`, and `npx vite build`.
- **Max feedback latency:** ~30 seconds for full local verification.

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-01-01 | 01 | 1 | INFO-01 | T-09-01 | Bounded lunar calculation from local dependency | unit | `npx vitest run src/__tests__/moon.test.ts` | yes | pending |
| 09-01-02 | 01 | 1 | INFO-05 | T-09-02 | Invalid/offscreen candidates ignored before selection | unit | `npx vitest run src/__tests__/highlight.test.ts` | yes | pending |
| 09-02-01 | 02 | 2 | INFO-01, INFO-05 | T-09-04 | Canvas overlay helpers draw only bounded local data | type/build | `npx tsc --noEmit` | yes | pending |
| 09-02-02 | 02 | 2 | INFO-01, INFO-05 | T-09-04 | Render loop uses active-layer candidates only | full suite/build | `npx vitest run && npx tsc --noEmit && npx vite build` | yes | pending |

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Moon HUD placement on real G2 optics | INFO-01 | Hardware visual inspection requires connected glasses | Run the app on G2 and confirm the second HUD row is readable and not clipped. |
| Highlight perceptual emphasis on real G2 optics | INFO-05 | Ring visibility depends on display optics and environment | Pan across the sky and confirm one nearby named object or solar system object is emphasized without blocking other overlays. |

## Validation Sign-Off

- [x] All tasks have `<automated>` verify commands.
- [x] Sampling continuity: no 3 consecutive tasks without automated verify.
- [x] Wave 0 is not required; existing Vitest infrastructure covers Phase 9.
- [x] No watch-mode flags.
- [x] Feedback latency < 30s.
- [x] `nyquist_compliant: true` set in frontmatter.

**Approval:** approved 2026-06-27
