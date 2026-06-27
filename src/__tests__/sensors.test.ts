/**
 * Tests for src/sensors.ts -- IMU pitch computation, complementary filter,
 * and deadband filter.
 *
 * Phase 2 Plan 01 Task 1.
 */

import { describe, it, expect } from 'vitest'
import {
  computePitch,
  complementaryFilter,
  createDeadband,
} from '../sensors'
import type { PitchState, DeadbandFilter } from '../sensors'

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
