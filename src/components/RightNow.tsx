"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { MessageCircle, Pause, Play } from "lucide-react";
import { SkyArc } from "@/src/components/SkyArc";
import { usePlayer } from "@/src/context/PlayerContext";
import { trackEvent } from "@/src/lib/analytics";
import { getPrimaryGenre } from "@/src/lib/categories";
import {
  isLowDataOn,
  readLowDataState,
  subscribeLowData,
} from "@/src/lib/data-saver";
import {
  DAY_PARTS,
  getDayPartId,
  getMiddleMinutes,
  pickStations,
  type DayPartId,
} from "@/src/lib/day-parts";
import {
  readFailedIds,
  subscribeFailedStations,
} from "@/src/lib/failed-stations";
import {
  getFestival,
  getFestivalById,
  getFestivalShareUrl,
  pickFestivalStations,
} from "@/src/lib/festivals";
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

/** Minutes since midnight on the listener's clock. */
const readMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};
// The page is built ahead of time, so the server can't know the listener's
// clock: it sends the most played stations, and the browser takes over.
const readNoMinutes = () => null;
/**
 * The ID of today's festival on the listener's calendar, or "". Adding
 * ?festival=pongal to the address shows one before its day.
 */
const readFestivalId = () => {
  const preview = new URLSearchParams(window.location.search).get("festival");
  if (preview && getFestivalById(preview)) return preview;
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return getFestival(day, getDayPartId(now.getHours()))?.id ?? "";
};
const readNoFestivalId = () => "";
const readNoLowDataState = () => "" as const;
const readNoFailedIds = () => "";

// On phones a row runs to the section's edges and is swiped sideways; the
// padding keeps focus outlines from being cut off.
const SWIPE_ROW =
  "-mx-5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:overflow-visible sm:px-0";

// Wide screens show the sky, or a festival's drawing, on the right.
const SKY_PLACE =
  "lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center";

const TIME_BUTTON =
  "min-h-11 shrink-0 rounded-full border border-current px-[7px] text-xs font-medium sm:px-3.5 sm:text-sm sm:pointer-fine:min-h-9 focus-visible:outline-current";

const FESTIVAL_LINK =
  "flex min-h-11 shrink-0 items-center gap-1.5 font-medium underline underline-offset-4 focus-visible:outline-current sm:pointer-fine:min-h-9";

/**
 * The top of the home page: stations that suit the listener's time of day, or
 * the festival if there is one today.
 */
