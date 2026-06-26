import { describe, it, expect } from 'vitest'
import { projectAllSky } from '../stars'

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
