import type { Point } from "../schema/records";

const directions = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
} as const;

export function spatialNeighbor<T extends Point & { id: string }>(
  origin: T,
  candidates: readonly T[],
  direction: keyof typeof directions,
) {
  const [dx, dy] = directions[direction];
  let nearest: T | undefined;
  let score = Infinity;
  for (const candidate of candidates) {
    if (candidate.id === origin.id) continue;
    const x = candidate.x - origin.x;
    const y = candidate.y - origin.y;
    const distance = Math.hypot(x, y);
    const projection = x * dx + y * dy;
    if (distance === 0 || projection / distance < 0.5) continue;
    const degrees =
      (Math.acos(Math.min(1, projection / distance)) * 180) / Math.PI;
    const candidateScore = distance + 0.5 * degrees;
    if (
      candidateScore < score ||
      (candidateScore === score && nearest && candidate.id < nearest.id)
    ) {
      nearest = candidate;
      score = candidateScore;
    }
  }
  return nearest;
}
