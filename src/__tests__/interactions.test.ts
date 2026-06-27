/**
 * Tests for src/interactions.ts -- display mode cycling, magnitude density,
 * HUD label formatting, and cardinal direction marker projection.
 */

import { describe, it, expect } from 'vitest'
import {
  DISPLAY_MODES,
  adjustMagnitudeLimit,
  filterStarsByMagnitude,
  formatHudLabel,
  getVisibleCardinalMarkers,
  nextDisplayMode,
} from '../interactions'
import type { StarPosition } from '../stars'

function makeStarPosition(hip: number, vmag: number): StarPosition {
  return {
    star: { hip, ra: 0, dec: 0, vmag },
    altitude: 45,
    azimuth: 180,
  }
}

describe('display mode helpers', () => {
  it('declares the display modes in tap-cycle order', () => {
    expect(DISPLAY_MODES).toEqual(['all', 'stars', 'constellations', 'planets'])
  })

  it('cycles all -> stars -> constellations -> planets -> all', () => {
    expect(nextDisplayMode('all')).toBe('stars')
    expect(nextDisplayMode('stars')).toBe('constellations')
    expect(nextDisplayMode('constellations')).toBe('planets')
    expect(nextDisplayMode('planets')).toBe('all')
  })
})

describe('magnitude limit helpers', () => {
  it('raises magnitude limit by 0.5 when showing more stars', () => {
    expect(adjustMagnitudeLimit(2.0, 'more')).toBe(2.5)
  })

  it('lowers magnitude limit by 0.5 when showing fewer stars', () => {
    expect(adjustMagnitudeLimit(2.0, 'fewer')).toBe(1.5)
  })

  it('clamps magnitude limit to 4.0 maximum', () => {
    expect(adjustMagnitudeLimit(4.0, 'more')).toBe(4.0)
    expect(adjustMagnitudeLimit(3.8, 'more')).toBe(4.0)
  })

  it('clamps magnitude limit to 1.0 minimum', () => {
    expect(adjustMagnitudeLimit(1.0, 'fewer')).toBe(1.0)
    expect(adjustMagnitudeLimit(1.2, 'fewer')).toBe(1.0)
  })

  it('filters star positions to stars at or brighter than the active limit', () => {
    const stars = [
      makeStarPosition(1, 0.5),
      makeStarPosition(2, 2.0),
      makeStarPosition(3, 2.1),
      makeStarPosition(4, 4.0),
    ]

    expect(filterStarsByMagnitude(stars, 2.0).map((pos) => pos.star.hip)).toEqual([1, 2])
  })
})

describe('HUD labels', () => {
  it('formats all mode with one decimal magnitude', () => {
    expect(formatHudLabel('all', 4)).toBe('ALL m4.0')
  })

  it('formats stars mode', () => {
    expect(formatHudLabel('stars', 2.5)).toBe('STARS m2.5')
  })

  it('formats constellations mode compactly', () => {
    expect(formatHudLabel('constellations', 4)).toBe('CONST m4.0')
  })

  it('formats planets mode', () => {
    expect(formatHudLabel('planets', 3)).toBe('PLANETS m3.0')
  })
})

describe('cardinal marker projection', () => {
  const CANVAS_W = 576
  const CANVAS_H = 288

  it('shows north near center when heading north', () => {
    const markers = getVisibleCardinalMarkers(0, 0, CANVAS_W, CANVAS_H)
    const north = markers.find((marker) => marker.label === 'N')

    expect(north).toBeDefined()
    expect(north!.x).toBeCloseTo(CANVAS_W / 2, 1)
    expect(north!.y).toBeGreaterThan(0)
    expect(north!.y).toBeLessThan(CANVAS_H / 2)
  })

  it('shows east near center when heading east', () => {
    const markers = getVisibleCardinalMarkers(90, 0, CANVAS_W, CANVAS_H)
    const east = markers.find((marker) => marker.label === 'E')

    expect(east).toBeDefined()
    expect(east!.x).toBeCloseTo(CANVAS_W / 2, 1)
  })

  it('handles wrap-around around north', () => {
    const markers = getVisibleCardinalMarkers(355, 0, CANVAS_W, CANVAS_H)
    const north = markers.find((marker) => marker.label === 'N')

    expect(north).toBeDefined()
    expect(north!.x).toBeGreaterThan(CANVAS_W / 2)
  })

  it('excludes markers outside the horizontal FOV', () => {
    const markers = getVisibleCardinalMarkers(45, 0, CANVAS_W, CANVAS_H)

    expect(markers).toEqual([])
  })

  it('compresses horizontal spacing at high pitch', () => {
    const lowPitch = getVisibleCardinalMarkers(355, 0, CANVAS_W, CANVAS_H)
    const highPitch = getVisibleCardinalMarkers(355, 60, CANVAS_W, CANVAS_H)
    const lowNorth = lowPitch.find((marker) => marker.label === 'N')!
    const highNorth = highPitch.find((marker) => marker.label === 'N')!

    expect(highNorth.x - CANVAS_W / 2).toBeLessThan(lowNorth.x - CANVAS_W / 2)
  })
})
