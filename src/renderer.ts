/**
 * Canvas 2D star field rendering, tile splitting, and PNG export.
 *
 * Renders magnitude-proportional green dots on a 576x288 canvas,
 * computes 2x2 tile regions, splits the canvas into tile sub-canvases,
 * and converts tiles to PNG byte arrays for pushing to the G2 display.
 */

import type {
  ConstellationCentroid,
  ConstellationSegment,
  NamedStarLabel,
} from './constellations'
import type { GuideArrow } from './finder'
import type { HighlightedObject } from './highlight'
import type { RenderedStar, TileConfig } from './types'

/** A solar system object projected onto the canvas for rendering. */
export interface RenderedSolarSystemObject {
  /** Canvas pixel x coordinate */
  x: number
  /** Canvas pixel y coordinate */
  y: number
  /** Dot radius in pixels */
  radius: number
  /** Symbol type: 'filled' circle or 'open' (stroked) circle */
  symbol: 'filled' | 'open'
  /** Display name for the label */
  name: string
}

/**
 * Render constellation line segments on top of the current canvas contents.
 *
 * This function does not clear the canvas. Callers should draw these after the
 * black background and before the final star-dot pass so dots sit above lines.
 */
export function renderConstellationLines(
  ctx: CanvasRenderingContext2D,
  segments: ConstellationSegment[],
): void {
  ctx.strokeStyle = '#00ff00'
  ctx.lineWidth = 1
  ctx.globalAlpha = 0.4

  for (const segment of segments) {
    ctx.beginPath()
    ctx.moveTo(segment.x1, segment.y1)
    ctx.lineTo(segment.x2, segment.y2)
    ctx.stroke()
  }

  ctx.globalAlpha = 1.0
}

/**
 * Render constellation names at their computed visible pattern centroids.
 *
 * This function does not clear the canvas and should be called after stars and
 * solar system objects have been drawn.
 */
export function renderConstellationLabels(
  ctx: CanvasRenderingContext2D,
  centroids: ConstellationCentroid[],
): void {
  ctx.font = '9px monospace'
  ctx.fillStyle = '#00ff00'
  ctx.globalAlpha = 0.7

  for (const centroid of centroids) {
    ctx.fillText(centroid.name, centroid.x, centroid.y)
  }

  ctx.globalAlpha = 1.0
}

/**
 * Render proper-name labels for bright catalog stars.
 *
 * Labels are placed right/up from the star by default, then shifted left when
 * they would overflow the 576px canvas right edge.
 */
export function renderStarLabels(
  ctx: CanvasRenderingContext2D,
  namedStars: NamedStarLabel[],
): void {
  ctx.font = '8px monospace'
  ctx.fillStyle = '#00ff00'

  for (const star of namedStars) {
    const labelWidth = star.name.length * 5
    const rightX = star.x + 8
    const leftX = star.x - 8 - labelWidth
    const labelY = star.y - 2

    if (rightX + labelWidth > 576) {
      ctx.fillText(star.name, leftX, labelY)
    } else {
      ctx.fillText(star.name, rightX, labelY)
    }
  }
}

/** Render compact interaction state text without clearing the canvas. */
export function renderHud(ctx: CanvasRenderingContext2D, label: string): void {
  ctx.font = '8px monospace'
  ctx.fillStyle = '#00ff00'
  ctx.fillText(label, 4, 10)
}

/** Render compact moon phase text on the second HUD row without clearing. */
export function renderMoonHud(ctx: CanvasRenderingContext2D, label: string): void {
  ctx.font = '8px monospace'
  ctx.fillStyle = '#00ff00'
  ctx.fillText(label, 4, 22)
}

/** Render projected cardinal direction markers without clearing the canvas. */
export function renderCardinalMarkers(
  ctx: CanvasRenderingContext2D,
  markers: { label: string; x: number; y: number }[],
): void {
  ctx.font = '9px monospace'
  ctx.fillStyle = '#00ff00'

  for (const marker of markers) {
    ctx.fillText(marker.label, marker.x, marker.y)
  }
}

