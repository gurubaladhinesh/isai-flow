"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useSearchParams } from "next/navigation";
import { Gauge, Search, Shuffle, X } from "lucide-react";
import { isDefinitelyTamil, type Station } from "@/src/lib/station";
import { StationGrid } from "@/src/components/StationGrid";
import { readRecentStations, usePlayer } from "@/src/context/PlayerContext";
import { stationMatchesQuery } from "@/src/lib/station-search";
import {
  GENRES,
  getCountries,
  stationMatchesGenre,
} from "@/src/lib/categories";
import {
  readHomeScrollState,
  saveHomeScrollState,
  shouldRestoreScroll,
  smoothScrollIntoView,
  smoothScrollTo,
} from "@/src/lib/scroll";
import { isLowDataStation, LOW_DATA_MAX_KBPS } from "@/src/lib/stream";
import {
  isLowDataOn,
  readLowDataState,
  saveLowDataChoice,
  subscribeLowData,
} from "@/src/lib/data-saver";

interface StationsPageClientProps {
  /** The whole catalogue, most played first. */
  stations: Station[];
  pageSize?: number;
}

const POPULAR_COUNT = 8;
const REVEAL_ROOT_MARGIN = "0px 0px 150% 0px";
const MAX_COUNTRY_CHIPS = 6;

function subscribeNothing() {
  return () => {};
}

function readNoLowDataState() {
  return "" as const;
}

interface FilterOption {
  /** "genre:film" or "country:India". */
  id: string;
  label: string;
  count: number;
  matches: (station: Station) => boolean;
}

function SectionHeading({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description: string;
}) {
  return (
    <div
      id={id}
      className="section-heading sticky top-0 z-20 -mx-1 scroll-mt-4 border-b border-[var(--border)]/40 bg-[var(--bg)]/95 px-1 py-2.5"
    >
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="text-sm text-[var(--muted)]">{description}</p>
    </div>
  );
}

