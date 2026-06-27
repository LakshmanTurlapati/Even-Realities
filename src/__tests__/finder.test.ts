import { Body, Observer } from 'astronomy-engine'
import { describe, expect, it } from 'vitest'
import {
  buildFinderTargets,
  computeGuideArrow,
  computeRiseSetInfo,
  computeTonightHighlights,
  formatRiseSetLabel,
  selectFinderTargetIndex,
  type FinderTarget,
} from '../finder'
import type { ConstellationData } from '../constellations'
import type { SolarSystemPosition } from '../types'
import type { StarPosition } from '../stars'

const CANVAS_W = 576
const CANVAS_H = 288

function star(
  hip: number,
  name: string | undefined,
  vmag: number,
  altitude: number,
  azimuth: number,
): StarPosition {
  return {
    star: { hip, name, vmag, ra: 0, dec: 0 },
    altitude,
    azimuth,
  }
}

function solar(
  body: string,
  altitude: number,
  azimuth: number,
): SolarSystemPosition {
  return {
    body,
    altitude,
    azimuth,
    radius: body === 'Sun' ? 6 : 4,
    symbol: body === 'Sun' ? 'open' : 'filled',
  }
}

function target(
  name: string,
  altitude: number,
  azimuth: number,
  kind: FinderTarget['kind'] = 'star',
): FinderTarget {
  return {
    id: `${kind}:${name}`,
    name,
    kind,
    altitude,
    azimuth,
    radius: 5,
  }
}

describe('buildFinderTargets', () => {
  it('builds solar system, bright named star, and constellation targets', () => {
    const stars = [
      star(1, 'Sirius', -1.44, 30, 180),
      star(2, 'Vega', 0.03, 45, 185),
      star(3, undefined, 1.2, 20, 190),
      star(4, 'Faint Named', 3.8, 10, 200),
    ]
    const solarPositions = [
      solar('Mars', 35, 170),
      solar('Moon', 55, 160),
    ]
    const constellations: ConstellationData = {
      lines: { Ori: [[1, 2]] },
      names: { Ori: 'Orion' },
    }

    const targets = buildFinderTargets(stars, solarPositions, constellations, {
      starLimit: 2,
      constellationLimit: 2,
    })

    expect(targets.map((item) => item.name)).toContain('Mars')
    expect(targets.map((item) => item.name)).toContain('Moon')
    expect(targets.map((item) => item.name)).toContain('Sirius')
    expect(targets.map((item) => item.name)).toContain('Vega')
    expect(targets.map((item) => item.name)).toContain('Orion')
    expect(targets.map((item) => item.name)).not.toContain('Faint Named')
  })

  it('sorts named star targets by visual magnitude', () => {
    const targets = buildFinderTargets(
      [
        star(1, 'Dimmer', 2.5, 30, 10),
        star(2, 'Brighter', 0.1, 35, 20),
      ],
      [],
      { lines: {}, names: {} },
      { starLimit: 2, constellationLimit: 0 },
    )

    expect(targets.filter((item) => item.kind === 'star').map((item) => item.name))
      .toEqual(['Brighter', 'Dimmer'])
  })
})

describe('selectFinderTargetIndex', () => {
  const targets = [
    target('A', 20, 10),
    target('B', 20, 20),
    target('C', 20, 30),
  ]

  it('wraps to the next target', () => {
    expect(selectFinderTargetIndex(targets, 2, 'next')).toBe(0)
  })

  it('wraps to the previous target', () => {
    expect(selectFinderTargetIndex(targets, 0, 'previous')).toBe(2)
  })

  it('returns -1 for empty target lists', () => {
    expect(selectFinderTargetIndex([], 0, 'next')).toBe(-1)
  })
})

describe('computeGuideArrow', () => {
  it('returns null when the target projects inside the FOV', () => {
    expect(computeGuideArrow(target('Center', 45, 180), 180, 45, CANVAS_W, CANVAS_H))
      .toBeNull()
  })

  it('points right for a target to the right of the FOV', () => {
    const arrow = computeGuideArrow(target('Right', 45, 210), 180, 45, CANVAS_W, CANVAS_H)

    expect(arrow?.glyph).toBe('>')
    expect(arrow?.x).toBeGreaterThan(CANVAS_W - 20)
  })

  it('points left for a target to the left of the FOV', () => {
    const arrow = computeGuideArrow(target('Left', 45, 150), 180, 45, CANVAS_W, CANVAS_H)

    expect(arrow?.glyph).toBe('<')
    expect(arrow?.x).toBeLessThan(20)
  })

  it('points up for a target above the FOV', () => {
    const arrow = computeGuideArrow(target('Up', 80, 180), 180, 45, CANVAS_W, CANVAS_H)

    expect(arrow?.glyph).toBe('^')
    expect(arrow?.y).toBeLessThan(20)
  })

  it('points down for a target below the FOV', () => {
    const arrow = computeGuideArrow(target('Down', 5, 180), 180, 45, CANVAS_W, CANVAS_H)

    expect(arrow?.glyph).toBe('v')
    expect(arrow?.y).toBeGreaterThan(CANVAS_H - 20)
  })
})

describe('rise/set helpers', () => {
  it('returns null for non-solar-system targets', () => {
    expect(
      computeRiseSetInfo(
        target('Sirius', 30, 180, 'star'),
        new Observer(37.7749, -122.4194, 0),
        new Date('2026-06-27T12:00:00Z'),
      ),
    ).toBeNull()
  })

  it('formats Sun rise/set times when available', () => {
    const info = computeRiseSetInfo(
      {
        ...target('Sun', 20, 90, 'solar-system'),
        body: Body.Sun,
      },
      new Observer(37.7749, -122.4194, 0),
      new Date('2026-06-27T12:00:00Z'),
    )

    expect(formatRiseSetLabel(info)).toMatch(/^R \d{2}:\d{2} S \d{2}:\d{2}$/)
  })
})

describe('computeTonightHighlights', () => {
  it('returns at most the requested number of non-Sun highlights', () => {
    const highlights = computeTonightHighlights(
      [
        { ...target('Sun', 50, 180, 'solar-system'), body: Body.Sun },
        { ...target('Moon', 40, 170, 'solar-system'), body: Body.Moon },
        { ...target('Mars', 35, 160, 'solar-system'), body: Body.Mars },
        { ...target('Sirius', 45, 150), magnitude: -1.44 },
        { ...target('Orion', 30, 155, 'constellation') },
      ],
      3,
    )

    expect(highlights).toHaveLength(3)
    expect(highlights).not.toContain('Sun')
    expect(highlights).toContain('Moon')
  })
})
