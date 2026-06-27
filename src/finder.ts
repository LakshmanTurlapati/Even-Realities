import { Body, Observer, SearchRiseSet } from 'astronomy-engine'
import type { ConstellationData } from './constellations'
import { PX_PER_DEG } from './stars'
import type { StarPosition } from './stars'
import type { SolarSystemPosition } from './types'

export type FinderTargetKind = 'solar-system' | 'star' | 'constellation'
export type FinderDirection = 'next' | 'previous'

export interface FinderTarget {
  id: string
  name: string
  kind: FinderTargetKind
  altitude: number
  azimuth: number
  radius: number
  magnitude?: number
  body?: Body
}

export interface GuideArrow {
  glyph: '<' | '>' | '^' | 'v'
  x: number
  y: number
  targetName: string
}

export interface RiseSetInfo {
  rise: Date | null
  set: Date | null
}

export interface FinderBuildOptions {
  starLimit?: number
  constellationLimit?: number
}

const SOLAR_BODIES_BY_NAME: Record<string, Body> = {
  Mercury: Body.Mercury,
  Venus: Body.Venus,
  Mars: Body.Mars,
  Jupiter: Body.Jupiter,
  Saturn: Body.Saturn,
  Sun: Body.Sun,
  Moon: Body.Moon,
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function shortestAzimuthDelta(targetAzimuth: number, heading: number): number {
  return ((targetAzimuth - heading + 540) % 360) - 180
}

function circularMeanDegrees(values: number[]): number {
  let sinTotal = 0
  let cosTotal = 0

  for (const value of values) {
    const radians = value * Math.PI / 180
    sinTotal += Math.sin(radians)
    cosTotal += Math.cos(radians)
  }

  return (Math.atan2(sinTotal, cosTotal) * 180 / Math.PI + 360) % 360
}

function makeSolarSystemTargets(
  solarSystemPositions: SolarSystemPosition[],
): FinderTarget[] {
  return solarSystemPositions
    .filter((position) => SOLAR_BODIES_BY_NAME[position.body])
    .map((position) => ({
      id: `solar:${position.body.toLowerCase()}`,
      name: position.body,
      kind: 'solar-system' as const,
      altitude: position.altitude,
      azimuth: position.azimuth,
      radius: position.radius,
      body: SOLAR_BODIES_BY_NAME[position.body],
    }))
}

function makeNamedStarTargets(
  starPositions: StarPosition[],
  limit: number,
): FinderTarget[] {
  return starPositions
    .filter((position) => {
      const name = position.star.name?.trim()
      return name !== undefined && name.length > 0
    })
    .sort((a, b) => a.star.vmag - b.star.vmag)
    .slice(0, limit)
    .map((position) => ({
      id: `star:${position.star.hip}`,
      name: position.star.name!.trim(),
      kind: 'star' as const,
      altitude: position.altitude,
      azimuth: position.azimuth,
      radius: 5,
      magnitude: position.star.vmag,
    }))
}

function makeConstellationTargets(
  starPositions: StarPosition[],
  constellationData: ConstellationData,
  limit: number,
): FinderTarget[] {
  if (limit <= 0) return []

  const byHip = new Map<number, StarPosition>()
  for (const position of starPositions) {
    byHip.set(position.star.hip, position)
  }

  const targets: Array<FinderTarget & { memberCount: number }> = []

  for (const [abbr, pairs] of Object.entries(constellationData.lines)) {
    const members = new Map<number, StarPosition>()

    for (const pair of pairs) {
      const first = byHip.get(pair[0])
      const second = byHip.get(pair[1])
      if (first) members.set(pair[0], first)
      if (second) members.set(pair[1], second)
    }

    if (members.size < 2) continue

    const memberList = Array.from(members.values())
    const altitude =
      memberList.reduce((total, position) => total + position.altitude, 0) /
      memberList.length
    const azimuth = circularMeanDegrees(memberList.map((position) => position.azimuth))
    const name = constellationData.names[abbr] ?? abbr

    targets.push({
      id: `constellation:${abbr}`,
      name,
      kind: 'constellation',
      altitude,
      azimuth,
      radius: 7,
      memberCount: members.size,
    })
  }

  return targets
    .sort((a, b) => b.memberCount - a.memberCount || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ memberCount: _memberCount, ...target }) => target)
}

