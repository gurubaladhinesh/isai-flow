"use client";

import { Pause, Play } from "lucide-react";
import { usePlayer } from "@/src/context/PlayerContext";
import { getStationDisplayName } from "@/src/lib/station";

/** Recently played stations. The whole row plays its station, or pauses it. */
export function RecentStations({
  rowClassName,
  onPlay,
}: {
  rowClassName: string;
  /** Called after a station is started, not when it is paused. */
  onPlay?: () => void;
}) {
  const { recentStations, playStation, togglePlay, currentStation, isPlaying } =
    usePlayer();

  return recentStations.map((station) => {
    const isCurrent = currentStation?.stationuuid === station.stationuuid;
    const playing = isCurrent && isPlaying;
    const name = getStationDisplayName(station.name);
    const Icon = playing ? Pause : Play;
    return (
      <button
        key={station.stationuuid}
        type="button"
        onClick={() => {
          if (playing) {
            togglePlay();
            return;
          }
          playStation(station, recentStations);
          onPlay?.();
        }}
        aria-label={`${playing ? "Pause" : "Play"} ${name}`}
        className={`flex w-full items-center gap-2 rounded-lg text-left transition ${rowClassName} ${
          isCurrent
            ? "bg-[var(--accent)]/15 text-[var(--accent-bright)]"
            : "hover:bg-ink/5 hover:text-[var(--text)]"
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <Icon className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden />
      </button>
    );
  });
}
