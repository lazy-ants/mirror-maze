import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game.js";
import { level } from "./helpers.js";

const board = [".o.", ">..", "..#"];

test("placing a mirror on empty floor uses up inventory", () => {
  const g = new Game(level(board, { slash: 1, backslash: 0 }));
  assert.equal(g.remaining("/"), 1);
  assert.ok(g.place(1, 1, "/"));
  assert.equal(g.mirrorAt(1, 1), "/");
  assert.equal(g.remaining("/"), 0);
  assert.equal(g.mirrorsUsed, 1);
});

test("placing is refused without inventory, on walls, targets, emitters and out of bounds", () => {
  const g = new Game(level(board, { slash: 1, backslash: 0 }));
  assert.ok(!g.place(1, 1, "\\"), "no backslash mirrors in the inventory");
  assert.ok(g.place(1, 1, "/"));
  assert.ok(!g.place(2, 1, "/"), "inventory exhausted");
  assert.ok(!g.place(2, 2, "/"), "wall");
  assert.ok(!g.place(1, 0, "/"), "target");
  assert.ok(!g.place(0, 1, "/"), "emitter");
  assert.ok(!g.place(9, 9, "/"), "outside the board");
});

test("replacing a mirror with the other kind swaps inventory", () => {
  const g = new Game(level(board, { slash: 1, backslash: 1 }));
  g.place(1, 1, "/");
  assert.ok(g.place(1, 1, "\\"));
  assert.equal(g.mirrorAt(1, 1), "\\");
  assert.equal(g.remaining("/"), 1);
  assert.equal(g.remaining("\\"), 0);
});

test("placing the same mirror again is a no-op", () => {
  const g = new Game(level(board));
  g.place(1, 1, "/");
  assert.ok(!g.place(1, 1, "/"));
});

test("remove gives the mirror back; removing nothing returns false", () => {
  const g = new Game(level(board, { slash: 1 }));
  g.place(1, 1, "/");
  assert.ok(g.remove(1, 1));
  assert.equal(g.remaining("/"), 1);
  assert.ok(!g.remove(1, 1));
});

test("solved follows the beam and refreshes after every change", () => {
  const g = new Game(level(board));
  assert.ok(!g.solved);
  g.place(1, 1, "/");
  assert.ok(g.solved);
  g.remove(1, 1);
  assert.ok(!g.solved);
});
