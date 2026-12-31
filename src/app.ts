import { readFileSync } from "node:fs";
import { LevelError } from "./level.js";
import { trace } from "./tracer.js";
import { loadLevelFile, loadLevels, parOf, type LoadedLevel } from "./levels.js";
import { Session } from "./session.js";
import { solve } from "./solver.js";
import { loadProgress, progressPath, saveProgress, setAsideUnreadableSave, type Progress } from "./storage.js";
import { detectColor, makeTheme } from "./theme.js";
import { runUi, type TerminalInput, type TerminalOutput } from "./ui.js";

export const HELP = `mirror-maze - bend the laser with mirrors until every target lights up

Usage: mirror-maze [options]

Options:
  -l, --level <n>   start on level n
  -f, --file <path> play your own level file
      --check <path> check your own level: solvable, par, spare mirrors
      --list        list the levels and your progress
      --solve <n>   print a solution for level n (spoiler!)
  -h, --help        show this help
  -v, --version     show the version

Progress is saved to $MIRROR_MAZE_SAVE, or $XDG_DATA_HOME/mirror-maze/progress.json,
or ~/.local/share/mirror-maze/progress.json. NO_COLOR turns colours off.
`;

export interface Io {
  stdin: TerminalInput;
  stdout: TerminalOutput;
  stderr: TerminalOutput;
  env: Record<string, string | undefined>;
  isTTY: boolean;
  /** Overridable so tests can use their own campaign. */
  levels?: () => LoadedLevel[];
}

interface Args {
  help: boolean;
  version: boolean;
  list: boolean;
  level?: number;
  solve?: number;
  file?: string;
  check?: string;
}

class UsageError extends Error {}

function levelNumber(flag: string, value: string | undefined): number {
  if (value === undefined || !/^\d+$/.test(value)) throw new UsageError(`${flag} needs a level number`);
  return Number(value);
}

export function parseArgs(argv: readonly string[]): Args {
  const args: Args = { help: false, version: false, list: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const [flag, inline] = arg.startsWith("--") && arg.includes("=") ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)] : [arg, undefined];
    switch (flag) {
      case "-h":
      case "--help":
        args.help = true;
        break;
      case "-v":
      case "--version":
        args.version = true;
        break;
      case "--list":
        args.list = true;
        break;
      case "-l":
      case "--level":
        args.level = levelNumber(flag, inline ?? argv[++i]);
        break;
      case "--solve":
        args.solve = levelNumber(flag, inline ?? argv[++i]);
        break;
      case "-f":
      case "--file": {
        const path = inline ?? argv[++i];
        if (!path) throw new UsageError(`${flag} needs a path`);
        args.file = path;
        break;
      }
      case "--check": {
        const path = inline ?? argv[++i];
        if (!path) throw new UsageError(`${flag} needs a path`);
        args.check = path;
        break;
      }
      default:
        throw new UsageError(`unknown option: ${arg}`);
    }
  }
  return args;
}

function packageVersion(): string {
  const raw = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  return (JSON.parse(raw) as { version: string }).version;
}

function pick(levels: readonly LoadedLevel[], n: number): LoadedLevel {
  const found = levels[n - 1];
  if (found === undefined) throw new UsageError(`level ${n} does not exist (1-${levels.length})`);
  return found;
}

function listLevels(levels: readonly LoadedLevel[], progress: Progress): string {
  const width = String(levels.length).length;
  return levels
    .map((l, i) => {
      const best = progress.solved[l.id]?.mirrors;
      const par = parOf(l.level);
      const status = best === undefined ? "  " : best <= (par ?? best) ? "★ " : "✓ ";
      const detail = best === undefined ? "" : `  best ${best}`;
      return `${String(i + 1).padStart(width)}  ${status}${l.level.name}${par === null ? "" : `  (par ${par})`}${detail}`;
    })
    .join("\n");
}

