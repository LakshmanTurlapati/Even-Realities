import { Body, Illumination, MoonPhase } from 'astronomy-engine'

export type MoonPhaseName =
  | 'New Moon'
  | 'Waxing Crescent'
  | 'First Quarter'
  | 'Waxing Gibbous'
  | 'Full Moon'
  | 'Waning Gibbous'
  | 'Last Quarter'
  | 'Waning Crescent'

export interface MoonPhaseInfo {
  phaseName: MoonPhaseName
  illuminationPercent: number
  phaseAngle: number
}

const PHASE_NAMES: MoonPhaseName[] = [
  'New Moon',
  'Waxing Crescent',
  'First Quarter',
  'Waxing Gibbous',
  'Full Moon',
  'Waning Gibbous',
  'Last Quarter',
  'Waning Crescent',
]

function normalizePhaseAngle(phaseAngle: number): number {
  return ((phaseAngle % 360) + 360) % 360
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value))
}

export function getMoonPhaseName(phaseAngle: number): MoonPhaseName {
  const normalized = normalizePhaseAngle(phaseAngle)
  const sector = Math.floor((normalized + 22.5) / 45) % PHASE_NAMES.length
  return PHASE_NAMES[sector]
}

export function getMoonPhaseInfo(date: Date): MoonPhaseInfo {
  const phaseAngle = MoonPhase(date)
  const illumination = Illumination(Body.Moon, date)
  const illuminationPercent = clampPercent(
    Math.round(illumination.phase_fraction * 100),
  )

  return {
    phaseName: getMoonPhaseName(phaseAngle),
    illuminationPercent,
    phaseAngle,
  }
}

export function formatMoonHudLabel(info: MoonPhaseInfo): string {
  return `Moon ${info.phaseName} ${info.illuminationPercent}%`
}
