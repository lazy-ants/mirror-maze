import { test } from "node:test";
import assert from "node:assert/strict";
import { detectColor, makeTheme } from "../src/theme.js";

test("a plain theme returns text untouched", () => {
  assert.equal(makeTheme(false).paint("beam", "───"), "───");
});

test("a colour theme wraps text in SGR codes and resets afterwards", () => {
  assert.equal(makeTheme(true).paint("beam", "x"), "\x1b[91mx\x1b[0m");
});

test("painting empty text emits nothing", () => {
  assert.equal(makeTheme(true).paint("dim", ""), "");
});

test("detectColor honours NO_COLOR, TERM=dumb and non-TTY output", () => {
  assert.equal(detectColor({}, true), true);
  assert.equal(detectColor({}, false), false);
  assert.equal(detectColor({ NO_COLOR: "1" }, true), false);
  assert.equal(detectColor({ NO_COLOR: "" }, true), true, "an empty NO_COLOR counts as unset");
  assert.equal(detectColor({ TERM: "dumb" }, true), false);
  assert.equal(detectColor({ TERM: "xterm-256color" }, true), true);
});
