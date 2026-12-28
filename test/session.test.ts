import { test } from "node:test";
import assert from "node:assert/strict";
import type { Action } from "../src/input.js";
import { parseLevel } from "../src/level.js";
import { loadLevels } from "../src/levels.js";
import { Session } from "../src/session.js";
import { emptyProgress, type Progress } from "../src/storage.js";
import { makeTheme } from "../src/theme.js";

const plain = makeTheme(false);
const par = (): number => 1;
const act = (s: Session, ...actions: Action[]): void => actions.forEach((a) => s.handle(a));
const at = (s: Session, x: number, y: number): void => {
  s.game.cursor = { x, y };
};

// Beam runs east along the bottom row; a '/' in column 5 sends it north into the target.
const levelA = {
  id: "01-a",
  level: parseLevel("name: A\nslash: 1\n---\n#######\n#....o#\n#.....#\n#>....#\n#######"),
};
// Beam runs east along the top row; a '\' in column 5 sends it south into the target.
const levelB = {
  id: "02-b",
  level: parseLevel("name: B\nbackslash: 1\n---\n#######\n#>....#\n#....o#\n#######"),
};

const session = (opts: ConstructorParameters<typeof Session>[2] = {}): Session =>
  new Session([levelA, levelB], emptyProgress(), { par, ...opts });

test("a session needs at least one level and a valid start", () => {
  assert.throws(() => new Session([], emptyProgress()), /no levels/);
  assert.throws(() => new Session([levelA], emptyProgress(), { start: 3 }), /level 4 does not exist/);
  assert.throws(() => new Session([levelA], emptyProgress(), { start: -1 }), RangeError);
});

test("the cursor moves and stays on the board", () => {
  const s = session();
  at(s, 3, 2);
  act(s, { type: "move", dx: 1, dy: 0 });
  assert.deepEqual(s.game.cursor, { x: 4, y: 2 });
  act(s, { type: "move", dx: -100, dy: -100 });
  assert.deepEqual(s.game.cursor, { x: 0, y: 0 });
});

test("placing the same mirror twice toggles it, and x removes it", () => {
  const s = session();
  at(s, 3, 2);
  act(s, { type: "place", mirror: "/" });
  assert.equal(s.game.mirrorAt(3, 2), "/");
  act(s, { type: "place", mirror: "/" });
  assert.equal(s.game.mirrorAt(3, 2), undefined);
  act(s, { type: "place", mirror: "/" }, { type: "remove" });
  assert.equal(s.game.mirrorsUsed, 0);
  s.handle({ type: "remove" });
  assert.equal(s.message, "Nothing to remove here.");
});

test("explains why a mirror could not be placed", () => {
  const s = session();
  at(s, 3, 2);
  s.handle({ type: "place", mirror: "\\" });
  assert.equal(s.message, "This level has no \\ mirrors.");

  act(s, { type: "place", mirror: "/" });
  at(s, 4, 2);
  s.handle({ type: "place", mirror: "/" });
  assert.equal(s.message, "No / mirrors left. Remove one first.");

  at(s, 0, 0);
  s.handle({ type: "place", mirror: "/" });
  assert.equal(s.message, "Mirrors only fit on empty floor.");
});

test("a message lasts for one action only", () => {
  const s = session();
  s.handle({ type: "undo" });
  assert.equal(s.message, "Nothing to undo.");
  s.handle({ type: "move", dx: 1, dy: 0 });
  assert.equal(s.message, "");
});

test("undo, redo and restart", () => {
  const s = session();
  s.handle({ type: "redo" });
  assert.equal(s.message, "Nothing to redo.");
  at(s, 3, 2);
  act(s, { type: "place", mirror: "/" }, { type: "undo" });
  assert.equal(s.game.mirrorsUsed, 0);
  act(s, { type: "redo" });
  assert.equal(s.game.mirrorsUsed, 1);
  act(s, { type: "restart" });
  assert.equal(s.game.mirrorsUsed, 0);
  assert.equal(s.game.moves, 0);
});

test("next and prev move through the levels and stop at the ends", () => {
  const s = session();
  s.handle({ type: "prev" });
  assert.equal(s.index, 0);
  assert.equal(s.message, "This is the first level.");
  s.handle({ type: "next" });
  assert.equal(s.index, 1);
  assert.equal(s.game.level.name, "B");
  s.handle({ type: "next" });
  assert.equal(s.index, 1);
  assert.match(s.message, /last level/);
  s.handle({ type: "prev" });
  assert.equal(s.index, 0);
  assert.equal(s.message, "");
});

test("quit ends the session; other actions continue", () => {
  const s = session();
  assert.equal(s.handle({ type: "move", dx: 1, dy: 0 }), "continue");
  assert.equal(s.handle({ type: "quit" }), "quit");
});

