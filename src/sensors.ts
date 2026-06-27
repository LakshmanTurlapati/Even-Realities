/**
 * IMU sensor processing for head pitch tracking.
 *
 * Pure math functions with no DOM or SDK dependencies:
 * - computePitch: extract pitch angle from accelerometer gravity vector
 * - complementaryFilter: smooth noisy pitch readings
 * - createDeadband: suppress re-renders on micro-movements
 *
 * Phase 2 Plan 01 -- G2 IMU head pitch integration.
 */

/** State for the complementary filter (tracks the smoothed pitch). */
export interface PitchState {
  filteredPitch: number
}

/** State for the deadband filter (tracks the last emitted pitch). */
export interface DeadbandFilter {
  lastEmittedPitch: number | null
}

/**
 * Compute head pitch angle from G2 IMU accelerometer data.
 *
 * The G2 glasses accelerometer reports x, y, z where gravity is the
 * dominant signal. When the user tilts their head up, the y-axis reads
 * negative (gravity shifts from -z toward -y). The formula produces:
 *   - Positive degrees for looking up
 *   - Negative degrees for looking down
 *   - ~0 degrees when level
 *
 * Validates all inputs with Number.isFinite (T-02-01 threat mitigation).
 *
 * @param x - Accelerometer x-axis value
 * @param y - Accelerometer y-axis value
 * @param z - Accelerometer z-axis value
 * @returns Pitch in degrees, or null if any input is non-finite
 */
export function computePitch(x: number, y: number, z: number): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    return null
  }
  return Math.atan2(-y, Math.sqrt(x * x + z * z)) * (180 / Math.PI)
}

/**
 * Apply a complementary (low-pass) filter to smooth raw pitch readings.
 *
 * Formula: filteredPitch = alpha * rawPitch + (1 - alpha) * previousFiltered
 *
 * On the first reading (state is null), initializes to the raw value.
 * Alpha of 0.2 means 80% of the previous filtered value is retained,
 * providing smooth tracking with ~5-reading settling time.
 *
 * @param rawPitch - Unfiltered pitch in degrees from computePitch
 * @param state - Previous filter state, or null for first reading
 * @param alpha - Blending factor (0-1), higher = more responsive
 * @returns New filter state with the smoothed pitch
 */
export function complementaryFilter(
  rawPitch: number,
  state: PitchState | null,
  alpha: number,
): PitchState {
  if (state === null) {
    return { filteredPitch: rawPitch }
  }
  return {
    filteredPitch: alpha * rawPitch + (1 - alpha) * state.filteredPitch,
  }
}

/**
 * Deadband filter to suppress re-renders on micro-movements.
 *
 * Only passes through pitch values that differ from the last emitted
 * value by strictly more than 0.5 degrees. Prevents BLE thrashing
 * from hand tremor and sensor noise.
 *
 * Immutable -- returns a new filter object, never mutates the input.
 *
 * @param newPitch - Filtered pitch value to evaluate
 * @param filter - Current deadband state
 * @returns Object with `passed` (the pitch if it passed, null if suppressed)
 *          and `filter` (the updated or unchanged deadband state)
 */
export function createDeadband(
  newPitch: number,
  filter: DeadbandFilter,
): { passed: number | null; filter: DeadbandFilter } {
  if (filter.lastEmittedPitch === null) {
    return { passed: newPitch, filter: { lastEmittedPitch: newPitch } }
  }
  const delta = Math.abs(newPitch - filter.lastEmittedPitch)
  if (delta > 0.5) {
    return { passed: newPitch, filter: { lastEmittedPitch: newPitch } }
  }
  return { passed: null, filter }
}
