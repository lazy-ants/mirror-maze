import { test } from "node:test";
import assert from "node:assert/strict";
import { solve, type Move } from "../src/solver.js";
import { cellKey, trace } from "../src/tracer.js";
import type { Level } from "../src/level.js";
import { level } from "./helpers.js";

function applies(lvl: Level, moves: Move[]): boolean {
  return trace(lvl, new Map(moves.map((m) => [cellKey(m.x, m.y), m.mirror] as const))).solved;
}

test("an already solved level needs no mirrors", () => {
  const { solution } = solve(level([">..o"]));
  assert.deepEqual(solution, []);
});

test("finds the single mirror that bends the beam into the target", () => {
  const lvl = level([".o.", ">..", "..."], { slash: 1, backslash: 1 });
  const { solution } = solve(lvl);
  assert.deepEqual(solution, [{ x: 1, y: 1, mirror: "/" }]);
});

test("finds a two-mirror solution and proves it by tracing", () => {
  // The wall at (2,2) stops the straight shot, so the beam must be lifted and turned back east.
  const lvl = level(["...o", "....", ">.#."], { slash: 2, backslash: 0 });
  const { solution } = solve(lvl);
  assert.equal(solution?.length, 2);
  assert.ok(applies(lvl, solution!));
});

test("returns null when the inventory is too small", () => {
  const lvl = level(["...o", "....", ">.#."], { slash: 1, backslash: 0 });
  assert.equal(solve(lvl).solution, null);
  assert.equal(solve(level([".o.", ">..", "..."], { slash: 0, backslash: 0 })).solution, null);
});

test("returns the minimum number of mirrors even when more are available", () => {
  const lvl = level([".o.", ">..", "..."], { slash: 3, backslash: 3 });
  assert.equal(solve(lvl).solution?.length, 1);
});

test("mirrors already on the board are kept and count against the inventory", () => {
  const lvl = level(["...o", "....", ">.#."], { slash: 2, backslash: 0 });
  const start = new Map([[cellKey(1, 2), "/" as const]]);
  const { solution } = solve(lvl, start);
  assert.equal(solution?.length, 1);
  assert.deepEqual(solution![0], { x: 1, y: 0, mirror: "/" });
});

test("a wrong mirror already placed can make the level unsolvable from there", () => {
  const lvl = level([".o.", ">..", "..."], { slash: 1, backslash: 1 });
  const start = new Map([[cellKey(1, 1), "\\" as const]]);
  assert.equal(solve(lvl, start).solution, null);
});

test("the solver reports how many positions it examined", () => {
  assert.ok(solve(level([">..o"])).nodes >= 1);
});

test("a node budget stops the search and says the answer is unknown", () => {
  const walled = level([">....", ".....", "..###", "..#o#"], { slash: 2, backslash: 2 });
  const limited = solve(walled, new Map(), { maxNodes: 50 });
  assert.equal(limited.solution, null);
  assert.equal(limited.complete, false);
  assert.ok(limited.nodes <= 50);
});

test("an exhaustive search of an unsolvable level is reported as complete", () => {
  const walled = level([">....", ".....", "..###", "..#o#"], { slash: 2, backslash: 1 });
  const full = solve(walled);
  assert.equal(full.solution, null);
  assert.equal(full.complete, true);
});

test("a budget that is large enough does not change the answer", () => {
  const lvl = level([".o.", ">..", "..."], { slash: 1, backslash: 1 });
  const r = solve(lvl, new Map(), { maxNodes: 1000 });
  assert.equal(r.complete, true);
  assert.equal(r.solution?.length, 1);
});
