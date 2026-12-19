"use client";

// Holds the browser's install prompt so the app can offer "Install app"
// whenever it suits, instead of relying on the browser's own banner, which
// Chrome shows at most once and then hides for months after a dismissal.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState =
  /** Not known yet, or this browser can't install the app. */
  | "unavailable"
  /** One tap shows the browser's install dialog. */
  | "prompt"
  /** iPhone / iPad Safari: Share → Add to Home Screen. */
  | "ios"
  /** Already running as an installed app. */
  | "installed";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let state: InstallState = "unavailable";
let started = false;
const listeners = new Set<() => void>();

function setState(next: InstallState) {
  if (state === next) return;
  state = next;
  listeners.forEach((listener) => listener());
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS reports itself as a Mac.
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  // Other iOS browsers can add to the home screen too, from their own menus,
  // but only Safari's Share sheet is predictable enough to describe.
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;

  if (isStandalone()) {
    state = "installed";
    return;
  }
  if (isIosSafari()) state = "ios";

  window.addEventListener("beforeinstallprompt", (event) => {
    // Keep the prompt for the app's own Install button.
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    setState("prompt");
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    setState("installed");
  });
}

// Listen as early as possible: the event can fire before React mounts.
start();

export function subscribeInstall(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getInstallState(): InstallState {
  return state;
}

export function getServerInstallState(): InstallState {
  return "unavailable";
}

/** Shows the browser's install dialog. Resolves true when installed. */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  // A prompt can only be used once.
  deferredPrompt = null;
  setState("unavailable");
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "accepted") {
    setState("installed");
    return true;
  }
  return false;
}