function describeSolution(level: LoadedLevel["level"]): string {
  const { solution } = solve(level, new Map(), { maxNodes: 2_000_000 });
  if (solution === null) throw new Error("no solution found");
  return solution.map((m) => `${m.mirror} at column ${m.x + 1}, row ${m.y + 1}`).join("\n");
}

/** The authoring report for a level file, and whether the level is fit to play. */
function checkLevel(path: string): { report: string; ok: boolean } {
  const { level } = loadLevelFile(path);
  if (trace(level, new Map()).solved) {
    return { report: `${level.name}: already solved before any mirror is placed\n`, ok: false };
  }
  // Same node limit as loadLevelFile, so a level it accepted always has a par here.
  const par = solve(level, new Map(), { maxNodes: 2_000_000 }).solution!.length;
  const given = level.inventory["/"] + level.inventory["\\"];
  const spare = given - par;
  const note = spare > 0 ? `, ${spare} more than needed` : "";
  return { report: `${level.name}: solvable, par ${par}, ${given} mirror(s) handed out${note}\n`, ok: true };
}

/** Runs the CLI and returns the process exit code. */
export async function main(argv: readonly string[], io: Io): Promise<number> {
  try {
    const args = parseArgs(argv);
    if (args.help) return io.stdout.write(HELP), 0;
    if (args.version) return io.stdout.write(`${packageVersion()}\n`), 0;

    if (args.file !== undefined && (args.list || args.level !== undefined || args.solve !== undefined)) {
      throw new UsageError("--file cannot be combined with --list, --level or --solve");
    }
    if (args.check !== undefined) {
      if (args.list || args.file !== undefined || args.level !== undefined || args.solve !== undefined) {
        throw new UsageError("--check cannot be combined with --file, --list, --level or --solve");
      }
      const { report, ok } = checkLevel(args.check);
      io.stdout.write(report);
      return ok ? 0 : 1;
    }

    const levels = args.file === undefined ? (io.levels ?? loadLevels)() : [loadLevelFile(args.file)];
    const savePath = progressPath(io.env);
    const progress = loadProgress(savePath);

    if (args.list) return io.stdout.write(`${listLevels(levels, progress)}\n`), 0;
    if (args.solve !== undefined) return io.stdout.write(`${describeSolution(pick(levels, args.solve).level)}\n`), 0;

    if (!io.isTTY) throw new UsageError("an interactive terminal is required (try --list or --help)");
    const start = args.level === undefined ? 0 : (pick(levels, args.level), args.level - 1);
    try {
      const backup = setAsideUnreadableSave(savePath);
      if (backup !== undefined) io.stderr.write(`mirror-maze: unreadable save kept as ${backup}, starting fresh\n`);
    } catch (err) {
      io.stderr.write(`mirror-maze: cannot move the unreadable save ${savePath}: ${(err as Error).message}\n`);
      return 1;
    }
    // A failed save must not end a game in progress, but the player has to know about it.
    const trySave = (p: Progress): string | undefined => {
      try {
        saveProgress(savePath, p);
        return undefined;
      } catch (err) {
        return (err as Error).message;
      }
    };
    let saveError: string | undefined;
    const session = new Session(levels, progress, {
      start,
      onProgress: (p) => {
        saveError = trySave(p);
        if (saveError !== undefined) session.message = `Progress is not being saved: ${saveError}`;
      },
    });
    await runUi(session, { input: io.stdin, output: io.stdout, theme: makeTheme(detectColor(io.env, io.isTTY)) });
    // The disk may have room again by now; the session still holds every result.
    if (saveError !== undefined) saveError = trySave(session.progress);
    if (saveError !== undefined) io.stderr.write(`mirror-maze: progress was not saved: ${saveError}\n`);
    return 0;
  } catch (err) {
    if (err instanceof UsageError) {
      io.stderr.write(`mirror-maze: ${err.message}\n`);
      return 2;
    }
    if (err instanceof LevelError) {
      io.stderr.write(`mirror-maze: broken level file: ${err.message}\n`);
      return 1;
    }
    throw err;
  }
}