export function RightNow({ stations }: { stations: Station[] }) {
  const {
    playStation,
    togglePlay,
    setStartPool,
    currentStation,
    isPlaying,
    isCued,
  } = usePlayer();
  const minutes = useSyncExternalStore<number | null>(
    subscribeClock,
    readMinutes,
    readNoMinutes,
  );
  const clockPartId =
    minutes === null ? null : getDayPartId(Math.floor(minutes / 60));
  const [chosenPartId, setChosenPartId] = useState<DayPartId | null>(null);
  const todaysFestival = getFestivalById(
    useSyncExternalStore(subscribeClock, readFestivalId, readNoFestivalId),
  );
  // It shows first, until the listener chooses a time of day.
  const festival = chosenPartId ? null : todaysFestival;
  const partId = festival ? null : (chosenPartId ?? clockPartId);
  const part = DAY_PARTS.find((item) => item.id === partId) ?? null;
  // The sun shows the real time; for another part of the day, its middle.
  const skyMinutes =
    part && partId !== clockPartId ? getMiddleMinutes(part) : minutes;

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
    const working = stations.filter(
      (station) =>
        !failed.has(station.stationuuid) &&
        (!lowData || isLowDataStation(station)),
    );
    return festival
      ? pickFestivalStations(working, festival)
      : pickStations(working, part);
  }, [stations, part, festival, lowData, failedIds]);

  // Until a station is chosen, the player bar's play button starts one of these.
  useEffect(() => {
    setStartPool(picks);
    return () => setStartPool(null);
  }, [picks, setStartPool]);

  // On a phone the selected time can be outside the row, so bring it to the
  // middle. (scrollIntoView could also move the page.)
  const timesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const showSelected = () => {
      const row = timesRef.current;
      const button = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!row || !button) return;
      const rowBox = row.getBoundingClientRect();
      const box = button.getBoundingClientRect();
      row.scrollLeft +=
        box.left + box.width / 2 - (rowBox.left + rowBox.width / 2);
    };
    showSelected();
    // Turning the phone changes what fits.
    window.addEventListener("resize", showSelected);
    return () => window.removeEventListener("resize", showSelected);
  }, [partId, festival]);

  const { background, foreground } = festival ??
    part ?? { background: "#d6f0ea", foreground: "#14211d" };
  const selectedStyle = {
    background: foreground,
    color: background,
    borderColor: foreground,
  };

  return (
    <header
      className="rounded-3xl px-5 pb-1 pt-3 transition-colors duration-300 sm:px-6 sm:pb-2 sm:pt-4"
      style={{ background, color: foreground }}
    >
      {/* Wide screens put the sky beside the title and times, to stay low. */}
      <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-4">
        <div className="min-w-0 lg:self-end">
          <h1 className="sr-only sm:not-sr-only sm:text-sm sm:font-medium">
            Live Tamil radio, tuned for listening
          </h1>
          <p
            className={`flex max-w-3xl items-end text-balance font-display text-2xl font-semibold tracking-tight sm:mt-1 sm:min-h-0 sm:text-3xl ${
              // Tamil letters are taller, so they need more room between lines.
              festival ? "leading-tight" : "min-h-[2.1em] leading-[1.05]"
            }`}
          >
            {festival?.title ?? part?.title ?? "Film hits, bakthi, Carnatic and FM"}
          </p>
          {festival ? (
            <div className="mt-1 flex items-center justify-between gap-3 text-sm sm:justify-start sm:gap-4">
              <p className="min-w-0">{festival.subtitle}</p>
              {festival.faith ? (
                <Link
                  href={`/?q=${festival.faith.toLowerCase()}#all-stations`}
                  className={FESTIVAL_LINK}
                >
                  {festival.faith} stations
                </Link>
              ) : null}
              <a
                href={getFestivalShareUrl(festival)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent("festival_share", { festival: festival.id })
                }
                aria-label="Share on WhatsApp"
                className={FESTIVAL_LINK}
              >
                <MessageCircle aria-hidden className="h-4 w-4" />
                Share
              </a>
            </div>
          ) : null}
        </div>
        {festival ? (
          // In place of the sky. Smaller on phones, to make up for the line with
          // the share link.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/festivals/${festival.art}.svg`}
            alt=""
            width={492}
            height={134}
            className={`mx-auto h-auto w-full max-w-40 shrink-0 sm:max-w-80 lg:mx-0 lg:w-80 ${SKY_PLACE}`}
          />
        ) : (
          <SkyArc part={part} minutes={skyMinutes} className={SKY_PLACE} />
        )}
        <div className="min-w-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          <div
            ref={timesRef}
            role="group"
            aria-label="Time of day"
            className={`flex gap-1 py-1 sm:flex-wrap sm:gap-2 sm:py-0 ${SWIPE_ROW}`}
          >
            {todaysFestival ? (
              <button
                type="button"
                onClick={() => setChosenPartId(null)}
                aria-pressed={festival !== null}
                className={TIME_BUTTON}
                style={festival ? selectedStyle : undefined}
              >
                {todaysFestival.label}
              </button>
            ) : null}
            {DAY_PARTS.map((item) => {
              const selected = item.id === partId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setChosenPartId(item.id)}
                  aria-pressed={selected}
                  title={item.hours}
                  className={TIME_BUTTON}
                  style={selected ? selectedStyle : undefined}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          {/* Smaller screens have no room for the hours; the sky shows them. */}
          <span className="hidden text-sm xl:ml-2 xl:inline">{festival ? "" : (part?.hours ?? "Most played")}</span>
        </div>
      </div>

      {picks.length > 0 ? (
        <ul
          // A new time of day starts from its first station again.
          key={festival?.id ?? partId}
          aria-label="Suggested stations"
          // Phones show three stations at a time, one below the other, with
          // the next three peeking in from the edge. Those fill the width, so
          // the first ones' play icons don't end up beside their names.
          className={`mt-1 grid snap-x snap-mandatory scroll-px-5 grid-flow-col grid-rows-[repeat(3,auto)] gap-x-6 pb-1 sm:mt-3 sm:grid-flow-row sm:grid-cols-2 sm:grid-rows-none sm:gap-x-8 sm:pb-0 xl:grid-cols-3 ${
            picks.length > 3 ? "grid-cols-[88%_100%]" : "grid-cols-[100%]"
          } ${SWIPE_ROW}`}
        >
          {picks.map((station) => {
            const isCurrent =
              currentStation?.stationuuid === station.stationuuid && !isCued;
            const active = isCurrent && isPlaying;
            const name = getStationDisplayName(station.name);
            const genre = getPrimaryGenre(station)?.chip;
            const Icon = active ? Pause : Play;
            return (
              <li
                key={station.stationuuid}
                className="min-w-0 snap-start border-t border-current/40"
              >
                <button
                  type="button"
                  onClick={() =>
                    isCurrent
                      ? togglePlay()
                      : playStation(station, picks, "right_now")
                  }
                  aria-label={`${active ? "Pause" : "Play"} ${name}`}
                  className="flex min-h-11 w-full items-center gap-4 py-1 text-left focus-visible:outline-current sm:min-h-13 sm:py-1.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 font-display text-sm font-semibold leading-tight [overflow-wrap:anywhere] sm:text-base">
                      {name}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px]/4 sm:text-xs/4">
                      {genre ? `${genre} · ` : ""}
                      {getStationPlace(station)}
                    </span>
                  </span>
                  <Icon aria-hidden className="h-4 w-4 shrink-0 fill-current" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </header>
  );
}
