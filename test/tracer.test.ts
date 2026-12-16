import { test } from "node:test";
import assert from "node:assert/strict";
import { EAST, NORTH, SOUTH } from "../src/direction.js";
import { cellKey, trace } from "../src/tracer.js";
import { level } from "./helpers.js";

test("a straight beam reaches a target in line with the emitter", () => {
  const t = trace(level([">..o"]));
  assert.ok(t.solved);
  assert.deepEqual([...t.hits.get(cellKey(3, 0))!], [EAST]);
});

test("a wall blocks the beam", () => {
  assert.ok(!trace(level([">.#.o"])).solved);
});

test("the beam leaves the board without wrapping around", () => {
  assert.ok(!trace(level([">..", "..o"])).solved);
});

test("a '/' mirror turns an eastbound beam north", () => {
  const t = trace(level([".o.", ">/."]));
  assert.ok(t.solved);
  assert.deepEqual([...t.hits.get(cellKey(1, 0))!], [NORTH]);
});

test("a '\\' mirror turns an eastbound beam south", () => {
  const t = trace(level([">\\.", ".o."]));
  assert.ok(t.solved);
});

test("the wrong mirror orientation misses the target", () => {
  assert.ok(!trace(level([".o.", ">\\."])).solved);
});

test("every target must be lit to solve the level", () => {
  assert.ok(!trace(level([">.o", "..o"])).solved);
});

test("placed mirrors take effect on empty cells", () => {
  const lvl = level([".o.", ">..", "..."]);
  assert.ok(!trace(lvl).solved);
  assert.ok(trace(lvl, new Map([[cellKey(1, 1), "/" as const]])).solved);
});

test("placed mirrors replace nothing but the cell they sit on", () => {
  const lvl = level([">..o"]);
  assert.ok(!trace(lvl, new Map([[cellKey(1, 0), "/" as const]])).solved);
});

test("a beam bounced back into the emitter is absorbed instead of looping", () => {
  // The three mirrors lead the beam round the board and back onto the emitter's own cell.
  const lvl = level(["/.\\", ".o.", ">./"]);
  const t = trace(lvl);
  assert.ok(!t.solved);
  assert.equal(t.hits.size, 0);
});

test("a beam may cross its own path; both passes use different directions", () => {
  // east along row 1, up and back west along row 0, then south through the first path to the target.
  const lvl = level(["./.\\.", ">../.", ".o..."]);
  const t = trace(lvl);
  assert.ok(t.solved);
  assert.deepEqual([...t.hits.get(cellKey(1, 2))!], [SOUTH]);
});
