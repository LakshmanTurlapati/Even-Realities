/**
 * Sensor processing for head pitch and compass heading tracking.
 *
 * Pure math functions with no DOM or SDK dependencies:
 * - computePitch: extract pitch angle from accelerometer gravity vector
 * - extractCompassHeading: extract compass heading from DeviceOrientationEvent
 * - complementaryFilter: smooth noisy sensor readings (pitch or heading)
 * - applyDeadband: suppress re-renders on micro-movements (configurable threshold)
 * - createDeadband: backward-compatible deadband with 0.5 degree threshold
 *
 * Phase 2 Plan 01 -- G2 IMU head pitch integration.
 * Phase 3 Plan 01 -- Phone compass heading and sensor fusion.
 */

/** State for the complementary filter (tracks the smoothed pitch). */
export interface PitchState {
  filteredPitch: number
}

/** State for the deadband filter (tracks the last emitted pitch). */
export interface DeadbandFilter {
  lastEmittedPitch: number | null
}

/** Generic deadband state (tracks the last emitted value). */
export interface DeadbandState {
  lastEmitted: number | null
}

/**
 * Compass event shape for extracting heading.
 *
 * Mirrors the relevant fields of DeviceOrientationEvent without importing
 * the DOM type (which is unavailable in test environments). In main.ts,
 * the real DeviceOrientationEvent is cast to this interface.
 */
export interface CompassEvent {
  /** iOS compass heading (0-360, 0=north, clockwise). Present on iOS Safari/WebView. */
  webkitCompassHeading?: number | null
  /** Device orientation alpha (0-360). On Android with absolute=true, heading = 360 - alpha. */
  alpha?: number | null
  /** Whether the orientation is relative to the Earth's coordinate frame. */
  absolute?: boolean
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
 * Extract compass heading from a DeviceOrientationEvent.
 *
 * Heading is in degrees, 0-360, where 0=north and increases clockwise.
 *
 * Priority:
 * 1. iOS: event.webkitCompassHeading (direct compass heading)
 * 2. Android: (360 - event.alpha) when event.absolute is true
 * 3. Returns null if neither source provides a finite heading
 *
 * All numeric values validated with Number.isFinite (T-03-01 threat mitigation).
 *
 * @param event - CompassEvent with optional webkitCompassHeading, alpha, absolute
 * @returns Heading in degrees (0-360) or null if unavailable
 */
export function extractCompassHeading(event: CompassEvent): number | null {
  // iOS path: webkitCompassHeading
  if (event.webkitCompassHeading != null && Number.isFinite(event.webkitCompassHeading)) {
    return ((event.webkitCompassHeading % 360) + 360) % 360
  }

  // Android path: alpha with absolute=true
  if (event.absolute === true && event.alpha != null && Number.isFinite(event.alpha)) {
    const heading = 360 - event.alpha
    return ((heading % 360) + 360) % 360
  }

  return null
}

/**
 * Generic deadband filter with configurable threshold.
 *
 * Only passes through values that differ from the last emitted value
 * by strictly more than the given threshold. Prevents BLE thrashing
 * from sensor noise.
 *
 * Immutable -- returns a new filter object, never mutates the input.
 *
 * @param newValue - Filtered sensor value to evaluate
 * @param filter - Current deadband state
 * @param threshold - Minimum delta to pass through (exclusive: delta must be > threshold)
 * @returns Object with `passed` (the value if it passed, null if suppressed)
 *          and `filter` (the updated or unchanged deadband state)
 */
export function applyDeadband(
  newValue: number,
  filter: DeadbandState,
  threshold: number,
): { passed: number | null; filter: DeadbandState } {
  if (filter.lastEmitted === null) {
    return { passed: newValue, filter: { lastEmitted: newValue } }
  }
  const delta = Math.abs(newValue - filter.lastEmitted)
  if (delta > threshold) {
    return { passed: newValue, filter: { lastEmitted: newValue } }
  }
  return { passed: null, filter }
}

/**
 * Deadband filter to suppress re-renders on micro-movements.
 *
 * Thin wrapper around applyDeadband with a hardcoded 0.5 degree threshold.
 * Maintained for backward compatibility with Phase 2 code.
 *
 * @param newPitch - Filtered pitch value to evaluate
 * @param filter - Current deadband state (DeadbandFilter with lastEmittedPitch)
 * @returns Object with `passed` (the pitch if it passed, null if suppressed)
 *          and `filter` (the updated or unchanged deadband state)
 */
export function createDeadband(
  newPitch: number,
  filter: DeadbandFilter,
): { passed: number | null; filter: DeadbandFilter } {
  // Convert DeadbandFilter (pitch-specific) to DeadbandState (generic)
  const genericState: DeadbandState = { lastEmitted: filter.lastEmittedPitch }
  const result = applyDeadband(newPitch, genericState, 0.5)
  // Convert back to DeadbandFilter for backward compatibility
  return {
    passed: result.passed,
    filter: { lastEmittedPitch: result.filter.lastEmitted },
  }
}
