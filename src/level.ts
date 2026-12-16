import type { Mirror } from "./direction.js";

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
