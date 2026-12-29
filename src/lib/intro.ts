// The first time the home page shows after a page load, the main ways to
// start listening blink for a moment: play, Surprise me and the genres.

/** Three blinks; keep in step with .animate-intro-blink in globals.css. */
export const INTRO_MS = 3_000;

let state: "waiting" | "on" | "over" = "waiting";
const listeners = new Set<() => void>();

function setState(next: typeof state) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Starts the blinking. Does nothing after the first call. */
export function startIntro() {
  if (state !== "waiting") return;
  setState("on");
  window.setTimeout(() => setState("over"), INTRO_MS);
}

export function subscribeIntro(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isIntroOn(): boolean {
  return state === "on";
}

export function isIntroOnServer(): boolean {
  return false;
}
