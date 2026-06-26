import { describe, it, expect } from 'vitest'
import { starRadius } from '../types'

describe('starRadius', () => {
  it('produces large radius for brightest stars (negative vmag)', () => {
    // Sirius-like: 3.5 - 0.6 * (-1.46) = 3.5 + 0.876 = 4.376
    expect(starRadius(-1.46)).toBeCloseTo(4.376, 2)
  })

  it('produces 3.5 for magnitude 0', () => {
    // 3.5 - 0.6 * 0 = 3.5
    expect(starRadius(0)).toBeCloseTo(3.5, 2)
  })

  it('produces 2.9 for magnitude 1.0', () => {
    // 3.5 - 0.6 * 1.0 = 2.9
    expect(starRadius(1.0)).toBeCloseTo(2.9, 2)
  })

  it('produces 2.3 for magnitude 2.0', () => {
    // 3.5 - 0.6 * 2.0 = 2.3
    expect(starRadius(2.0)).toBeCloseTo(2.3, 2)
  })

  it('produces 1.1 for magnitude 4.0', () => {
    // 3.5 - 0.6 * 4.0 = 1.1
    expect(starRadius(4.0)).toBeCloseTo(1.1, 2)
  })

  it('clamps to 1.0 for faint stars (magnitude 5.0)', () => {
    // 3.5 - 0.6 * 5.0 = 0.5 -> clamped to 1.0
    expect(starRadius(5.0)).toBe(1.0)
  })

  it('clamps to 1.0 for very faint stars (magnitude 6.0)', () => {
    // 3.5 - 0.6 * 6.0 = -0.1 -> clamped to 1.0
    expect(starRadius(6.0)).toBe(1.0)
  })

  it('always returns a value >= 1.0', () => {
    for (let vmag = -2; vmag <= 10; vmag += 0.5) {
      expect(starRadius(vmag)).toBeGreaterThanOrEqual(1.0)
    }
  })

  it('produces monotonically decreasing radii for increasing magnitude', () => {
    let prevRadius = starRadius(-2)
    for (let vmag = -1.5; vmag <= 4.0; vmag += 0.5) {
      const r = starRadius(vmag)
      expect(r).toBeLessThanOrEqual(prevRadius)
      prevRadius = r
    }
  })
})
