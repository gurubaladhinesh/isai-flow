const HOME_SCROLL_KEY = "isai-flow:home-scroll-v2";

// Scroll is restored only when the listener comes *back* (Back/Forward or
// a reload), not when they click a link to the home page. This module is
// loaded on every page (via the sidebar), so the listener is always there.
let lastPopStateAt = 0;
let initialLoadChecked = false;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    lastPopStateAt = Date.now();
  });
  // A link click is a fresh visit, never a "back".
  document.addEventListener(
    "click",
    (event) => {
      if ((event.target as Element | null)?.closest?.("a[href]")) {
        lastPopStateAt = 0;
      }
    },
    true,
  );
}

export function shouldRestoreScroll(): boolean {
  if (!initialLoadChecked) {
    initialLoadChecked = true;
    const [entry] = performance.getEntriesByType("navigation") as
      | PerformanceNavigationTiming[]
      | [];
    const samePage =
      entry && new URL(entry.name).pathname === window.location.pathname;
    if (samePage && (entry.type === "back_forward" || entry.type === "reload")) {
      return true;
    }
  }
  const cameBack = Date.now() - lastPopStateAt < 3000;
  lastPopStateAt = 0;
  return cameBack;
}

export interface HomeScrollState {
  scrollY: number;
  visibleCount: number;
  query: string;
  filter: string | null;
}

export function saveHomeScrollState(state: HomeScrollState): void {
  try {
    sessionStorage.setItem(HOME_SCROLL_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private-mode failures.
  }
}

export function readHomeScrollState(): HomeScrollState | null {
  try {
    const raw = sessionStorage.getItem(HOME_SCROLL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HomeScrollState>;
    if (
      typeof parsed.scrollY !== "number" ||
      typeof parsed.visibleCount !== "number"
    ) {
      return null;
    }
    return {
      scrollY: parsed.scrollY,
      visibleCount: parsed.visibleCount,
      query: typeof parsed.query === "string" ? parsed.query : "",
      filter: typeof parsed.filter === "string" ? parsed.filter : null,
    };
  } catch {
    return null;
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function smoothScrollTo(
  top: number,
  behavior: ScrollBehavior = "smooth",
): void {
  const resolved = prefersReducedMotion() ? "auto" : behavior;
  window.scrollTo({ top, behavior: resolved });
}

export function smoothScrollIntoView(
  element: HTMLElement,
  block: ScrollLogicalPosition = "start",
): void {
  element.scrollIntoView({
    block,
    behavior: prefersReducedMotion() ? "auto" : "smooth",
  });
}
