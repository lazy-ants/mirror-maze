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

test("undo and redo walk back and forth through placements", () => {
  const g = new Game(level(board));
  g.place(1, 1, "/");
  g.place(2, 1, "\\");
  assert.equal(g.moves, 2);

  assert.ok(g.undo());
  assert.equal(g.mirrorAt(2, 1), undefined);
  assert.ok(g.undo());
  assert.equal(g.mirrorAt(1, 1), undefined);
  assert.ok(!g.undo(), "nothing left to undo");

  assert.ok(g.redo());
  assert.equal(g.mirrorAt(1, 1), "/");
  assert.ok(g.redo());
  assert.equal(g.mirrorAt(2, 1), "\\");
  assert.ok(!g.redo());
});

test("undo restores a replaced or removed mirror", () => {
  const g = new Game(level(board));
  g.place(1, 1, "/");
  g.place(1, 1, "\\");
  g.undo();
  assert.equal(g.mirrorAt(1, 1), "/");
  g.remove(1, 1);
  g.undo();
  assert.equal(g.mirrorAt(1, 1), "/");
});

test("a new move after undo discards the redo history", () => {
  const g = new Game(level(board));
  g.place(1, 1, "/");
  g.undo();
  assert.ok(g.canRedo);
  g.place(2, 1, "/");
  assert.ok(!g.canRedo);
});

test("refused moves are not recorded", () => {
  const g = new Game(level(board, { slash: 0, backslash: 0 }));
  g.place(1, 1, "/");
  g.remove(1, 1);
  assert.equal(g.moves, 0);
  assert.ok(!g.canUndo);
});

test("undo keeps the cached trace honest", () => {
  const g = new Game(level(board));
  g.place(1, 1, "/");
  assert.ok(g.solved);
  g.undo();
  assert.ok(!g.solved);
  g.redo();
  assert.ok(g.solved);
});

test("reset clears mirrors and history", () => {
  const g = new Game(level(board));
  g.place(1, 1, "/");
  g.reset();
  assert.equal(g.mirrorsUsed, 0);
  assert.equal(g.moves, 0);
  assert.ok(!g.canRedo && !g.canUndo);
});

test("the cursor starts on the first empty cell and stays inside the board", () => {
  const g = new Game(level(board));
  assert.deepEqual(g.cursor, { x: 0, y: 0 });
  g.moveCursor(-1, -1);
  assert.deepEqual(g.cursor, { x: 0, y: 0 });
  g.moveCursor(1, 0);
  g.moveCursor(0, 1);
  assert.deepEqual(g.cursor, { x: 1, y: 1 });
  g.moveCursor(10, 10);
  assert.deepEqual(g.cursor, { x: 2, y: 2 });
});

test("toggleAtCursor places, replaces and removes", () => {
  const g = new Game(level(board));
  g.cursor = { x: 1, y: 1 };
  assert.ok(g.toggleAtCursor("/"));
  assert.equal(g.mirrorAt(1, 1), "/");
  assert.ok(g.toggleAtCursor("\\"));
  assert.equal(g.mirrorAt(1, 1), "\\");
  assert.ok(g.toggleAtCursor("\\"));
  assert.equal(g.mirrorAt(1, 1), undefined);
});

test("removeAtCursor only reacts to placed mirrors", () => {
  const g = new Game(level(board));
  g.cursor = { x: 1, y: 1 };
  assert.ok(!g.removeAtCursor());
  g.place(1, 1, "/");
  assert.ok(g.removeAtCursor());
});
