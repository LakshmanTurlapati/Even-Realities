/**
 * Tests for src/calibration.ts -- compass calibration offset computation,
 * application, and localStorage persistence.
 *
 * Phase 5 Plan 01 Task 1 -- TDD RED phase.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  computeCompassOffset,
  applyCompassOffset,
  saveCalibration,
  loadCalibration,
  CALIBRATION_STORAGE_KEY,
} from '../calibration'

describe('computeCompassOffset', () => {
  it('returns 10 when phone reads 350 facing north (wrap-around clockwise)', () => {
    expect(computeCompassOffset(0, 350)).toBe(10)
  })

  it('returns -10 when phone reads 10 facing north', () => {
    expect(computeCompassOffset(0, 10)).toBe(-10)
  })

  it('returns 180 or -180 for antipodal case (phone reads 180 facing north)', () => {
    const offset = computeCompassOffset(0, 180)
    expect(Math.abs(offset)).toBe(180)
  })

  it('returns 0 when already calibrated (phone reads 0 facing north)', () => {
    expect(computeCompassOffset(0, 0)).toBe(0)
  })

  it('handles non-zero expected azimuth', () => {
    // If expected is 90 and phone reads 100, offset should be -10
    expect(computeCompassOffset(90, 100)).toBe(-10)
  })

  it('handles wrap-around with non-zero expected azimuth', () => {
    // Expected 10, phone reads 350 -> offset = (10 - 350 + 540) % 360 - 180 = 200 % 360 - 180 = 20
    expect(computeCompassOffset(10, 350)).toBe(20)
  })
})

describe('applyCompassOffset', () => {
  it('corrects 350 + 10 offset to 0 (north)', () => {
    expect(applyCompassOffset(350, 10)).toBe(0)
  })

  it('corrects 10 + (-10) offset to 0 (north)', () => {
    expect(applyCompassOffset(10, -10)).toBe(0)
  })

  it('wraps correctly: 5 + (-10) = 355', () => {
    expect(applyCompassOffset(5, -10)).toBe(355)
  })

  it('returns same heading when offset is 0', () => {
    expect(applyCompassOffset(180, 0)).toBe(180)
  })

  it('handles full circle wrap: 350 + 20 = 10', () => {
    expect(applyCompassOffset(350, 20)).toBe(10)
  })

  it('normalizes result to [0, 360)', () => {
    const result = applyCompassOffset(0, -1)
    expect(result).toBe(359)
    expect(result).toBeGreaterThanOrEqual(0)
    expect(result).toBeLessThan(360)
  })
})

describe('saveCalibration / loadCalibration', () => {
  // Mock localStorage for each test
  beforeEach(() => {
    const store: Record<string, string> = {}
    const mockStorage = {
      getItem(key: string): string | null {
        return store[key] ?? null
      },
      setItem(key: string, value: string): void {
        store[key] = value
      },
      removeItem(key: string): void {
        delete store[key]
      },
      clear(): void {
        Object.keys(store).forEach((k) => delete store[k])
      },
      get length(): number {
        return Object.keys(store).length
      },
      key(_index: number): string | null {
        return null
      },
    }
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
    })
  })

  it('round-trips a positive offset through save/load', () => {
    saveCalibration(10)
    expect(loadCalibration()).toBe(10)
  })

  it('round-trips a negative offset through save/load', () => {
    saveCalibration(-15.5)
    expect(loadCalibration()).toBe(-15.5)
  })

  it('round-trips zero offset through save/load', () => {
    saveCalibration(0)
    expect(loadCalibration()).toBe(0)
  })

  it('returns null when nothing is stored', () => {
    expect(loadCalibration()).toBeNull()
  })

  it('returns null when localStorage contains invalid JSON', () => {
    localStorage.setItem(CALIBRATION_STORAGE_KEY, 'not-json')
    expect(loadCalibration()).toBeNull()
  })

  it('returns null when localStorage contains JSON without offset field', () => {
    localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify({ foo: 'bar' }))
    expect(loadCalibration()).toBeNull()
  })

  it('returns null when offset is not a finite number (T-05-01)', () => {
    localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify({ offset: NaN }))
    expect(loadCalibration()).toBeNull()
  })

  it('returns null when offset is Infinity (T-05-01)', () => {
    localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify({ offset: Infinity }))
    expect(loadCalibration()).toBeNull()
  })

  it('uses the correct storage key', () => {
    expect(CALIBRATION_STORAGE_KEY).toBe('stargazer_compass_calibration')
  })

  it('overwrites previous calibration on re-save', () => {
    saveCalibration(10)
    saveCalibration(-20)
    expect(loadCalibration()).toBe(-20)
  })
})
