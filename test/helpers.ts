import { parseLevel, type Level } from "../src/level.js";

/** Builds a level from grid rows; the default inventory is generous so tests can place freely. */
export function level(rows: string[], inventory: { slash?: number; backslash?: number } = {}): Level {
  const header = [
    "name: test",
    `slash: ${inventory.slash ?? 3}`,
    `backslash: ${inventory.backslash ?? 3}`,
    "---",
  ];
  return parseLevel([...header, ...rows].join("\n"));
}