export function buildFinderTargets(
  starPositions: StarPosition[],
  solarSystemPositions: SolarSystemPosition[],
  constellationData: ConstellationData,
  options: FinderBuildOptions = {},
): FinderTarget[] {
  const starLimit = options.starLimit ?? 12
  const constellationLimit = options.constellationLimit ?? 8

  return [
    ...makeSolarSystemTargets(solarSystemPositions),
    ...makeNamedStarTargets(starPositions, starLimit),
    ...makeConstellationTargets(starPositions, constellationData, constellationLimit),
  ]
}

export function selectFinderTargetIndex(
  targets: FinderTarget[],
  currentIndex: number,
  direction: FinderDirection,
): number {
  if (targets.length === 0) return -1
  const safeIndex = currentIndex >= 0 && currentIndex < targets.length ? currentIndex : 0
  const delta = direction === 'next' ? 1 : -1
  return (safeIndex + delta + targets.length) % targets.length
}

export function computeGuideArrow(
  target: FinderTarget,
  lookAzimuth: number,
  lookAltitude: number,
  canvasWidth: number,
  canvasHeight: number,
): GuideArrow | null {
  const centerX = canvasWidth / 2
  const centerY = canvasHeight / 2
  const deltaAz = shortestAzimuthDelta(target.azimuth, lookAzimuth)
  const deltaAlt = target.altitude - lookAltitude
  const dx = deltaAz * Math.cos(lookAltitude * Math.PI / 180) * PX_PER_DEG
  const dy = -deltaAlt * PX_PER_DEG
  const projectedX = centerX + dx
  const projectedY = centerY + dy

  if (
    projectedX >= 0 &&
    projectedX <= canvasWidth &&
    projectedY >= 0 &&
    projectedY <= canvasHeight
  ) {
    return null
  }

  const horizontalPressure = Math.abs(dx) / (canvasWidth / 2)
  const verticalPressure = Math.abs(dy) / (canvasHeight / 2)

  if (horizontalPressure >= verticalPressure) {
    return {
      glyph: dx < 0 ? '<' : '>',
      x: dx < 0 ? 4 : canvasWidth - 10,
      y: clamp(projectedY, 14, canvasHeight - 14),
      targetName: target.name,
    }
  }

  return {
    glyph: dy < 0 ? '^' : 'v',
    x: clamp(projectedX, 14, canvasWidth - 14),
    y: dy < 0 ? 12 : canvasHeight - 6,
    targetName: target.name,
  }
}

export function computeRiseSetInfo(
  target: FinderTarget,
  observer: Observer,
  date: Date,
): RiseSetInfo | null {
  if (target.kind !== 'solar-system' || target.body === undefined) return null

  const rise = SearchRiseSet(target.body, observer, +1, date, 1)
  const set = SearchRiseSet(target.body, observer, -1, date, 1)

  return {
    rise: rise?.date ?? null,
    set: set?.date ?? null,
  }
}

function formatTime(date: Date | null): string {
  if (date === null) return '--:--'
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function formatRiseSetLabel(info: RiseSetInfo | null): string | null {
  if (info === null) return null
  if (info.rise === null && info.set === null) return null
  return `R ${formatTime(info.rise)} S ${formatTime(info.set)}`
}

function highlightScore(target: FinderTarget): number {
  if (target.name === 'Sun') return Number.NEGATIVE_INFINITY
  if (target.kind === 'solar-system') {
    const moonBoost = target.name === 'Moon' ? 20 : 0
    return 120 + moonBoost + target.altitude / 10
  }
  if (target.kind === 'star') {
    return 100 - (target.magnitude ?? 4) * 10 + target.altitude / 10
  }
  return 60 + target.altitude / 10
}

export function computeTonightHighlights(
  targets: FinderTarget[],
  maxCount: number,
): string[] {
  if (maxCount <= 0) return []

  return targets
    .map((target) => ({ target, score: highlightScore(target) }))
    .filter((entry) => Number.isFinite(entry.score))
    .sort((a, b) => b.score - a.score || a.target.name.localeCompare(b.target.name))
    .slice(0, maxCount)
    .map((entry) => entry.target.name)
}
