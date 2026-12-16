import { dirFromEmitter, isHorizontal, move, reflect, type Dir, type Mirror } from "./direction.js";
import { cellAt, type Level } from "./level.js";

/** Mirrors placed by the player, keyed by `"x,y"`. */
export type Placed = ReadonlyMap<string, Mirror>;

export const cellKey = (x: number, y: number): string => `${x},${y}`;

/** Bit flags in `Trace.lit`: how light passes through a cell. */
export const LIT_HORIZONTAL = 1;
export const LIT_VERTICAL = 2;
/** Light touches the cell's contents (mirror, target) rather than just crossing open floor. */
export const LIT_NODE = 4;

export interface Trace {
  /** Cell key -> OR of the LIT_* flags for every cell the beam entered. */
  lit: Map<string, number>;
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
 * Follows the beam from the emitter. Walls, emitters and targets absorb it (a heavy target `O` needs
 * beams from two different directions); splitters (`%` like
 * `/`, `&` like `\`) let it continue and also send a reflected copy on its way.
 * Each (cell, direction) pair is visited at most once, so the trace always terminates.
 */
export function trace(level: Level, placed: Placed = new Map()): Trace {
  const hits = new Map<string, Set<Dir>>();
  const lit = new Map<string, number>();
  const light = (x: number, y: number, flag: number): void => {
    lit.set(cellKey(x, y), (lit.get(cellKey(x, y)) ?? 0) | flag);
  };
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
      if (ch === "o" || ch === "O") {
        light(x, y, LIT_NODE);
        const k = cellKey(x, y);
        if (!hits.has(k)) hits.set(k, new Set());
        hits.get(k)!.add(dir);
        break;
      }
      if (ch === "/" || ch === "\\") {
        light(x, y, LIT_NODE);
        dir = reflect(dir, ch);
      } else if (ch === "%" || ch === "&") {
        // Beam splitter: half-silvered mirror. One beam carries on, one is reflected.
        light(x, y, LIT_NODE);
        queue.push({ x, y, dir: reflect(dir, ch === "%" ? "/" : "\\") });
      } else {
        light(x, y, isHorizontal(dir) ? LIT_HORIZONTAL : LIT_VERTICAL);
      }
    }
  }

  const isLit = (t: { x: number; y: number; heavy: boolean }): boolean =>
    (hits.get(cellKey(t.x, t.y))?.size ?? 0) >= (t.heavy ? 2 : 1);
  return { hits, lit, solved: level.targets.every(isLit) };
}
