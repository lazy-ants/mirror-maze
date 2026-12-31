import { ARROWS, MIRRORS, dirFromEmitter } from "./direction.js";
import type { Game } from "./game.js";
import type { LoadedLevel } from "./levels.js";
import type { Progress } from "./storage.js";
import { cellAt } from "./level.js";
import type { Style, Theme } from "./theme.js";
import { LIT_HORIZONTAL, LIT_NODE, LIT_VERTICAL, cellKey, type Trace } from "./tracer.js";

interface Glyph {
  /** Exactly three characters wide. */
  text: string;
  style: Style;
}

function glyphAt(game: Game, trace: Trace, x: number, y: number): Glyph {
  const lit = trace.lit.get(cellKey(x, y)) ?? 0;
  const placed = game.mirrorAt(x, y);
  if (placed !== undefined) return { text: ` ${placed} `, style: lit ? "beam" : "mirror" };

  const ch = cellAt(game.level, x, y);
  const emitterDir = dirFromEmitter(ch);
  if (emitterDir !== undefined) return { text: ` ${ARROWS[emitterDir]} `, style: "emitter" };

  switch (ch) {
    case "#": return { text: "███", style: "wall" };
    case "o": return lit ? { text: " ◉ ", style: "hit" } : { text: " ○ ", style: "target" };
    case "O": {
      const arrivals = trace.hits.get(cellKey(x, y))?.size ?? 0;
      if (arrivals >= 2) return { text: " ◆ ", style: "hit" };
      return arrivals === 1 ? { text: " ◈ ", style: "warn" } : { text: " ◇ ", style: "target" };
    }
    case "/":
    case "\\": return { text: ` ${ch} `, style: lit ? "beam" : "fixed" };
    case "%": return { text: " ╱ ", style: lit ? "beam" : "splitter" };
    case "&": return { text: " ╲ ", style: lit ? "beam" : "splitter" };
    default: return beamOnFloor(lit);
  }
}

function beamOnFloor(lit: number): Glyph {
  if (lit & LIT_NODE) return { text: " · ", style: "dim" };
  const h = (lit & LIT_HORIZONTAL) !== 0;
  const v = (lit & LIT_VERTICAL) !== 0;
  if (h && v) return { text: "─┼─", style: "beam" };
  if (h) return { text: "───", style: "beam" };
  if (v) return { text: " │ ", style: "beam" };
  return { text: " · ", style: "dim" };
}

/** Draws the board, three columns per cell, with `[ ]` around the cursor and the beam in between. */
export function renderBoard(game: Game, theme: Theme): string[] {
  const trace = game.trace();
  const lines: string[] = [];
  for (let y = 0; y < game.level.height; y++) {
    let line = "";
    for (let x = 0; x < game.level.width; x++) {
      const glyph = glyphAt(game, trace, x, y);
      if (game.cursor.x === x && game.cursor.y === y) {
        line += theme.paint("cursor", "[") + theme.paint(glyph.style, glyph.text[1]!) + theme.paint("cursor", "]");
      } else {
        line += theme.paint(glyph.style, glyph.text);
      }
    }
    lines.push(line);
  }
  return lines;
}

export interface ScreenInfo {
  /** Zero-based position of the level in the campaign. */
  index: number;
  total: number;
  /** Fewest mirrors that solve the level, if known. */
  par?: number;
  /** One-off feedback, such as a hint or an error. */
  message?: string;
}

export const CONTROLS =
  "arrows/wasd move   / \\ place   x remove   u undo   y redo   r restart   h hint   n/p level   l levels   q quit";

/** Everything the player sees while playing one level. */
export function renderGame(game: Game, theme: Theme, info: ScreenInfo): string {
  const { level } = game;
  const lines: string[] = [];
  lines.push(
    `${theme.paint("title", "MIRROR MAZE")}${theme.paint("dim", `  ·  level ${info.index + 1}/${info.total}  ·  `)}${level.name}`,
    "",
    ...renderBoard(game, theme).map((row) => `  ${row}`),
    "",
  );

  const stock = MIRRORS.filter((m) => level.inventory[m] > 0)
    .map((m) => `${theme.paint("mirror", m)} ×${game.remaining(m)}`)
    .join("   ");
  const par = info.par === undefined ? "" : `    Par ${info.par}`;
  lines.push(`  Mirrors  ${stock}    Moves ${game.moves}${par}`);

  if (game.solved) {
    const n = game.mirrorsUsed;
    const plural = n === 1 ? "mirror" : "mirrors";
    // The last level, and a level played with --file, have nothing after them.
    const next = info.index + 1 < info.total ? "  Press n for the next level." : "";
    lines.push(theme.paint("good", `  ★ Solved with ${n} ${plural}!${next}`));
  } else if (level.hint !== "") {
    lines.push(theme.paint("dim", `  ${level.hint}`));
  }
  if (info.message !== undefined && info.message !== "") lines.push(theme.paint("warn", `  ${info.message}`));
  lines.push("", theme.paint("dim", `  ${CONTROLS}`));
  return lines.join("\n");
}

export const SELECT_CONTROLS = "up/down choose   enter play   esc back   q quit";

/** The level list: a marker for the highlighted row and the best result for solved levels. */
export function renderSelect(
  levels: readonly LoadedLevel[],
  progress: Progress,
  selected: number,
  theme: Theme,
  parFor: (level: LoadedLevel) => number | null,
): string {
  const solvedCount = levels.filter((l) => progress.solved[l.id] !== undefined).length;
  const width = String(levels.length).length;
  const lines = [
    `${theme.paint("title", "MIRROR MAZE")}${theme.paint("dim", `  ·  ${solvedCount}/${levels.length} solved`)}`,
    "",
  ];
  levels.forEach((l, i) => {
    const best = progress.solved[l.id]?.mirrors;
    const par = parFor(l);
    const mark = best === undefined ? "☆" : best <= (par ?? best) ? theme.paint("good", "★") : theme.paint("hit", "✓");
    const detail =
      best === undefined ? "" : theme.paint("dim", `  best ${best}${par === null ? "" : ` / par ${par}`}`);
    const row = `${selected === i ? "▸" : " "} ${String(i + 1).padStart(width)}  ${mark}  ${l.level.name}${detail}`;
    lines.push(selected === i ? theme.paint("cursor", row) : row);
  });
  lines.push("", theme.paint("dim", `  ${SELECT_CONTROLS}`));
  return lines.join("\n");
}
