/**
 * Solar system object position computation.
 *
 * Computes altitude/azimuth for the 5 naked-eye planets (Mercury, Venus, Mars,
 * Jupiter, Saturn), the Sun, and the Moon using astronomy-engine's Equator + Horizon
 * pipeline. Returns only above-horizon objects for rendering on the G2 display.
 */

import { Body, Equator, Horizon, Observer } from 'astronomy-engine'
import type { SolarSystemPosition } from './types'

/** Configuration for each solar system body to compute and render. */
interface SolarSystemBodyConfig {
  /** astronomy-engine Body enum value */
  body: Body
  /** Human-readable display name */
  name: string
  /** Canvas dot radius in pixels */
  radius: number
  /** Visual symbol: 'filled' circle or 'open' (stroked) circle */
  symbol: 'filled' | 'open'
}

/**
 * The 7 solar system bodies visible to the naked eye.
 *
 * Each entry defines the astronomy-engine Body enum, display name,
 * rendering radius, and symbol type for the G2 display.
 */
export const SOLAR_SYSTEM_BODIES: readonly SolarSystemBodyConfig[] = [
  { body: Body.Mercury, name: 'Mercury', radius: 4, symbol: 'filled' },
  { body: Body.Venus, name: 'Venus', radius: 4, symbol: 'filled' },
  { body: Body.Mars, name: 'Mars', radius: 4, symbol: 'filled' },
  { body: Body.Jupiter, name: 'Jupiter', radius: 4, symbol: 'filled' },
  { body: Body.Saturn, name: 'Saturn', radius: 4, symbol: 'filled' },
  { body: Body.Sun, name: 'Sun', radius: 6, symbol: 'open' },
  { body: Body.Moon, name: 'Moon', radius: 5, symbol: 'filled' },
] as const

/**
 * Compute horizontal coordinates (altitude/azimuth) for solar system bodies.
 *
 * Uses astronomy-engine's two-step pipeline:
 * 1. Equator() to get RA/Dec (of-date, with aberration correction)
 * 2. Horizon() to convert RA/Dec to alt/az for the observer's location
 *
 * Returns only bodies above the horizon (altitude > 0).
 *
 * @param observer - astronomy-engine Observer (latitude, longitude, elevation)
 * @param time - Observation date/time
 * @returns Array of SolarSystemPosition for above-horizon bodies
 */
export function computeSolarSystemPositions(
  observer: Observer,
  time: Date,
): SolarSystemPosition[] {
  const results: SolarSystemPosition[] = []

  for (const config of SOLAR_SYSTEM_BODIES) {
    // Step 1: Get equatorial coordinates (of-date, with aberration)
    const eq = Equator(config.body, time, observer, true, true)

    // Step 2: Convert RA/Dec to horizontal coordinates (alt/az)
    const horiz = Horizon(time, observer, eq.ra, eq.dec, 'normal')

    // Only include objects above the horizon
    if (horiz.altitude > 0) {
      results.push({
        body: config.name,
        altitude: horiz.altitude,
        azimuth: horiz.azimuth,
        radius: config.radius,
        symbol: config.symbol,
      })
    }
  }

  return results
}
