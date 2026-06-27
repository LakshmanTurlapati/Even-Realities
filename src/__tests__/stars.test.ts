import { describe, it, expect } from 'vitest'
import { projectAllSky, projectToViewport, PX_PER_DEG } from '../stars'

describe('projectAllSky', () => {
  it('projects north horizon midway up', () => {
    const result = projectAllSky(0, 45, 576, 288)
    expect(result).not.toBeNull()
    expect(result!.x).toBe(0)
    expect(result!.y).toBe(144)
  })

  it('projects south, center horizontally', () => {
    const result = projectAllSky(180, 45, 576, 288)
    expect(result).not.toBeNull()
    expect(result!.x).toBe(288)
    expect(result!.y).toBe(144)
  })

  it('projects east at horizon (bottom of canvas)', () => {
    const result = projectAllSky(90, 0, 576, 288)
    expect(result).not.toBeNull()
    expect(result!.x).toBe(144)
    expect(result!.y).toBe(288)
  })

  it('projects north zenith to top-left', () => {
    const result = projectAllSky(0, 90, 576, 288)
    expect(result).not.toBeNull()
    expect(result!.x).toBe(0)
    expect(result!.y).toBe(0)
  })

  it('returns null for stars below horizon', () => {
    const result = projectAllSky(0, -10, 576, 288)
    expect(result).toBeNull()
  })
})

describe('projectToViewport', () => {
  const CANVAS_W = 576
  const CANVAS_H = 288

  it('projects star at exact look direction to canvas center', () => {
    // Star at the same azimuth and altitude as look direction -> center of canvas
    const result = projectToViewport(180, 45, 180, 45, CANVAS_W, CANVAS_H)
    expect(result).not.toBeNull()
    expect(result!.x).toBeCloseTo(288, 0)
    expect(result!.y).toBeCloseTo(144, 0)
  })

  it('projects star 5 degrees right of look azimuth', () => {
    // Star 5 degrees east of look direction at same altitude (lookAlt=0)
    // dx = 5 * cos(0) * PX_PER_DEG = 5 * 1 * PX_PER_DEG
    const result = projectToViewport(185, 45, 180, 45, CANVAS_W, CANVAS_H)
    expect(result).not.toBeNull()
    const expectedX = 288 + 5 * Math.cos(45 * Math.PI / 180) * PX_PER_DEG
    expect(result!.x).toBeCloseTo(expectedX, 1)
    expect(result!.y).toBeCloseTo(144, 1)
  })

  it('projects star 5 degrees above look altitude', () => {
    // Star 5 degrees higher than look altitude at same azimuth
    // dy = -5 * PX_PER_DEG (negative because canvas y inverts)
    const result = projectToViewport(180, 50, 180, 45, CANVAS_W, CANVAS_H)
    expect(result).not.toBeNull()
    expect(result!.x).toBeCloseTo(288, 1)
    const expectedY = 144 - 5 * PX_PER_DEG
    expect(result!.y).toBeCloseTo(expectedY, 1)
  })

  it('returns null for star outside horizontal FOV', () => {
    // Star 20 degrees away in azimuth (lookAlt=0 so no cosine compression)
    // Half horizontal FOV = 576 / (2 * PX_PER_DEG) = 13.75 degrees
    // 20 degrees > 13.75 -> culled
    const result = projectToViewport(200, 45, 180, 45, CANVAS_W, CANVAS_H)
    expect(result).toBeNull()
  })

  it('returns null for star outside vertical FOV', () => {
    // Star 10 degrees above look direction
    // Half vertical FOV = 288 / (2 * PX_PER_DEG) = ~6.87 degrees
    // 10 degrees > 6.87 -> culled
    const result = projectToViewport(180, 55, 180, 45, CANVAS_W, CANVAS_H)
    expect(result).toBeNull()
  })

  it('handles azimuth wrap-around: look 355, star 5 (delta +10)', () => {
    // Looking at azimuth 355, star at azimuth 5
    // Shortest angular difference: ((5 - 355 + 540) % 360) - 180 = (190 % 360) - 180 = +10
    // Star should appear to the right of center
    const result = projectToViewport(5, 45, 355, 45, CANVAS_W, CANVAS_H)
    expect(result).not.toBeNull()
    const expectedX = 288 + 10 * Math.cos(45 * Math.PI / 180) * PX_PER_DEG
    expect(result!.x).toBeCloseTo(expectedX, 1)
  })

  it('handles azimuth wrap-around: look 5, star 355 (delta -10)', () => {
    // Looking at azimuth 5, star at azimuth 355
    // Shortest angular difference: ((355 - 5 + 540) % 360) - 180 = (890 % 360) - 180 = 170 - 180 = -10
    // Star should appear to the left of center
    const result = projectToViewport(355, 45, 5, 45, CANVAS_W, CANVAS_H)
    expect(result).not.toBeNull()
    const expectedX = 288 + (-10) * Math.cos(45 * Math.PI / 180) * PX_PER_DEG
    expect(result!.x).toBeCloseTo(expectedX, 1)
  })

  it('includes star exactly at FOV edge', () => {
    // Star exactly at the edge of horizontal FOV (at lookAlt=0, no cosine compression)
    // Half horizontal FOV = 576 / (2 * PX_PER_DEG) = 13.75 degrees
    // dx = 13.75 * cos(0) * PX_PER_DEG = 13.75 * PX_PER_DEG = 288 (exactly canvas edge)
    // x = 288 + 288 = 576 -> at boundary, should be included (<= not <)
    const halfFovH = CANVAS_W / (2 * PX_PER_DEG)
    const result = projectToViewport(180 + halfFovH, 0, 180, 0, CANVAS_W, CANVAS_H)
    expect(result).not.toBeNull()
    expect(result!.x).toBeCloseTo(576, 0)
  })

  it('compresses horizontal spacing at high altitude via cosine correction', () => {
    // At lookAlt=60, cos(60) = 0.5
    // A 5-degree azimuth offset at alt=60 should produce half the pixel offset
    // compared to the same offset at alt=0
    const resultHighAlt = projectToViewport(185, 60, 180, 60, CANVAS_W, CANVAS_H)
    const resultLowAlt = projectToViewport(185, 0, 180, 0, CANVAS_W, CANVAS_H)
    expect(resultHighAlt).not.toBeNull()
    expect(resultLowAlt).not.toBeNull()
    // The x-displacement from center should be half at 60 degrees altitude
    const dxHigh = resultHighAlt!.x - 288
    const dxLow = resultLowAlt!.x - 288
    expect(dxHigh / dxLow).toBeCloseTo(0.5, 2)
  })

  it('returns null for star below horizon', () => {
    const result = projectToViewport(180, -5, 180, 10, CANVAS_W, CANVAS_H)
    expect(result).toBeNull()
  })
})
