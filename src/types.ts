/**
 * Stargazer shared type contracts.
 *
 * These interfaces define the data shapes used across the rendering pipeline,
 * from raw catalog data through position computation to canvas rendering.
 */

/** A star entry from the pre-filtered Hipparcos catalog (mag <= 4.0). */
export interface CatalogStar {
  /** Hipparcos catalog ID */
  hip: number
  /** Right ascension in hours (0-24) */
  ra: number
  /** Declination in degrees (-90 to +90) */
  dec: number
  /** Visual magnitude (lower = brighter, can be negative for brightest stars) */
  vmag: number
  /** Proper name for well-known bright stars (e.g., "Sirius", "Polaris") */
  name?: string
}

/** A star projected onto the canvas for rendering. */
export interface RenderedStar {
  /** Canvas pixel x coordinate */
  x: number
  /** Canvas pixel y coordinate */
  y: number
  /** Dot radius from magnitude sizing formula */
  radius: number
  /** Visual magnitude (carried through for debugging) */
  vmag: number
  /** Proper name if this is a named bright star */
  name?: string
}

/** Configuration for the 2x2 tile grid used to fill the G2 display. */
export interface TileConfig {
  /** Tile pixel width (288 for 2-column layout) */
  width: number
  /** Tile pixel height (144 for 2-row layout) */
  height: number
  /** Number of tile columns */
  cols: number
  /** Number of tile rows */
  rows: number
  /** First ImageContainer ID for tiles (IDs are sequential from this value) */
  containerIdStart: number
}

/** Fused look direction from compass heading and IMU pitch. */
export interface LookDirection {
  /** Compass azimuth in degrees (0-360, 0=north, clockwise) */
  azimuth: number
  /** Head pitch altitude in degrees (-90 to +90, positive = looking up) */
  altitude: number
}

/** Viewport bounds in horizontal coordinates for filtering visible stars. */
export interface ViewportBounds {
  /** Minimum azimuth in degrees */
  azMin: number
  /** Maximum azimuth in degrees */
  azMax: number
  /** Minimum altitude in degrees */
  altMin: number
  /** Maximum altitude in degrees */
  altMax: number
}

/** A solar system object (planet, Sun, or Moon) with computed sky position. */
export interface SolarSystemPosition {
  /** Display name (e.g., "Mars", "Sun", "Moon") */
  body: string
  /** Altitude in degrees above horizon */
  altitude: number
  /** Azimuth in degrees (0-360, 0=north, clockwise) */
  azimuth: number
  /** Canvas dot radius: 4 for planets, 5 for Moon, 6 for Sun */
  radius: number
  /** Symbol type: 'filled' for planets/Moon, 'open' for Sun */
  symbol: 'filled' | 'open'
}

/**
 * Compute the canvas dot radius for a star based on its visual magnitude.
 *
 * Formula: radius = max(1, 3.5 - 0.6 * vmag)
 *
 * Brighter stars (lower/negative vmag) get larger dots.
 * Faint stars are clamped to a minimum radius of 1px.
 *
 * Examples:
 *   Sirius (vmag -1.46) -> ~4.38px
 *   Vega (vmag 0.03)    -> ~3.48px
 *   Mag 4.0 star        -> 1.1px
 *   Mag 5.0+ star       -> 1.0px (clamped)
 */
export function starRadius(vmag: number): number {
  return Math.max(1, 3.5 - 0.6 * vmag)
}
