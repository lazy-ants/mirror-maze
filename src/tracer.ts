import { dirFromEmitter, move, reflect, type Dir, type Mirror } from "./direction.js";
import { cellAt, type Level } from "./level.js";

/** Mirrors placed by the player, keyed by `"x,y"`. */
export type Placed = ReadonlyMap<string, Mirror>;

export const cellKey = (x: number, y: number): string => `${x},${y}`;

export interface Trace {
  /** Target cell key -> directions the beam was travelling when it arrived. */
  hits: Map<string, Set<Dir>>;
  /** True when every target is lit. */
  solved: boolean;
}

interface Beam {
  x: number;
  y: number;
  dir: Dir;
}

/**
 * Follows the beam from the emitter. Walls, other emitters and targets absorb it.
 * Each (cell, direction) pair is visited at most once, so the trace always terminates.
 */
export function trace(level: Level, placed: Placed = new Map()): Trace {
  const hits = new Map<string, Set<Dir>>();
  const seen = new Set<number>();
  const queue: Beam[] = [{ ...level.emitter }];

  while (queue.length > 0) {
    let { x, y, dir } = queue.pop()!;
    for (;;) {
      ({ x, y } = move(x, y, dir));
      const state = (y * level.width + x) * 4 + dir;
      if (x < 0 || y < 0 || x >= level.width || y >= level.height || seen.has(state)) break;
      seen.add(state);

      const ch = placed.get(cellKey(x, y)) ?? cellAt(level, x, y);
      if (ch === "#" || dirFromEmitter(ch) !== undefined) break;
      if (ch === "o") {
        const k = cellKey(x, y);
        if (!hits.has(k)) hits.set(k, new Set());
        hits.get(k)!.add(dir);
        break;
      }
      if (ch === "/" || ch === "\\") dir = reflect(dir, ch);
    }
  }

  return { hits, solved: level.targets.every((t) => hits.has(cellKey(t.x, t.y))) };
}
