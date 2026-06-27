/**
 * Tests for src/constellations.ts -- constellation data loading, visible line
 * segment projection, centroid computation, and named star label extraction.
 */

import { describe, it, expect } from 'vitest'
import {
  computeConstellationCentroids,
  getNamedStars,
  getVisibleSegments,
  loadConstellations,
} from '../constellations'
import type { RenderedStar } from '../types'
import type { StarPosition } from '../stars'

const CANVAS_W = 576
const CANVAS_H = 288
const LOOK_AZ = 180
const LOOK_ALT = 45

function makeStarPosition(
  hip: number,
  azimuth: number,
  altitude: number,
): StarPosition {
  return {
    star: { hip, ra: 0, dec: 0, vmag: 2 },
    azimuth,
    altitude,
  }
}

describe('loadConstellations', () => {
  it('loads 88 constellation line maps and 88 IAU names', () => {
    const data = loadConstellations()

    expect(Object.keys(data.lines)).toHaveLength(88)
    expect(Object.keys(data.names)).toHaveLength(88)
    expect(data.lines.Ori.length).toBeGreaterThan(0)
    expect(data.names.Ori).toBe('Orion')
    expect(data.names.UMa).toBe('Ursa Major')
  })

  it('loads Orion as HIP ID pair arrays', () => {
    const data = loadConstellations()

    expect(data.lines.Ori).toContainEqual([26727, 26311])
    for (const pair of data.lines.Ori) {
      expect(pair).toHaveLength(2)
      expect(typeof pair[0]).toBe('number')
      expect(typeof pair[1]).toBe('number')
    }
  })
})

describe('getVisibleSegments', () => {
  const lines = {
    Test: [
      [1, 2],
      [1, 3],
      [1, 99],
    ],
  }

  it('returns projected segments only when both endpoint stars are in FOV', () => {
    const starPositions = [
      makeStarPosition(1, LOOK_AZ, LOOK_ALT),
      makeStarPosition(2, LOOK_AZ + 1, LOOK_ALT),
      makeStarPosition(3, LOOK_AZ + 30, LOOK_ALT),
    ]

    const segments = getVisibleSegments(
      lines,
      starPositions,
      LOOK_AZ,
      LOOK_ALT,
      CANVAS_W,
      CANVAS_H,
    )

    expect(segments).toHaveLength(1)
    expect(segments[0].x1).toBeCloseTo(CANVAS_W / 2, 1)
    expect(segments[0].y1).toBeCloseTo(CANVAS_H / 2, 1)
    expect(segments[0].x2).toBeGreaterThan(segments[0].x1)
    expect(segments[0].y2).toBeCloseTo(segments[0].y1, 1)
  })

  it('returns an empty array when no constellation stars project into view', () => {
    const starPositions = [
      makeStarPosition(1, LOOK_AZ + 30, LOOK_ALT),
      makeStarPosition(2, LOOK_AZ + 31, LOOK_ALT),
    ]

    expect(
      getVisibleSegments(lines, starPositions, LOOK_AZ, LOOK_ALT, CANVAS_W, CANVAS_H),
    ).toEqual([])
  })
})

describe('computeConstellationCentroids', () => {
  it('averages unique visible member stars for constellations with at least 2 visible segments', () => {
    const lines = {
      Tri: [
        [1, 2],
        [2, 3],
        [3, 1],
      ],
      Single: [[4, 5]],
    }
    const names = {
      Tri: 'Triangle',
      Single: 'Single Segment',
    }
    const starPositions = [
      makeStarPosition(1, LOOK_AZ, LOOK_ALT),
      makeStarPosition(2, LOOK_AZ + 1, LOOK_ALT),
      makeStarPosition(3, LOOK_AZ, LOOK_ALT + 1),
      makeStarPosition(4, LOOK_AZ, LOOK_ALT),
      makeStarPosition(5, LOOK_AZ + 1, LOOK_ALT),
    ]

    const centroids = computeConstellationCentroids(
      lines,
      names,
      starPositions,
      LOOK_AZ,
      LOOK_ALT,
      CANVAS_W,
      CANVAS_H,
    )

    expect(centroids).toHaveLength(1)
    expect(centroids[0].name).toBe('Triangle')
    expect(centroids[0].x).toBeGreaterThan(CANVAS_W / 2)
    expect(centroids[0].y).toBeLessThan(CANVAS_H / 2)
  })
})

describe('getNamedStars', () => {
  it('returns only rendered stars with non-empty names', () => {
    const renderedStars: RenderedStar[] = [
      { x: 10, y: 20, radius: 4, vmag: -1.44, name: 'Sirius' },
      { x: 30, y: 40, radius: 2, vmag: 2 },
      { x: 50, y: 60, radius: 3, vmag: 1, name: '' },
      { x: 70, y: 80, radius: 3, vmag: 0.03, name: 'Vega' },
    ]

    expect(getNamedStars(renderedStars)).toEqual([
      { name: 'Sirius', x: 10, y: 20 },
      { name: 'Vega', x: 70, y: 80 },
    ])
  })
})
