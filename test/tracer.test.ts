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

import { LIT_HORIZONTAL, LIT_NODE, LIT_VERTICAL } from "../src/tracer.js";

test("lit records the axis the beam used on open floor", () => {
  const t = trace(level([".o.", ">/."]));
  assert.equal(t.lit.get(cellKey(1, 0)), LIT_NODE);
  assert.equal(t.lit.get(cellKey(1, 1)), LIT_NODE);
  assert.equal(t.lit.has(cellKey(2, 1)), false);
});

test("lit marks horizontal and vertical passes and combines crossings", () => {
  const t = trace(level(["./.\\.", ">../.", ".o..."]));
  assert.equal(t.lit.get(cellKey(2, 1)), LIT_HORIZONTAL);
  assert.equal(t.lit.get(cellKey(1, 1)), LIT_HORIZONTAL | LIT_VERTICAL);
  assert.equal(t.lit.get(cellKey(3, 1)), LIT_NODE);
});

test("cells the beam never reaches are not lit", () => {
  const t = trace(level([">.#o", "...."]));
  assert.deepEqual([...t.lit.keys()], [cellKey(1, 0)]);
});

test("a '%' splitter lights a target straight ahead and one around the corner", () => {
  const t = trace(level([".o..", ">%.o"]));
  assert.ok(t.solved);
  assert.equal(t.hits.size, 2);
});

test("a '&' splitter reflects the other way", () => {
  const t = trace(level([">&.o", ".o.."]));
  assert.ok(t.solved);
});

test("splitters feeding a closed ring of mirrors terminate", () => {
  // The beam keeps circulating through the splitter; each (cell, direction) is visited once.
  const t = trace(level([".....", "./.\\.", ">%o..", ".\\./."]));
  assert.ok(t.solved);
  // All four corners of the ring are reached by the circulating beam.
  for (const [x, y] of [[1, 1], [3, 1], [3, 3], [1, 3]] as const) assert.ok(t.lit.has(cellKey(x, y)), `corner ${x},${y}`);
});

test("a splitter beam blocked by a wall still lets the other branch through", () => {
  const t = trace(level(["#o#.", ">%.o"]));
  assert.ok(t.solved);
});

test("a heavy target is not lit by a single beam", () => {
  assert.ok(!trace(level([">.O"])).solved);
});

test("a heavy target is lit when a splitter delivers beams from two directions", () => {
  // The straight branch arrives travelling east; the reflected branch loops over the top
  // and arrives travelling south.
  const t = trace(level(["./.\\.", ">%.O."]));
  assert.ok(t.solved);
  assert.deepEqual([...t.hits.get(cellKey(3, 1))!].sort(), [EAST, SOUTH]);
});

test("a heavy target stays dark when only one branch reaches it", () => {
  const t = trace(level(["./...", ">%.O."]));
  assert.ok(!t.solved);
  assert.deepEqual([...t.hits.get(cellKey(3, 1))!], [EAST]);
});
