# Writing levels

Every file in `levels/` is one level. Files are loaded in name order, and the name must look like
`NN-short-title.txt` with `NN` counting up from `01` without gaps (a test enforces this). The part
before `.txt` is the level's id in the save file, so renaming a shipped level resets its progress.

## Format

```
// Lines starting with // are comments.
name: Fork
hint: The % splitter lets light through and bends a copy. Light both targets.
slash: 1
backslash: 0
---
###########
#........o#
#.........#
#>..%....o#
#.........#
#.........#
###########
```

A header of `key: value` lines, a line containing only `---`, then the board.

| Key | Required | Meaning |
| --- | -------- | ------- |
| `name` | yes | Title shown in the game. Must be unique. |
| `hint` | no | One line shown under the board. |
| `slash` | no | How many `/` mirrors the player gets (default 0). |
| `backslash` | no | How many `\` mirrors the player gets (default 0). |

## Board characters

| Char | Meaning |
| ---- | ------- |
| `#` | wall (the board edge is usually made of these) |
| `.` | empty floor, the only place the player can put mirrors |
| `^` `>` `v` `<` | the emitter and the direction it fires; exactly one per level |
| `o` | target |
| `O` | heavy target: needs light from at least two different directions |
| `/` `\` | fixed mirror the player cannot move |
| `%` | splitter that reflects like `/` and also lets the beam through |
| `&` | splitter that reflects like `\` and also lets the beam through |

Rows must all have the same length. Anything outside the board counts as a wall. Targets, walls and
the emitter absorb the beam.

## What the loader rejects

A missing `name`, a missing `---`, an empty board, rows of different length, unknown characters,
no emitter or more than one, and a board without any target. The error names the file.

## Checking a level of your own

`npm start -- --check my.txt` says whether a level can be solved, its par, and whether you hand out more
mirrors than needed. It exits with 1 for a level that cannot be solved or is solved before the first move,
so it works as a CI check. `npm start -- --file my.txt` plays it.

## Adding a level

1. Copy an existing file, give it the next number, and draw the board.
2. `npm start -- --solve <n>` prints a shortest solution and proves the level can be solved. Check
   that the solution is not trivial and that it does not need more mirrors than you hand out.
3. `npm test`. For every level it checks that the level starts unsolved, that the solver finds a
   solution within three seconds (hints need it to be fast), and that replaying that solution
   with the level's own inventory really lights every target.
4. Play it. The best levels have one or two solutions and a wrong first idea.

Keep the inventory small, around six mirrors at most: the solver is exhaustive, so each extra
mirror multiplies its search.
