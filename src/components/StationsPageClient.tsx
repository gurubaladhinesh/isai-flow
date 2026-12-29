"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, Gauge, Search, Shuffle, X } from "lucide-react";
import {
  getCountryLabel,
  type Station,
} from "@/src/lib/station";
import { StationDirectory } from "@/src/components/StationDirectory";
import { refreshStoredStations, usePlayer } from "@/src/context/PlayerContext";
import { stationMatchesQuery } from "@/src/lib/station-search";
import {
  canSuggest,
  GENRES,
  getCountries,
  getPrimaryGenre,
  stationMatchesGenre,
} from "@/src/lib/categories";
import {
  readHomeScrollState,
  saveHomeScrollState,
  shouldRestoreScroll,
  smoothScrollIntoView,
  smoothScrollTo,
} from "@/src/lib/scroll";
import {
  isIntroOn,
  isIntroOnServer,
  startIntro,
  subscribeIntro,
} from "@/src/lib/intro";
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
}

const MAX_COUNTRY_CHIPS = 6;
/** Chips stretch on phones, so that each line of them is filled. */
const CHIP =
  "min-h-8 grow rounded-full border px-[9px] py-1 text-xs font-medium transition sm:min-h-0 sm:shrink-0 sm:grow-0 sm:px-3 sm:py-1.5";

function readNoLowDataState() {
  return "" as const;
}

