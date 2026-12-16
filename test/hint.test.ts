import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.js";
import { hint } from "../src/hint.js";
import { level } from "./helpers.js";

const board = [".o.", ">..", "..."];

test("hint says 'solved' once the level is solved", () => {
  const g = new Game(level(board, { slash: 1, backslash: 1 }));
  g.place(1, 1, "/");
  assert.deepEqual(hint(g), { kind: "solved" });
});

test("hint suggests the next placement on an empty board", () => {
  const g = new Game(level(board, { slash: 1, backslash: 1 }));
  assert.deepEqual(hint(g), { kind: "place", x: 1, y: 1, mirror: "/" });
});

test("hint continues a partial solution instead of starting over", () => {
  const g = new Game(level(["...o", "....", ">.#."], { slash: 2, backslash: 0 }));
  g.place(1, 2, "/");
  assert.deepEqual(hint(g), { kind: "place", x: 1, y: 0, mirror: "/" });
});

test("hint tells the player to remove a mirror that blocks every solution", () => {
  const g = new Game(level(board, { slash: 1, backslash: 1 }));
  g.place(1, 1, "\\");
  assert.deepEqual(hint(g), { kind: "remove", x: 1, y: 1 });
});

test("a stray mirror outside the beam path does not confuse the hint", () => {
  const g = new Game(level(["...o", "....", ">.#."], { slash: 2, backslash: 2 }));
  g.place(1, 2, "/");
  g.place(2, 1, "\\"); // the beam never reaches (2,1)
  assert.deepEqual(hint(g), { kind: "place", x: 1, y: 0, mirror: "/" });
});

test("hint removes the latest blocking mirror when several were placed", () => {
  const g = new Game(level(board, { slash: 1, backslash: 2 }));
  g.place(1, 1, "\\");   // sends the beam south: blocks every solution
  g.place(1, 2, "\\");
  assert.deepEqual(hint(g), { kind: "remove", x: 1, y: 2 });
});

test("hint says 'unknown' for levels nobody can solve", () => {
  const g = new Game(level([">....", ".....", "..###", "..#o#"], { slash: 2, backslash: 1 }));
  assert.deepEqual(hint(g), { kind: "unknown" });
});
