/**
 * Constellation line, centroid, and named-star label helpers.
 *
 * Loads bundled western constellation line data as Hipparcos ID pairs and
 * computes canvas-space render inputs from the current projected star field.
 */

import constellationData from './data/constellations.json'
import { projectToViewport } from './stars'
import type { StarPosition } from './stars'
import type { RenderedStar } from './types'

/** Bundled constellation line data keyed by IAU abbreviation. */
export interface ConstellationData {
  lines: Record<string, number[][]>
  names: Record<string, string>
}

/** A visible constellation line segment projected onto the canvas. */
export interface ConstellationSegment {
  x1: number
  y1: number
  x2: number
  y2: number
}

/** A constellation name projected near the center of its visible line pattern. */
export interface ConstellationCentroid {
  name: string
  x: number
  y: number
}

/** A named catalog star projected onto the canvas for label rendering. */
export interface NamedStarLabel {
  name: string
  x: number
  y: number
}

/** Load the bundled western constellation line data. */
export function loadConstellations(): ConstellationData {
  return constellationData as ConstellationData
}

function buildHipMap(starPositions: StarPosition[]): Map<number, StarPosition> {
  const byHip = new Map<number, StarPosition>()
  for (const position of starPositions) {
    byHip.set(position.star.hip, position)
  }
  return byHip
}

function projectStarPosition(
  position: StarPosition,
  lookAz: number,
  lookAlt: number,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } | null {
  return projectToViewport(
    position.azimuth,
    position.altitude,
    lookAz,
    lookAlt,
    canvasWidth,
    canvasHeight,
  )
}

/**
 * Compute visible constellation line segments for the current field of view.
 *
 * A segment is returned only when both endpoint HIP IDs exist in the supplied
 * star positions and both endpoints project onto the current viewport.
 */
export function getVisibleSegments(
  lines: Record<string, number[][]>,
  starPositions: StarPosition[],
  lookAz: number,
  lookAlt: number,
  canvasWidth: number,
  canvasHeight: number,
): ConstellationSegment[] {
  const byHip = buildHipMap(starPositions)
  const segments: ConstellationSegment[] = []

  for (const pairs of Object.values(lines)) {
    for (const pair of pairs) {
      const hip1 = pair[0]
      const hip2 = pair[1]
      const first = byHip.get(hip1)
      const second = byHip.get(hip2)
      if (!first || !second) continue

      const projectedFirst = projectStarPosition(
        first,
        lookAz,
        lookAlt,
        canvasWidth,
        canvasHeight,
      )
      if (!projectedFirst) continue

      const projectedSecond = projectStarPosition(
        second,
        lookAz,
        lookAlt,
        canvasWidth,
        canvasHeight,
      )
      if (!projectedSecond) continue

      segments.push({
        x1: projectedFirst.x,
        y1: projectedFirst.y,
        x2: projectedSecond.x,
        y2: projectedSecond.y,
      })
    }
  }

  return segments
}

/**
 * Compute constellation label positions from visible line pattern members.
 *
 * A constellation gets a label only after at least two of its line segments are
 * visible. The centroid is the average of unique projected member stars.
 */
export function computeConstellationCentroids(
  lines: Record<string, number[][]>,
  names: Record<string, string>,
  starPositions: StarPosition[],
  lookAz: number,
  lookAlt: number,
  canvasWidth: number,
  canvasHeight: number,
): ConstellationCentroid[] {
  const byHip = buildHipMap(starPositions)
  const centroids: ConstellationCentroid[] = []

  for (const [abbr, pairs] of Object.entries(lines)) {
    const visibleMembers = new Map<number, { x: number; y: number }>()
    let visibleSegmentCount = 0

    for (const pair of pairs) {
      const hip1 = pair[0]
      const hip2 = pair[1]
      const first = byHip.get(hip1)
      const second = byHip.get(hip2)
      if (!first || !second) continue

      const projectedFirst = projectStarPosition(
        first,
        lookAz,
        lookAlt,
        canvasWidth,
        canvasHeight,
      )
      if (!projectedFirst) continue

      const projectedSecond = projectStarPosition(
        second,
        lookAz,
        lookAlt,
        canvasWidth,
        canvasHeight,
      )
      if (!projectedSecond) continue

      visibleSegmentCount++
      visibleMembers.set(hip1, projectedFirst)
      visibleMembers.set(hip2, projectedSecond)
    }

    if (visibleSegmentCount < 2 || visibleMembers.size === 0) continue

    let xTotal = 0
    let yTotal = 0
    for (const member of visibleMembers.values()) {
      xTotal += member.x
      yTotal += member.y
    }

    centroids.push({
      name: names[abbr] ?? abbr,
      x: xTotal / visibleMembers.size,
      y: yTotal / visibleMembers.size,
    })
  }

  return centroids
}

/** Return canvas label data for rendered stars with non-empty proper names. */
export function getNamedStars(renderedStars: RenderedStar[]): NamedStarLabel[] {
  return renderedStars
    .filter((star) => typeof star.name === 'string' && star.name.trim().length > 0)
    .map((star) => ({
      name: star.name!.trim(),
      x: star.x,
      y: star.y,
    }))
}
