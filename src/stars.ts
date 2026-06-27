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

/** Pixels per degree for the FOV-based projection (576px / 27.5 degree horizontal FOV). */
export const PX_PER_DEG = 576 / 27.5

/**
 * Project a star's horizontal coordinates onto the viewport canvas using FOV-based projection.
 *
 * Maps star alt/az to canvas pixel coordinates relative to the current look direction.
 * Uses cosine correction to compress horizontal spacing at high altitudes (convergence
 * of azimuth lines toward zenith). Stars outside the viewport FOV are culled (return null).
 *
 * Handles azimuth wrap-around at the 0/360 boundary using shortest angular difference.
 *
 * @param starAz - Star azimuth in degrees (0-360)
 * @param starAlt - Star altitude in degrees (-90 to +90)
 * @param lookAz - Look direction azimuth in degrees (0-360)
 * @param lookAlt - Look direction altitude in degrees (-90 to +90)
 * @param canvasWidth - Canvas width in pixels (576)
 * @param canvasHeight - Canvas height in pixels (288)
 * @returns Pixel coordinates {x, y} or null if outside FOV or below horizon
 */
export function projectToViewport(
  starAz: number,
  starAlt: number,
  lookAz: number,
  lookAlt: number,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } | null {
  // Below horizon: not visible
  if (starAlt < 0) return null

  // Azimuth delta with wrap-around (shortest angular difference in [-180, 180])
  const deltaAz = ((starAz - lookAz + 540) % 360) - 180

  // Altitude delta
  const deltaAlt = starAlt - lookAlt

  // Pixel offsets with cosine correction for azimuth convergence at high altitude
  const dx = deltaAz * Math.cos(lookAlt * Math.PI / 180) * PX_PER_DEG
  const dy = -deltaAlt * PX_PER_DEG // negative: up in sky = lower y pixel

  // Canvas position relative to center
  const x = canvasWidth / 2 + dx
  const y = canvasHeight / 2 + dy

  // FOV culling: outside canvas bounds
  if (x < 0 || x > canvasWidth || y < 0 || y > canvasHeight) return null

  return { x, y }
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
