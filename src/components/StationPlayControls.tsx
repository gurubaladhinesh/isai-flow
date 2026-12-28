"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { CirclePause, CirclePlay, ExternalLink, Heart } from "lucide-react";
import { stationEventParams, trackEvent } from "@/src/lib/analytics";
import {
  readFailedIds,
  subscribeFailedStations,
} from "@/src/lib/failed-stations";
import { fixStreamUrl, isInsecureOnly } from "@/src/lib/stream";
import type { Station } from "@/src/lib/station";
import { usePlayer } from "@/src/context/PlayerContext";

const readNoFailedIds = () => "";

const PLAY_BUTTON =
  "inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-base font-semibold text-white shadow-lg shadow-[var(--accent)]/20 transition hover:bg-[var(--accent-bright)]";

export function StationPlayControls({
  station,
  queue,
}: {
  station: Station;
  /** Stations next/previous move through after this one. */
  queue?: Station[];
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

  // Browsers block plain http audio on a secure page, but play it in a tab of
  // its own. Most of these stations also play here over https, so the button
  // only becomes a link once that has failed.
  const failedIds = useSyncExternalStore(
    subscribeFailedStations,
    readFailedIds,
    readNoFailedIds,
  );
  const opensInTab =
    isInsecureOnly(station) &&
    failedIds.split(",").includes(station.stationuuid) &&
    !(isCurrent && isPlaying);

  const handleOpenTab = () => {
    // Another station would play over the one in the new tab.
    if (isPlaying) togglePlay();
    trackEvent("stream_open_new_tab", stationEventParams(station));
  };

  const handlePlay = () => {
    if (isCurrent && !isCued) {
      togglePlay();
      return;
    }
    playStation(station, queue);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {opensInTab ? (
        <a
          href={fixStreamUrl(station.url_resolved || station.url)}
          target="_blank"
          rel="noopener noreferrer nofollow"
          onClick={handleOpenTab}
          className={PLAY_BUTTON}
        >
          <ExternalLink className="h-5 w-5" />
          <span>
            Play live<span className="sr-only"> (opens in a new tab)</span>
          </span>
        </a>
      ) : (
        <button type="button" onClick={handlePlay} className={PLAY_BUTTON}>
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
