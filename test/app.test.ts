import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { HELP, main, parseArgs, type Io } from "../src/app.js";
import { LevelError, parseLevel } from "../src/level.js";
import { loadLevelFile } from "../src/levels.js";
import type { TerminalInput } from "../src/ui.js";

const campaign = () => [
  { id: "01-a", level: parseLevel("name: A\nslash: 1\n---\n#######\n#....o#\n#.....#\n#>....#\n#######") },
  { id: "02-b", level: parseLevel("name: B\nbackslash: 1\n---\n#######\n#>....#\n#....o#\n#######") },
];

function setup(overrides: Partial<Io> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "mm-app-"));
  const save = join(dir, "progress.json");
  const out: string[] = [];
  const err: string[] = [];
  const stdin = new PassThrough() as PassThrough & TerminalInput;
  const io: Io = {
    stdin,
    stdout: { write: (t) => out.push(t) },
    stderr: { write: (t) => err.push(t) },
    env: { MIRROR_MAZE_SAVE: save },
    isTTY: false,
    levels: campaign,
    ...overrides,
  };
  return { io, out: () => out.join(""), err: () => err.join(""), save, stdin };
}

test("parseArgs takes the path of --file and --check in both forms", () => {
  assert.equal(parseArgs(["--file", "a.txt"]).file, "a.txt");
  assert.equal(parseArgs(["-f", "b.txt"]).file, "b.txt");
  assert.equal(parseArgs(["--file=c.txt"]).file, "c.txt");
  assert.equal(parseArgs(["--check", "d.txt"]).check, "d.txt");
  assert.equal(parseArgs(["--check=e.txt"]).check, "e.txt");
});

test("parseArgs rejects a missing or empty path value", () => {
  for (const argv of [["--file"], ["--check"], ["--file="], ["--check="]]) {
    assert.throws(() => parseArgs(argv), /needs a path/, argv.join(" "));
  }
});

test("parseArgs understands every flag, including --flag=value", () => {
  assert.deepEqual(parseArgs([]), { help: false, version: false, list: false });
  assert.equal(parseArgs(["-h"]).help, true);
  assert.equal(parseArgs(["--version"]).version, true);
  assert.equal(parseArgs(["--list"]).list, true);
  assert.equal(parseArgs(["--level", "3"]).level, 3);
  assert.equal(parseArgs(["-l", "2"]).level, 2);
  assert.equal(parseArgs(["--level=4"]).level, 4);
  assert.equal(parseArgs(["--solve=5"]).solve, 5);
});

test("parseArgs rejects unknown flags and missing or non-numeric values", () => {
  assert.throws(() => parseArgs(["--nope"]), /unknown option: --nope/);
  assert.throws(() => parseArgs(["--level"]), /needs a level number/);
  assert.throws(() => parseArgs(["--level", "x"]), /needs a level number/);
  assert.throws(() => parseArgs(["--solve", "-1"]), /needs a level number/);
});

test("--help prints usage and exits 0", async () => {
  const t = setup();
  assert.equal(await main(["--help"], t.io), 0);
  assert.equal(t.out(), HELP);
});

test("--version prints the package version", async () => {
  const t = setup();
  assert.equal(await main(["--version"], t.io), 0);
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  assert.equal(t.out(), `${version}\n`);
});

test("--list shows names and par", async () => {
  const t = setup();
  assert.equal(await main(["--list"], t.io), 0);
  assert.equal(t.out(), "1    A  (par 1)\n2    B  (par 1)\n");
});

test("--solve prints human-readable moves", async () => {
  const t = setup();
  assert.equal(await main(["--solve", "1"], t.io), 0);
  assert.equal(t.out(), "/ at column 6, row 4\n");
  const u = setup();
  assert.equal(await main(["--solve", "2"], u.io), 0);
  assert.equal(u.out(), "\\ at column 6, row 2\n");
});

test("asking for a level that does not exist is a usage error", async () => {
  for (const argv of [["--solve", "9"], ["--solve", "0"], ["--level", "3"]]) {
    const t = setup({ isTTY: true });
    assert.equal(await main(argv, t.io), 2, argv.join(" "));
    assert.match(t.err(), /level \d does not exist \(1-2\)/);
  }
});

test("unknown options exit with 2 and a message on stderr", async () => {
  const t = setup();
  assert.equal(await main(["--bogus"], t.io), 2);
  assert.equal(t.err(), "mirror-maze: unknown option: --bogus\n");
  assert.equal(t.out(), "");
});

test("without a terminal the game refuses to start", async () => {
  const t = setup({ isTTY: false });
  assert.equal(await main([], t.io), 2);
  assert.match(t.err(), /an interactive terminal is required/);
});

test("a broken level file is reported, not thrown", async () => {
  const t = setup({
    levels: () => {
      throw new LevelError("03-bad.txt: level has no target");
    },
  });
  assert.equal(await main(["--list"], t.io), 1);
  assert.equal(t.err(), "mirror-maze: broken level file: 03-bad.txt: level has no target\n");
});

test("playing: solving a level is saved and shows up in --list", async () => {
  const t = setup({ isTTY: true });
  const run = main(["--level", "1"], t.io);
  // Cursor starts on the first free cell; walk it to column 6, row 4 with arrows, then place a '/'.
  t.stdin.write("\x1b[B".repeat(2) + "\x1b[C".repeat(4));
  t.stdin.write("/");
  t.stdin.write("q");
  assert.equal(await run, 0);

  const saved = JSON.parse(readFileSync(t.save, "utf8")) as { solved: Record<string, { mirrors: number }> };
  assert.deepEqual(saved.solved, { "01-a": { mirrors: 1 } });

  const again = setup({ env: { MIRROR_MAZE_SAVE: t.save } });
  await main(["--list"], again.io);
  assert.equal(again.out(), "1  ★ A  (par 1)  best 1\n2    B  (par 1)\n");
});

