import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emptyProgress, loadProgress, progressPath, recordSolved, saveProgress, setAsideUnreadableSave } from "../src/storage.js";

const tmp = (): string => mkdtempSync(join(tmpdir(), "mirror-maze-"));

test("progressPath prefers MIRROR_MAZE_SAVE, then XDG_DATA_HOME, then ~/.local/share", () => {
  assert.equal(progressPath({ MIRROR_MAZE_SAVE: "/x/save.json" }, "/home/u"), "/x/save.json");
  assert.equal(progressPath({ XDG_DATA_HOME: "/data" }, "/home/u"), "/data/mirror-maze/progress.json");
  assert.equal(progressPath({}, "/home/u"), "/home/u/.local/share/mirror-maze/progress.json");
});

test("saved progress round-trips and parent folders are created", () => {
  const path = join(tmp(), "a", "b", "progress.json");
  const progress = recordSolved(emptyProgress(), "01-first-light", 2);
  saveProgress(path, progress);
  assert.deepEqual(loadProgress(path), progress);
  assert.ok(readFileSync(path, "utf8").endsWith("\n"));
});

test("saving leaves no temporary file behind", () => {
  const dir = tmp();
  saveProgress(join(dir, "p.json"), emptyProgress());
  assert.deepEqual(readdirSync(dir), ["p.json"]);
});

test("a missing, unreadable or wrongly shaped file gives an empty progress", () => {
  const dir = tmp();
  assert.deepEqual(loadProgress(join(dir, "nope.json")), emptyProgress());

  writeFileSync(join(dir, "bad.json"), "{not json");
  assert.deepEqual(loadProgress(join(dir, "bad.json")), emptyProgress());

  writeFileSync(join(dir, "old.json"), JSON.stringify({ version: 0, solved: {} }));
  assert.deepEqual(loadProgress(join(dir, "old.json")), emptyProgress());

  writeFileSync(join(dir, "null.json"), "null");
  assert.deepEqual(loadProgress(join(dir, "null.json")), emptyProgress());
});

test("invalid entries are dropped but valid ones survive", () => {
  const path = join(tmp(), "p.json");
  writeFileSync(path, JSON.stringify({
    version: 1,
    solved: { good: { mirrors: 3 }, neg: { mirrors: -1 }, str: { mirrors: "2" }, none: null },
  }));
  assert.deepEqual(loadProgress(path).solved, { good: { mirrors: 3 } });
});

test("recordSolved keeps the best result and does not mutate its input", () => {
  const first = recordSolved(emptyProgress(), "l1", 4);
  assert.equal(first.solved.l1?.mirrors, 4);
  assert.equal(recordSolved(first, "l1", 5), first, "worse result changes nothing");
  const better = recordSolved(first, "l1", 2);
  assert.equal(better.solved.l1?.mirrors, 2);
  assert.equal(first.solved.l1?.mirrors, 4);
});

test("a damaged or newer save is moved aside, never over an earlier backup", () => {
  const path = join(mkdtempSync(join(tmpdir(), "mm-aside-")), "progress.json");
  const contents = ["{not json", JSON.stringify({ version: 2, solved: {} }), "null"];
  const backups = [`${path}.corrupt`, `${path}.corrupt.1`, `${path}.corrupt.2`];
  contents.forEach((content, i) => {
    writeFileSync(path, content);
    assert.equal(setAsideUnreadableSave(path), backups[i]);
    saveProgress(path, emptyProgress());
  });
  backups.forEach((backup, i) => assert.equal(readFileSync(backup, "utf8"), contents[i]));
});

test("a good or missing save stays where it is", () => {
  const path = join(mkdtempSync(join(tmpdir(), "mm-keep-")), "progress.json");
  assert.equal(setAsideUnreadableSave(path), undefined);
  saveProgress(path, recordSolved(emptyProgress(), "a", 2));
  assert.equal(setAsideUnreadableSave(path), undefined);
  assert.deepEqual(loadProgress(path).solved, { a: { mirrors: 2 } });
});
