import { MIRRORS, type Mirror } from "./direction.js";
import { cellAt, type Level } from "./level.js";
import { cellKey, trace, type Trace } from "./tracer.js";

/** One playthrough of a level: which mirrors the player has placed and what the beam does. */
export class Game {
  readonly level: Level;
  private readonly placedMap = new Map<string, Mirror>();
  private cached: Trace | undefined;

  constructor(level: Level) {
    this.level = level;
  }

  get placed(): ReadonlyMap<string, Mirror> {
    return this.placedMap;
  }

  mirrorAt(x: number, y: number): Mirror | undefined {
    return this.placedMap.get(cellKey(x, y));
  }

  used(mirror: Mirror): number {
    let n = 0;
    for (const m of this.placedMap.values()) if (m === mirror) n++;
    return n;
  }

  remaining(mirror: Mirror): number {
    return this.level.inventory[mirror] - this.used(mirror);
  }

  get mirrorsUsed(): number {
    return MIRRORS.reduce((sum, m) => sum + this.used(m), 0);
  }

  /** Mirrors only go on empty floor ('.'), never on walls, targets or fixed pieces. */
  canPlace(x: number, y: number, mirror: Mirror): boolean {
    if (cellAt(this.level, x, y) !== ".") return false;
    if (this.mirrorAt(x, y) === mirror) return false;
    return this.remaining(mirror) > 0;
  }

  /** Places (or replaces with) `mirror`. Returns false when the move is not allowed. */
  place(x: number, y: number, mirror: Mirror): boolean {
    if (!this.canPlace(x, y, mirror)) return false;
    this.placedMap.set(cellKey(x, y), mirror);
    this.cached = undefined;
    return true;
  }

  remove(x: number, y: number): boolean {
    const removed = this.placedMap.delete(cellKey(x, y));
    if (removed) this.cached = undefined;
    return removed;
  }

  trace(): Trace {
    this.cached ??= trace(this.level, this.placedMap);
    return this.cached;
  }

  get solved(): boolean {
    return this.trace().solved;
  }
}
