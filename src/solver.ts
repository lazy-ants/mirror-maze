import { MIRRORS, type Mirror } from "./direction.js";
import { cellAt, type Level } from "./level.js";
import { trace, type Placed } from "./tracer.js";

export interface Move {
  x: number;
  y: number;
  mirror: Mirror;
}

export interface SolveResult {
  /** Mirrors to place, in order, or null when the level cannot be solved. */
  solution: Move[] | null;
  /** Number of board positions examined. */
  nodes: number;
  /**
   * False when the search hit `maxNodes` and gave up: a null solution then means "unknown",
   * not "impossible".
   */
  complete: boolean;
}

export interface SolveOptions {
  /** Stop after examining this many positions. Unlimited by default. */
  maxNodes?: number;
}

/**
 * Finds the smallest set of extra mirrors that lights every target.
 *
 * A mirror only matters if the beam reaches its cell, so each step only tries cells that are
 * currently lit. Iterative deepening (0, 1, 2, ... mirrors) returns a minimal solution.
 * Mirrors already in `initial` are kept as they are and count against the inventory.
 */
export function solve(
  level: Level,
  initial: Placed = new Map(),
  { maxNodes = Infinity }: SolveOptions = {},
): SolveResult {
  const placed = new Map(initial);
  const left: Record<Mirror, number> = { ...level.inventory };
  for (const m of placed.values()) left[m]--;
  const path: Move[] = [];
  let nodes = 0;
  let aborted = false;

  const search = (depth: number): boolean => {
    if (nodes >= maxNodes) {
      aborted = true;
      return false;
    }
    nodes++;
    const t = trace(level, placed);
    if (t.solved) return true;
    if (depth === 0) return false;

    const cells = [...t.lit.keys()]
      .filter((k) => !placed.has(k))
      .map((k) => k.split(",").map(Number) as [number, number])
      .filter(([x, y]) => cellAt(level, x, y) === ".")
      .sort((a, b) => a[1] - b[1] || a[0] - b[0]);

    for (const [x, y] of cells) {
      for (const mirror of MIRRORS) {
        if (left[mirror] === 0) continue;
        const key = `${x},${y}`;
        placed.set(key, mirror);
        left[mirror]--;
        path.push({ x, y, mirror });
        if (search(depth - 1)) return true;
        path.pop();
        left[mirror]++;
        placed.delete(key);
        if (aborted) return false;
      }
    }
    return false;
  };

  const maxDepth = left["/"] + left["\\"];
  for (let limit = 0; limit <= maxDepth; limit++) {
    if (search(limit)) return { solution: [...path], nodes, complete: true };
    if (aborted) break;
  }
  return { solution: null, nodes, complete: !aborted };
}
