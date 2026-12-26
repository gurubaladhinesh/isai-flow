/** How often the internet is checked while it is down. */
export const NETWORK_CHECK_INTERVAL_MS = 500;
/** How long one check may take; checks overlap, so this can be longer. */
export const NETWORK_CHECK_TIMEOUT_MS = 2_000;

export interface NetworkCheck {
  /** Starts checking, unless it already is. */
  start: () => void;
  /** Forgets checks under way (made on the old network) and starts again. */
  restart: () => void;
  stop: () => void;
}

/**
 * Checks every half second whether this site's own server answers, because
 * Wi-Fi or a phone hotspot can stay connected with no internet, and then the
 * browser never says "offline" or "online".
 *
 * Calls `onDown` for each check that fails. The first one that succeeds
 * ends the checking and calls `onUp`.
 */
export function createNetworkCheck({
  onUp,
  onDown,
}: {
  onUp: () => void;
  onDown: () => void;
}): NetworkCheck {
  let intervalId: number | null = null;
  const pending = new Set<AbortController>();

  const stop = () => {
    if (intervalId !== null) window.clearInterval(intervalId);
    intervalId = null;
    const stale = [...pending];
    pending.clear();
    for (const controller of stale) controller.abort();
  };

  const check = async () => {
    const controller = new AbortController();
    pending.add(controller);
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      NETWORK_CHECK_TIMEOUT_MS,
    );
    let up = false;
    try {
      await fetch(`/favicon.svg?online=${Date.now()}`, {
        method: "HEAD",
        cache: "no-store",
        signal: controller.signal,
      });
      up = true;
    } catch {
      // No answer: still down.
    }
    window.clearTimeout(timeoutId);
    // Stopped or restarted meanwhile: this answer is about the past.
    if (!pending.delete(controller)) return;
    if (up) {
      stop();
      onUp();
    } else {
      onDown();
    }
  };

  const start = () => {
    if (intervalId !== null) return;
    intervalId = window.setInterval(
      () => void check(),
      NETWORK_CHECK_INTERVAL_MS,
    );
    void check();
  };

  return {
    start,
    stop,
    restart: () => {
      stop();
      start();
    },
  };
}
