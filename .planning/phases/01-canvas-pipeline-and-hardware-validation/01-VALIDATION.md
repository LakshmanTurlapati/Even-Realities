---
phase: 1
slug: canvas-pipeline-and-hardware-validation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-06-26
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts (Wave 0 installs) |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 1 | SKY-02 | — | N/A | unit | `npx vitest run` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest` — install as dev dependency
- [ ] `vitest.config.ts` — configure for TypeScript + browser-like environment
- [ ] `src/__tests__/renderer.test.ts` — stubs for canvas rendering pipeline
- [ ] `src/__tests__/stars.test.ts` — stubs for star catalog loading and magnitude filtering

*If none: "Existing infrastructure covers all phase requirements."*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Star field visible on G2 display | SKY-02 | Requires physical glasses or simulator visual inspection | 1. Run app in simulator 2. Verify star dots appear with varying sizes 3. Take screenshot via simulator HTTP API |
| ImageContainer max dimensions | SC-2 | Hardware limit empirically tested | 1. Push 576x288 image 2. If rejected, try 288x144 tiles 3. Document actual max |
| G2 magnetometer availability | SC-3 | Hardware probe | 1. Call bridge.imuControl() 2. Inspect response fields for mx/my/mz 3. Document result |
| GPS fallback works | SC-4 | Requires location API interaction | 1. Run without GPS permission 2. Verify hardcoded SF coordinates used 3. Star positions computed correctly |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
