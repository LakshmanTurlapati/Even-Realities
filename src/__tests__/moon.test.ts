import { describe, expect, it } from 'vitest'
import {
  formatMoonHudLabel,
  getMoonPhaseInfo,
  getMoonPhaseName,
} from '../moon'
import type { MoonPhaseName } from '../moon'

describe('getMoonPhaseName', () => {
  it.each([
    [0, 'New Moon'],
    [45, 'Waxing Crescent'],
    [90, 'First Quarter'],
    [135, 'Waxing Gibbous'],
    [180, 'Full Moon'],
    [225, 'Waning Gibbous'],
    [270, 'Last Quarter'],
    [315, 'Waning Crescent'],
  ] satisfies Array<[number, MoonPhaseName]>)(
    'maps %d degrees to %s',
    (angle, expected) => {
      expect(getMoonPhaseName(angle)).toBe(expected)
    },
  )

  it('wraps angles near 360 degrees to new moon', () => {
    expect(getMoonPhaseName(359.9)).toBe('New Moon')
  })

  it('normalizes negative angles before selecting the phase name', () => {
    expect(getMoonPhaseName(-45)).toBe('Waning Crescent')
  })
})

describe('formatMoonHudLabel', () => {
  it('formats a compact moon HUD label with a whole illumination percentage', () => {
    expect(
      formatMoonHudLabel({
        phaseName: 'Waxing Gibbous',
        illuminationPercent: 86,
        phaseAngle: 135,
      }),
    ).toBe('Moon Waxing Gibbous 86%')
  })
})

describe('getMoonPhaseInfo', () => {
  it('returns a finite phase angle, known phase name, and clamped illumination percentage', () => {
    const info = getMoonPhaseInfo(new Date('2026-06-27T04:00:00Z'))
    const phaseNames: MoonPhaseName[] = [
      'New Moon',
      'Waxing Crescent',
      'First Quarter',
      'Waxing Gibbous',
      'Full Moon',
      'Waning Gibbous',
      'Last Quarter',
      'Waning Crescent',
    ]

    expect(Number.isFinite(info.phaseAngle)).toBe(true)
    expect(phaseNames).toContain(info.phaseName)
    expect(info.illuminationPercent).toBeGreaterThanOrEqual(0)
    expect(info.illuminationPercent).toBeLessThanOrEqual(100)
  })
})
