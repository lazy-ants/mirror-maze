import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { LevelError, parseLevel, type Level } from "./level.js";
import { solve } from "./solver.js";

export interface LoadedLevel {
  /** File name without extension, e.g. `01-first-light`. Used as the save-file key. */
  id: string;
  level: Level;
}

/** The `levels/` folder next to `src/` (and next to `dist/` once built). */
export const LEVEL_DIR = fileURLToPath(new URL("../levels/", import.meta.url));

/** Loads every `NN-name.txt` in `dir`, ordered by file name. */
export function loadLevels(dir: string = LEVEL_DIR): LoadedLevel[] {
  const files = readdirSync(dir).filter((f) => f.endsWith(".txt")).sort();
  return files.map((file) => {
    try {
      return { id: file.slice(0, -4), level: parseLevel(readFileSync(join(dir, file), "utf8")) };
    } catch (err) {
      if (err instanceof LevelError) throw new LevelError(`${file}: ${err.message}`);
      throw err;
    }
  });
}

const parCache = new WeakMap<Level, number | null>();

/** Fewest mirrors that solve the level, or null if the search gave up or found nothing. */
export function parOf(level: Level): number | null {
  if (!parCache.has(level)) {
    const { solution } = solve(level, new Map(), { maxNodes: 500_000 });
    parCache.set(level, solution === null ? null : solution.length);
  }
  return parCache.get(level)!;
}
