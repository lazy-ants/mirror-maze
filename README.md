# mirror-maze

A laser puzzle for your terminal. A beam leaves the emitter; you have a handful of mirrors.
Bend the light until **every target glows**, using as few mirrors as you can.

15 hand-checked levels, no runtime dependencies, one `npm install` away.

<p align="center">
  <img src="docs/demo.gif" alt="Placing mirrors to bend the beam on levels 4, 14 and 15" width="85%">
</p>

<p align="center"><em>Demo: the built-in solver placing mirrors on levels 4, 14 and 15.</em></p>

<p align="center">
  <img src="docs/screenshot-start.svg" alt="Level 5: place mirrors to guide the beam" width="48%">
  <img src="docs/screenshot-solved.svg" alt="Level 11 solved in two mirrors" width="48%">
</p>

```
MIRROR MAZE  ·  level 11/15  ·  Heavy Duty

  ███████████████████████████
  ███ ·  · [/]────── \  · ███
  ███ ·  ·  │  ·  ·  │  · ███
  ███ ▶ ─── ╱ ────── ◆  · ███
  ███ ·  ·  ·  ·  ·  ·  · ███
  ███████████████████████████

  Mirrors  / ×0   \ ×0    Moves 2    Par 2
  ★ Solved with 2 mirrors!  Press n for the next level.

  arrows/wasd move   / \ place   x remove   u undo   y redo   r restart   h hint   n/p level   l levels   q quit
```

## Play

Requires Node.js 20 or newer.

```sh
git clone https://github.com/lazy-ants/mirror-maze.git
cd mirror-maze
npm install
npm start
```

Useful options:

```sh
npm start -- --level 8     # jump to a level
npm start -- --list        # levels, par and your best results
npm start -- --solve 3     # print a solution (spoiler!)
npm start -- --file my.txt # play your own level
npm start -- --check my.txt # is it solvable, and what is its par?
```

Your progress is saved to `$MIRROR_MAZE_SAVE`, otherwise `$XDG_DATA_HOME/mirror-maze/progress.json`,
otherwise `~/.local/share/mirror-maze/progress.json`. A damaged save is kept as `progress.json.corrupt` instead of being overwritten, and the game tells you when it cannot save. Set `NO_COLOR=1` for a monochrome board.

## Rules

| Symbol | Meaning |
| ------ | ------- |
| `▶ ▲ ▼ ◀` | The emitter. There is exactly one per level and the beam leaves in the direction of the arrow. |
| `○` / `◉` | A target, dark / lit. The beam must reach every one. |
| `/` `\` | A mirror. Placed by you (cyan) or fixed on the board (white). The beam turns 90 degrees. |
| `╱` `╲` | A **splitter**. The beam keeps going straight *and* a copy is reflected like a `/` or `\`. |
| `◇` `◈` `◆` | A **heavy target**: it only lights up (`◆`) when light arrives from at least two different sides. |
| `█` | A wall. It stops the beam and nothing can be placed on it. |

- You can only place mirrors on empty floor, and only as many of each kind as the level gives you
  (`Mirrors / x1  \ x2` under the board).
- Beams may cross each other freely.
- **Par** is the fewest mirrors that can solve the level (the built-in solver computes it).
  Hit it and the level gets a gold star in the list.

## Controls

| Key | Action |
| --- | ------ |
| arrows / `wasd` | move the cursor |
| `/` or `1`, `\` or `2` | place that mirror (press again to take it away) |
| `x`, space, backspace | remove the mirror under the cursor |
| `u` / `y` | undo / redo |
| `r` | restart the level |
| `h` or `?` | hint: which mirror to place, or which one is in the way |
| `n` / `p` | next / previous level |
| `l` | level list (`enter` to play, `esc` to go back) |
| `q`, Ctrl-C | quit |

## Development

```sh
npm test            # node:test, no extra tooling
npm run typecheck   # tsc --noEmit, strict mode
```

The code is split so that the game can be tested without a terminal:

- `src/tracer.ts` follows the beam (cycle-safe) and decides whether a level is solved.
- `src/game.ts` holds the player's mirrors with undo/redo.
- `src/solver.ts` is an iterative-deepening search that powers par values, hints and `--solve`.
- `src/session.ts` is the game's state machine; `src/ui.ts` is the thin raw-mode terminal loop.
- `levels/*.txt` are the levels (format and how to add one: [docs/levels.md](docs/levels.md)).
  Try your own with `--file`; it refuses a level without a solution. A test checks that each one parses, is not solved at the start,
  and has a solution the solver can find.

## License

MIT © Lazy Ants
