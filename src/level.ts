import { dirFromEmitter, type Dir, type Mirror } from "./direction.js";

export class LevelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LevelError";
  }
}

export interface Header {
  name: string;
  hint: string;
  /** How many mirrors of each orientation the player may place. */
  inventory: Record<Mirror, number>;
}

/**
 * Level files are a `key: value` header, a line containing only `---`, then the grid:
 *
 *     name: First Light
 *     hint: Bounce the beam off one mirror.
 *     slash: 1
 *     backslash: 0
 *     ---
 *     #######
 *     #>...o#
 */
export function splitSource(text: string): { header: string[]; grid: string[] } {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const sep = lines.findIndex((l) => l.trim() === "---");
  if (sep === -1) throw new LevelError("missing '---' line between header and grid");
  const grid = lines.slice(sep + 1);
  while (grid.length > 0 && grid[grid.length - 1]!.trim() === "") grid.pop();
  return { header: lines.slice(0, sep), grid };
}

function parseCount(key: string, value: string): number {
  if (!/^\d+$/.test(value)) throw new LevelError(`'${key}' must be a non-negative integer, got '${value}'`);
  return Number(value);
}

export function parseHeader(lines: string[]): Header {
  const header: Header = { name: "", hint: "", inventory: { "/": 0, "\\": 0 } };
  for (const raw of lines) {
    const line = raw.trim();
    if (line === "" || line.startsWith("//")) continue;
    const colon = line.indexOf(":");
    if (colon === -1) throw new LevelError(`header line without ':' -> '${line}'`);
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    switch (key) {
      case "name": header.name = value; break;
      case "hint": header.hint = value; break;
      case "slash": header.inventory["/"] = parseCount(key, value); break;
      case "backslash": header.inventory["\\"] = parseCount(key, value); break;
      default: throw new LevelError(`unknown header key '${key}'`);
    }
  }
  return header;
}

export interface Target {
  x: number;
  y: number;
}

export interface Emitter {
  x: number;
  y: number;
  dir: Dir;
}

export interface Level extends Header {
  width: number;
  height: number;
  /** Raw rows exactly as written in the file. */
  grid: string[];
  emitter: Emitter;
  targets: Target[];
}

/** Character at (x, y), or '#' outside the grid so the beam can never leave the board. */
export function cellAt(level: Pick<Level, "grid" | "width" | "height">, x: number, y: number): string {
  if (x < 0 || y < 0 || x >= level.width || y >= level.height) return "#";
  return level.grid[y]![x]!;
}

export function parseLevel(text: string): Level {
  const { header, grid } = splitSource(text);
  const meta = parseHeader(header);
  if (grid.length === 0) throw new LevelError("level has no grid");

  let emitter: Emitter | undefined;
  const targets: Target[] = [];
  grid.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const dir = dirFromEmitter(ch);
      if (dir !== undefined && emitter === undefined) emitter = { x, y, dir };
      if (ch === "o") targets.push({ x, y });
    });
  });
  if (emitter === undefined) throw new LevelError("level has no emitter (one of > < ^ v)");

  return { ...meta, width: grid[0]!.length, height: grid.length, grid, emitter, targets };
}
