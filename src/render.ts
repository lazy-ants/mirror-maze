import { ARROWS, dirFromEmitter } from "./direction.js";
import type { Game } from "./game.js";
import { cellAt } from "./level.js";
import type { Style, Theme } from "./theme.js";

interface Glyph {
  /** Exactly three characters wide. */
  text: string;
  style: Style;
}

function glyphAt(game: Game, x: number, y: number): Glyph {
  const placed = game.mirrorAt(x, y);
  if (placed !== undefined) return { text: ` ${placed} `, style: "mirror" };

  const ch = cellAt(game.level, x, y);
  const emitterDir = dirFromEmitter(ch);
  if (emitterDir !== undefined) return { text: ` ${ARROWS[emitterDir]} `, style: "emitter" };

  switch (ch) {
    case "#": return { text: "███", style: "wall" };
    case "o": return { text: " ○ ", style: "target" };
    case "O": return { text: " ◇ ", style: "target" };
    case "/":
    case "\\": return { text: ` ${ch} `, style: "fixed" };
    case "%": return { text: " ╱ ", style: "splitter" };
    case "&": return { text: " ╲ ", style: "splitter" };
    default: return { text: " · ", style: "dim" };
  }
}

/** Draws the board, three columns per cell, with `[ ]` around the cursor. */
export function renderBoard(game: Game, theme: Theme): string[] {
  const lines: string[] = [];
  for (let y = 0; y < game.level.height; y++) {
    let line = "";
    for (let x = 0; x < game.level.width; x++) {
      const glyph = glyphAt(game, x, y);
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