/** Render a single highlighted object ring and compact label without clearing. */
export function renderHighlight(
  ctx: CanvasRenderingContext2D,
  highlighted: HighlightedObject | null,
): void {
  if (highlighted === null) return

  ctx.strokeStyle = '#00ff00'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(highlighted.x, highlighted.y, highlighted.radius + 4, 0, Math.PI * 2)
  ctx.stroke()

  ctx.font = '8px monospace'
  ctx.fillStyle = '#00ff00'
  const labelWidth = highlighted.name.length * 5
  const rightX = highlighted.x + highlighted.radius + 8
  const leftX = highlighted.x - highlighted.radius - 8 - labelWidth
  const labelY = highlighted.y + 10

  if (rightX + labelWidth > 576) {
    ctx.fillText(highlighted.name, leftX, labelY)
  } else {
    ctx.fillText(highlighted.name, rightX, labelY)
  }
}

/** Render selected finder target and optional rise/set text without clearing. */
export function renderFinderHud(
  ctx: CanvasRenderingContext2D,
  targetLabel: string | null,
  riseSetLabel: string | null,
): void {
  if (targetLabel === null) return

  ctx.font = '8px monospace'
  ctx.fillStyle = '#00ff00'
  ctx.fillText(`TGT ${targetLabel}`, 4, 34)

  if (riseSetLabel !== null) {
    ctx.fillText(riseSetLabel, 4, 46)
  }
}

/** Render an offscreen selected-target guide arrow without clearing. */
export function renderGuideArrow(
  ctx: CanvasRenderingContext2D,
  arrow: GuideArrow | null,
): void {
  if (arrow === null) return

  ctx.font = '10px monospace'
  ctx.fillStyle = '#00ff00'
  ctx.fillText(arrow.glyph, arrow.x, arrow.y)

  ctx.font = '8px monospace'
  const labelWidth = arrow.targetName.length * 5
  const rightX = arrow.x + 12
  const leftX = arrow.x - 8 - labelWidth
  const labelY = Math.max(10, Math.min(284, arrow.y))

  if (rightX + labelWidth > 576) {
    ctx.fillText(arrow.targetName, leftX, labelY)
  } else {
    ctx.fillText(arrow.targetName, rightX, labelY)
  }
}

/** Render compact launch highlights without clearing. */
export function renderTonightHighlights(
  ctx: CanvasRenderingContext2D,
  highlights: string[],
): void {
  if (highlights.length === 0) return

  ctx.font = '8px monospace'
  ctx.fillStyle = '#00ff00'
  ctx.fillText(`Tonight ${highlights.join(' ')}`, 4, 284)
}

/**
 * Render solar system objects (planets, Sun, Moon) on top of the existing star field.
 *
 * Draws each object as a green dot (filled or open circle) with a text label.
 * This function draws ON TOP of whatever is already on the canvas -- it does NOT
 * clear the canvas. Call after renderStarField().
 *
 * Labels are positioned to the right of the dot by default, but shift to the left
 * if the label would extend past the right edge of the canvas.
 *
 * @param ctx - 2D rendering context (same as used for renderStarField)
 * @param objects - Array of projected solar system objects with pixel positions
 */
export function renderSolarSystemObjects(
  ctx: CanvasRenderingContext2D,
  objects: RenderedSolarSystemObject[],
): void {
  ctx.font = '10px monospace'

  for (const obj of objects) {
    ctx.beginPath()
    ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2)

    if (obj.symbol === 'filled') {
      ctx.fillStyle = '#00ff00'
      ctx.fill()
    } else {
      // Open circle (stroked) for the Sun
      ctx.strokeStyle = '#00ff00'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }

    // Label positioning: right of dot by default, left if it would overflow
    ctx.fillStyle = '#00ff00'
    const labelWidth = obj.name.length * 6
    const rightX = obj.x + obj.radius + 4
    const leftX = obj.x - obj.radius - 4 - labelWidth
    const labelY = obj.y - 4

    if (rightX + labelWidth > 576) {
      // Would overflow right edge -- draw label to the left
      ctx.fillText(obj.name, leftX, labelY)
    } else {
      ctx.fillText(obj.name, rightX, labelY)
    }
  }
}

