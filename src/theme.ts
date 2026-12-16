/** Named looks used by the renderer. Everything is plain text when colour is off. */
export type Style =
  | "dim" | "wall" | "beam" | "mirror" | "fixed" | "splitter"
  | "target" | "hit" | "emitter" | "cursor" | "title" | "good" | "warn";

export interface Theme {
  readonly color: boolean;
  paint(style: Style, text: string): string;
}

const SGR: Record<Style, string> = {
  dim: "2",
  wall: "90",
  beam: "91",
  mirror: "96;1",
  fixed: "97;1",
  splitter: "95;1",
  target: "33",
  hit: "92;1",
  emitter: "91;1",
  cursor: "7;1",
  title: "1",
  good: "92;1",
  warn: "93",
};

export function makeTheme(color: boolean): Theme {
  return {
    color,
    paint: (style, text) => (color && text !== "" ? `\x1b[${SGR[style]}m${text}\x1b[0m` : text),
  };
}

/** Colour is on for real terminals unless `NO_COLOR` (https://no-color.org) or `TERM=dumb` says no. */
export function detectColor(env: Record<string, string | undefined>, isTTY: boolean): boolean {
  if (!isTTY) return false;
  if ((env.NO_COLOR ?? "") !== "") return false;
  return env.TERM !== "dumb";
}
