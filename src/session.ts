import { Game } from "./game.js";
import { hint } from "./hint.js";
import { cellAt } from "./level.js";
import type { Action } from "./input.js";
import { parOf, type LoadedLevel } from "./levels.js";
import { renderGame, renderSelect } from "./render.js";
import { recordSolved, type Progress } from "./storage.js";
import type { Theme } from "./theme.js";

export interface SessionOptions {
  /** Zero-based level to start on. */
  start?: number;
  /** Called with the new progress whenever a level is solved with a new best. */
  onProgress?: (progress: Progress) => void;
  /** Par lookup; injectable so tests do not have to run the solver. */
  par?: (level: LoadedLevel) => number | null;
}

export type Outcome = "continue" | "quit";
export type Mode = "play" | "select";

/** The state machine behind the terminal UI: no I/O, so it can be driven from tests. */
export class Session {
  readonly levels: readonly LoadedLevel[];
  progress: Progress;
  index: number;
  game: Game;
  message = "";
  mode: Mode = "play";
  /** Highlighted row in the level list. */
  selected = 0;
  private recorded = false;
  private readonly onProgress: (progress: Progress) => void;
  private readonly parFor: (level: LoadedLevel) => number | null;

  constructor(levels: readonly LoadedLevel[], progress: Progress, options: SessionOptions = {}) {
    if (levels.length === 0) throw new Error("no levels to play");
    this.levels = levels;
    this.progress = progress;
    this.onProgress = options.onProgress ?? (() => {});
    this.parFor = options.par ?? ((l) => parOf(l.level));
    const start = options.start ?? 0;
    if (!Number.isInteger(start) || start < 0 || start >= levels.length) {
      throw new RangeError(`level ${start + 1} does not exist (1-${levels.length})`);
    }
    this.index = start;
    this.game = new Game(levels[start]!.level);
  }

  get current(): LoadedLevel {
    return this.levels[this.index]!;
  }

  load(index: number): void {
    this.index = index;
    this.game = new Game(this.current.level);
    this.recorded = false;
    this.message = "";
  }

  handle(action: Action): Outcome {
    this.message = "";
    if (this.mode === "select") return this.handleSelect(action);
    switch (action.type) {
      case "quit":
        return "quit";
      case "move":
        this.game.moveCursor(action.dx, action.dy);
        break;
      case "place":
        if (!this.game.toggleAtCursor(action.mirror)) this.message = this.whyNotPlaced(action.mirror);
        break;
      case "remove":
        if (!this.game.removeAtCursor()) this.message = "Nothing to remove here.";
        break;
      case "undo":
        if (!this.game.undo()) this.message = "Nothing to undo.";
        break;
      case "redo":
        if (!this.game.redo()) this.message = "Nothing to redo.";
        break;
      case "restart":
        this.game.reset();
        this.recorded = false;
        break;
      case "hint":
        this.message = this.describeHint();
        break;
      case "next":
        if (this.index + 1 < this.levels.length) this.load(this.index + 1);
        else this.message = "That was the last level. Well done!";
        break;
      case "prev":
        if (this.index > 0) this.load(this.index - 1);
        else this.message = "This is the first level.";
        break;
      case "levels":
        this.mode = "select";
        this.selected = this.index;
        break;
      default:
        break;
    }
    this.recordWin();
    return "continue";
  }

  private handleSelect(action: Action): Outcome {
    const last = this.levels.length - 1;
    switch (action.type) {
      case "quit":
        return "quit";
      case "move":
        this.selected = Math.min(last, Math.max(0, this.selected + (action.dy !== 0 ? action.dy : action.dx)));
        break;
      case "confirm":
        this.load(this.selected);
        this.mode = "play";
        break;
      case "back":
      case "levels":
        this.mode = "play";
        break;
      default:
        break;
    }
    return "continue";
  }

  screen(theme: Theme): string {
    if (this.mode === "select") {
      return renderSelect(this.levels, this.progress, this.selected, theme, (l) => this.parFor(l));
    }
    const par = this.parFor(this.current);
    return renderGame(this.game, theme, {
      index: this.index,
      total: this.levels.length,
      ...(par === null ? {} : { par }),
      message: this.message,
    });
  }

  private recordWin(): void {
    if (!this.game.solved || this.recorded) return;
    this.recorded = true;
    const next = recordSolved(this.progress, this.current.id, this.game.mirrorsUsed);
    if (next !== this.progress) {
      this.progress = next;
      this.onProgress(next);
    }
  }

  private whyNotPlaced(mirror: "/" | "\\"): string {
    const { x, y } = this.game.cursor;
    if (this.game.level.inventory[mirror] === 0) return `This level has no ${mirror} mirrors.`;
    if (cellAt(this.game.level, x, y) !== ".") return "Mirrors only fit on empty floor.";
    return `No ${mirror} mirrors left. Remove one first.`;
  }

  private describeHint(): string {
    const h = hint(this.game);
    switch (h.kind) {
      case "solved":
        return "Already solved.";
      case "place":
        return `Try a ${h.mirror} at column ${h.x + 1}, row ${h.y + 1}.`;
      case "remove":
        return `Take the mirror at column ${h.x + 1}, row ${h.y + 1} away; it is in the way.`;
      case "unknown":
        return "No hint available for this position.";
    }
  }
}