interface FilterOption {
  /** "genre:film" or "country:India". */
  id: string;
  label: string;
  count: number;
  /** Genre chips wear the colour of their stations' dots. */
  color?: string;
  tint?: string;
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

export function StationsPageClient({ stations }: StationsPageClientProps) {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [filterId, setFilterId] = useState<string | null>(null);
  /** Phones only: whether the chips behind "More" are shown. */
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement | null>(null);
  const catalogRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ query, filterId });
  const { playRandom, setSurprisePool } = usePlayer();
  // Low data: only stations at 64 kbps or less. Combines with the genre
  // chips and search; remembered, and on by default with Data Saver.
  const lowDataState = useSyncExternalStore(
    subscribeLowData,
    readLowDataState,
    readNoLowDataState,
  );
  const lowData = isLowDataOn(lowDataState);

  const introOn = useSyncExternalStore(
    subscribeIntro,
    isIntroOn,
    isIntroOnServer,
  );
  useEffect(startIntro, []);

  useEffect(() => refreshStoredStations(stations), [stations]);

  const trimmedQuery = query.trim();

  useEffect(() => {
    stateRef.current = { query, filterId };
  }, [query, filterId]);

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
  }, [searchParams]);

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
      color: genre.color,
      tint: genre.tint,
      count: stations.filter((station) => stationMatchesGenre(station, genre))
        .length,
      matches: (station: Station) => stationMatchesGenre(station, genre),
    }));
    const countryOptions = getCountries(stations)
      .filter((country) => country.count >= 2)
      .slice(0, MAX_COUNTRY_CHIPS)
      .map((country) => ({
        id: `country:${country.name}`,
        label: getCountryLabel(country.name),
        count: country.count,
        matches: (station: Station) => station.country === country.name,
      }));
    // Stations no genre fits, so the chips cover the whole catalogue.
    const isUnsorted = (station: Station) => !getPrimaryGenre(station);
    const otherOption = {
      id: "genre:other",
      label: "More Tamil radio",
      count: stations.filter(isUnsorted).length,
      matches: isUnsorted,
    };
    return [...genreOptions, otherOption, ...countryOptions].filter(
      (option) => option.count > 0,
    );
  }, [stations]);

  const activeFilter = filterOptions.find((option) => option.id === filterId);
  const isBrowsing = !trimmedQuery && !activeFilter && !lowData;

  const lowDataCount = useMemo(
    () => stations.filter(isLowDataStation).length,
    [stations],
  );

  const catalogue = useMemo(
    () => (lowData ? stations.filter(isLowDataStation) : stations),
    [stations, lowData],
  );
  const filteredStations = useMemo(() => {
    let list = catalogue;
    if (activeFilter) list = list.filter(activeFilter.matches);
    if (trimmedQuery) {
      list = list.filter((station) => stationMatchesQuery(station, trimmedQuery));
    }
    return list;
  }, [catalogue, activeFilter, trimmedQuery]);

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
    const cameBack = shouldRestoreScroll();
    if (searchParams.get("q")) {
      // A shared search link: show the results, not the top of the page.
      requestAnimationFrame(() => {
        catalogRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
      });
      return;
    }
    if (!saved || !cameBack) return;

    requestAnimationFrame(() => {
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

  const scrollToCatalog = () => {
    const catalog = catalogRef.current;
    if (catalog && catalog.getBoundingClientRect().top < 0) {
      smoothScrollIntoView(catalog, "start");
    }
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
  };

  const closeMore = () => {
    if (!moreOpen) return;
    setMoreOpen(false);
    // A chip pressed in the list is hidden now, so keep the keyboard's place.
    if (document.activeElement?.closest("#more-filters")) {
      moreButtonRef.current?.focus({ preventScroll: true });
    }
  };

  const handleFilter = (id: string | null) => {
    setFilterId((current) => (current === id ? null : id));
    closeMore();
    scrollToCatalog();
  };

  const handleLowData = () => {
    saveLowDataChoice(!lowData);
    closeMore();
    scrollToCatalog();
  };

  // From what's on screen, else the catalogue; the player drops stations
  // that `canSuggest` rules out.
  const surprisePool = filteredStations.some(canSuggest)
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
    `${CHIP} ${
      active
        ? "border-[var(--accent)]/60 bg-[var(--accent)]/20 text-[var(--accent-bright)]"
        : "border-[var(--border)] bg-ink/[0.04] text-[var(--muted)] hover:text-[var(--text)]"
    }`;
  const lowDataClass = (active: boolean) =>
    `${CHIP} ${
      active
        ? "border-[var(--warm)]/60 bg-[var(--warm-soft)] text-[var(--warm)]"
        : "border-[var(--border)] bg-ink/[0.04] text-[var(--muted)] hover:text-[var(--text)]"
    }`;

  // Phones show every genre on two lines and keep the rest behind "More",
  // which takes the name of whatever is chosen there.
  const genreFilters = filterOptions.filter((option) => option.color);
  const moreFilters = filterOptions.filter((option) => !option.color);
  const hiddenFilter = moreFilters.find((option) => option === activeFilter);
  const hiddenLabel = [hiddenFilter?.label, lowData ? "Low data" : null]
    .filter(Boolean)
    .join(" · ");

  const renderFilter = (option: FilterOption) => {
    const active = option.id === activeFilter?.id;
    return (
      <button
        key={option.id}
        type="button"
        onClick={() => handleFilter(option.id)}
        className={`${chipClass(active)} ${
          introOn && option.color && !active ? "animate-intro-fill" : ""
        }`}
        style={
          option.color
            ? active
              ? {
                  background: option.color,
                  borderColor: option.color,
                  color: "#fff",
                }
              : ({
                  background: option.tint,
                  color: option.color,
                  "--intro-color": option.color,
                  "--intro-index": genreFilters.indexOf(option),
                } as CSSProperties)
            : undefined
        }
        aria-pressed={active}
      >
        {option.label}
        <span
          className={`ml-1 opacity-80 ${option.color ? "hidden sm:inline" : ""}`}
        >
          {option.count}
        </span>
      </button>
    );
  };

  const lowDataButton =
    lowDataCount > 0 ? (
      <button
        type="button"
        onClick={handleLowData}
        className={`${lowDataClass(lowData)} inline-flex items-center justify-center gap-1`}
        aria-pressed={lowData}
        title={`Only stations at ${LOW_DATA_MAX_KBPS} kbps or less (~29 MB/hr at most), to save mobile data`}
      >
        <Gauge className="h-3.5 w-3.5" />
        Low data
        <span className="ml-0.5 opacity-60">{lowDataCount}</span>
      </button>
    ) : null;

  return (
    <div
      ref={catalogRef}
      className="flex h-full min-w-0 flex-1 flex-col gap-6 sm:gap-8"
    >
      <div className="min-w-0 space-y-2 sm:space-y-3">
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
              className="min-h-11 w-full rounded-2xl border border-[var(--border)] bg-ink/[0.04] py-2.5 pl-10 pr-11 text-sm text-[var(--text)] outline-none transition placeholder:text-[var(--muted)] focus:border-[var(--accent)]/60 focus:bg-ink/[0.06] sm:min-h-12 sm:py-3"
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
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border border-[var(--warm)]/40 bg-[var(--warm-soft)] px-3.5 text-sm font-medium text-[var(--warm)] transition hover:bg-[var(--warm)]/25 disabled:opacity-40 sm:min-h-12 sm:px-4"
            aria-label="Surprise me: play a random Tamil station"
            title="Play a random Tamil station (S)"
          >
            <Shuffle
              className={`h-4 w-4 ${introOn ? "animate-intro-wiggle" : ""}`}
            />
            <span className="hidden sm:inline">Surprise me</span>
          </button>
        </div>

        {filterOptions.length > 0 ? (
          <div
            role="group"
            aria-label="Filter stations"
            className="flex flex-wrap gap-1.5 sm:-mx-1 sm:gap-2 sm:px-1 sm:pb-1"
          >
            {lowDataButton ? (
              <div className="hidden gap-2 sm:flex">
                {lowDataButton}
                <span
                  className="my-1 w-px shrink-0 bg-[var(--border)]"
                  aria-hidden
                />
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => handleFilter(null)}
              className={chipClass(!activeFilter)}
              aria-pressed={!activeFilter}
            >
              All
            </button>
            {genreFilters.map((option) => renderFilter(option))}
            {moreFilters.length > 0 || lowDataButton ? (
              <button
                ref={moreButtonRef}
                type="button"
                onClick={() => setMoreOpen((open) => !open)}
                className={`${
                  lowData && !hiddenFilter
                    ? lowDataClass(true)
                    : chipClass(Boolean(hiddenFilter))
                } inline-flex min-w-0 items-center justify-center gap-1 sm:hidden`}
                aria-expanded={moreOpen}
                aria-controls="more-filters"
                aria-label={
                  hiddenLabel ? `More filters: ${hiddenLabel}` : "More filters"
                }
              >
                <span className="truncate">{hiddenLabel || "More"}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${moreOpen ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </button>
            ) : null}
            {/* On wider screens these chips simply follow the genres. */}
            <div
              id="more-filters"
              className={`${moreOpen ? "flex" : "hidden"} w-full flex-wrap gap-1.5 border-t border-[var(--border)] pt-2 sm:contents [&_button]:grow-0`}
            >
              {lowDataButton ? (
                <div className="flex sm:hidden">{lowDataButton}</div>
              ) : null}
              {moreFilters.map((option) => renderFilter(option))}
            </div>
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
        <StationDirectory
          stations={filteredStations}
          catalogue={catalogue}
          emptyMessage={
            stations.length === 0
              ? "Stations couldn’t be loaded right now. Please refresh in a moment."
              : undefined
          }
        />
      </section>
    </div>
  );
}
