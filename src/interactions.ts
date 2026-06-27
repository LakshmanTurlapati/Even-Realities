/**
 * Interaction state helpers for display modes, star density, HUD text, and
 * cardinal direction markers.
 *
 * This module is intentionally pure: no DOM, Canvas, or Even Hub SDK access.
 */

import { PX_PER_DEG } from './stars'
import type { StarPosition } from './stars'

export const DISPLAY_MODES = ['all', 'stars', 'constellations', 'planets'] as const
export type DisplayMode = typeof DISPLAY_MODES[number]

export type MagnitudeDirection = 'more' | 'fewer'

export interface CardinalMarker {
  label: 'N' | 'E' | 'S' | 'W'
  x: number
  y: number
}

const MAGNITUDE_MIN = 1.0
const MAGNITUDE_MAX = 4.0
const MAGNITUDE_STEP = 0.5

const CARDINAL_DIRECTIONS: readonly { label: CardinalMarker['label']; azimuth: number }[] = [
  { label: 'N', azimuth: 0 },
  { label: 'E', azimuth: 90 },
  { label: 'S', azimuth: 180 },
  { label: 'W', azimuth: 270 },
] as const

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function roundToHalfStep(value: number): number {
  return Math.round(value * 2) / 2
}

function shortestAzimuthDelta(targetAzimuth: number, heading: number): number {
  return ((targetAzimuth - heading + 540) % 360) - 180
}

/** Return the next display mode in temple-tap cycle order. */
export function nextDisplayMode(mode: DisplayMode): DisplayMode {
  const currentIndex = DISPLAY_MODES.indexOf(mode)
  const nextIndex = (currentIndex + 1) % DISPLAY_MODES.length
  return DISPLAY_MODES[nextIndex]
}

/** Adjust the visible star magnitude limit in 0.5-mag bounded steps. */
export function adjustMagnitudeLimit(
  current: number,
  direction: MagnitudeDirection,
): number {
  const delta = direction === 'more' ? MAGNITUDE_STEP : -MAGNITUDE_STEP
  return clamp(roundToHalfStep(current + delta), MAGNITUDE_MIN, MAGNITUDE_MAX)
}

/** Keep only star positions at or brighter than the active magnitude limit. */
export function filterStarsByMagnitude(
  starPositions: StarPosition[],
  magnitudeLimit: number,
): StarPosition[] {
  return starPositions.filter((position) => position.star.vmag <= magnitudeLimit)
}

/** Format compact canvas HUD text for the active interaction state. */
export function formatHudLabel(mode: DisplayMode, magnitudeLimit: number): string {
  const modeLabel: Record<DisplayMode, string> = {
    all: 'ALL',
    stars: 'STARS',
    constellations: 'CONST',
    planets: 'PLANETS',
  }
  return `${modeLabel[mode]} m${magnitudeLimit.toFixed(1)}`
}

/**
 * Project N/E/S/W markers into the current horizontal field of view.
 *
 * Markers use current pitch only for the same cosine horizontal compression as
 * stars; their y position stays near the top edge as an orientation HUD layer.
 */
export function getVisibleCardinalMarkers(
  heading: number,
  pitch: number,
  canvasWidth: number,
  canvasHeight: number,
): CardinalMarker[] {
  const centerX = canvasWidth / 2
  const markerY = Math.min(18, Math.max(10, canvasHeight * 0.0625))
  const cosPitch = Math.cos(pitch * Math.PI / 180)
  const markers: CardinalMarker[] = []

  for (const direction of CARDINAL_DIRECTIONS) {
    const deltaAz = shortestAzimuthDelta(direction.azimuth, heading)
    const x = centerX + deltaAz * cosPitch * PX_PER_DEG
    if (x < 0 || x > canvasWidth) continue

    const adjustedX = x < 56 && direction.label === 'N' ? 56 : x
    markers.push({
      label: direction.label,
      x: adjustedX,
      y: markerY,
    })
  }

  return markers
}
