import { MIRRORS, type Mirror } from "./direction.js";
import { cellAt, type Level } from "./level.js";
import { cellKey, trace, type Trace } from "./tracer.js";

interface Change {
  key: string;
  before: Mirror | undefined;
  after: Mirror | undefined;
}

/** One playthrough of a level: which mirrors the player has placed and what the beam does. */
export class Game {
  readonly level: Level;
  private readonly placedMap = new Map<string, Mirror>();
  private cached: Trace | undefined;
  /** Board cursor used by the keyboard UI. */
  cursor: { x: number; y: number };
  private readonly undoStack: Change[] = [];
  private redoStack: Change[] = [];

  constructor(level: Level) {
    this.level = level;
    this.cursor = firstFreeCell(level);
  }

  moveCursor(dx: number, dy: number): void {
    this.cursor = {
      x: Math.min(this.level.width - 1, Math.max(0, this.cursor.x + dx)),
      y: Math.min(this.level.height - 1, Math.max(0, this.cursor.y + dy)),
    };
  }

  /** Places `mirror` under the cursor, or takes it away again if the same kind is already there. */
  toggleAtCursor(mirror: Mirror): boolean {
    const { x, y } = this.cursor;
    return this.mirrorAt(x, y) === mirror ? this.remove(x, y) : this.place(x, y, mirror);
  }

  removeAtCursor(): boolean {
    return this.remove(this.cursor.x, this.cursor.y);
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
    this.record(cellKey(x, y), mirror);
    return true;
  }

  remove(x: number, y: number): boolean {
    const key = cellKey(x, y);
    if (!this.placedMap.has(key)) return false;
    this.record(key, undefined);
    return true;
  }

  /** Number of moves made so far (what `undo` can still take back). */
  get moves(): number {
    return this.undoStack.length;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(): boolean {
    const change = this.undoStack.pop();
    if (change === undefined) return false;
    this.apply(change.key, change.before);
    this.redoStack.push(change);
    return true;
  }

  redo(): boolean {
    const change = this.redoStack.pop();
    if (change === undefined) return false;
    this.apply(change.key, change.after);
    this.undoStack.push(change);
    return true;
  }

  /** Takes every mirror off the board and forgets the history. */
  reset(): void {
    this.placedMap.clear();
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.cached = undefined;
  }

  private record(key: string, after: Mirror | undefined): void {
    this.undoStack.push({ key, before: this.placedMap.get(key), after });
    this.redoStack = [];
    this.apply(key, after);
  }

  private apply(key: string, mirror: Mirror | undefined): void {
    if (mirror === undefined) this.placedMap.delete(key);
    else this.placedMap.set(key, mirror);
    this.cached = undefined;
  }

  trace(): Trace {
    this.cached ??= trace(this.level, this.placedMap);
    return this.cached;
  }

  get solved(): boolean {
    return this.trace().solved;
  }
}

/** First empty floor cell in reading order: a sensible place to start the cursor. */
function firstFreeCell(level: Level): { x: number; y: number } {
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) if (cellAt(level, x, y) === ".") return { x, y };
  }
  return { x: level.emitter.x, y: level.emitter.y };
}
