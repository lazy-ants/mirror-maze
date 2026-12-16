import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.js";
import { renderBoard } from "../src/render.js";
import { makeTheme } from "../src/theme.js";
import { level } from "./helpers.js";

const plain = makeTheme(false);

test("renderBoard draws walls, floor, emitter and target at three columns per cell", () => {
  const g = new Game(level(["#o#", ">..", "..."]));
  g.cursor = { x: 2, y: 2 };
  assert.deepEqual(renderBoard(g, plain), [
    "███ ○ ███",
    " ▶  ·  · ",
    " ·  · [·]",
  ]);
});

test("the emitter glyph points the way the beam leaves", () => {
  for (const [ch, glyph] of [["^", "▲"], [">", "▶"], ["v", "▼"], ["<", "◀"]] as const) {
    const g = new Game(level([`${ch}.o`]));
    assert.ok(renderBoard(g, plain)[0]!.includes(glyph), ch);
  }
});

test("placed mirrors, fixed mirrors, splitters and heavy targets have their own glyphs", () => {
  // Row 0: emitter, empty cell (we place a '\' there), fixed '/', fixed '\', splitters '%' and '&'.
  const g = new Game(level([">./\\%&", "..O.o."]));
  assert.ok(g.place(1, 0, "\\"));
  g.cursor = { x: 5, y: 1 };
  const [row0, row1] = renderBoard(g, plain);
  assert.equal(row0, " ▶  \\  /  \\  ╱  ╲ ");
  assert.ok(row1!.includes(" ◇ "));
});

test("the cursor replaces the cell padding with brackets", () => {
  const g = new Game(level([">.o"]));
  g.cursor = { x: 1, y: 0 };
  assert.equal(renderBoard(g, plain)[0], " ▶ [·] ○ ");
});

test("a colour theme wraps glyphs in escape codes but draws the same board", () => {
  const g = new Game(level([">.o", "..."]));
  const coloured = renderBoard(g, makeTheme(true));
  assert.ok(coloured[0]!.includes("\x1b["));
  const stripped = coloured.map((l) => l.replace(/\x1b\[[0-9;]*m/g, ""));
  assert.deepEqual(stripped, renderBoard(g, plain));
});
