/**
 * Tests for solar system position computation module.
 *
 * Verifies that computeSolarSystemPositions returns correct SolarSystemPosition[]
 * for the 7 naked-eye solar system bodies using astronomy-engine Equator + Horizon.
 */

import { describe, it, expect } from 'vitest'
import { Observer } from 'astronomy-engine'
import { computeSolarSystemPositions, SOLAR_SYSTEM_BODIES } from '../planets'
import type { SolarSystemPosition } from '../types'

// Fixed observer and time for deterministic tests
const observer = new Observer(37.7749, -122.4194, 0) // San Francisco
const testTime = new Date('2026-06-27T04:00:00Z') // ~9 PM PDT, summer evening

describe('SOLAR_SYSTEM_BODIES', () => {
  it('contains exactly 7 entries', () => {
    expect(SOLAR_SYSTEM_BODIES).toHaveLength(7)
  })

  it('includes Mercury, Venus, Mars, Jupiter, Saturn, Sun, and Moon', () => {
    const names = SOLAR_SYSTEM_BODIES.map((b) => b.name)
    expect(names).toContain('Mercury')
    expect(names).toContain('Venus')
    expect(names).toContain('Mars')
    expect(names).toContain('Jupiter')
    expect(names).toContain('Saturn')
    expect(names).toContain('Sun')
    expect(names).toContain('Moon')
  })
})

describe('computeSolarSystemPositions', () => {
  it('returns an array of SolarSystemPosition objects', () => {
    const result = computeSolarSystemPositions(observer, testTime)
    expect(Array.isArray(result)).toBe(true)
    // At least some objects should be above the horizon at any given time
    // (though the exact count depends on the date/time)
  })

  it('each returned object has body, altitude, azimuth, radius, symbol fields', () => {
    const result = computeSolarSystemPositions(observer, testTime)
    for (const pos of result) {
      expect(pos).toHaveProperty('body')
      expect(pos).toHaveProperty('altitude')
      expect(pos).toHaveProperty('azimuth')
      expect(pos).toHaveProperty('radius')
      expect(pos).toHaveProperty('symbol')
      expect(typeof pos.body).toBe('string')
      expect(typeof pos.altitude).toBe('number')
      expect(typeof pos.azimuth).toBe('number')
      expect(typeof pos.radius).toBe('number')
      expect(['filled', 'open']).toContain(pos.symbol)
    }
  })

  it('only returns above-horizon objects (altitude > 0)', () => {
    const result = computeSolarSystemPositions(observer, testTime)
    for (const pos of result) {
      expect(pos.altitude).toBeGreaterThan(0)
    }
  })

  it('body names are human-readable strings (not enum values)', () => {
    const result = computeSolarSystemPositions(observer, testTime)
    const validNames = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Sun', 'Moon']
    for (const pos of result) {
      expect(validNames).toContain(pos.body)
    }
  })

  it('can be called with the same Observer and Date used for star positions', () => {
    // This verifies API compatibility -- same parameters as computeStarPositions
    const result1 = computeSolarSystemPositions(observer, testTime)
    const result2 = computeSolarSystemPositions(observer, testTime)
    expect(result1).toEqual(result2) // deterministic for same inputs
  })

  it('returns positions with valid azimuth range (0-360)', () => {
    const result = computeSolarSystemPositions(observer, testTime)
    for (const pos of result) {
      expect(pos.azimuth).toBeGreaterThanOrEqual(0)
      expect(pos.azimuth).toBeLessThan(360)
    }
  })
})
