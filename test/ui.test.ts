import { test } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { parseLevel } from "../src/level.js";
import { Session } from "../src/session.js";
import { emptyProgress } from "../src/storage.js";
import { makeTheme } from "../src/theme.js";
import { runUi, type TerminalInput } from "../src/ui.js";

const level = { id: "01-a", level: parseLevel("name: A\nslash: 1\n---\n#######\n#....o#\n#.....#\n#>....#\n#######") };

function harness() {
  const input = new PassThrough() as PassThrough & TerminalInput;
  const raw: boolean[] = [];
  input.setRawMode = (on: boolean) => {
    raw.push(on);
    return input;
  };
  const written: string[] = [];
  const output = { write: (text: string) => written.push(text) };
  const session = new Session([level], emptyProgress(), { par: () => 1 });
  const done = runUi(session, { input, output, theme: makeTheme(false) });
  return { input, raw, written, session, done };
}

test("enters the alternate screen, draws the board and switches the terminal to raw mode", () => {
  const { input, raw, written, done } = harness();
  assert.deepEqual(raw, [true]);
  assert.equal(written[0], "\x1b[?1049h\x1b[?25l");
  assert.match(written[1] ?? "", /MIRROR MAZE/);
  input.write("q");
  return done;
});

test("keystrokes reach the session and the screen is redrawn with CRLF line endings", async () => {
  const { input, written, session, done } = harness();
  session.game.cursor = { x: 5, y: 3 };
  const before = written.length;
  input.write("/");
  await new Promise((r) => setImmediate(r));
  assert.equal(session.game.mirrorAt(5, 3), "/");
  assert.equal(written.length, before + 1);
  assert.ok(!/[^\r]\n/.test(written.at(-1) ?? ""), "every newline must be preceded by CR in raw mode");
  assert.match(written.at(-1) ?? "", /Solved with 1 mirror!/);
  input.write("q");
  await done;
});

test("q restores the terminal exactly once and resolves", async () => {
  const { input, raw, written, done } = harness();
  input.write("qq");
  await done;
  assert.deepEqual(raw, [true, false]);
  assert.equal(written.filter((w) => w === "\x1b[?25h\x1b[?1049l").length, 1);
});

test("keys after q in the same chunk are not processed", async () => {
  const { input, session, done } = harness();
  session.game.cursor = { x: 5, y: 3 };
  input.write("q/");
  await done;
  assert.equal(session.game.mirrorsUsed, 0);
});

test("end of input leaves the screen cleanly", async () => {
  const { input, raw, written, done } = harness();
  input.end();
  await done;
  assert.deepEqual(raw, [true, false]);
  assert.equal(written.at(-1), "\x1b[?25h\x1b[?1049l");
});

test("works on input that is not a TTY (no setRawMode)", async () => {
  const input = new PassThrough() as PassThrough & TerminalInput;
  const session = new Session([level], emptyProgress(), { par: () => 1 });
  const done = runUi(session, { input, output: { write: () => true }, theme: makeTheme(false) });
  input.write("q");
  await done;
});
