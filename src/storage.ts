import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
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
