"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, Heart, CirclePause, CirclePlay } from "lucide-react";
import { getStationDisplayName, type Station } from "@/src/lib/station";
import { usePlayer } from "@/src/context/PlayerContext";
import { stationEventParams, trackEvent } from "@/src/lib/analytics";

export function StationPlayControls({
  station,
  queue,
  openInNewTab = false,
}: {
  station: Station;
  /** Stations next/previous move through after this one. */
  queue?: Station[];
  /** Offer the stream in a new tab instead of Play, which can't work here. */
  openInNewTab?: boolean;
}) {
  const {
    playStation,
    cueStation,
    isCued,
    togglePlay,
    currentStation,
    isPlaying,
    toggleFavorite,
    isFavorite,
  } = usePlayer();

  // Put this station in the player bar, so its play button (often the only
  // one on screen on a phone) plays it instead of sitting disabled.
  const queueRef = useRef(queue);
  useEffect(() => {
    queueRef.current = queue;
  });
  useEffect(() => {
    cueStation(station, queueRef.current);
    // Only when the page's station changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [station.stationuuid, cueStation]);

  const isCurrent = currentStation?.stationuuid === station.stationuuid;
  const favorited = isFavorite(station.stationuuid);

  const handlePlay = () => {
    if (isCurrent && !isCued) {
      togglePlay();
      return;
    }
    playStation(station, queue);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {openInNewTab ? (
        <a
          href={station.url_resolved || station.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          onClick={() =>
            trackEvent("stream_open_new_tab", {
              ...stationEventParams(station),
              place: "station_main_button",
            })
          }
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-base font-semibold text-white shadow-lg shadow-[var(--accent)]/20 transition hover:bg-[var(--accent-bright)]"
        >
          <ExternalLink className="h-5 w-5" />
          <span>Open stream</span>
        </a>
      ) : (
        <button
          type="button"
          onClick={handlePlay}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-base font-semibold text-white shadow-lg shadow-[var(--accent)]/20 transition hover:bg-[var(--accent-bright)]"
        >
          {isCurrent && isPlaying ? (
            <>
              <CirclePause className="h-5 w-5" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <CirclePlay className="h-5 w-5" />
              <span>Play live</span>
            </>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={() => toggleFavorite(station)}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition ${
          favorited
            ? "border-[var(--favorite)]/40 bg-[var(--favorite)]/10 text-[var(--favorite)]"
            : "border-[var(--border)] bg-ink/5 text-[var(--muted)] hover:text-[var(--text)]"
        }`}
        aria-pressed={favorited}
      >
        <Heart className={`h-4 w-4 ${favorited ? "fill-current" : ""}`} />
        <span>{favorited ? "Favorited" : "Favorite"}</span>
      </button>
    </div>
  );
}

/** A small button that plays another station, e.g. one that works here. */
export function PlayStationButton({
  station,
  queue,
  place,
}: {
  station: Station;
  queue?: Station[];
  /** Sent as the play's `source` in analytics. */
  place: string;
}) {
  const { playStation } = usePlayer();
  return (
    <button
      type="button"
      onClick={() => playStation(station, queue, place)}
      className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--accent-bright)]"
    >
      <CirclePlay className="h-4 w-4" />
      <span>Play {getStationDisplayName(station.name)}</span>
    </button>
  );
}
