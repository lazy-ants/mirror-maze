import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Game } from "../src/game.js";
import { LevelError } from "../src/level.js";
import { loadLevels, parOf } from "../src/levels.js";
import { solve } from "../src/solver.js";
import { cellKey, trace } from "../src/tracer.js";

const levels = loadLevels();

test("levels are numbered NN-name with no gaps", () => {
  assert.ok(levels.length >= 1);
  levels.forEach((l, i) => {
    assert.match(l.id, /^\d{2}-[a-z0-9-]+$/, l.id);
    assert.equal(Number(l.id.slice(0, 2)), i + 1, `${l.id} should be level ${i + 1}`);
  });
});

test("level names and ids are unique", () => {
  assert.equal(new Set(levels.map((l) => l.id)).size, levels.length);
  assert.equal(new Set(levels.map((l) => l.level.name)).size, levels.length);
});

for (const { id, level } of levels) {
  test(`${id}: starts unsolved, is solvable, and the solution really works`, () => {
    assert.ok(!new Game(level).solved, "must not be solved before the player does anything");

    const started = Date.now();
    const { solution, complete } = solve(level);
    assert.ok(complete && solution !== null, "the solver must find a solution");
    assert.ok(solution.length > 0);
    assert.ok(Date.now() - started < 3000, "solver should be quick enough for hints");

    const placed = new Map(solution.map((m) => [cellKey(m.x, m.y), m.mirror] as const));
    assert.ok(trace(level, placed).solved);

    const g = new Game(level);
    for (const m of solution) assert.ok(g.place(m.x, m.y, m.mirror), `inventory must allow ${m.mirror} at ${m.x},${m.y}`);
    assert.ok(g.solved);
    assert.equal(parOf(level), solution.length);
  });
}

test("loadLevels reports which file is broken", () => {
  const dir = mkdtempSync(join(tmpdir(), "mm-levels-"));
  writeFileSync(join(dir, "01-ok.txt"), "name: ok\n---\n>.o");
  writeFileSync(join(dir, "02-bad.txt"), "name: bad\n---\n>.x");
  assert.throws(() => loadLevels(dir), (e: unknown) => e instanceof LevelError && e.message.startsWith("02-bad.txt: unknown character"));
});

test("loadLevels ignores files that are not .txt and sorts by name", () => {
  const dir = mkdtempSync(join(tmpdir(), "mm-levels-"));
  writeFileSync(join(dir, "10-b.txt"), "name: b\n---\n>.o");
  writeFileSync(join(dir, "02-a.txt"), "name: a\n---\n>.o");
  writeFileSync(join(dir, "notes.md"), "not a level");
  assert.deepEqual(loadLevels(dir).map((l) => l.id), ["02-a", "10-b"]);
});
