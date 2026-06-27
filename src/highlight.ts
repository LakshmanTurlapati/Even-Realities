export interface HighlightCandidate {
  name: string
  x: number
  y: number
  radius: number
  kind: 'star' | 'solar-system'
}

export interface HighlightedObject extends HighlightCandidate {
  distanceSquared: number
}

function isValidCandidate(
  candidate: HighlightCandidate,
  width: number,
  height: number,
): boolean {
  return (
    candidate.name.trim().length > 0 &&
    Number.isFinite(candidate.x) &&
    Number.isFinite(candidate.y) &&
    Number.isFinite(candidate.radius) &&
    candidate.radius > 0 &&
    candidate.x >= 0 &&
    candidate.x <= width &&
    candidate.y >= 0 &&
    candidate.y <= height
  )
}

export function findNearestHighlightCandidate(
  candidates: HighlightCandidate[],
  width: number,
  height: number,
): HighlightedObject | null {
  if (width <= 0 || height <= 0) return null

  const centerX = width / 2
  const centerY = height / 2
  let nearest: HighlightedObject | null = null

  for (const candidate of candidates) {
    if (!isValidCandidate(candidate, width, height)) continue

    const dx = candidate.x - centerX
    const dy = candidate.y - centerY
    const distanceSquared = dx * dx + dy * dy

    if (nearest === null || distanceSquared < nearest.distanceSquared) {
      nearest = {
        ...candidate,
        name: candidate.name.trim(),
        distanceSquared,
      }
    }
  }

  return nearest
}
