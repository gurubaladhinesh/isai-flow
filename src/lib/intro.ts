// The first time the home page shows after a page load, the main ways to
// start listening move for a moment: the play button blinks, the Surprise me
// icon wiggles and the genres light up in turn.

/** Keep in step with the .animate-intro-* styles in globals.css. */
export const INTRO_MS = 3_000;

let state: "waiting" | "on" | "over" = "waiting";
const listeners = new Set<() => void>();

function setState(next: typeof state) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Starts the highlights. Does nothing after the first call. */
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