test("an unwritable save location does not crash the game, and the player is told", async () => {
  // A regular file where a directory is needed: creating the save folder fails with ENOTDIR.
  const blocker = join(mkdtempSync(join(tmpdir(), "mm-app-")), "file");
  writeFileSync(blocker, "x");
  const t = setup({ isTTY: true, env: { MIRROR_MAZE_SAVE: join(blocker, "sub", "progress.json") } });
  const run = main(["--level", "1"], t.io);
  t.stdin.write("\x1b[B".repeat(2) + "\x1b[C".repeat(4) + "/");
  t.stdin.write("q");
  assert.equal(await run, 0);
  assert.match(t.out(), /Solved with 1 mirror![^]*Progress is not being saved: ENOTDIR/);
  assert.match(t.err(), /^mirror-maze: progress was not saved: ENOTDIR.*\n$/);
});

test("a save that failed during the game is tried again on quit", async () => {
  // The save folder is missing its place at first: a regular file is in the way.
  const blocker = join(mkdtempSync(join(tmpdir(), "mm-app-")), "file");
  writeFileSync(blocker, "x");
  const save = join(blocker, "progress.json");
  const t = setup({ isTTY: true, env: { MIRROR_MAZE_SAVE: save } });
  const run = main(["--level", "1"], t.io);
  t.stdin.write("\x1b[B".repeat(2) + "\x1b[C".repeat(4) + "/");
  await new Promise((r) => setImmediate(r));
  assert.match(t.out(), /Progress is not being saved/);

  rmSync(blocker);
  t.stdin.write("q");
  assert.equal(await run, 0);
  assert.equal(t.err(), "");
  const saved = JSON.parse(readFileSync(save, "utf8")) as { solved: unknown };
  assert.deepEqual(saved.solved, { "01-a": { mirrors: 1 } });
});

function levelFile(text: string): string {
  const path = join(mkdtempSync(join(tmpdir(), "mm-level-")), "my.txt");
  writeFileSync(path, text);
  return path;
}

const OWN = "name: Own\nslash: 1\n---\n#######\n#....o#\n#.....#\n#>....#\n#######";

test("--file keys progress by the board, not by name or file", () => {
  const a = loadLevelFile(levelFile(OWN));
  const renamed = loadLevelFile(levelFile(OWN.replace("Own", "Other")));
  const changed = loadLevelFile(levelFile(OWN.replace("slash: 1", "slash: 2")));
  assert.match(a.id, /^file:[0-9a-f]{16}$/);
  assert.equal(renamed.id, a.id);
  assert.notEqual(changed.id, a.id);
});

test("--file refuses unsolvable, broken and missing levels", async () => {
  const cases: [string, RegExp][] = [
    [levelFile(OWN.replace("slash: 1", "slash: 0")), /has no solution/],
    [levelFile("nonsense"), /missing '---'/],
    [join(tmpdir(), "mm-no-such-level.txt"), /cannot read/],
  ];
  for (const [path, message] of cases) {
    const t = setup();
    assert.equal(await main(["--file", path], t.io), 1);
    assert.match(t.err(), message);
  }
});

test("--file says when the search gave up instead of calling the level impossible", () => {
  assert.throws(() => loadLevelFile(levelFile(OWN), 1), /within the search limit/);
});

test("--file cannot be combined with other modes and needs a path", async () => {
  for (const extra of [["--list"], ["--level", "1"], ["--solve", "1"]]) {
    const t = setup();
    assert.equal(await main(["--file", levelFile(OWN), ...extra], t.io), 2);
    assert.match(t.err(), /cannot be combined/);
  }
  assert.throws(() => parseArgs(["--file"]), /needs a path/);
});

test("--file with a good level gets as far as needing a terminal", async () => {
  const t = setup();
  assert.equal(await main(["--file", levelFile(OWN)], t.io), 2);
  assert.match(t.err(), /interactive terminal/);
});

test("--check reports par and spare mirrors", async () => {
  const exact = setup();
  assert.equal(await main(["--check", levelFile(OWN)], exact.io), 0);
  assert.equal(exact.out(), "Own: solvable, par 1, 1 mirror(s) handed out\n");

  const spare = setup();
  assert.equal(await main(["--check", levelFile(OWN.replace("slash: 1", "slash: 3"))], spare.io), 0);
  assert.equal(spare.out(), "Own: solvable, par 1, 3 mirror(s) handed out, 2 more than needed\n");
});

test("--check exits 1 for unsolvable and already solved levels", async () => {
  const none = setup();
  assert.equal(await main(["--check", levelFile(OWN.replace("slash: 1", "slash: 0"))], none.io), 1);
  assert.match(none.err(), /has no solution/);

  const done = setup();
  assert.equal(await main(["--check", levelFile("name: Free\n---\n#####\n#>.o#\n#####")], done.io), 1);
  assert.match(done.out(), /already solved/);
});

test("--check cannot be combined with other modes and needs a path", async () => {
  for (const extra of [["--list"], ["--file", "x"], ["--level", "1"], ["--solve", "1"]]) {
    const t = setup();
    assert.equal(await main(["--check", levelFile(OWN), ...extra], t.io), 2);
  }
  assert.throws(() => parseArgs(["--check"]), /needs a path/);
});
