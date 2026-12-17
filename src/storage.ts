import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export interface Progress {
  version: 1;
  /** Level id -> fewest mirrors the player has needed so far. */
  solved: Record<string, { mirrors: number }>;
}

export const emptyProgress = (): Progress => ({ version: 1, solved: {} });

/** `$MIRROR_MAZE_SAVE`, else `$XDG_DATA_HOME/mirror-maze/progress.json`, else `~/.local/share/...`. */
export function progressPath(env: Record<string, string | undefined>, home: string = homedir()): string {
  if (env.MIRROR_MAZE_SAVE) return env.MIRROR_MAZE_SAVE;
  const base = env.XDG_DATA_HOME ? env.XDG_DATA_HOME : join(home, ".local", "share");
  return join(base, "mirror-maze", "progress.json");
}

/** Reads saved progress. A missing or damaged file just means a fresh start. */
export function loadProgress(path: string): Progress {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return emptyProgress();
  }
  const solvedRaw = (raw as { solved?: unknown } | null)?.solved;
  if ((raw as { version?: unknown } | null)?.version !== 1 || typeof solvedRaw !== "object" || solvedRaw === null) {
    return emptyProgress();
  }
  const progress = emptyProgress();
  for (const [id, entry] of Object.entries(solvedRaw)) {
    const mirrors = (entry as { mirrors?: unknown } | null)?.mirrors;
    if (typeof mirrors === "number" && Number.isInteger(mirrors) && mirrors >= 0) {
      progress.solved[id] = { mirrors };
    }
  }
  return progress;
}

/** True for a file that exists and can be read, but is not a save this version understands. */
function isUnreadableSave(path: string): boolean {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return false;
  }
  try {
    const raw = JSON.parse(text) as { version?: unknown; solved?: unknown } | null;
    return raw?.version !== 1 || typeof raw.solved !== "object" || raw.solved === null;
  } catch {
    return true;
  }
}

/**
 * Renames a damaged (or newer) save before the game can write over it. Earlier backups are kept.
 * Returns the new name, or undefined when there was nothing to move. Throws if the move fails.
 */
export function setAsideUnreadableSave(path: string): string | undefined {
  if (!isUnreadableSave(path)) return undefined;
  let backup = `${path}.corrupt`;
  for (let n = 1; existsSync(backup); n++) backup = `${path}.corrupt.${n}`;
  renameSync(path, backup);
  return backup;
}

/** Writes via a temporary file so a crash never leaves half a save behind. */
export function saveProgress(path: string, progress: Progress): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(progress, null, 2)}\n`);
  renameSync(tmp, path);
}

/** Returns a new progress object; keeps the best (lowest) mirror count per level. */
export function recordSolved(progress: Progress, id: string, mirrors: number): Progress {
  const best = progress.solved[id]?.mirrors;
  if (best !== undefined && best <= mirrors) return progress;
  return { ...progress, solved: { ...progress.solved, [id]: { mirrors } } };
}
