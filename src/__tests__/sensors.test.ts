/**
 * Tests for src/sensors.ts -- IMU pitch computation, complementary filter,
 * deadband filter, compass heading extraction, and generalized deadband.
 *
 * Phase 2 Plan 01 Task 1, extended by Phase 3 Plan 01 Task 1.
 */

import { describe, it, expect } from 'vitest'
import {
  computePitch,
  complementaryFilter,
  createDeadband,
  extractCompassHeading,
  applyDeadband,
} from '../sensors'
import type { PitchState, DeadbandFilter, DeadbandState, CompassEvent } from '../sensors'

describe('computePitch', () => {
  it('returns ~0 degrees when device is level (gravity along -z)', () => {
    const pitch = computePitch(0, 0, -1)
    expect(pitch).not.toBeNull()
    expect(pitch).toBeCloseTo(0, 1)
  })

  it('returns ~0 degrees when device is inverted (gravity along +z)', () => {
    const pitch = computePitch(0, 0, 1)
    expect(pitch).not.toBeNull()
    expect(pitch).toBeCloseTo(0, 1)
  })

  it('returns approximately 45 degrees when tilted up 45 degrees', () => {
    const pitch = computePitch(0, -0.707, -0.707)
    expect(pitch).not.toBeNull()
    expect(pitch).toBeCloseTo(45, 1)
  })

  it('returns approximately -45 degrees when tilted down 45 degrees', () => {
    const pitch = computePitch(0, 0.707, -0.707)
    expect(pitch).not.toBeNull()
    expect(pitch).toBeCloseTo(-45, 1)
  })

  it('returns 90 degrees when looking straight up', () => {
    const pitch = computePitch(0, -1, 0)
    expect(pitch).not.toBeNull()
    expect(pitch).toBeCloseTo(90, 1)
  })

  it('returns -90 degrees when looking straight down', () => {
    const pitch = computePitch(0, 1, 0)
    expect(pitch).not.toBeNull()
    expect(pitch).toBeCloseTo(-90, 1)
  })

  it('returns null for NaN input', () => {
    expect(computePitch(NaN, 0, -1)).toBeNull()
  })

  it('returns null for Infinity input', () => {
    expect(computePitch(0, Infinity, -1)).toBeNull()
  })
})

describe('complementaryFilter', () => {
  it('initializes to the raw value when state is null (first call)', () => {
    const result = complementaryFilter(42, null, 0.2)
    expect(result.filteredPitch).toBeCloseTo(42, 1)
  })

  it('blends: 0.2 * newValue + 0.8 * previousFiltered', () => {
    const state: PitchState = { filteredPitch: 10 }
    const result = complementaryFilter(20, state, 0.2)
    // 0.2 * 20 + 0.8 * 10 = 4 + 8 = 12
    expect(result.filteredPitch).toBeCloseTo(12, 1)
  })

  it('converges to a constant input after many calls', () => {
    let state: PitchState | null = null
    for (let i = 0; i < 100; i++) {
      state = complementaryFilter(30, state, 0.2)
    }
    expect(state!.filteredPitch).toBeCloseTo(30, 1)
  })

  it('retains 80% of previous filtered value with alpha 0.2', () => {
    const state: PitchState = { filteredPitch: 50 }
    const result = complementaryFilter(0, state, 0.2)
    // 0.2 * 0 + 0.8 * 50 = 40
    expect(result.filteredPitch).toBeCloseTo(40, 1)
  })
})

describe('createDeadband', () => {
  it('first value always passes through', () => {
    const filter: DeadbandFilter = { lastEmittedPitch: null }
    const result = createDeadband(10, filter)
    expect(result.passed).toBeCloseTo(10, 1)
    expect(result.filter.lastEmittedPitch).toBeCloseTo(10, 1)
  })

  it('suppresses values within 0.5 degrees of last passed value', () => {
    const filter: DeadbandFilter = { lastEmittedPitch: 10 }
    const result = createDeadband(10.3, filter)
    expect(result.passed).toBeNull()
  })

  it('suppresses values exactly at the 0.5 degree boundary (exclusive threshold)', () => {
    const filter: DeadbandFilter = { lastEmittedPitch: 10 }
    const result = createDeadband(10.5, filter)
    expect(result.passed).toBeNull()
  })

  it('passes values exceeding the 0.5 degree threshold', () => {
    const filter: DeadbandFilter = { lastEmittedPitch: 10 }
    const result = createDeadband(10.6, filter)
    expect(result.passed).toBeCloseTo(10.6, 1)
    expect(result.filter.lastEmittedPitch).toBeCloseTo(10.6, 1)
  })

  it('compares subsequent values against the new passed value', () => {
    const filter1: DeadbandFilter = { lastEmittedPitch: 10 }
    // 10.6 passes (delta 0.6 > 0.5)
    const result1 = createDeadband(10.6, filter1)
    expect(result1.passed).not.toBeNull()

    // 10.8 should be suppressed (delta from 10.6 is 0.2)
    const result2 = createDeadband(10.8, result1.filter)
    expect(result2.passed).toBeNull()

    // 11.2 should pass (delta from 10.6 is 0.6)
    const result3 = createDeadband(11.2, result2.filter)
    expect(result3.passed).toBeCloseTo(11.2, 1)
  })
})

