import type { Mirror } from "./direction.js";

export type Action =
  | { type: "move"; dx: number; dy: number }
  | { type: "place"; mirror: Mirror }
  | { type: "remove" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "restart" }
  | { type: "hint" }
  | { type: "next" }
  | { type: "prev" }
  | { type: "levels" }
  | { type: "confirm" }
  | { type: "back" }
  | { type: "quit" };

const KEYS: Record<string, Action> = {
  "\x1b[A": { type: "move", dx: 0, dy: -1 },
  "\x1b[B": { type: "move", dx: 0, dy: 1 },
  "\x1b[C": { type: "move", dx: 1, dy: 0 },
  "\x1b[D": { type: "move", dx: -1, dy: 0 },
  w: { type: "move", dx: 0, dy: -1 },
  s: { type: "move", dx: 0, dy: 1 },
  d: { type: "move", dx: 1, dy: 0 },
  a: { type: "move", dx: -1, dy: 0 },
  "/": { type: "place", mirror: "/" },
  "1": { type: "place", mirror: "/" },
  "\\": { type: "place", mirror: "\\" },
  "2": { type: "place", mirror: "\\" },
  x: { type: "remove" },
  " ": { type: "remove" },
  "\x7f": { type: "remove" },
  "\b": { type: "remove" },
  "\x1b[3~": { type: "remove" },
  u: { type: "undo" },
  y: { type: "redo" },
  r: { type: "restart" },
  h: { type: "hint" },
  "?": { type: "hint" },
  n: { type: "next" },
  p: { type: "prev" },
  l: { type: "levels" },
  "\r": { type: "confirm" },
  "\n": { type: "confirm" },
  "\x1b": { type: "back" },
  q: { type: "quit" },
  "\x03": { type: "quit" },
  "\x04": { type: "quit" },
};

/** Escape sequences (arrow keys, delete) first, then single characters. */
const TOKEN = /\x1b\[[0-9;]*[A-Za-z~]|[\s\S]/gu;

/**
 * Turns raw terminal input into actions. One chunk may hold several keys (fast typing, paste);
 * unknown keys are ignored.
 */
export function decodeKeys(chunk: string): Action[] {
  const actions: Action[] = [];
  for (const token of chunk.match(TOKEN) ?? []) {
    const action = KEYS[token] ?? KEYS[token.toLowerCase()];
    if (action !== undefined) actions.push(action);
  }
  return actions;
}
