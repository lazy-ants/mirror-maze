import { decodeKeys } from "./input.js";
import type { Session } from "./session.js";
import type { Theme } from "./theme.js";

export interface TerminalInput {
  setEncoding(encoding: BufferEncoding): unknown;
  on(event: "data", listener: (chunk: string) => void): unknown;
  on(event: "end", listener: () => void): unknown;
  off(event: "data", listener: (chunk: string) => void): unknown;
  off(event: "end", listener: () => void): unknown;
  resume(): unknown;
  pause(): unknown;
  /** Present on a real TTY only. */
  setRawMode?: (raw: boolean) => unknown;
}

export interface TerminalOutput {
  write(text: string): unknown;
}

export interface UiOptions {
  input: TerminalInput;
  output: TerminalOutput;
  theme: Theme;
}

const ENTER_SCREEN = "\x1b[?1049h\x1b[?25l";
const LEAVE_SCREEN = "\x1b[?25h\x1b[?1049l";
const CLEAR = "\x1b[H\x1b[2J";

/** Draws the session and feeds it keystrokes until the player quits (or input ends). */
export function runUi(session: Session, { input, output, theme }: UiOptions): Promise<void> {
  return new Promise((resolve) => {
    const draw = (): void => {
      output.write(`${CLEAR}${session.screen(theme).replace(/\n/g, "\r\n")}\r\n`);
    };

    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      input.off("data", onData);
      input.off("end", finish);
      input.setRawMode?.(false);
      input.pause();
      output.write(LEAVE_SCREEN);
      resolve();
    };

    const onData = (chunk: string): void => {
      for (const action of decodeKeys(chunk)) {
        if (session.handle(action) === "quit") {
          finish();
          return;
        }
      }
      draw();
    };

    input.setEncoding("utf8");
    input.setRawMode?.(true);
    input.on("data", onData);
    input.on("end", finish);
    input.resume();
    output.write(ENTER_SCREEN);
    draw();
  });
}