/** A computed tile region with source coordinates and container ID. */
export interface TileRegion {
  col: number
  row: number
  sx: number
  sy: number
  sw: number
  sh: number
  containerID: number
}

/**
 * Render a star field on the canvas.
 *
 * Fills the canvas with black (#000000) and draws green (#00ff00) filled
 * circles for each star, sized by the pre-computed radius (from starRadius).
 *
 * @param ctx - 2D rendering context for the target canvas
 * @param stars - Array of projected stars with pixel positions and radii
 * @param width - Canvas width in pixels (576)
 * @param height - Canvas height in pixels (288)
 */
export function renderStarField(
  ctx: CanvasRenderingContext2D,
  stars: RenderedStar[],
  width: number,
  height: number,
): void {
  // Black background
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, width, height)

  // Green star dots
  ctx.fillStyle = '#00ff00'
  for (const star of stars) {
    ctx.beginPath()
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
    ctx.fill()
  }
}

/**
 * Compute tile source regions for splitting a canvas into a grid.
 *
 * Pure function -- no DOM or Canvas dependencies. Returns tile regions
 * in row-major order with source coordinates and container IDs.
 *
 * @param sourceWidth - Full canvas width (576)
 * @param sourceHeight - Full canvas height (288)
 * @param config - Tile grid configuration (dimensions, grid size, ID offset)
 */
export function computeTileRegions(
  sourceWidth: number,
  sourceHeight: number,
  config: TileConfig,
): TileRegion[] {
  // sourceWidth and sourceHeight are used for validation context;
  // tile dimensions come from config
  void sourceWidth
  void sourceHeight

  const regions: TileRegion[] = []
  for (let row = 0; row < config.rows; row++) {
    for (let col = 0; col < config.cols; col++) {
      regions.push({
        col,
        row,
        sx: col * config.width,
        sy: row * config.height,
        sw: config.width,
        sh: config.height,
        containerID: config.containerIdStart + row * config.cols + col,
      })
    }
  }
  return regions
}

/**
 * Split a full canvas into tile sub-canvases.
 *
 * Uses computeTileRegions to determine source rectangles, then copies
 * each region to a new canvas element. Returns tiles in row-major order:
 * tile[0] = top-left, tile[1] = top-right, tile[2] = bottom-left, tile[3] = bottom-right.
 *
 * @param sourceCanvas - The full 576x288 star field canvas
 * @param config - Tile grid configuration
 */
export function splitToTiles(
  sourceCanvas: HTMLCanvasElement,
  config: TileConfig,
): HTMLCanvasElement[] {
  const regions = computeTileRegions(
    sourceCanvas.width,
    sourceCanvas.height,
    config,
  )

  return regions.map((region) => {
    const tileCanvas = document.createElement('canvas')
    tileCanvas.width = config.width
    tileCanvas.height = config.height
    const ctx = tileCanvas.getContext('2d')!
    ctx.drawImage(
      sourceCanvas,
      region.sx, region.sy, region.sw, region.sh,
      0, 0, config.width, config.height,
    )
    return tileCanvas
  })
}

/**
 * Convert a tile canvas to PNG bytes as a Uint8Array.
 *
 * Uses canvas.toDataURL("image/png") per the locked CONTEXT.md decision,
 * then decodes the base64 data URL to a Uint8Array.
 *
 * Returns via Promise.resolve() so callers can use async/await uniformly.
 *
 * @param tileCanvas - A single tile canvas (288x144)
 */
export function tileToBytes(tileCanvas: HTMLCanvasElement): Promise<Uint8Array> {
  const dataUrl = tileCanvas.toDataURL('image/png')
  // Strip the data URL prefix: "data:image/png;base64,"
  const base64 = dataUrl.split(',')[1]
  const binaryString = atob(base64)
  const bytes = new Uint8Array(binaryString.length)
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }
  return Promise.resolve(bytes)
}
