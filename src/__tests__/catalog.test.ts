import { describe, it, expect } from 'vitest'
import type { CatalogStar } from '../types'
import stars from '../data/stars.json'

// Cast the imported JSON to our typed array
const catalog = stars as CatalogStar[]

describe('star catalog', () => {
  it('has between 400 and 600 entries', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(400)
    expect(catalog.length).toBeLessThanOrEqual(600)
  })

  it('every entry has required numeric fields', () => {
    for (const star of catalog) {
      expect(typeof star.hip).toBe('number')
      expect(typeof star.ra).toBe('number')
      expect(typeof star.dec).toBe('number')
      expect(typeof star.vmag).toBe('number')
    }
  })

  it('every entry has RA in hours (0-24), not degrees', () => {
    for (const star of catalog) {
      expect(star.ra).toBeGreaterThanOrEqual(0)
      expect(star.ra).toBeLessThanOrEqual(24)
    }
  })

  it('every entry has declination in valid range (-90 to 90)', () => {
    for (const star of catalog) {
      expect(star.dec).toBeGreaterThanOrEqual(-90)
      expect(star.dec).toBeLessThanOrEqual(90)
    }
  })

  it('every entry has vmag <= 4.0 (magnitude filter applied)', () => {
    for (const star of catalog) {
      expect(star.vmag).toBeLessThanOrEqual(4.0)
    }
  })

  it('contains Polaris with correct coordinates', () => {
    const polaris = catalog.find(s => s.hip === 11767)
    expect(polaris).toBeDefined()
    expect(polaris!.name).toBe('Polaris')
    // RA should be approximately 2.53 hours
    expect(polaris!.ra).toBeCloseTo(2.53, 1)
    // Dec should be approximately 89.26 degrees (near north pole)
    expect(polaris!.dec).toBeCloseTo(89.26, 0)
  })

  it('contains Sirius with correct magnitude', () => {
    const sirius = catalog.find(s => s.hip === 32349)
    expect(sirius).toBeDefined()
    expect(sirius!.name).toBe('Sirius')
    // Vmag should be approximately -1.46 (brightest star)
    expect(sirius!.vmag).toBeCloseTo(-1.46, 0)
  })

  it('has unique HIP IDs', () => {
    const hips = catalog.map(s => s.hip)
    const uniqueHips = new Set(hips)
    expect(uniqueHips.size).toBe(catalog.length)
  })

  it('includes well-known bright stars', () => {
    const knownStars = ['Sirius', 'Vega', 'Arcturus', 'Capella', 'Rigel', 'Betelgeuse']
    for (const name of knownStars) {
      const star = catalog.find(s => s.name === name)
      expect(star, `Expected to find ${name} in catalog`).toBeDefined()
    }
  })
})
