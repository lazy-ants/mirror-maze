import type { Game } from "./game.js";
import type { Mirror } from "./direction.js";
import { solve } from "./solver.js";

export type Hint =
  | { kind: "solved" }
  | { kind: "place"; x: number; y: number; mirror: Mirror }
  | { kind: "remove"; x: number; y: number }
  | { kind: "unknown" };

const BUDGET = 200_000;

/**
 * Suggests the next move.
 *
 * - If the mirrors on the board can still be extended into a solution, hint the next placement.
 * - Otherwise one of the placed mirrors is in the way: hint removing the most recently added one
 *   that is not part of a solution found from scratch.
 */
export function hint(game: Game): Hint {
  if (game.solved) return { kind: "solved" };

  const ahead = solve(game.level, game.placed, { maxNodes: BUDGET });
  if (ahead.solution !== null && ahead.solution.length > 0) {
    const [first] = ahead.solution;
    return { kind: "place", ...first! };
  }

  const fresh = solve(game.level, new Map(), { maxNodes: BUDGET });
  if (fresh.solution === null) return { kind: "unknown" };

  const wanted = new Set(fresh.solution.map((m) => `${m.x},${m.y}${m.mirror}`));
  const placed = [...game.placed].reverse();
  for (const [key, mirror] of placed) {
    if (!wanted.has(key + mirror)) {
      const [x, y] = key.split(",").map(Number) as [number, number];
      return { kind: "remove", x, y };
    }
  }
  return { kind: "unknown" };
}
