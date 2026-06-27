---
phase: 10
slug: object-finder-and-tonights-highlights
status: approved
nyquist_compliant: true
wave_0_complete: true
created: 2026-06-27
---

# Phase 10 Validation Strategy

## Test Infrastructure

| Property | Value |
|----------|-------|
| Framework | Vitest |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run src/__tests__/finder.test.ts` |
| Full suite command | `npx vitest run` |
| Estimated runtime | ~10 seconds |

## Sampling Rate

- After helper implementation: `npx vitest run src/__tests__/finder.test.ts`
- After render/main wiring: `npx vitest run && npx tsc --noEmit && npx vite build`
- Before closeout: phase completeness and local HTTP check

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Test Type | Automated Command | Status |
|---------|------|------|-------------|------------|-----------|-------------------|--------|
| 10-01-01 | 01 | 1 | INFO-02 | T-10-01 | unit | `npx vitest run src/__tests__/finder.test.ts` | pending |
| 10-01-02 | 01 | 1 | INFO-03 | T-10-02 | unit | `npx vitest run src/__tests__/finder.test.ts` | pending |
| 10-01-03 | 01 | 1 | INFO-04 | T-10-03 | unit | `npx vitest run src/__tests__/finder.test.ts` | pending |
| 10-02-01 | 02 | 2 | INFO-02, INFO-03, INFO-04 | T-10-04 | full suite/build | `npx vitest run && npx tsc --noEmit && npx vite build` | pending |

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Guide arrow readability on G2 | INFO-02 | Requires glasses optics | Select a target outside FOV and verify arrow direction/readability. |
| Phone selector ergonomics | INFO-02 | Requires device interaction | Start app and select several targets from phone UI. |

## Validation Sign-Off

- [x] All tasks have automated verify commands.
- [x] Existing Vitest infrastructure covers helper logic.
- [x] No watch-mode flags.
- [x] Feedback latency < 30s.