export function StationsPageClient({
  stations,
  pageSize = 48,
}: StationsPageClientProps) {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [filterId, setFilterId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(pageSize);
  // Recently played as it was when the page opened, so the list does not
  // jump when you press play. The sidebar shows the live list. It is only
  // shown after hydration because the server cannot read localStorage.
  const isClient = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const [recentAtOpen] = useState<Station[]>(() =>
    typeof window === "undefined" ? [] : readRecentStations(),
  );
  const recentSnapshot = isClient ? recentAtOpen : [];
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const catalogRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ visibleCount, query, filterId });
  const { favoriteStations, playRandom, setSurprisePool } = usePlayer();
  // Low data: only stations at 64 kbps or less. Combines with the genre
  // chips and search; remembered, and on by default with Data Saver.
  const lowDataState = useSyncExternalStore(
    subscribeLowData,
    readLowDataState,
    readNoLowDataState,
  );
  const lowData = isLowDataOn(lowDataState);

  const trimmedQuery = query.trim();

  useEffect(() => {
    stateRef.current = { visibleCount, query, filterId };
  }, [visibleCount, query, filterId]);

  // Keep the search in the address (?q=) so it can be shared and survives
  // Back. replaceState avoids a history entry per keystroke.
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const urlQueryRef = useRef(searchParams.get("q") ?? "");
  useEffect(() => {
    const trimmed = query.trim();
    const timer = window.setTimeout(() => {
      if (trimmed === urlQueryRef.current) return;
      urlQueryRef.current = trimmed;
      const url = new URL(window.location.href);
      if (trimmed) {
        url.searchParams.set("q", trimmed);
      } else {
        url.searchParams.delete("q");
      }
      window.history.replaceState(window.history.state, "", url.toString());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Follow ?q= changes made elsewhere (e.g. a link to "/" while on this
  // page), but not the ones written above.
  useEffect(() => {
    const urlQuery = searchParams.get("q") ?? "";
    if (urlQuery === urlQueryRef.current) return;
    urlQueryRef.current = urlQuery;
    setQuery(urlQuery);
    setVisibleCount(pageSize);
  }, [searchParams, pageSize]);

  // "/" focuses search, as on most media sites.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filterOptions = useMemo<FilterOption[]>(() => {
    const genreOptions = GENRES.map((genre) => ({
      id: `genre:${genre.slug}`,
      label: genre.chip,
      count: stations.filter((station) => stationMatchesGenre(station, genre))
        .length,
      matches: (station: Station) => stationMatchesGenre(station, genre),
    }));
    const countryOptions = getCountries(stations)
      .filter((country) => country.count >= 2)
      .slice(0, MAX_COUNTRY_CHIPS)
      .map((country) => ({
        id: `country:${country.name}`,
        label: country.name,
        count: country.count,
        matches: (station: Station) => station.country === country.name,
      }));
    return [...genreOptions, ...countryOptions].filter(
      (option) => option.count > 0,
    );
  }, [stations]);

  const activeFilter = filterOptions.find((option) => option.id === filterId);
  const isBrowsing = !trimmedQuery && !activeFilter && !lowData;

  const lowDataCount = useMemo(
    () => stations.filter(isLowDataStation).length,
    [stations],
  );

  const filteredStations = useMemo(() => {
    let list = stations;
    if (lowData) list = list.filter(isLowDataStation);
    if (activeFilter) list = list.filter(activeFilter.matches);
    if (trimmedQuery) {
      list = list.filter((station) => stationMatchesQuery(station, trimmedQuery));
    }
    return list;
  }, [stations, activeFilter, trimmedQuery, lowData]);

  const popularStations = useMemo(
    () => stations.slice(0, POPULAR_COUNT),
    [stations],
  );

  const catalogStations = useMemo(
    () => (isBrowsing ? stations.slice(POPULAR_COUNT) : filteredStations),
    [isBrowsing, stations, filteredStations],
  );

  const visibleStations = catalogStations.slice(0, visibleCount);
  const hasMore = visibleCount < catalogStations.length;

  // Restore where the listener was when they come back to the page.
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(hash);
        if (el) smoothScrollIntoView(el, "start");
      });
      return;
    }

    const saved = readHomeScrollState();
    if (!saved || searchParams.get("q") || !shouldRestoreScroll()) return;

    requestAnimationFrame(() => {
      setVisibleCount(Math.max(pageSize, saved.visibleCount));
      setQuery(saved.query);
      setFilterId(saved.filter);
      requestAnimationFrame(() => smoothScrollTo(saved.scrollY, "instant"));
    });
    // Runs once on mount by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistScrollState = useCallback(() => {
    const current = stateRef.current;
    saveHomeScrollState({
      scrollY: window.scrollY,
      visibleCount: current.visibleCount,
      query: current.query,
      filter: current.filterId,
    });
  }, []);

  // Saved while scrolling, and frozen the moment a link is followed: by the
  // time this page unmounts, Next.js has already scrolled for the next page.
  useEffect(() => {
    let frame = 0;
    let frozen = false;
    const onScroll = () => {
      if (frame || frozen) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!frozen) persistScrollState();
      });
    };
    const onLinkClick = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.("a[href]")) {
        persistScrollState();
        frozen = true;
      }
    };
    const onPopState = () => {
      frozen = true;
    };
    document.addEventListener("click", onLinkClick, true);
    window.addEventListener("popstate", onPopState);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persistScrollState();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", persistScrollState);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("click", onLinkClick, true);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", persistScrollState);
    };
  }, [persistScrollState]);

  // Reveal more tiles as the listener nears the end. All data is already
  // here, so this only limits how many tiles render at once.
  useEffect(() => {
    if (!hasMore) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((count) => count + pageSize);
        }
      },
      { rootMargin: REVEAL_ROOT_MARGIN },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, pageSize, visibleCount]);

  const scrollToCatalog = () => {
    const catalog = catalogRef.current;
    if (catalog && catalog.getBoundingClientRect().top < 0) {
      smoothScrollIntoView(catalog, "start");
    }
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setVisibleCount(pageSize);
  };

  const handleFilter = (id: string | null) => {
    setFilterId((current) => (current === id ? null : id));
    setVisibleCount(pageSize);
    scrollToCatalog();
  };

  const handleLowData = () => {
    saveLowDataChoice(!lowData);
    setVisibleCount(pageSize);
    scrollToCatalog();
  };

  // Surprises are always Tamil: from what's on screen, else the catalogue.
  const surprisePool = filteredStations.some(isDefinitelyTamil)
    ? filteredStations
    : stations;
  const handleSurprise = () => playRandom(surprisePool);

  // The S shortcut picks from the same stations as the Surprise me button.
  useEffect(() => {
    setSurprisePool(surprisePool);
    return () => setSurprisePool(null);
  }, [surprisePool, setSurprisePool]);

  const resultsLabel = `${filteredStations.length}${lowData ? " low-data" : ""} station${filteredStations.length === 1 ? "" : "s"}`;
  const resultsDescription = trimmedQuery
    ? `${resultsLabel} matching “${trimmedQuery}”${activeFilter ? ` in ${activeFilter.label}` : ""}`
    : `${resultsLabel} in ${activeFilter?.label ?? "the catalogue"}${lowData ? ` (${LOW_DATA_MAX_KBPS} kbps or less, ~29 MB/hr at most)` : ""}`;
  const resultsTitle = trimmedQuery
    ? "Search results"
    : activeFilter?.label ?? (lowData ? "Low data stations" : "Stations");

  const chipClass = (active: boolean) =>
    `shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
      active
        ? "border-[var(--accent)]/60 bg-[var(--accent)]/20 text-[var(--accent-bright)]"
        : "border-[var(--border)] bg-ink/[0.04] text-[var(--muted)] hover:text-[var(--text)]"
    }`;

  return (
    <div
      ref={catalogRef}
      className="flex h-full min-w-0 flex-1 flex-col gap-6 sm:gap-8"
    >
      <div className="min-w-0 space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={(e) => {
                // Esc cancels the search and leaves the box, so keyboard
                // shortcuts (Space to play or pause) work again.
                if (e.key === "Escape") {
                  e.preventDefault();
                  if (query) handleQueryChange("");
                  e.currentTarget.blur();
                }
              }}
              placeholder="Search stations, cities, or tags…"
              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-ink/[0.04] py-3 pl-10 pr-11 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/60 focus:bg-ink/[0.06]"
              aria-label="Search stations"
            />
            {query ? (
              <button
                type="button"
                onClick={() => handleQueryChange("")}
                className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)] hover:bg-ink/5 hover:text-[var(--text)]"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd
                aria-hidden
                className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-[var(--border)] px-1.5 py-0.5 font-sans text-[11px] text-[var(--muted)] sm:block"
              >
                /
              </kbd>
            )}
          </div>
          <button
            type="button"
            onClick={handleSurprise}
            disabled={stations.length === 0}
            className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-2xl border border-[var(--warm)]/40 bg-[var(--warm-soft)] px-3.5 text-sm font-medium text-[var(--warm)] transition hover:bg-[var(--warm)]/25 disabled:opacity-40 sm:px-4"
            aria-label="Surprise me: play a random Tamil station"
            title="Play a random Tamil station (S)"
          >
            <Shuffle className="h-4 w-4" />
            <span className="hidden sm:inline">Surprise me</span>
          </button>
        </div>

        {filterOptions.length > 0 ? (
          <div
            role="group"
            aria-label="Filter stations"
            // Phones swipe the row sideways; on wider screens a mouse can't
            // scroll a hidden-scrollbar row, so the chips wrap instead.
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
          >
            {lowDataCount > 0 ? (
              <>
                <button
                  type="button"
                  onClick={handleLowData}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    lowData
                      ? "border-[var(--warm)]/60 bg-[var(--warm-soft)] text-[var(--warm)]"
                      : "border-[var(--border)] bg-ink/[0.04] text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                  aria-pressed={lowData}
                  title={`Only stations at ${LOW_DATA_MAX_KBPS} kbps or less (~29 MB/hr at most), to save mobile data`}
                >
                  <Gauge className="h-3.5 w-3.5" />
                  Low data
                  <span className="ml-0.5 opacity-60">{lowDataCount}</span>
                </button>
                <span
                  className="my-1 w-px shrink-0 bg-[var(--border)]"
                  aria-hidden
                />
              </>
            ) : null}
            <button
              type="button"
              onClick={() => handleFilter(null)}
              className={chipClass(!activeFilter)}
              aria-pressed={!activeFilter}
            >
              All
            </button>
            {filterOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => handleFilter(option.id)}
                className={chipClass(option.id === activeFilter?.id)}
                aria-pressed={option.id === activeFilter?.id}
              >
                {option.label}
                <span className="ml-1 opacity-60">{option.count}</span>
              </button>
            ))}
          </div>
        ) : null}

        {lowDataState === "saver" && lowDataCount > 0 ? (
          <p className="text-xs text-[var(--muted)]">
            Data Saver is on, so only low-data stations are shown.{" "}
            <button
              type="button"
              onClick={handleLowData}
              className="font-medium text-[var(--accent-bright)] underline-offset-2 hover:underline"
            >
              Show all stations
            </button>
          </p>
        ) : null}
      </div>

      {isBrowsing && favoriteStations.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading
            id="favorites"
            title="Favorites"
            description="Your saved Tamil stations, ready to resume."
          />
          <StationGrid stations={favoriteStations} priorityCount={4} />
        </section>
      ) : null}

      {isBrowsing && recentSnapshot.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading
            id="recent"
            title="Recently played"
            description="Pick up where you left off."
          />
          <StationGrid stations={recentSnapshot} priorityCount={4} />
        </section>
      ) : null}

      {isBrowsing && popularStations.length > 0 ? (
        <section className="space-y-3">
          <SectionHeading
            id="popular"
            title="Popular now"
            description="Most played Tamil streams this week."
          />
          <StationGrid
            stations={popularStations}
            priorityCount={8}
            queue={stations}
          />
        </section>
      ) : null}

      <section className="space-y-3">
        <SectionHeading
          id="all-stations"
          title={isBrowsing ? "All stations" : resultsTitle}
          description={
            isBrowsing
              ? `${stations.length} live Tamil stations from around the world.`
              : resultsDescription
          }
        />
        <StationGrid
          stations={visibleStations}
          queue={isBrowsing ? stations : filteredStations}
          priorityCount={isBrowsing ? 0 : 8}
          emptyMessage={
            stations.length === 0
              ? "Stations couldn’t be loaded right now. Please refresh in a moment."
              : "No stations match your search. Try another name, city or tag."
          }
        />
        {hasMore ? <div ref={sentinelRef} className="h-px" aria-hidden /> : null}
      </section>

      {!hasMore && catalogStations.length > pageSize ? (
        <div className="flex items-center justify-center pb-2 text-[11px] text-[var(--muted)]">
          You’ve reached the end of the list.
        </div>
      ) : null}
    </div>
  );
}
