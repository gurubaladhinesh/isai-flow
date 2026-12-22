"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Clock, Heart, Info, Library, Link2 } from "lucide-react";
import { usePlayer } from "@/src/context/PlayerContext";
import { InstallAppButton } from "@/src/components/InstallApp";
import { getStationUrl } from "@/src/lib/slug";
import { smoothScrollIntoView } from "@/src/lib/scroll";
import { getStationDisplayName, type Station } from "@/src/lib/station";

function StationListItem({
  station,
  onPlay,
  isActive,
}: {
  station: Station;
  onPlay: () => void;
  isActive?: boolean;
}) {
  return (
    <div
      className={`flex min-h-9 w-full items-center gap-1 rounded-lg px-1 short:min-h-8 transition ${
        isActive
          ? "bg-[var(--accent)]/15 text-[var(--accent-bright)]"
          : "text-[var(--muted)] hover:bg-ink/5 hover:text-[var(--text)]"
      }`}
    >
      <Link
        href={getStationUrl(station)}
        prefetch={false}
        className="min-w-0 flex-1 truncate px-1.5 py-2 text-[12px]"
      >
        {getStationDisplayName(station.name)}
      </Link>
      <button
        type="button"
        onClick={onPlay}
        className="shrink-0 px-2 py-2 text-[10px] text-[var(--muted)] hover:text-[var(--accent-bright)]"
        aria-label={`Play ${getStationDisplayName(station.name)}`}
      >
        {station.bitrate ? `${station.bitrate} kbps` : "Play"}
      </button>
    </div>
  );
}

/** Favorites shown before "Show all", so Recent stays in view below them. */
const FAVORITES_PREVIEW = 3;

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) smoothScrollIntoView(el, "start");
}

