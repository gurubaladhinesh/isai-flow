/**
 * Stations that recently failed to play on this device, so the home page
 * can stop suggesting them. The directory's own checks run only about once
 * a day and miss a station that has just gone down. They count for half an
 * hour, as most come back.
 */

const FAILED_KEY = "isai-flow-failed";
const CHANGE_EVENT = "isai-flow:failed-change";
export const FAILED_FOR_MS = 30 * 60_000;

function readFailed(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(FAILED_KEY) ?? "{}",
    );
    if (typeof parsed !== "object" || parsed === null) return {};
    const now = Date.now();
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, at]) => typeof at === "number" && at <= now && now - at < FAILED_FOR_MS,
      ),
    );
  } catch {
    // Storage blocked or corrupt: nothing is known to have failed.
    return {};
  }
}

function writeFailed(failed: Record<string, number>) {
  try {
    window.localStorage.setItem(FAILED_KEY, JSON.stringify(failed));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function markStationFailed(id: string) {
  writeFailed({ ...readFailed(), [id]: Date.now() });
}

/** Forgets failures: the station played, or the connection was to blame. */
export function forgetFailedStations(ids: Iterable<string>) {
  const failed = readFailed();
  let changed = false;
  for (const id of ids) {
    if (!(id in failed)) continue;
    delete failed[id];
    changed = true;
  }
  if (changed) writeFailed(failed);
}

/**
 * The failed stations' ids, joined with commas: a string, so
 * useSyncExternalStore can tell whether anything changed.
 */
export function readFailedIds(): string {
  return Object.keys(readFailed()).sort().join(",");
}

export function subscribeFailedStations(onChange: () => void): () => void {
  // The timer brings stations back once their half hour is over.
  const timer = window.setInterval(onChange, 60_000);
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}
