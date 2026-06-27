/**
 * Compass calibration logic for phone-to-glasses offset correction.
 *
 * The phone compass heading drifts depending on pocket orientation. This module
 * computes a single-point calibration offset by comparing the expected azimuth
 * (user facing north = 0) to the actual phone compass reading.
 *
 * Pure math functions with no DOM or SDK dependencies:
 * - computeCompassOffset: calculate offset from expected vs actual heading
 * - applyCompassOffset: apply offset to raw heading readings
 * - saveCalibration: persist offset to localStorage
 * - loadCalibration: load offset from localStorage (with validation)
 *
 * Phase 5 Plan 01 -- Compass calibration wizard.
 */

/** localStorage key for persisted calibration data. */
export const CALIBRATION_STORAGE_KEY = 'stargazer_compass_calibration'

/**
 * Compute the compass offset needed to correct the phone heading.
 *
 * Given the expected azimuth (what the user is facing, e.g. 0 for north)
 * and the actual phone compass heading, returns the offset in degrees
 * normalized to [-180, 180].
 *
 * Formula: ((expectedAzimuth - actualHeading + 540) % 360) - 180
 *
 * Examples:
 *   computeCompassOffset(0, 350) -> 10  (phone reads 350 facing north)
 *   computeCompassOffset(0, 10)  -> -10 (phone reads 10 facing north)
 *   computeCompassOffset(0, 0)   -> 0   (already calibrated)
 *
 * @param expectedAzimuth - The true azimuth the user is facing (degrees)
 * @param actualHeading - The phone's raw compass heading (degrees)
 * @returns Offset in degrees, normalized to [-180, 180]
 */
export function computeCompassOffset(expectedAzimuth: number, actualHeading: number): number {
  return ((expectedAzimuth - actualHeading + 540) % 360) - 180
}

/**
 * Apply a compass offset to a raw heading reading.
 *
 * Adds the offset and normalizes the result to [0, 360).
 *
 * Formula: ((rawHeading + offset) % 360 + 360) % 360
 *
 * Examples:
 *   applyCompassOffset(350, 10)  -> 0   (corrected to north)
 *   applyCompassOffset(10, -10)  -> 0   (corrected to north)
 *   applyCompassOffset(5, -10)   -> 355 (wraps correctly)
 *
 * @param rawHeading - Uncorrected compass heading in degrees
 * @param offset - Calibration offset from computeCompassOffset
 * @returns Corrected heading in degrees, normalized to [0, 360)
 */
export function applyCompassOffset(rawHeading: number, offset: number): number {
  return ((rawHeading + offset) % 360 + 360) % 360
}

/**
 * Save calibration offset to localStorage.
 *
 * Stores as JSON: { offset: <number> }
 *
 * @param offset - Calibration offset in degrees
 */
export function saveCalibration(offset: number): void {
  localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify({ offset }))
}

/**
 * Load calibration offset from localStorage.
 *
 * Returns the stored offset number, or null if:
 * - Nothing is stored
 * - Stored data is not valid JSON
 * - JSON does not contain a finite numeric offset field
 *
 * T-05-01 threat mitigation: validates offset with Number.isFinite
 * to prevent NaN/Infinity from corrupted localStorage data.
 *
 * @returns Stored offset in degrees, or null if unavailable/invalid
 */
export function loadCalibration(): number | null {
  try {
    const raw = localStorage.getItem(CALIBRATION_STORAGE_KEY)
    if (raw === null) return null

    const parsed = JSON.parse(raw) as { offset?: unknown }
    if (typeof parsed.offset !== 'number' || !Number.isFinite(parsed.offset)) {
      return null
    }

    return parsed.offset
  } catch {
    return null
  }
}
