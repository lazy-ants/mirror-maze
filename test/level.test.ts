import { test } from "node:test";
import assert from "node:assert/strict";
import { LevelError, parseHeader, splitSource } from "../src/level.js";

test("splitSource separates header and grid and trims trailing blank lines", () => {
  const { header, grid } = splitSource("name: A\n---\n#>o#\n\n\n");
  assert.deepEqual(header, ["name: A"]);
  assert.deepEqual(grid, ["#>o#"]);
});

test("splitSource accepts CRLF line endings", () => {
  const { header, grid } = splitSource("name: A\r\n---\r\n#>o#\r\n");
  assert.deepEqual(header, ["name: A"]);
  assert.deepEqual(grid, ["#>o#"]);
});

test("splitSource requires the separator", () => {
  assert.throws(() => splitSource("name: A\n#>o#"), /missing '---'/);
});

test("parseHeader reads name, hint and mirror inventory", () => {
  const h = parseHeader(["name: First Light", "hint: Try one mirror.", "slash: 2", "backslash: 1"]);
  assert.equal(h.name, "First Light");
  assert.equal(h.hint, "Try one mirror.");
  assert.deepEqual(h.inventory, { "/": 2, "\\": 1 });
});

test("parseHeader defaults the inventory to zero and skips blanks and // comments", () => {
  const h = parseHeader(["// author note", "", "name: X"]);
  assert.deepEqual(h.inventory, { "/": 0, "\\": 0 });
  assert.equal(h.hint, "");
});

test("parseHeader keeps colons inside values", () => {
  assert.equal(parseHeader(["hint: Remember: mirrors are limited."]).hint, "Remember: mirrors are limited.");
});

test("parseHeader rejects unknown keys, bad numbers and malformed lines", () => {
  assert.throws(() => parseHeader(["colour: red"]), LevelError);
  assert.throws(() => parseHeader(["slash: two"]), /non-negative integer/);
  assert.throws(() => parseHeader(["slash: -1"]), /non-negative integer/);
  assert.throws(() => parseHeader(["just text"]), /without ':'/);
});

import { cellAt, parseLevel } from "../src/level.js";
import { EAST, NORTH } from "../src/direction.js";

const SIMPLE = ["name: Simple", "slash: 1", "---", "#####", "#>.o#", "#####"].join("\n");

test("parseLevel finds the emitter, targets and dimensions", () => {
  const lvl = parseLevel(SIMPLE);
  assert.equal(lvl.name, "Simple");
  assert.equal(lvl.width, 5);
  assert.equal(lvl.height, 3);
  assert.deepEqual(lvl.emitter, { x: 1, y: 1, dir: EAST });
  assert.deepEqual(lvl.targets, [{ x: 3, y: 1, heavy: false }]);
  assert.deepEqual(lvl.inventory, { "/": 1, "\\": 0 });
});

test("parseLevel reads the emitter direction from its glyph", () => {
  assert.equal(parseLevel("name: n\n---\n#^o#").emitter.dir, NORTH);
});

test("parseLevel collects several targets in reading order", () => {
  const lvl = parseLevel("name: n\n---\no>.o\n.o..");
  assert.deepEqual(lvl.targets, [
    { x: 0, y: 0, heavy: false },
    { x: 3, y: 0, heavy: false },
    { x: 1, y: 1, heavy: false },
  ]);
});

test("parseLevel requires an emitter and a grid", () => {
  assert.throws(() => parseLevel("name: n\n---\n#..o#"), /no emitter/);
  assert.throws(() => parseLevel("name: n\n---\n"), /no grid/);
});

test("cellAt treats everything outside the grid as a wall", () => {
  const lvl = parseLevel(SIMPLE);
  assert.equal(cellAt(lvl, 1, 1), ">");
  assert.equal(cellAt(lvl, -1, 1), "#");
  assert.equal(cellAt(lvl, 1, 99), "#");
});

test("validation: ragged rows, unknown characters and missing name are rejected", () => {
  assert.throws(() => parseLevel("name: n\n---\n#>o#\n#..\n"), /row 2 is 3 wide, expected 4/);
  assert.throws(() => parseLevel("name: n\n---\n#>xo#"), /unknown character 'x' at row 1, column 3/);
  assert.throws(() => parseLevel("---\n#>o#"), /needs a 'name:'/);
});

test("validation: exactly one emitter and at least one target", () => {
  assert.throws(() => parseLevel("name: n\n---\n>.<o"), /more than one emitter/);
  assert.throws(() => parseLevel("name: n\n---\n#>.#"), /no target/);
});

test("fixed mirrors are accepted and stay in the grid", () => {
  const lvl = parseLevel("name: n\n---\n>/.\\o");
  assert.equal(cellAt(lvl, 1, 0), "/");
  assert.equal(cellAt(lvl, 3, 0), "\\");
});

test("'O' marks a heavy target", () => {
  const lvl = parseLevel("name: n\n---\n>.O.o");
  assert.deepEqual(lvl.targets.map((t) => t.heavy), [true, false]);
});
