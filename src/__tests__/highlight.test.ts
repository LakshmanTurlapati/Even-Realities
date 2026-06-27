import { describe, expect, it } from 'vitest'
import {
  findNearestHighlightCandidate,
  type HighlightCandidate,
} from '../highlight'

const CANVAS_W = 576
const CANVAS_H = 288

function candidate(
  name: string,
  x: number,
  y: number,
  radius = 4,
): HighlightCandidate {
  return { name, x, y, radius, kind: 'star' }
}

describe('findNearestHighlightCandidate', () => {
  it('chooses the valid candidate nearest to the canvas center', () => {
    const highlighted = findNearestHighlightCandidate(
      [
        candidate('Sirius', 50, 50),
        candidate('Vega', 300, 150),
        candidate('Polaris', 500, 200),
      ],
      CANVAS_W,
      CANVAS_H,
    )

    expect(highlighted?.name).toBe('Vega')
    expect(highlighted?.distanceSquared).toBe((300 - 288) ** 2 + (150 - 144) ** 2)
  })

  it('returns null when no candidates are supplied', () => {
    expect(findNearestHighlightCandidate([], CANVAS_W, CANVAS_H)).toBeNull()
  })

  it('ignores candidates outside the canvas bounds', () => {
    const highlighted = findNearestHighlightCandidate(
      [
        candidate('Off Left', -1, 144),
        candidate('Off Right', 577, 144),
        candidate('Off Top', 288, -1),
        candidate('Off Bottom', 288, 289),
        candidate('Moon', 290, 145, 5),
      ],
      CANVAS_W,
      CANVAS_H,
    )

    expect(highlighted?.name).toBe('Moon')
  })

  it('ignores candidates with non-finite coordinates or radius', () => {
    const highlighted = findNearestHighlightCandidate(
      [
        candidate('Bad X', Number.NaN, 144),
        candidate('Bad Y', 288, Number.POSITIVE_INFINITY),
        candidate('Bad Radius', 288, 144, Number.NEGATIVE_INFINITY),
        candidate('No Radius', 288, 144, 0),
        candidate('Saturn', 300, 160, 4),
      ],
      CANVAS_W,
      CANVAS_H,
    )

    expect(highlighted?.name).toBe('Saturn')
  })

  it('keeps input-order tie behavior for equal distances', () => {
    const highlighted = findNearestHighlightCandidate(
      [
        candidate('First', 278, 144),
        candidate('Second', 298, 144),
      ],
      CANVAS_W,
      CANVAS_H,
    )

    expect(highlighted?.name).toBe('First')
  })

  it('returns null for invalid canvas dimensions', () => {
    expect(findNearestHighlightCandidate([candidate('Sirius', 288, 144)], 0, 288))
      .toBeNull()
    expect(findNearestHighlightCandidate([candidate('Sirius', 288, 144)], 576, 0))
      .toBeNull()
  })
})
