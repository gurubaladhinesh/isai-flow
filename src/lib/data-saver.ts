/**
 * The "Low data" station filter: the listener's own choice when they have
 * made one, otherwise on when the browser's Data Saver is on (Android
 * Chrome reports this as navigator.connection.saveData).
 */

const LOW_DATA_KEY = "isai-flow-low-data";
const CHANGE_EVENT = "isai-flow:low-data-change";

/**
 * "on" / "off": the listener's choice. "saver": no choice yet and Data
 * Saver is on, so the filter is on. "": no choice and no Data Saver.
 */
export type LowDataState = "on" | "off" | "saver" | "";

interface NetworkInformationLike extends EventTarget {
  saveData?: boolean;
}

function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === "undefined") return undefined;
  return (navigator as Navigator & { connection?: NetworkInformationLike })
    .connection;
}

export function browserSavesData(): boolean {
  return getConnection()?.saveData === true;
}

export function readLowDataState(): LowDataState {
  if (typeof window === "undefined") return "";
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(LOW_DATA_KEY);
  } catch {
    // Storage blocked: fall back to Data Saver.
  }
  if (saved === "on" || saved === "off") return saved;
  return browserSavesData() ? "saver" : "";
}

export function isLowDataOn(state: LowDataState): boolean {
  return state === "on" || state === "saver";
}

export function saveLowDataChoice(on: boolean) {
  try {
    window.localStorage.setItem(LOW_DATA_KEY, on ? "on" : "off");
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** For useSyncExternalStore: other tabs, this tab and Data Saver changes. */
export function subscribeLowData(onChange: () => void): () => void {
  const connection = getConnection();
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  connection?.addEventListener?.("change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
    connection?.removeEventListener?.("change", onChange);
  };
}
