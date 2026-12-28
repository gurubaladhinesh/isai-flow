"use client";

import { memo, useCallback, useMemo } from "react";
import Link from "next/link";
import { ChevronRight, ExternalLink, Heart, Pause, Play } from "lucide-react";
import { usePlayer } from "@/src/context/PlayerContext";
import { getGenreQueue, getPrimaryGenre } from "@/src/lib/categories";
import { getStationUrl } from "@/src/lib/slug";
import {
  getStationDisplayName,
  getStationPlace,
  type Station,
} from "@/src/lib/station";
import {
  groupStationsByLetter,
  OTHER_SCRIPTS,
} from "@/src/lib/station-directory";

const HEADING_LABELS: Record<string, string> = {
  "#": "Numbers",
  [OTHER_SCRIPTS]: "Tamil and other scripts",
};

const DirectoryRow = memo(function DirectoryRow({
  station,
  isCurrent,
  isPlaying,
  isFavorite,
  opensInTab,
  onPlay,
  onToggleFavorite,
}: {
  station: Station;
  isCurrent: boolean;
  isPlaying: boolean;
  isFavorite: boolean;
  opensInTab: boolean;
  onPlay: (station: Station) => void;
  onToggleFavorite: (station: Station) => void;
}) {
  const name = getStationDisplayName(station.name);
  const color = getPrimaryGenre(station)?.color ?? "var(--muted)";
  const external = opensInTab && !isPlaying;
  const Icon = isPlaying ? Pause : external ? ExternalLink : Play;

  return (
    <li
      className={`group flex min-w-0 items-center rounded-lg transition hover:bg-[var(--accent)]/10 ${
        isCurrent ? "bg-[var(--accent)]/15" : ""
      }`}
    >
      <button
        type="button"
        onClick={() => onPlay(station)}
        aria-label={`${isPlaying ? "Pause" : "Play"} ${name}${external ? " (opens in a new tab)" : ""}`}
        title={`${name}, ${getStationPlace(station)}`}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 pl-1.5 text-left text-[15px]"
      >
        <span
          aria-hidden
          className="flex h-4 w-4 shrink-0 items-center justify-center"
          style={{ color }}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full bg-current group-hover:hidden ${
              isCurrent ? "hidden" : ""
            }`}
          />
          <Icon
            className={`h-4 w-4 group-hover:block ${
              external ? "" : "fill-current"
            } ${isCurrent ? "" : "hidden"}`}
          />
        </span>
        <span className="truncate">{name}</span>
      </button>
      <button
        type="button"
        onClick={() => onToggleFavorite(station)}
        aria-label={
          isFavorite
            ? `Remove ${name} from favorites`
            : `Add ${name} to favorites`
        }
        aria-pressed={isFavorite}
        className={`flex h-11 w-9 shrink-0 items-center justify-center ${
          isFavorite
            ? "text-[var(--favorite)]"
            : "text-[var(--muted)] hover:text-[var(--text)]"
        }`}
      >
        <Heart className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
      </button>
      <Link
        href={getStationUrl(station)}
        prefetch={false}
        title="Station page"
        className="flex h-11 w-9 shrink-0 items-center justify-center text-[var(--muted)] hover:text-[var(--text)]"
      >
        <span className="sr-only">{name} station page</span>
        <ChevronRight aria-hidden className="h-4 w-4" />
      </Link>
    </li>
  );
});

/**
 * Every station, by first letter. A tap plays; the arrow opens the station's
 * page. Next/previous then stay in the station's genre, or follow the list as
 * shown when it has none.
 */
export function StationDirectory({
  stations,
  catalogue = stations,
  emptyMessage = "No stations match your search. Try another name, city or tag.",
}: {
  stations: Station[];
  /** Where stations of the same genre come from; defaults to `stations`. */
  catalogue?: Station[];
  emptyMessage?: string;
}) {
  const {
    playStation,
    togglePlay,
    currentStation,
    isPlaying,
    isCued,
    toggleFavorite,
    isFavorite,
    opensInTab,
  } = usePlayer();
  const groups = useMemo(() => groupStationsByLetter(stations), [stations]);
  const queue = useMemo(
    () => groups.flatMap((group) => group.stations),
    [groups],
  );
  // A cued station is only waiting in the player bar, so a tap starts it.
  const currentId = isCued ? undefined : currentStation?.stationuuid;

  const handlePlay = useCallback(
    (station: Station) => {
      if (station.stationuuid === currentId) togglePlay();
      else {
        const sameGenre = getGenreQueue(station, catalogue);
        playStation(
          station,
          sameGenre
            ? groupStationsByLetter(sameGenre).flatMap((group) => group.stations)
            : queue,
        );
      }
    },
    [currentId, togglePlay, playStation, queue, catalogue],
  );

  if (groups.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 text-center text-sm text-[var(--muted)]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div>
      {groups.map(({ letter, stations: group }) => (
        <section
          key={letter}
          className="flex gap-2 border-t border-[var(--border)] py-1.5 first:border-t-0 sm:gap-4"
        >
          <h3
            aria-label={HEADING_LABELS[letter]}
            className="w-7 shrink-0 font-display text-xl font-bold leading-[2.75rem] text-[var(--accent-bright)] sm:w-9 sm:text-2xl sm:leading-[2.75rem]"
          >
            {letter}
          </h3>
          <ul className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] gap-x-4">
            {group.map((station) => {
              const isCurrent = station.stationuuid === currentId;
              return (
                <DirectoryRow
                  key={station.stationuuid}
                  station={station}
                  isCurrent={isCurrent}
                  isPlaying={isCurrent && isPlaying}
                  isFavorite={isFavorite(station.stationuuid)}
                  opensInTab={opensInTab(station)}
                  onPlay={handlePlay}
                  onToggleFavorite={toggleFavorite}
                />
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