export function Sidebar() {
  const pathname = usePathname();
  const {
    recentStations,
    clearRecent,
    favoriteStations,
    playStation,
    currentStation,
  } = usePlayer();

  const isHome = pathname === "/";

  const [showAllFavorites, setShowAllFavorites] = useState(false);
  // One extra favorite takes no more room than the button would.
  const canCollapseFavorites = favoriteStations.length > FAVORITES_PREVIEW + 1;
  const visibleFavorites =
    canCollapseFavorites && !showAllFavorites
      ? favoriteStations.slice(0, FAVORITES_PREVIEW)
      : favoriteStations;

  return (
    <aside className="sticky top-0 hidden h-[calc(100dvh-6rem)] w-64 flex-shrink-0 flex-col overflow-hidden border-r border-[var(--border)] bg-[var(--sidebar)] px-4 py-6 text-sm backdrop-blur-xl md:flex short:py-3">
      <Link href="/" className="mb-8 flex shrink-0 items-center gap-3 px-1 short:mb-3">
        <div
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-deep)] text-xl font-semibold text-[var(--accent-bright)] shadow-[0_6px_18px_rgba(37,140,122,0.18)]"
          style={{ fontFamily: "var(--font-noto-tamil), sans-serif" }}
        >
          இ
        </div>
        <div>
          <div className="font-display text-base font-semibold tracking-wide text-[var(--text)]">
            Isai Flow
          </div>
          <div className="text-[11px] text-[var(--muted)]">
            Tamil Internet Radio
          </div>
        </div>
      </Link>

      <nav className="shrink-0 space-y-1 px-0.5 short:space-y-0">
        {isHome ? (
          <button
            type="button"
            onClick={() => scrollToSection("all-stations")}
            className="flex min-h-10 w-full items-center gap-2 rounded-lg short:min-h-8 short:py-1 bg-[var(--accent)]/15 px-2.5 py-2 text-sm font-medium text-[var(--accent-bright)] transition"
          >
            <Library className="h-4 w-4" />
            <span>All Stations</span>
          </button>
        ) : (
          <Link
            href="/#all-stations"
            className="flex min-h-10 w-full items-center gap-2 rounded-lg short:min-h-8 short:py-1 px-2.5 py-2 text-sm font-medium text-[var(--muted)] transition hover:bg-ink/5 hover:text-[var(--text)]"
          >
            <Library className="h-4 w-4" />
            <span>All Stations</span>
          </Link>
        )}
        <Link
          href="/blog"
          className={`flex min-h-10 w-full items-center gap-2 rounded-lg short:min-h-8 short:py-1 px-2.5 py-2 text-sm font-medium transition ${
            pathname.startsWith("/blog")
              ? "bg-[var(--accent)]/15 text-[var(--accent-bright)]"
              : "text-[var(--muted)] hover:bg-ink/5 hover:text-[var(--text)]"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Guides</span>
        </Link>
        <Link
          href="/tamil-fm-radio-stream-links"
          prefetch={false}
          className={`flex min-h-10 w-full items-center gap-2 rounded-lg short:min-h-8 short:py-1 px-2.5 py-2 text-sm font-medium transition ${
            pathname.startsWith("/tamil-fm-radio-stream-links")
              ? "bg-[var(--accent)]/15 text-[var(--accent-bright)]"
              : "text-[var(--muted)] hover:bg-ink/5 hover:text-[var(--text)]"
          }`}
        >
          <Link2 className="h-4 w-4" />
          <span>Stream links</span>
        </Link>
        <Link
          href="/about"
          className={`flex min-h-10 w-full items-center gap-2 rounded-lg short:min-h-8 short:py-1 px-2.5 py-2 text-sm font-medium transition ${
            pathname === "/about"
              ? "bg-[var(--accent)]/15 text-[var(--accent-bright)]"
              : "text-[var(--muted)] hover:bg-ink/5 hover:text-[var(--text)]"
          }`}
        >
          <Info className="h-4 w-4" />
          <span>About</span>
        </Link>
        <InstallAppButton className="short:min-h-8" />
      </nav>

      <div className="scroll-fade-y mt-5 min-h-0 flex-1 py-3 pr-1 short:mt-0">
        <div className="flex items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
          <Heart className="h-3.5 w-3.5" />
          {isHome ? (
            <button
              type="button"
              onClick={() => scrollToSection("favorites")}
              className="hover:text-[var(--text)]"
            >
              Favorites
            </button>
          ) : (
            <span>Favorites</span>
          )}
        </div>
        <div className="mt-2 space-y-0.5 short:mt-1">
          {favoriteStations.length === 0 ? (
            <div className="rounded-lg px-2.5 py-2 text-[11px] text-[var(--muted)]">
              Heart a station to save it here.
            </div>
          ) : (
            visibleFavorites.map((station) => (
              <StationListItem
                key={station.stationuuid}
                station={station}
                isActive={currentStation?.stationuuid === station.stationuuid}
                onPlay={() => playStation(station, favoriteStations)}
              />
            ))
          )}
          {canCollapseFavorites ? (
            <button
              type="button"
              onClick={() => setShowAllFavorites((value) => !value)}
              aria-expanded={showAllFavorites}
              className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[var(--accent-bright)] hover:bg-ink/5"
            >
              {showAllFavorites
                ? "Show fewer"
                : `Show all ${favoriteStations.length}`}
            </button>
          ) : null}
        </div>

        <div className="mt-6 flex items-center short:mt-3 gap-2 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
          <Clock className="h-3.5 w-3.5" />
          {isHome ? (
            <button
              type="button"
              onClick={() => scrollToSection("recent")}
              className="hover:text-[var(--text)]"
            >
              Recent
            </button>
          ) : (
            <span>Recent</span>
          )}
          {recentStations.length > 0 ? (
            <button
              type="button"
              onClick={clearRecent}
              className="ml-auto rounded-full px-2 py-0.5 text-[11px] font-normal normal-case tracking-normal hover:bg-ink/5 hover:text-[var(--text)]"
            >
              Clear
            </button>
          ) : null}
        </div>
        <div className="mt-2 space-y-0.5 short:mt-1">
          {recentStations.length === 0 ? (
            <div className="rounded-lg px-2.5 py-2 text-[11px] text-[var(--muted)]">
              Stations you play will appear here.
            </div>
          ) : (
            recentStations.map((station) => (
              <StationListItem
                key={station.stationuuid}
                station={station}
                isActive={currentStation?.stationuuid === station.stationuuid}
                onPlay={() => playStation(station, recentStations)}
              />
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
