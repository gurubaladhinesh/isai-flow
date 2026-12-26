"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import { usePlayer } from "@/src/context/PlayerContext";
import { getPrimaryGenre } from "@/src/lib/categories";
import {
  isLowDataOn,
  readLowDataState,
  subscribeLowData,
} from "@/src/lib/data-saver";
import {
  DAY_PARTS,
  getDayPartId,
  pickStations,
  type DayPartId,
} from "@/src/lib/day-parts";
import {
  readFailedIds,
  subscribeFailedStations,
} from "@/src/lib/failed-stations";
import {
  getStationDisplayName,
  getStationPlace,
  type Station,
} from "@/src/lib/station";
import { isLowDataStation } from "@/src/lib/stream";

/** Rechecks the clock each minute, and when a phone or tab wakes up. */
function subscribeClock(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const readDayPartId = () => getDayPartId(new Date().getHours());
// The page is built ahead of time, so the server can't know the listener's
// clock: it sends the most played stations, and the browser takes over.
const readNoDayPartId = () => null;
const readNoLowDataState = () => "" as const;
const readNoFailedIds = () => "";

/** The top of the home page: stations that suit the listener's time of day. */
export function RightNow({ stations }: { stations: Station[] }) {
  const { playSuggested, togglePlay, currentStation, isPlaying, isCued } =
    usePlayer();
  const clockPartId = useSyncExternalStore<DayPartId | null>(
    subscribeClock,
    readDayPartId,
    readNoDayPartId,
  );
  const [chosenPartId, setChosenPartId] = useState<DayPartId | null>(null);
  const partId = chosenPartId ?? clockPartId;
  const part = DAY_PARTS.find((item) => item.id === partId) ?? null;

  const lowData = isLowDataOn(
    useSyncExternalStore(subscribeLowData, readLowDataState, readNoLowDataState),
  );
  const failedIds = useSyncExternalStore(
    subscribeFailedStations,
    readFailedIds,
    readNoFailedIds,
  );
  const picks = useMemo(() => {
    const failed = new Set(failedIds.split(","));
    return pickStations(
      stations.filter(
        (station) =>
          !failed.has(station.stationuuid) &&
          (!lowData || isLowDataStation(station)),
      ),
      part,
    );
  }, [stations, part, lowData, failedIds]);

  const background = part?.background ?? "#d6f0ea";
  const foreground = part?.foreground ?? "#14211d";

  return (
    <header
      className="rounded-3xl px-5 pb-3 pt-5 transition-colors duration-300 sm:px-8 sm:pb-5 sm:pt-7"
      style={{ background, color: foreground }}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="min-w-0 flex-1">
          <h1 className="text-sm font-medium sm:text-base">
            Live Tamil radio, tuned for listening
          </h1>
          <p className="mt-2 flex min-h-[2.1em] max-w-3xl items-end text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">
            {part?.title ?? "Film hits, bakthi, Carnatic and FM"}
          </p>
        </div>
        <svg
          aria-hidden
          viewBox="0 -20 440 184"
          className="h-28 w-full shrink-0 sm:h-36 lg:h-40 lg:w-96"
        >
          <path
            d="M20 160A200 150 0 0 1 420 160"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="3 8"
          />
          <path d="M0 160H440" stroke="currentColor" strokeWidth="2" />
          {part ? (
            <circle cx={part.sun.x} cy={part.sun.y} r="24" fill={part.sun.color} />
          ) : null}
        </svg>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Time of day" className="flex flex-wrap gap-2">
          {DAY_PARTS.map((item) => {
            const selected = item.id === partId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setChosenPartId(item.id)}
                aria-pressed={selected}
                title={item.hours}
                className="min-h-11 rounded-full border border-current px-4 text-sm font-medium focus-visible:outline-current"
                style={
                  selected
                    ? { background: foreground, color: background, borderColor: foreground }
                    : undefined
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <span className="text-sm sm:ml-2">{part?.hours ?? "Most played"}</span>
      </div>

      {picks.length > 0 ? (
        <ul
          aria-label="Suggested stations"
          className="mt-5 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3"
        >
          {picks.map((station) => {
            const isCurrent =
              currentStation?.stationuuid === station.stationuuid && !isCued;
            const active = isCurrent && isPlaying;
            const name = getStationDisplayName(station.name);
            const genre = getPrimaryGenre(station)?.chip;
            const Icon = active ? Pause : Play;
            return (
              <li key={station.stationuuid} className="border-t border-current/40">
                <button
                  type="button"
                  onClick={() =>
                    isCurrent
                      ? togglePlay()
                      : playSuggested(station, picks, "right_now")
                  }
                  aria-label={`${active ? "Pause" : "Play"} ${name}`}
                  className="flex min-h-16 w-full items-center gap-4 py-2.5 text-left focus-visible:outline-current"
                >
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere] sm:text-xl">
                      {name}
                    </span>
                    <span className="mt-0.5 block truncate text-sm">
                      {genre ? `${genre} · ` : ""}
                      {getStationPlace(station)}
                    </span>
                  </span>
                  <Icon aria-hidden className="h-5 w-5 shrink-0 fill-current" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </header>
  );
}
