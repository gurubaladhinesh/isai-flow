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
import { getStationDisplayName, getStationPlace } from "@/src/lib/station";
import { StationArtworkThumb } from "@/src/components/StationArtwork";

const SLEEP_OPTIONS = [15, 30, 60, 90];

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
        className={`flex h-10 min-w-10 items-center justify-center gap-1 rounded-full px-2 transition hover:bg-white/5 ${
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
          className="absolute bottom-12 right-0 w-40 rounded-xl border border-[var(--border)] bg-[#121a17] p-1.5 text-sm shadow-xl"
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
              className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-[var(--text)] hover:bg-white/5"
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
              className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-[var(--warm)] hover:bg-white/5"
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
    "flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-white/5 hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-25";

  return (
    <div className="pointer-events-auto fixed bottom-0 left-0 right-0 z-50 border-t border-[var(--border)] bg-[rgba(10,16,14,0.86)] px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[var(--text)] shadow-[0_-16px_40px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-[#1a2420] ring-1 ring-white/10">
            {currentStation ? (
              <StationArtworkThumb
                src={currentStation.favicon}
                alt={displayName ?? "Station artwork"}
              />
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
            className={`h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/5 ${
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
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--text)] text-[#0b1210] transition hover:scale-105 enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-25"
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
              className="hidden h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-white/5 hover:text-[var(--text)] min-[400px]:flex"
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
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-white/5 hover:text-[var(--text)]"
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
              className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-[#24302b] accent-[var(--accent-bright)]"
            />
          </div>

          <div ref={mobileVolumeRef} className="relative sm:hidden">
            <button
              type="button"
              onClick={() => setShowMobileVolume((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-white/5 hover:text-[var(--text)]"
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
              <div className="absolute bottom-12 right-0 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[#121a17] p-3 shadow-xl">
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
                  className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-[#24302b] accent-[var(--accent-bright)]"
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
