import { describe, it, expect } from 'vitest'
import { starRadius } from '../types'
import { computeTileRegions } from '../renderer'
import type { TileConfig } from '../types'

describe('starRadius integration', () => {
  it('gives Sirius (vmag -1.46) a radius > 4.0', () => {
    expect(starRadius(-1.46)).toBeGreaterThan(4.0)
  })

  it('gives a vmag 4.0 star a radius of 1.1', () => {
    expect(starRadius(4.0)).toBeCloseTo(1.1, 5)
  })

  it('clamps vmag 6.0 star to minimum radius of 1.0', () => {
    expect(starRadius(6.0)).toBe(1.0)
  })
})

describe('computeTileRegions', () => {
  const config: TileConfig = {
    width: 288,
    height: 144,
    cols: 2,
    rows: 2,
    containerIdStart: 2,
  }

  const regions = computeTileRegions(576, 288, config)

  it('returns 4 regions for a 2x2 grid', () => {
    expect(regions).toHaveLength(4)
  })

  it('computes top-left region correctly', () => {
    expect(regions[0]).toEqual({
      col: 0, row: 0,
      sx: 0, sy: 0,
      sw: 288, sh: 144,
      containerID: 2,
    })
  })

  it('computes top-right region correctly', () => {
    expect(regions[1]).toEqual({
      col: 1, row: 0,
      sx: 288, sy: 0,
      sw: 288, sh: 144,
      containerID: 3,
    })
  })

  it('computes bottom-left region correctly', () => {
    expect(regions[2]).toEqual({
      col: 0, row: 1,
      sx: 0, sy: 144,
      sw: 288, sh: 144,
      containerID: 4,
    })
  })

  it('computes bottom-right region correctly', () => {
    expect(regions[3]).toEqual({
      col: 1, row: 1,
      sx: 288, sy: 144,
      sw: 288, sh: 144,
      containerID: 5,
    })
  })

  it('gives all regions the configured tile dimensions', () => {
    for (const region of regions) {
      expect(region.sw).toBe(config.width)
      expect(region.sh).toBe(config.height)
    }
  })

  it('covers the full 576x288 canvas without overlap or gap', () => {
    // Collect all pixel coordinates covered by tiles
    const covered = new Set<string>()
    for (const region of regions) {
      for (let x = region.sx; x < region.sx + region.sw; x++) {
        for (let y = region.sy; y < region.sy + region.sh; y++) {
          const key = `${x},${y}`
          // No overlap: each pixel should appear exactly once
          expect(covered.has(key)).toBe(false)
          covered.add(key)
        }
      }
    }
    // Full coverage: all pixels in 576x288 are accounted for
    expect(covered.size).toBe(576 * 288)
  })
})
