/** Beam directions, clockwise from north. */
export type Dir = 0 | 1 | 2 | 3;
export const NORTH: Dir = 0;
export const EAST: Dir = 1;
export const SOUTH: Dir = 2;
export const WEST: Dir = 3;

/** The two mirror orientations a player can place. */
export type Mirror = "/" | "\\";
export const MIRRORS: readonly Mirror[] = ["/", "\\"];

const DX = [0, 1, 0, -1] as const;
const DY = [-1, 0, 1, 0] as const;

// '/'  turns E->N, N->E, W->S, S->W.   '\' turns E->S, S->E, W->N, N->W.
const SLASH: readonly Dir[] = [EAST, NORTH, WEST, SOUTH];
const BACKSLASH: readonly Dir[] = [WEST, SOUTH, EAST, NORTH];

export function move(x: number, y: number, dir: Dir): { x: number; y: number } {
  return { x: x + DX[dir], y: y + DY[dir] };
}

export function reflect(dir: Dir, mirror: Mirror): Dir {
  return (mirror === "/" ? SLASH : BACKSLASH)[dir] as Dir;
}

export function isHorizontal(dir: Dir): boolean {
  return dir === EAST || dir === WEST;
}

export function opposite(dir: Dir): Dir {
  return ((dir + 2) % 4) as Dir;
}

const EMITTER_CHARS = "^>v<";

/** Level-file character for an emitter -> its firing direction. */
export function dirFromEmitter(ch: string): Dir | undefined {
  const i = EMITTER_CHARS.indexOf(ch);
  return i === -1 || ch.length !== 1 ? undefined : (i as Dir);
}

export const ARROWS = ["▲", "▶", "▼", "◀"] as const;
