"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Cast,
  Moon,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayer } from "@/src/context/PlayerContext";
import { getStationUrl } from "@/src/lib/slug";
import { formatDataPerHour } from "@/src/lib/stream";
import {
  getStationDisplayName,
  getStationPlace,
  parseStationTags,
  type Station,
} from "@/src/lib/station";
import { StationArtworkThumb } from "@/src/components/StationArtwork";

const SLEEP_OPTIONS = [15, 30, 60, 90];

function titleCase(value: string): string {
  return value.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

/** Brief station details shown when hovering (or tabbing to) the player's station. */
function StationHoverCard({ station, id }: { station: Station; id: string }) {
  const place = [station.state, station.country].filter(Boolean).join(", ");
  const language = station.language
    ? titleCase(station.language.split(",")[0].trim())
    : null;
  const quality = [
    station.bitrate ? `${station.bitrate} kbps` : null,
    station.codec && station.codec !== "UNKNOWN" ? station.codec : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const dataPerHour = formatDataPerHour(station.bitrate);
  const tags = parseStationTags(station).slice(0, 4);

  return (
    <div
      id={id}
      role="tooltip"
      className="pointer-events-none invisible absolute bottom-full left-0 mb-4 w-72 max-w-[calc(100vw-1.5rem)] translate-y-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 opacity-0 shadow-2xl transition duration-150 [@media(hover:hover)]:group-hover/info:visible [@media(hover:hover)]:group-hover/info:translate-y-0 [@media(hover:hover)]:group-hover/info:opacity-100 [@media(hover:hover)]:group-hover/info:delay-300 group-has-[:focus-visible]/info:visible group-has-[:focus-visible]/info:translate-y-0 group-has-[:focus-visible]/info:opacity-100"
    >
      <p className="font-display text-sm font-semibold leading-snug text-[var(--text)]">
        {getStationDisplayName(station.name)}
      </p>
      <dl className="mt-2 space-y-1 text-xs text-[var(--muted)]">
        {place ? (
          <div className="flex gap-2">
            <dt className="w-16 shrink-0">From</dt>
            <dd className="text-[var(--text)]">{place}</dd>
          </div>
        ) : null}
        {language ? (
          <div className="flex gap-2">
            <dt className="w-16 shrink-0">Language</dt>
            <dd className="text-[var(--text)]">{language}</dd>
          </div>
        ) : null}
        {quality ? (
          <div className="flex gap-2">
            <dt className="w-16 shrink-0">Quality</dt>
            <dd className="text-[var(--text)]">{quality}</dd>
          </div>
        ) : null}
        {dataPerHour ? (
          <div className="flex gap-2">
            <dt className="w-16 shrink-0">Data</dt>
            <dd className="text-[var(--text)]">{dataPerHour}</dd>
          </div>
        ) : null}
      </dl>
      {tags.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full border border-[var(--border)] bg-ink/[0.04] px-2 py-0.5 text-[11px] text-[var(--muted)]"
            >
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Equalizer({ active }: { active: boolean }) {
  return (
    <div className="flex h-8 items-end gap-0.5" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={`w-1 origin-bottom rounded-full bg-[var(--accent-bright)] ${
            active ? "animate-eq" : "scale-y-[0.25] opacity-40"
          }`}
          style={{
            height: "100%",
            animationDelay: active ? `${i * 0.12}s` : undefined,
          }}
        />
      ))}
    </div>
  );
}

/** Closes a popover when the user clicks outside it or presses Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function minutesLeft(endsAt: number, now: number): number {
  return Math.max(1, Math.ceil((endsAt - now) / 60_000));
}

function SleepTimer() {
  const { sleepEndsAt, setSleepTimer } = usePlayer();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const ref = useDismiss(open, () => setOpen(false));

  useEffect(() => {
    if (!sleepEndsAt) return;
    const intervalId = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(intervalId);
  }, [sleepEndsAt]);

  const label = sleepEndsAt ? `${minutesLeft(sleepEndsAt, now)}m` : null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setNow(Date.now());
          setOpen((value) => !value);
        }}
        className={`flex h-10 min-w-10 items-center justify-center gap-1 rounded-full px-2 transition hover:bg-ink/5 ${
          sleepEndsAt
            ? "text-[var(--warm)]"
            : "text-[var(--muted)] hover:text-[var(--text)]"
        }`}
        aria-label={
          label ? `Sleep timer: stops in ${label}` : "Set a sleep timer"
        }
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Moon className="h-4 w-4" />
        {label ? <span className="text-[11px] tabular-nums">{label}</span> : null}
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute bottom-12 right-0 w-40 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-1.5 text-sm shadow-xl"
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] uppercase tracking-wide text-[var(--muted)]">
            Stop playing in
          </p>
          {SLEEP_OPTIONS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              role="menuitem"
              onClick={() => {
                setSleepTimer(minutes);
                setNow(Date.now());
                setOpen(false);
              }}
              className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-[var(--text)] hover:bg-ink/5"
            >
              {minutes} minutes
            </button>
          ))}
          {sleepEndsAt ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setSleepTimer(null);
                setOpen(false);
              }}
              className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-[var(--warm)] hover:bg-ink/5"
            >
              Turn off timer
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function PlayerBar() {
  const {
    currentStation,
    isPlaying,
    isBuffering,
    isReconnecting,
    isCued,
    togglePlay,
    playNext,
    playPrevious,
    canSkip,
    shuffle,
    toggleShuffle,
    castAvailable,
    openCastPicker,
    volume,
    setVolume,
  } = usePlayer();
  const [showMobileVolume, setShowMobileVolume] = useState(false);
  const mobileVolumeRef = useDismiss(showMobileVolume, () =>
    setShowMobileVolume(false),
  );

  const handleChangeVolume = (event: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(Number(event.target.value) / 100);
  };

  const handleToggleMute = () => {
    setVolume(volume === 0 ? 0.7 : 0);
  };

  const statusLabel = !currentStation
    ? "Ready to listen"
    : isCued
      ? "Tap play to listen"
      : isReconnecting && isPlaying
        ? "Reconnecting…"
        : isBuffering && isPlaying
          ? "Connecting…"
        : isPlaying
          ? "Live"
          : "Paused";

  const stationHref = currentStation ? getStationUrl(currentStation) : undefined;
  const displayName = currentStation
    ? getStationDisplayName(currentStation.name)
    : null;
  const live = Boolean(isPlaying && currentStation && !isBuffering);

  const skipButtonClass =
    "flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-ink/5 hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-25";

  return (
    <div className="pointer-events-auto fixed bottom-0 left-0 right-0 z-50 border-t border-[var(--border)] bg-[rgba(255,255,255,0.92)] px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[var(--text)] shadow-[0_-8px_24px_rgba(20,33,29,0.08)] backdrop-blur-2xl sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3">
        <div className="group/info relative flex min-w-0 flex-1 items-center gap-3">
          {currentStation ? (
            <StationHoverCard station={currentStation} id="player-station-info" />
          ) : null}
          <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-[var(--art-bg)] ring-1 ring-ink/10">
            {currentStation && stationHref ? (
              // Same page as the name link next to it, so one tab stop is enough.
              <Link
                href={stationHref}
                prefetch={false}
                tabIndex={-1}
                aria-hidden
                className="block h-full w-full transition hover:opacity-80"
              >
                <StationArtworkThumb
                  src={currentStation.favicon}
                  alt=""
                />
              </Link>
            ) : (
              <div
                className="flex h-full w-full items-center justify-center text-lg text-[var(--accent-bright)]"
                style={{ fontFamily: "var(--font-noto-tamil), sans-serif" }}
              >
                இ
              </div>
            )}
          </div>
          <div className="min-w-0">
            {stationHref ? (
              <Link
                href={stationHref}
                prefetch={false}
                aria-describedby="player-station-info"
                className="block truncate font-display text-sm font-semibold tracking-tight hover:text-[var(--accent-bright)] sm:text-base"
              >
                {displayName}
              </Link>
            ) : (
              <div className="truncate font-display text-sm font-semibold tracking-tight sm:text-base">
                Select a station
              </div>
            )}
            <div
              className="flex items-center gap-2 truncate text-[11px] text-[var(--muted)] sm:text-xs"
              aria-live="polite"
            >
              <span
                className={`inline-flex shrink-0 items-center gap-1 ${
                  live ? "text-[var(--accent-bright)]" : ""
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    live
                      ? "bg-[var(--accent-bright)]"
                      : isBuffering && isPlaying
                        ? "animate-pulse bg-[var(--warm)]"
                        : "bg-[var(--muted)]"
                  }`}
                />
                {statusLabel}
              </span>
              {currentStation ? (
                <span className="hidden truncate min-[380px]:inline">
                  {getStationPlace(currentStation)}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-none items-center justify-center gap-1 sm:flex-1 sm:gap-3">
          <div className="hidden lg:block">
            <Equalizer active={live} />
          </div>

          <button
            type="button"
            onClick={toggleShuffle}
            aria-pressed={shuffle}
            className={`h-10 w-10 items-center justify-center rounded-full transition hover:bg-ink/5 ${
              shuffle
                ? "flex text-[var(--accent-bright)]"
                : // On the narrowest phones, leave room for the station name.
                  "hidden text-[var(--muted)] hover:text-[var(--text)] min-[380px]:flex"
            }`}
            aria-label="Shuffle: next plays a surprise station"
            title={
              shuffle
                ? "Shuffle on: next (also on the lock screen and notification) plays a surprise station"
                : "Shuffle: make next play a surprise station"
            }
          >
            <Shuffle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={playPrevious}
            disabled={!canSkip}
            className={`${skipButtonClass} hidden sm:flex`}
            aria-label="Previous station"
            title="Previous station (P)"
          >
            <SkipBack className="h-4 w-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            disabled={!currentStation}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-white transition hover:scale-105 enabled:hover:bg-[var(--accent-bright)] disabled:cursor-not-allowed disabled:opacity-25"
            aria-label={isPlaying ? "Pause" : "Play"}
            title={isPlaying ? "Pause (Space)" : "Play (Space)"}
          >
            {isPlaying ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="h-5 w-5 translate-x-0.5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={playNext}
            disabled={!canSkip}
            className={skipButtonClass}
            aria-label="Next station"
            title="Next station (N)"
          >
            <SkipForward className="h-4 w-4 fill-current" />
          </button>

          <div className="hidden lg:block">
            <Equalizer active={live} />
          </div>
        </div>

        <div className="flex flex-none items-center justify-end gap-1 sm:flex-1 sm:gap-2">
          {castAvailable ? (
            <button
              type="button"
              onClick={openCastPicker}
              className="hidden h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-ink/5 hover:text-[var(--text)] min-[400px]:flex"
              aria-label="Play on a TV or speaker (Cast / AirPlay)"
              title="Play on a TV or speaker (Cast / AirPlay)"
            >
              <Cast className="h-4 w-4" />
            </button>
          ) : null}
          <SleepTimer />

          <div className="hidden items-center gap-3 sm:flex">
            <button
              type="button"
              onClick={handleToggleMute}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-ink/5 hover:text-[var(--text)]"
              aria-label={volume === 0 ? "Unmute" : "Mute"}
            >
              {volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={handleChangeVolume}
              aria-label="Volume"
              className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-[var(--track)] accent-[var(--accent-bright)]"
            />
          </div>

          <div ref={mobileVolumeRef} className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setShowMobileVolume((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-ink/5 hover:text-[var(--text)]"
              aria-label="Volume"
              aria-expanded={showMobileVolume}
            >
              {volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            {showMobileVolume ? (
              <div className="absolute bottom-12 right-0 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 shadow-xl">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="text-[11px] text-[var(--muted)] hover:text-[var(--text)]"
                >
                  {volume === 0 ? "Unmute" : "Mute"}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={handleChangeVolume}
                  aria-label="Volume"
                  className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-[var(--track)] accent-[var(--accent-bright)]"
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