describe('extractCompassHeading', () => {
  it('returns webkitCompassHeading when available (iOS)', () => {
    const event: CompassEvent = { webkitCompassHeading: 180 }
    expect(extractCompassHeading(event)).toBeCloseTo(180, 1)
  })

  it('prefers webkitCompassHeading over alpha (iOS priority)', () => {
    const event: CompassEvent = {
      webkitCompassHeading: 90,
      alpha: 270,
      absolute: true,
    }
    expect(extractCompassHeading(event)).toBeCloseTo(90, 1)
  })

  it('falls back to (360 - alpha) when absolute is true (Android)', () => {
    const event: CompassEvent = { alpha: 90, absolute: true }
    expect(extractCompassHeading(event)).toBeCloseTo(270, 1)
  })

  it('returns null when alpha is present but absolute is false', () => {
    const event: CompassEvent = { alpha: 90, absolute: false }
    expect(extractCompassHeading(event)).toBeNull()
  })

  it('returns null when no heading source is available', () => {
    const event: CompassEvent = {}
    expect(extractCompassHeading(event)).toBeNull()
  })

  it('returns null for NaN webkitCompassHeading (T-03-01)', () => {
    const event: CompassEvent = { webkitCompassHeading: NaN }
    expect(extractCompassHeading(event)).toBeNull()
  })

  it('returns null for Infinity webkitCompassHeading (T-03-01)', () => {
    const event: CompassEvent = { webkitCompassHeading: Infinity }
    expect(extractCompassHeading(event)).toBeNull()
  })

  it('returns null for NaN alpha (T-03-01)', () => {
    const event: CompassEvent = { alpha: NaN, absolute: true }
    expect(extractCompassHeading(event)).toBeNull()
  })

  it('normalizes negative heading to 0-360 range', () => {
    // webkitCompassHeading could theoretically be negative
    const event: CompassEvent = { webkitCompassHeading: -10 }
    expect(extractCompassHeading(event)).toBeCloseTo(350, 1)
  })

  it('normalizes heading > 360 to 0-360 range', () => {
    const event: CompassEvent = { webkitCompassHeading: 370 }
    expect(extractCompassHeading(event)).toBeCloseTo(10, 1)
  })

  it('returns 0 for webkitCompassHeading of 0 (north)', () => {
    const event: CompassEvent = { webkitCompassHeading: 0 }
    expect(extractCompassHeading(event)).toBeCloseTo(0, 1)
  })

  it('handles alpha of 0 with absolute true (360 - 0 = 360 -> normalized to 0)', () => {
    const event: CompassEvent = { alpha: 0, absolute: true }
    const heading = extractCompassHeading(event)
    // 360 - 0 = 360, normalized to 0
    expect(heading).toBeCloseTo(0, 1)
  })
})

describe('applyDeadband', () => {
  it('first value always passes through', () => {
    const state: DeadbandState = { lastEmitted: null }
    const result = applyDeadband(10, state, 0.5)
    expect(result.passed).toBeCloseTo(10, 1)
    expect(result.filter.lastEmitted).toBeCloseTo(10, 1)
  })

  it('suppresses values within threshold', () => {
    const state: DeadbandState = { lastEmitted: 100 }
    const result = applyDeadband(100.3, state, 0.5)
    expect(result.passed).toBeNull()
  })

  it('passes values exceeding threshold', () => {
    const state: DeadbandState = { lastEmitted: 100 }
    const result = applyDeadband(100.6, state, 0.5)
    expect(result.passed).toBeCloseTo(100.6, 1)
    expect(result.filter.lastEmitted).toBeCloseTo(100.6, 1)
  })

  it('works with threshold 1.0 (compass deadband)', () => {
    const state: DeadbandState = { lastEmitted: 180 }
    // 180.9 should be suppressed (delta 0.9 <= 1.0)
    const r1 = applyDeadband(180.9, state, 1.0)
    expect(r1.passed).toBeNull()

    // 181.1 should pass (delta 1.1 > 1.0)
    const r2 = applyDeadband(181.1, state, 1.0)
    expect(r2.passed).toBeCloseTo(181.1, 1)
  })

  it('suppresses at exact boundary (exclusive threshold)', () => {
    const state: DeadbandState = { lastEmitted: 50 }
    const result = applyDeadband(51, state, 1.0)
    expect(result.passed).toBeNull()
  })

  it('works with very small threshold', () => {
    const state: DeadbandState = { lastEmitted: 10 }
    const r1 = applyDeadband(10.05, state, 0.1)
    expect(r1.passed).toBeNull()

    const r2 = applyDeadband(10.15, state, 0.1)
    expect(r2.passed).toBeCloseTo(10.15, 2)
  })
})

describe('complementaryFilter for compass heading', () => {
  it('works for heading values in 0-360 range', () => {
    const state: PitchState = { filteredPitch: 350 }
    const result = complementaryFilter(355, state, 0.2)
    // 0.2 * 355 + 0.8 * 350 = 71 + 280 = 351
    expect(result.filteredPitch).toBeCloseTo(351, 1)
  })

  it('converges to a constant heading after many calls', () => {
    let state: PitchState | null = null
    for (let i = 0; i < 100; i++) {
      state = complementaryFilter(270, state, 0.2)
    }
    expect(state!.filteredPitch).toBeCloseTo(270, 1)
  })
})