test("hint names the cell to use, and says when the level is solved", () => {
  const s = session();
  s.handle({ type: "hint" });
  assert.equal(s.message, "Try a / at column 6, row 4.");
  at(s, 5, 3);
  act(s, { type: "place", mirror: "/" }, { type: "hint" });
  assert.equal(s.message, "Already solved.");
});

test("hint tells the player to remove a mirror that blocks every solution", () => {
  const s = session();
  at(s, 2, 3);
  s.handle({ type: "place", mirror: "/" });
  s.handle({ type: "hint" });
  assert.equal(s.message, "Take the mirror at column 3, row 4 away; it is in the way.");
});

test("solving a level saves progress once and keeps the best result", () => {
  const saved: Progress[] = [];
  const s = session({ onProgress: (p) => saved.push(p) });
  at(s, 5, 3);
  s.handle({ type: "place", mirror: "/" });
  assert.ok(s.game.solved);
  assert.equal(saved.length, 1);
  assert.deepEqual(s.progress.solved["01-a"], { mirrors: 1 });

  s.handle({ type: "move", dx: 0, dy: 0 });
  assert.equal(saved.length, 1, "no second save while the level stays solved");

  act(s, { type: "restart" }, { type: "place", mirror: "/" });
  assert.equal(saved.length, 1, "an equal result is not a new best");
});

test("an unsolved level is never recorded", () => {
  const saved: Progress[] = [];
  const s = session({ onProgress: (p) => saved.push(p) });
  at(s, 3, 2);
  s.handle({ type: "place", mirror: "/" });
  assert.deepEqual(saved, []);
  assert.deepEqual(s.progress.solved, {});
});

test("screen renders the current level and its par", () => {
  const s = session();
  const text = s.screen(plain);
  assert.match(text, /level 1\/2/);
  assert.match(text, /Par 1/);
  s.handle({ type: "next" });
  assert.match(s.screen(plain), /level 2\/2/);
});

test("the bundled campaign can be started at its last level", () => {
  const levels = loadLevels();
  const s = new Session(levels, emptyProgress(), { start: levels.length - 1 });
  assert.equal(s.current.id, levels[levels.length - 1]!.id);
});

test("l opens the level list on the current level; esc returns without changing level", () => {
  const s = session({ start: 1 });
  s.handle({ type: "levels" });
  assert.equal(s.mode, "select");
  assert.equal(s.selected, 1);
  s.handle({ type: "back" });
  assert.equal(s.mode, "play");
  assert.equal(s.index, 1);
});

test("the list moves with the arrows, stays in range and starts the chosen level", () => {
  const s = session();
  s.handle({ type: "levels" });
  s.handle({ type: "move", dx: 0, dy: -1 });
  assert.equal(s.selected, 0);
  s.handle({ type: "move", dx: 0, dy: 5 });
  assert.equal(s.selected, 1);
  s.handle({ type: "move", dx: -1, dy: 0 });
  assert.equal(s.selected, 0, "left/right also step through the list");
  s.handle({ type: "move", dx: 0, dy: 1 });
  s.handle({ type: "confirm" });
  assert.equal(s.mode, "play");
  assert.equal(s.index, 1);
  assert.equal(s.game.level.name, "B");
});

test("placement keys do nothing in the list, and q still quits", () => {
  const s = session();
  s.handle({ type: "levels" });
  at(s, 3, 2);
  s.handle({ type: "place", mirror: "/" });
  assert.equal(s.game.mirrorsUsed, 0);
  assert.equal(s.handle({ type: "quit" }), "quit");
});

test("the list shows solved levels with their best result", () => {
  const s = session();
  at(s, 5, 3);
  s.handle({ type: "place", mirror: "/" });
  s.handle({ type: "levels" });
  const text = s.screen(plain);
  assert.match(text, /1\/2 solved/);
  assert.match(text, /▸ 1  ★  A  best 1 \/ par 1/);
  assert.match(text, /  2  ☆  B$/m);
});

test("taking away a mirror that was not needed improves the saved result", () => {
  const roomy = {
    id: "03-roomy",
    level: parseLevel("name: Roomy\nslash: 2\n---\n#######\n#....o#\n#.....#\n#>....#\n#######"),
  };
  const saved: Progress[] = [];
  const s = new Session([roomy], emptyProgress(), { par, onProgress: (p) => saved.push(p) });
  at(s, 2, 2); // off the beam
  act(s, { type: "place", mirror: "/" });
  at(s, 5, 3);
  act(s, { type: "place", mirror: "/" });
  assert.equal(s.progress.solved["03-roomy"]?.mirrors, 2);

  at(s, 2, 2);
  act(s, { type: "remove" });
  assert.equal(s.game.solved, true);
  assert.equal(s.progress.solved["03-roomy"]?.mirrors, 1);
  assert.equal(saved.length, 2);

  act(s, { type: "undo" }, { type: "redo" });
  assert.equal(saved.length, 2, "a worse or equal result is not saved again");
});
