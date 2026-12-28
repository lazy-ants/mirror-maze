import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeKeys } from "../src/input.js";

test("arrow keys and wasd both move the cursor", () => {
  assert.deepEqual(decodeKeys("\x1b[A"), [{ type: "move", dx: 0, dy: -1 }]);
  assert.deepEqual(decodeKeys("\x1b[B"), [{ type: "move", dx: 0, dy: 1 }]);
  assert.deepEqual(decodeKeys("\x1b[C"), [{ type: "move", dx: 1, dy: 0 }]);
  assert.deepEqual(decodeKeys("\x1b[D"), [{ type: "move", dx: -1, dy: 0 }]);
  assert.deepEqual(decodeKeys("wasd"), [
    { type: "move", dx: 0, dy: -1 },
    { type: "move", dx: -1, dy: 0 },
    { type: "move", dx: 0, dy: 1 },
    { type: "move", dx: 1, dy: 0 },
  ]);
});

test("slash and backslash (or 1 and 2) place the matching mirror", () => {
  assert.deepEqual(decodeKeys("/"), [{ type: "place", mirror: "/" }]);
  assert.deepEqual(decodeKeys("\\"), [{ type: "place", mirror: "\\" }]);
  assert.deepEqual(decodeKeys("1"), [{ type: "place", mirror: "/" }]);
  assert.deepEqual(decodeKeys("2"), [{ type: "place", mirror: "\\" }]);
});

test("x, space, backspace and delete remove a mirror", () => {
  for (const key of ["x", " ", "\x7f", "\b", "\x1b[3~"]) {
    assert.deepEqual(decodeKeys(key), [{ type: "remove" }], JSON.stringify(key));
  }
});

test("command keys are case-insensitive", () => {
  assert.deepEqual(decodeKeys("U"), [{ type: "undo" }]);
  assert.deepEqual(decodeKeys("Y"), [{ type: "redo" }]);
  assert.deepEqual(decodeKeys("R"), [{ type: "restart" }]);
  assert.deepEqual(decodeKeys("H"), [{ type: "hint" }]);
  assert.deepEqual(decodeKeys("?"), [{ type: "hint" }]);
  assert.deepEqual(decodeKeys("N"), [{ type: "next" }]);
  assert.deepEqual(decodeKeys("P"), [{ type: "prev" }]);
  assert.deepEqual(decodeKeys("L"), [{ type: "levels" }]);
});

test("enter confirms, a lone escape goes back, q and ctrl-c quit", () => {
  assert.deepEqual(decodeKeys("\r"), [{ type: "confirm" }]);
  assert.deepEqual(decodeKeys("\x1b"), [{ type: "back" }]);
  assert.deepEqual(decodeKeys("q"), [{ type: "quit" }]);
  assert.deepEqual(decodeKeys("\x03"), [{ type: "quit" }]);
});

test("several keys in one chunk decode in order and unknown keys are skipped", () => {
  assert.deepEqual(decodeKeys("\x1b[Cz/u"), [
    { type: "move", dx: 1, dy: 0 },
    { type: "place", mirror: "/" },
    { type: "undo" },
  ]);
  assert.deepEqual(decodeKeys(""), []);
  assert.deepEqual(decodeKeys("\x1b[99~"), [], "unknown escape sequences are dropped whole");
});

test("function keys do nothing instead of acting as the letter they end with", () => {
  // F1 to F4 as sent by xterm and most others, then F1 on the Linux console.
  for (const key of ["\x1bOP", "\x1bOQ", "\x1bOR", "\x1bOS", "\x1b[[A"]) {
    assert.deepEqual(decodeKeys(key), [], JSON.stringify(key));
  }
  assert.deepEqual(decodeKeys("\x1bOQu"), [{ type: "undo" }], "the next key still counts");
});

test("arrow keys work in application cursor mode too", () => {
  assert.deepEqual(decodeKeys("\x1bOA\x1bOB\x1bOC\x1bOD"), decodeKeys("\x1b[A\x1b[B\x1b[C\x1b[D"));
});
