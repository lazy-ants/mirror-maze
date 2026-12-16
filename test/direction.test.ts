import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EAST, NORTH, SOUTH, WEST, MIRRORS,
  dirFromEmitter, isHorizontal, move, opposite, reflect,
} from "../src/direction.js";

test("'/' mirror turns east<->north and west<->south", () => {
  assert.equal(reflect(EAST, "/"), NORTH);
  assert.equal(reflect(NORTH, "/"), EAST);
  assert.equal(reflect(WEST, "/"), SOUTH);
  assert.equal(reflect(SOUTH, "/"), WEST);
});

test("'\\' mirror turns east<->south and west<->north", () => {
  assert.equal(reflect(EAST, "\\"), SOUTH);
  assert.equal(reflect(SOUTH, "\\"), EAST);
  assert.equal(reflect(WEST, "\\"), NORTH);
  assert.equal(reflect(NORTH, "\\"), WEST);
});

test("reflecting twice with the same mirror restores the direction", () => {
  for (const m of MIRRORS) for (const d of [NORTH, EAST, SOUTH, WEST] as const) {
    assert.equal(reflect(reflect(d, m), m), d);
  }
});

test("move steps one cell; y grows downwards", () => {
  assert.deepEqual(move(3, 3, NORTH), { x: 3, y: 2 });
  assert.deepEqual(move(3, 3, EAST), { x: 4, y: 3 });
  assert.deepEqual(move(3, 3, SOUTH), { x: 3, y: 4 });
  assert.deepEqual(move(3, 3, WEST), { x: 2, y: 3 });
});

test("opposite and isHorizontal", () => {
  assert.equal(opposite(NORTH), SOUTH);
  assert.equal(opposite(WEST), EAST);
  assert.ok(isHorizontal(EAST) && isHorizontal(WEST));
  assert.ok(!isHorizontal(NORTH) && !isHorizontal(SOUTH));
});

test("emitter characters map to directions", () => {
  assert.equal(dirFromEmitter("^"), NORTH);
  assert.equal(dirFromEmitter(">"), EAST);
  assert.equal(dirFromEmitter("v"), SOUTH);
  assert.equal(dirFromEmitter("<"), WEST);
  assert.equal(dirFromEmitter("."), undefined);
  assert.equal(dirFromEmitter(""), undefined);
});
