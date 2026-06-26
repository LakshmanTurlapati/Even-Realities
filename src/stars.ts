/**
 * Star catalog loading and position computation.
 *
 * Loads the pre-filtered Hipparcos catalog (mag <= 4.0, ~500 stars) and
 * computes horizontal coordinates (altitude/azimuth) via astronomy-engine.
 */

import { Horizon, Observer } from 'astronomy-engine'
import type { CatalogStar } from './types'
import starData from './data/stars.json'

/** Computed star position in horizontal coordinates. */
export interface StarPosition {
  star: CatalogStar
  altitude: number
  azimuth: number
}

/**
 * Load the bundled Hipparcos star catalog.
 *
 * Returns the static JSON import typed as CatalogStar[].
 * The catalog is pre-filtered to visual magnitude <= 4.0 (~500 entries).
 */
export function loadCatalog(): CatalogStar[] {
  return starData as CatalogStar[]
}

/**
 * Compute horizontal coordinates (altitude/azimuth) for catalog stars.
 *
 * Uses astronomy-engine's Horizon() function which handles precession,
 * nutation, aberration, and atmospheric refraction.
 *
 * Returns only stars above the horizon (altitude > 0).
 *
 * @param stars - Array of catalog stars with RA (hours) and Dec (degrees)
 * @param observer - astronomy-engine Observer (latitude, longitude, elevation)
 * @param time - Observation date/time
 */
export function computeStarPositions(
  stars: CatalogStar[],
  observer: Observer,
  time: Date,
): StarPosition[] {
  const results: StarPosition[] = []
  for (const star of stars) {
    const horiz = Horizon(time, observer, star.ra, star.dec, 'normal')
    if (horiz.altitude > 0) {
      results.push({
        star,
        altitude: horiz.altitude,
        azimuth: horiz.azimuth,
      })
    }
  }
  return results
}

/**
 * Project a star's horizontal coordinates onto the full-sky canvas.
 *
 * Uses a simple linear all-sky projection for Phase 1:
 *   x = (azimuth / 360) * canvasWidth
 *   y = canvasHeight - (altitude / 90) * canvasHeight
 *
 * This maps the entire visible hemisphere onto the canvas.
 * Phase 4 will replace this with a real FOV-based projection.
 *
 * @returns Pixel coordinates {x, y} or null if below the horizon
 */
export function projectAllSky(
  azimuth: number,
  altitude: number,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } | null {
  if (altitude < 0) return null
  const x = (azimuth / 360) * canvasWidth
  const y = canvasHeight - (altitude / 90) * canvasHeight
  return { x, y }
}
