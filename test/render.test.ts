import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.js";
import { renderBoard } from "../src/render.js";
import { makeTheme } from "../src/theme.js";
import { level } from "./helpers.js";

const plain = makeTheme(false);

test("renderBoard draws walls, floor, emitter, beam and target at three columns per cell", () => {
  const g = new Game(level(["#o#", ">..", "..."]));
  g.cursor = { x: 2, y: 2 };
  assert.deepEqual(renderBoard(g, plain), [
    "███ ○ ███",
    " ▶ ──────",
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
  assert.equal(renderBoard(g, plain)[0], " ▶ [─] ◉ ");
});

test("a colour theme wraps glyphs in escape codes but draws the same board", () => {
  const g = new Game(level([">.o", "..."]));
  const coloured = renderBoard(g, makeTheme(true));
  assert.ok(coloured[0]!.includes("\x1b["));
  const stripped = coloured.map((l) => l.replace(/\x1b\[[0-9;]*m/g, ""));
  assert.deepEqual(stripped, renderBoard(g, plain));
});

import { renderGame } from "../src/render.js";

test("the beam is drawn with box characters along its path", () => {
  const g = new Game(level([".o.", ">..", "..."]));
  g.cursor = { x: 0, y: 2 };
  assert.deepEqual(renderBoard(g, plain), [
    " ·  ○  · ",
    " ▶ ──────",
    "[·] ·  · ",
  ]);
});

test("a mirror turns the beam and lights the target it reaches", () => {
  const g = new Game(level([".o.", ">..", "..."]));
  g.cursor = { x: 0, y: 2 };
  g.place(1, 1, "/");
  assert.deepEqual(renderBoard(g, plain), [
    " ·  ◉  · ",
    " ▶  /  · ",
    "[·] ·  · ",
  ]);
});

test("crossing beams draw a plus and vertical beams a bar", () => {
  const g = new Game(level(["./.\\.", ">../.", ".o..."]));
  g.cursor = { x: 4, y: 2 };
  assert.deepEqual(renderBoard(g, plain), [
    " ·  / ─── \\  · ",
    " ▶ ─┼──── /  · ",
    " ·  ◉  ·  · [·]",
  ]);
});

test("a vertical beam is drawn as a bar", () => {
  const g = new Game(level([".o.", ".^.", "..."]));
  g.cursor = { x: 0, y: 2 };
  assert.equal(renderBoard(g, plain)[0], " ·  ◉  · ");
  const walled = new Game(level(["...", "...", ".^o"]));
  walled.cursor = { x: 0, y: 0 };
  assert.equal(renderBoard(walled, plain)[1], " ·  │  · ");
});

test("a heavy target shows how many directions have reached it", () => {
  const row = (cells: string[]) => renderBoard(new Game(level(cells)), plain)[1]!;
  assert.ok(row(["./.\\.", ">%.O."]).includes(" ◆ "), "two directions");
  assert.ok(row(["./...", ">%.O."]).includes(" ◈ "), "one direction");
  assert.ok(row(["....", ">.#O"]).includes(" ◇ "), "none");
});

test("renderGame shows title, inventory, moves and the controls", () => {
  const g = new Game(level([".o.", ">..", "..."], { slash: 2, backslash: 0 }));
  g.place(1, 1, "/");
  const text = renderGame(g, plain, { index: 2, total: 15, par: 1 });
  assert.ok(text.startsWith("MIRROR MAZE  ·  level 3/15  ·  test"));
  assert.ok(text.includes("Mirrors  / ×1    Moves 1    Par 1"));
  assert.ok(text.includes("Solved with 1 mirror!"));
  assert.ok(text.includes("q quit"));
});

test("renderGame shows the level hint until it is solved and then the banner", () => {
  const lvl = level([".o.", ">..", "..."]);
  const withHint = { ...lvl, hint: "Think diagonally." };
  const g = new Game(withHint);
  assert.ok(renderGame(g, plain, { index: 0, total: 1 }).includes("Think diagonally."));
  g.place(1, 1, "/");
  const solved = renderGame(g, plain, { index: 0, total: 1 });
  assert.ok(!solved.includes("Think diagonally."));
  assert.ok(solved.includes("★"));
});

test("the banner offers the next level only when there is one", () => {
  const g = new Game(level([".o.", ">..", "..."]));
  g.place(1, 1, "/");
  assert.ok(renderGame(g, plain, { index: 0, total: 2 }).includes("Solved with 1 mirror!  Press n for the next level."));
  assert.ok(!renderGame(g, plain, { index: 1, total: 2 }).includes("Press n"));
});

test("renderGame appends a one-off message", () => {
  const g = new Game(level([".o.", ">..", "..."]));
  assert.ok(renderGame(g, plain, { index: 0, total: 1, message: "No mirrors left." }).includes("No mirrors left."));
});
