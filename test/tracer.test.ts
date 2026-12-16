import { test } from "node:test";
import assert from "node:assert/strict";
import { EAST, NORTH } from "../src/direction.js";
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
