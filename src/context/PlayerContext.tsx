"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type Hls from "hls.js";
import type { HlsConfig } from "hls.js";
import {
  forgetFailedStations,
  markStationFailed,
} from "@/src/lib/failed-stations";
import {
  getStationDisplayName,
  getStationPlace,
  isStationLike,
  toStation,
  type Station,
} from "@/src/lib/station";
import { canSuggest, isNonHinduReligious } from "@/src/lib/categories";
import {
  classifyStreamFailure,
  eventDetail,
  stationEventParams,
  trackEvent,
  type PlayErrorReason,
} from "@/src/lib/analytics";
import {
  fixStreamUrl,
  getStreamCandidates,
  isHlsStream,
  isInsecureOnly,
} from "@/src/lib/stream";
import { STATION_DEFAULT_ARTWORK } from "@/src/components/StationArtwork";
import { checkStream } from "@/src/lib/stream-check";
import { reportStationPlay } from "@/src/lib/radio-browser-hosts";
import { playOutageCue, stopCue, unlockCues } from "@/src/lib/cue";
import {
  startKeepAlive,
  stopKeepAlive,
  unlockKeepAlive,
} from "@/src/lib/keep-alive";
import { createNetworkCheck, type NetworkCheck } from "@/src/lib/network-check";

interface PlayerContextValue {
  currentStation: Station | null;
  isPlaying: boolean;
  isBuffering: boolean;
  /** True while the network dropped mid-play and the station is reconnecting. */
  isReconnecting: boolean;
  volume: number;
  recentStations: Station[];
  favoriteStations: Station[];
  errorMessage: string | null;
  /** Number of stations next/previous move through. */
  queueLength: number;
  /** Whether next/previous can move anywhere (queue, or shuffle). */
  canSkip: boolean;
  /**
   * Shuffle ("Surprise me" mode): next — in the app, on the lock screen,
   * in the notification, in a car or on headphones — plays a random
   * station, and previous goes back to the one before.
   */
  shuffle: boolean;
  toggleShuffle: () => void;
  /** True when the browser can send audio to a Cast / AirPlay device. */
  castAvailable: boolean;
  /** Opens the browser's Cast / AirPlay device picker. */
  openCastPicker: () => void;
  /**
   * Plays `station`. `queue` is the list next/previous move through;
   * `source` labels the play in analytics (default "direct").
   */
  playStation: (station: Station, queue?: Station[], source?: string) => void;
  /**
   * Shows `station` in the player bar without playing it, so the bar's
   * play button starts it. Does nothing once a station has been started.
   */
  cueStation: (station: Station, queue?: Station[]) => void;
  /** True while the current station is cued but has not been started. */
  isCued: boolean;
  /** Plays a random, definitely Tamil station from `pool`, moving on if one fails. */
  playRandom: (pool: Station[]) => void;
  /**
   * Plays a random station from the page's surprise pool (see
   * `setSurprisePool`), else the queue, else the whole catalogue.
   */
  surprise: () => void;
  /** Lets a page say which stations a surprise (S key) picks from. */
  setSurprisePool: (pool: Station[] | null) => void;
  /** Lets a page say which stations play starts from when none is loaded. */
  setStartPool: (pool: Station[] | null) => void;
  /**
   * Play or pause; with no station loaded yet, plays one from the page's
   * start pool (see `setStartPool`), else a surprise.
   */
  togglePlay: () => void;
  playNext: () => void;
  playPrevious: () => void;
  setVolume: (value: number) => void;
  toggleFavorite: (station: Station) => void;
  isFavorite: (stationId: string) => boolean;
  /** Empties listening history (with Undo). */
  clearRecent: () => void;
  /** Shows a short message above the player, optionally with one action. */
  notify: (notice: NoticeOptions) => void;
}

export interface NoticeOptions {
  message: string;
  action?: { label: string; onClick: () => void };
}

interface Notice extends NoticeOptions {
  id: number;
  /** Says the station is slow to start: untrue once it plays or changes. */
  slow?: boolean;
}

const SURPRISE_FAILED =
  "Couldn’t load the stations. Check your internet connection and try again.";
const NOTICE_MS = 5_000;
const NOTICE_WITH_ACTION_MS = 8_000;

const PlayerContext = createContext<PlayerContextValue | undefined>(undefined);

const RECENT_KEY = "isai-flow-recent";
const FAVORITES_KEY = "isai-flow-favorites";
const VOLUME_KEY = "isai-flow-volume";
const RECENT_LIMIT = 10;
const FAVORITES_LIMIT = 100;
const DEFAULT_VOLUME = 0.8;
/** A chosen station that has not started by then is treated as failed. */
const CONNECT_TIMEOUT_MS = 20_000;
// By then a separate, short connection checks what the station is sending.
// Only if that gets plenty of audio is the player's own connection stuck, and
// started over once: otherwise that would lose the progress of a slow one.
const SLOW_CHECK_MS = 5_000;
// A station that is sending, but slowly, gets this much longer to start.
const SLOW_EXTRA_MS = 20_000;
// "Surprise me" waits this long for its first pick, then a little less for
// each further one, so the search speeds up as it goes on.
const SHORT_CONNECT_TIMEOUT_MS = 5_000;
const RANDOM_TIMEOUT_STEP_MS = 200;
// A stream that refuses a connection often accepts the next one, so a
// chosen station's links are tried once more after this pause, within the
// same time limit. A station that stays silent is not tried again.
const RETRY_DELAY_MS = 1_500;
// How many random stations "Surprise me" tries before showing an error.
const RANDOM_TRIES = 10;
// This many failing in a row points to the listener's connection.
const CONNECTION_SUSPECT_FAILURES = 3;
// How many stations shuffle remembers for the previous button.
const SHUFFLE_HISTORY_LIMIT = 50;
// When the connection drops while a station is playing (a tunnel, a weak
// signal), the player keeps reconnecting to it for this long, pausing
// between tries, before it gives up. Time without internet doesn't count...
const RECONNECT_WINDOW_MS = 5 * 60_000;
// ...but has its own, longer limit.
const OFFLINE_WINDOW_MS = 30 * 60_000;
const RECONNECT_CLOCK_MS = 1_000;
// A phone can pause the page for hours; that must not use up the limits.
const RECONNECT_CLOCK_MAX_STEP_MS = 90_000;
// Tries stay close together (at most 3 s apart), so playback resumes soon
// after the internet is back even when the browser never says so (a phone
// hotspot or Wi-Fi that stays connected but has no internet).
const RECONNECT_DELAYS_MS = [500, 1_000, 2_000, 3_000];
// A try made while there is no internet usually hangs instead of failing,
// so it is abandoned quickly; every third try waits longer, for a station
// that is just slow to start.
const RECONNECT_CONNECT_TIMEOUT_MS = 6_000;
const RECONNECT_SLOW_CONNECT_TIMEOUT_MS = 15_000;
// One return of the internet can cause several signals ("online", a new
// network type): those this soon after a try began don't interrupt it.
const SAME_SIGNAL_MS = 2_000;
// The outage tone marks the moment the radio goes quiet. If the internet
// is only found to be down later than this, the moment has passed.
const CUE_WINDOW_MS = 5_000;
// A plain (non-HLS) stream that stalls this long mid-play is reconnected.
const STALL_TIMEOUT_MS = 6_000;
// hls.js retries for live playlists and segments: about 30 seconds of
// retries (1, 2, 4, 4… s apart) before it reports a fatal error.
const HLS_RETRY = { maxNumRetry: 8, retryDelayMs: 1_000, maxRetryDelayMs: 4_000 };
const HLS_CONFIG: Partial<HlsConfig> = {
  // Play 20 s behind live, so about 20 s of audio is already downloaded
  // when the network drops. When it returns, hls.js fetches the segments
  // it missed, so nothing is skipped.
  liveSyncDuration: 20,
  // After a long drop, jump forward instead of staying far behind live.
  liveMaxLatencyDuration: 60,
  playlistLoadPolicy: {
    default: {
      maxTimeToFirstByteMs: 10_000,
      maxLoadTimeMs: 20_000,
      timeoutRetry: HLS_RETRY,
      errorRetry: HLS_RETRY,
    },
  },
  fragLoadPolicy: {
    default: {
      maxTimeToFirstByteMs: 10_000,
      maxLoadTimeMs: 120_000,
      timeoutRetry: HLS_RETRY,
      errorRetry: HLS_RETRY,
    },
  },
};
// Matches ALL_TAMIL_STATIONS_LIMIT on the server.
const CATALOGUE_LIMIT = 1000;

/**
 * Phones: no volume slider in the player (see the `phone` variant in
 * globals.css), so stations play at full volume and the phone's volume keys
 * do the rest.
 */
const PHONE_QUERY =
  "(pointer: coarse) and (max-width: 639px), (pointer: coarse) and (max-height: 499px)";

function subscribePhone(onChange: () => void) {
  const query = window.matchMedia?.(PHONE_QUERY);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

function isPhone() {
  return window.matchMedia?.(PHONE_QUERY).matches ?? false;
}

function prefersNativeHls(audio: HTMLAudioElement) {
  if (!audio.canPlayType("application/vnd.apple.mpegurl")) return false;
  const hasMediaSource =
    "MediaSource" in window || "ManagedMediaSource" in window;
  return !hasMediaSource || /Apple/.test(navigator.vendor);
}

const storageListeners = new Set<() => void>();

function subscribeStorage(onStoreChange: () => void) {
  storageListeners.add(onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    storageListeners.delete(onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function emitStorage() {
  storageListeners.forEach((listener) => listener());
}

function readRaw(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function parseStations(raw: string, limit: number): Station[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Older versions saved full Radio Browser records; trim them on read.
    return parsed.filter(isStationLike).map(toStation).slice(0, limit);
  } catch {
    return [];
  }
}

/** Recently played stations as saved on this device. */
function readRecentStations(): Station[] {
  if (typeof window === "undefined") return [];
  return parseStations(readRaw(RECENT_KEY), RECENT_LIMIT);
}

/**
 * Replaces favorites and recent stations saved with an http-only link by the
 * catalogue's copy, if that can play here by now.
 */
export function refreshStoredStations(catalogue: Station[]) {
  for (const [key, limit] of [
    [FAVORITES_KEY, FAVORITES_LIMIT],
    [RECENT_KEY, RECENT_LIMIT],
  ] as const) {
    let changed = false;
    const stations = parseStations(readRaw(key), limit).map((station) => {
      if (!isInsecureOnly(station)) return station;
      const fresh = catalogue.find(
        (item) =>
          item.stationuuid === station.stationuuid && !isInsecureOnly(item),
      );
      if (fresh) changed = true;
      return fresh ?? station;
    });
    if (changed) writeStations(key, stations);
  }
}

function writeStations(key: string, stations: Station[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(stations.map(toStation)));
    emitStorage();
  } catch {
    // ignore quota / private mode
  }
}

function parseVolume(raw: string): number {
  if (!raw) return DEFAULT_VOLUME;
  const parsed = Number(raw);
  if (Number.isNaN(parsed)) return DEFAULT_VOLUME;
  return Math.min(1, Math.max(0, parsed));
}

function writeVolume(value: number) {
  try {
    window.localStorage.setItem(VOLUME_KEY, String(value));
    emitStorage();
  } catch {
    // ignore
  }
}

function getArtworkUrl(station: Station): string {
  const favicon = station.favicon;
  if (favicon.startsWith("https://")) return favicon;
  return new URL(STATION_DEFAULT_ARTWORK, window.location.origin).toString();
}

interface PlayerProviderProps {
  children: React.ReactNode;
}

function addToRecent(station: Station) {
  const others = readRecentStations().filter(
    (item) => item.stationuuid !== station.stationuuid,
  );
  writeStations(RECENT_KEY, [station, ...others].slice(0, RECENT_LIMIT));
}

export function PlayerProvider({ children }: PlayerProviderProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  /** Bumped on every load or pause, so stale async work can bail out. */
  const sessionRef = useRef(0);
  const failedSessionRef = useRef(-1);
  const timedOutRef = useRef(false);
  /** When the station being started runs out of time, over all its links. */
  const deadlineRef = useRef(0);
  // Set while a random pick is starting: failures move on to another one.
  const randomRef = useRef<{
    pool: Station[];
    tried: Set<string>;
    /** Labels the play in analytics (default "surprise_me"). */
    source?: string;
  } | null>(null);
  const startRandomRef = useRef<() => boolean>(() => false);
  const attemptRef = useRef(0);
  const ignorePauseRef = useRef(false);
  const isPlayingRef = useRef(false);
  const currentStationRef = useRef<Station | null>(null);
  const queueRef = useRef<Station[]>([]);
  const reportedRef = useRef(new Set<string>());
  const connectTimerRef = useRef<number | null>(null);
  const slowTimerRef = useRef<number | null>(null);
  const streamCheckRef = useRef<AbortController | null>(null);
  // When the check is due, counted from the first link, or null once it began.
  const slowCheckAtRef = useRef<number | null>(null);
  // The play the listener asked for, until audio starts or it fails. Every
  // attempt ends in exactly one `station_play` or `station_play_error`.
  const pendingPlayRef = useRef<{
    station: Station;
    source: string;
    startedAt: number;
  } | null>(null);
  const lastFailureRef = useRef("");
  // True while the current station is only cued (shown, never started).
  const cuedRef = useRef(false);
  const [isCued, setIsCued] = useState(false);

  const [currentStation, setCurrentStation] = useState<Station | null>(null);
  const [isPlaying, setIsPlayingState] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  // True once the current station has played: a later failure is a dropped
  // connection to reconnect, not a station that doesn't work.
  const liveRef = useRef(false);
  // Which of the station's links was playing, to reconnect to the same one.
  const liveLinkRef = useRef(0);
  const reconnectRef = useRef<{
    since: number;
    tries: number;
    /** Offline: the next try waits until the internet is back. */
    waitingForNetwork: boolean;
    /** Time spent reconnecting with and without internet. */
    onlineMs: number;
    offlineMs: number;
  } | null>(null);
  // True while the internet is known to be down.
  const networkDownRef = useRef(false);
  // The internet dropped or changed since audio last started, so the
  // stream's connection is likely dead even if downloaded audio still plays.
  const connectionLostRef = useRef(false);
  const networkCheckRef = useRef<NetworkCheck | null>(null);
  // When the last try was made, to tell repeated network signals apart.
  const lastTryAtRef = useRef(0);
  // When a playing station went quiet by itself, or null while it is heard.
  const silentSinceRef = useRef<number | null>(null);
  // True once the tone played for this outage.
  const outageCueRef = useRef(false);
  const volumeRef = useRef(DEFAULT_VOLUME);
  const stallTimerRef = useRef<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [queueLength, setQueueLength] = useState(0);
  const [shuffle, setShuffleState] = useState(false);
  const shuffleRef = useRef(false);
  // Shuffle was turned on by Surprise me, not by the listener: choosing a
  // station turns it off again.
  const autoShuffleRef = useRef(false);
  // Stations shuffle picks from: the last Surprise me pool, or the queue.
  const shufflePoolRef = useRef<Station[]>([]);
  const [shufflePoolSize, setShufflePoolSize] = useState(0);
  // Stations shuffle moved away from, so "previous" can go back.
  const shuffleHistoryRef = useRef<Station[]>([]);
  // Stations "previous" moved away from, so "next" returns to them before
  // it picks new surprises.
  const shuffleForwardRef = useRef<Station[]>([]);
  const [castAvailable, setCastAvailable] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeIdRef = useRef(0);

  const notify = useCallback((options: NoticeOptions) => {
    noticeIdRef.current += 1;
    setNotice({ ...options, id: noticeIdRef.current });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeoutId = window.setTimeout(
      () => setNotice((current) => (current?.id === notice.id ? null : current)),
      notice.action ? NOTICE_WITH_ACTION_MS : NOTICE_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  const setIsPlaying = useCallback((value: boolean) => {
    isPlayingRef.current = value;
    setIsPlayingState(value);
  }, []);

  const recentRaw = useSyncExternalStore(
    subscribeStorage,
    () => readRaw(RECENT_KEY),
    () => "",
  );
  const favoritesRaw = useSyncExternalStore(
    subscribeStorage,
    () => readRaw(FAVORITES_KEY),
    () => "",
  );
  const volumeRaw = useSyncExternalStore(
    subscribeStorage,
    () => readRaw(VOLUME_KEY),
    () => "",
  );

  const recentStations = useMemo(
    () => parseStations(recentRaw, RECENT_LIMIT),
    [recentRaw],
  );
  const favoriteStations = useMemo(
    () => parseStations(favoritesRaw, FAVORITES_LIMIT),
    [favoritesRaw],
  );
  const volume = parseVolume(volumeRaw);

  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);

  useEffect(() => {
    volumeRef.current = phone ? 1 : volume;
    const audio = audioRef.current;
    if (audio) audio.volume = volumeRef.current;
  }, [volume, phone]);

  useEffect(() => {
    if (!errorMessage) return;
    const timeoutId = window.setTimeout(() => setErrorMessage(null), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [errorMessage]);

  const beginPendingPlay = useCallback((station: Station, source: string) => {
    pendingPlayRef.current = { station, source, startedAt: Date.now() };
    trackEvent("station_play_attempt", {
      ...stationEventParams(station),
      // Not `source`: GA4 reads that name as the session's traffic source.
      play_source: source,
    });
  }, []);

  const failPendingPlay = useCallback(
    (reason: PlayErrorReason, detail = "", beacon = false) => {
      const pending = pendingPlayRef.current;
      if (!pending) return;
      pendingPlayRef.current = null;
      trackEvent("station_play_error", {
        ...stationEventParams(pending.station),
        play_source: pending.source,
        reason,
        ...(detail ? { detail: eventDetail(detail) } : {}),
        wait_ms: Date.now() - pending.startedAt,
        // Lets the event leave a page that is closing.
        ...(beacon ? { transport_type: "beacon" } : {}),
      });
    },
    [],
  );

  // Leaving while a station is still connecting is a silent failure too.
  useEffect(() => {
    const onPageHide = () => failPendingPlay("left_page", "", true);
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [failPendingPlay]);

  const destroyHls = useCallback(() => {
    hlsRef.current?.destroy();
    hlsRef.current = null;
  }, []);

  const clearConnectTimer = useCallback(() => {
    if (connectTimerRef.current !== null) {
      window.clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
    if (slowTimerRef.current !== null) {
      window.clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
    streamCheckRef.current?.abort();
    streamCheckRef.current = null;
    setNotice((current) => (current?.slow ? null : current));
  }, []);

  // `loadStream` and `handleStreamFailure` call each other; the ref breaks
  // the cycle.
  const loadStreamRef = useRef<
    (station: Station, attempt: number, deadline?: number) => void
  >(() => {});

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  /** Ends reconnecting, whether it worked or the listener moved on. */
  const clearReconnect = useCallback(() => {
    reconnectRef.current = null;
    networkCheckRef.current?.stop();
    stopKeepAlive();
    silentSinceRef.current = null;
    outageCueRef.current = false;
    setIsReconnecting(false);
  }, []);

  /** Like `clearReconnect`, when the station did not come back. */
  const abandonReconnect = useCallback(() => {
    clearReconnect();
    stopCue();
  }, [clearReconnect]);

  /** Releases the stream's connection and quietly empties the player. */
  const releaseAudio = useCallback(() => {
    const audio = audioRef.current;
    destroyHls();
    if (!audio) return;
    ignorePauseRef.current = true;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }, [destroyHls]);

  /** `online`: the internet is known to work, whatever the browser says. */
  const tryReconnect = useCallback((station: Station, online = false) => {
    const reconnect = reconnectRef.current;
    if (!reconnect) return;
    if (!online && navigator.onLine === false) {
      // The network signals below try again when the internet is back.
      reconnectRef.current = { ...reconnect, waitingForNetwork: true };
      return;
    }
    reconnectRef.current = { ...reconnect, waitingForNetwork: false };
    timedOutRef.current = false;
    lastTryAtRef.current = Date.now();
    loadStreamRef.current(station, liveLinkRef.current);
  }, []);

  /**
   * The outage tone: only when a playing station has just gone quiet and
   * the internet is known to be down, once per outage.
   */
  const cueOutage = useCallback(() => {
    if (
      !reconnectRef.current ||
      !networkDownRef.current ||
      outageCueRef.current ||
      !isPlayingRef.current ||
      silentSinceRef.current === null ||
      Date.now() - silentSinceRef.current > CUE_WINDOW_MS
    ) {
      return;
    }
    outageCueRef.current = true;
    // On a TV or speaker the tone would play on the phone instead.
    if (audioRef.current?.remote?.state !== "connected") {
      void playOutageCue(volumeRef.current);
    }
  }, []);

  /**
   * The connection dropped while the station was playing: keep the player
   * "on", and reconnect to the same link until it plays or time runs out.
   */
  const scheduleReconnect = useCallback(
    (station: Station, reason: string) => {
      clearConnectTimer();
      clearStallTimer();
      const first = !reconnectRef.current;
      const reconnect = reconnectRef.current ?? {
        since: Date.now(),
        tries: 0,
        waitingForNetwork: false,
        onlineMs: 0,
        offlineMs: 0,
      };
      if (first) {
        setIsReconnecting(true);
        trackEvent("stream_reconnect_start", {
          ...stationEventParams(station),
          detail: eventDetail(reason),
        });
      }
      // Old events from the dropped stream must not count against the retry.
      const session = ++sessionRef.current;
      releaseAudio();
      setIsBuffering(true);
      // The network is what broke the stream, not the station: no pause.
      const delay =
        first && connectionLostRef.current
          ? 0
          : RECONNECT_DELAYS_MS[
              Math.min(reconnect.tries, RECONNECT_DELAYS_MS.length - 1)
            ];
      reconnectRef.current = { ...reconnect, tries: reconnect.tries + 1 };
      silentSinceRef.current ??= Date.now();
      if (navigator.onLine === false) networkDownRef.current = true;
      cueOutage();
      startKeepAlive();
      networkCheckRef.current?.start();
      connectTimerRef.current = window.setTimeout(() => {
        connectTimerRef.current = null;
        if (session === sessionRef.current) tryReconnect(station);
      }, delay);
    },
    [clearConnectTimer, clearStallTimer, cueOutage, releaseAudio, tryReconnect],
  );

  // Gives up when the time limits run out. The internet being down pauses
  // the short limit, so a long tunnel doesn't end the radio.
  useEffect(() => {
    if (!isReconnecting) return;
    let last = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.min(now - last, RECONNECT_CLOCK_MAX_STEP_MS);
      last = now;
      const reconnect = reconnectRef.current;
      if (!reconnect) return;
      const spent = networkDownRef.current
        ? { ...reconnect, offlineMs: reconnect.offlineMs + elapsed }
        : { ...reconnect, onlineMs: reconnect.onlineMs + elapsed };
      reconnectRef.current = spent;
      if (
        spent.onlineMs < RECONNECT_WINDOW_MS &&
        spent.offlineMs < OFFLINE_WINDOW_MS
      ) {
        return;
      }
      const station = currentStationRef.current;
      if (station) {
        trackEvent("stream_reconnect_failed", {
          ...stationEventParams(station),
          wait_ms: now - spent.since,
          tries: spent.tries,
        });
      }
      sessionRef.current += 1;
      clearConnectTimer();
      releaseAudio();
      abandonReconnect();
      ignorePauseRef.current = false;
      liveRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      setErrorMessage(
        "Lost the connection to this station. Press play to try again.",
      );
    }, RECONNECT_CLOCK_MS);
    return () => window.clearInterval(intervalId);
  }, [
    abandonReconnect,
    clearConnectTimer,
    isReconnecting,
    releaseAudio,
    setIsPlaying,
  ]);

  const handleStreamFailure = useCallback(
    (session: number, reason: string) => {
      if (session !== sessionRef.current) return;
      if (failedSessionRef.current === session) return;
      failedSessionRef.current = session;
      const station = currentStationRef.current;
      if (!station) return;
      // Shown in the browser console to help diagnose stations that fail.
      console.warn(
        `[Isai Flow] ${station.name}: attempt ${attemptRef.current + 1} failed (${reason})`,
      );
      if (liveRef.current) {
        scheduleReconnect(station, reason);
        return;
      }
      if (reason === "timeout") timedOutRef.current = true;
      lastFailureRef.current = reason;

      const next = attemptRef.current + 1;
      const linkCount = getStreamCandidates(
        station,
        window.location.protocol === "https:",
      ).length;
      if (
        next === linkCount &&
        !randomRef.current &&
        !timedOutRef.current &&
        Date.now() + RETRY_DELAY_MS < deadlineRef.current
      ) {
        // Every link was refused at once: use the time left to try again.
        clearConnectTimer();
        connectTimerRef.current = window.setTimeout(() => {
          connectTimerRef.current = null;
          if (session === sessionRef.current) {
            loadStreamRef.current(station, next, deadlineRef.current);
          }
        }, RETRY_DELAY_MS);
        return;
      }
      loadStreamRef.current(station, next, deadlineRef.current);
    },
    [clearConnectTimer, scheduleReconnect],
  );

  const loadStream = useCallback(
    async (station: Station, attempt: number, deadline?: number) => {
      const audio = audioRef.current;
      if (!audio) return;

      const session = ++sessionRef.current;
      attemptRef.current = attempt;
      destroyHls();
      clearConnectTimer();
      clearStallTimer();

      // Without a deadline this is a fresh start, not the next link.
      if (deadline === undefined) timedOutRef.current = false;
      // `tried` already holds this pick, so the first one gets the full time.
      const earlierPicks = Math.max(0, (randomRef.current?.tried.size ?? 0) - 1);
      const patient = !randomRef.current;
      deadlineRef.current =
        deadline ??
        Date.now() +
          (patient
            ? CONNECT_TIMEOUT_MS
            : SHORT_CONNECT_TIMEOUT_MS - earlierPicks * RANDOM_TIMEOUT_STEP_MS);
      if (deadline === undefined) {
        slowCheckAtRef.current =
          patient && !reconnectRef.current ? Date.now() + SLOW_CHECK_MS : null;
      }
      const candidates = getStreamCandidates(
        station,
        window.location.protocol === "https:",
      );
      const maxAttempts = candidates.length * (randomRef.current ? 1 : 2);
      const src =
        attempt < maxAttempts && !timedOutRef.current
          ? candidates[attempt % candidates.length]
          : undefined;
      if (!src) {
        failPendingPlay(
          classifyStreamFailure(lastFailureRef.current),
          lastFailureRef.current,
        );
        // Offline, the station isn't to blame; and a random pick that ran out
        // of time may only be slower than its short limit.
        if (
          navigator.onLine !== false &&
          !(randomRef.current && timedOutRef.current)
        ) {
          markStationFailed(station.stationuuid);
        }
        // Every stream URL failed. A random pick quietly moves on instead.
        if (randomRef.current) {
          if (startRandomRef.current()) return;
          // Several in a row: more likely the connection than the stations.
          if (randomRef.current.tried.size >= CONNECTION_SUSPECT_FAILURES) {
            forgetFailedStations(randomRef.current.tried);
          }
        }
        attemptRef.current = 0;
        ignorePauseRef.current = false;
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        setIsPlaying(false);
        setIsBuffering(false);
        setErrorMessage(
          randomRef.current
            ? "None of the stations tried are responding. Please try again."
            : `${getStationDisplayName(station.name)} isn’t responding. Please try again.`,
        );
        return;
      }

      ignorePauseRef.current = true;
      setIsBuffering(true);
      // Some servers accept the connection but never send audio.
      connectTimerRef.current = window.setTimeout(
        () => handleStreamFailure(session, "timeout"),
        reconnectRef.current
          ? reconnectRef.current.tries > 0 &&
            reconnectRef.current.tries % 3 === 0
            ? RECONNECT_SLOW_CONNECT_TIMEOUT_MS
            : RECONNECT_CONNECT_TIMEOUT_MS
          : Math.max(0, deadlineRef.current - Date.now()),
      );
      const slowNotice = (message: string) => {
        noticeIdRef.current += 1;
        setNotice({ id: noticeIdRef.current, message, slow: true });
      };
      const name = getStationDisplayName(station.name);
      const handleSlowStart = async () => {
        slowTimerRef.current = null;
        slowCheckAtRef.current = null;
        const check = new AbortController();
        streamCheckRef.current = check;
        // hls.js does its own retries, and a playlist says nothing of speed.
        const result = isHlsStream(src, station)
          ? "none"
          : await checkStream(src, station.bitrate, check.signal);
        // It played, failed or was stopped meanwhile.
        if (check.signal.aborted || session !== sessionRef.current) return;
        streamCheckRef.current = null;
        if (result === "slow") {
          deadlineRef.current += SLOW_EXTRA_MS;
          if (connectTimerRef.current !== null) {
            window.clearTimeout(connectTimerRef.current);
          }
          connectTimerRef.current = window.setTimeout(
            () => handleStreamFailure(session, "timeout"),
            Math.max(0, deadlineRef.current - Date.now()),
          );
          slowNotice(`${name} is slow to start. Still connecting…`);
          return;
        }
        if (result === "fast") {
          loadStreamRef.current(station, attempt, deadlineRef.current);
        }
        slowNotice(`${name} isn’t responding yet. Still trying…`);
      };
      if (slowCheckAtRef.current !== null) {
        slowTimerRef.current = window.setTimeout(
          () => void handleSlowStart(),
          Math.max(0, slowCheckAtRef.current - Date.now()),
        );
      }

      try {
        // Chrome answers "maybe" to canPlayType for HLS but often can't
        // parse the stream, so only Apple browsers (and any without Media
        // Source) use native HLS; everything else gets hls.js.
        const useHlsJs =
          isHlsStream(src, station) && !prefersNativeHls(audio);
        if (useHlsJs) {
          const { default: HlsPlayer } = await import("hls.js");
          if (session !== sessionRef.current) return;
          if (!HlsPlayer.isSupported()) {
            handleStreamFailure(session, "hls.js unsupported");
            return;
          }
          const hls = new HlsPlayer(HLS_CONFIG);
          hlsRef.current = hls;
          // Recover once from a network or media error, as hls.js
          // recommends, before treating the stream as failed.
          let recovered = false;
          let manifestParsed = false;
          hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
            if (!data.fatal) return;
            const canRecover =
              manifestParsed &&
              data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR ||
              data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR;
            if (canRecover && !recovered) {
              recovered = true;
              if (data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR) {
                hls.startLoad();
              } else {
                hls.recoverMediaError();
              }
              return;
            }
            handleStreamFailure(session, `hls.js ${data.details}`);
          });
          const parsed = new Promise<void>((resolve) => {
            hls.once(HlsPlayer.Events.MANIFEST_PARSED, () => {
              manifestParsed = true;
              resolve();
            });
          });
          hls.loadSource(src);
          hls.attachMedia(audio);
          await parsed;
          if (session !== sessionRef.current) return;
        } else {
          audio.src = src;
        }
        await audio.play();
      } catch (error) {
        if (session !== sessionRef.current) return;
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          // The browser wants a tap first (autoplay policy). This can also
          // happen on a reconnect while the phone is locked.
          abandonReconnect();
          liveRef.current = false;
          ignorePauseRef.current = false;
          setIsPlaying(false);
          setIsBuffering(false);
          failPendingPlay("autoplay_blocked", error.message);
          notify({ message: "Your browser needs one more tap: press play again." });
          return;
        }
        handleStreamFailure(
          session,
          error instanceof Error || error instanceof DOMException
            ? `${error.name}: ${error.message}`
            : "play failed",
        );
      }
    },
    [
      abandonReconnect,
      clearConnectTimer,
      clearStallTimer,
      destroyHls,
      failPendingPlay,
      handleStreamFailure,
      notify,
      setIsPlaying,
    ],
  );

  useEffect(() => {
    loadStreamRef.current = (station, attempt, deadline) => {
      void loadStream(station, attempt, deadline);
    };
  }, [loadStream]);

  const stopPlayback = useCallback(() => {
    failPendingPlay("abandoned");
    sessionRef.current += 1;
    clearConnectTimer();
    clearStallTimer();
    abandonReconnect();
    liveRef.current = false;
    ignorePauseRef.current = false;
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsBuffering(false);
  }, [
    abandonReconnect,
    clearConnectTimer,
    clearStallTimer,
    failPendingPlay,
    setIsPlaying,
  ]);

  /** The internet is back (or the page is): reconnect at once. */
  const retryNow = useCallback(
    (online = false) => {
      const reconnect = reconnectRef.current;
      const station = currentStationRef.current;
      if (!reconnect || !station) return;
      reconnectRef.current = { ...reconnect, tries: 0, onlineMs: 0 };
      clearConnectTimer();
      tryReconnect(station, online);
    },
    [clearConnectTimer, tryReconnect],
  );

  const handleNetworkDown = useCallback(() => {
    networkDownRef.current = true;
    connectionLostRef.current = true;
    // Already while the downloaded audio plays, so there is never a silence
    // in which a phone could pause the page.
    if (liveRef.current && isPlayingRef.current) startKeepAlive();
    if (reconnectRef.current) cueOutage();
    else if (silentSinceRef.current !== null) {
      // The downloaded audio has run out: don't wait for the stall timer.
      handleStreamFailure(sessionRef.current, "no internet");
    }
  }, [cueOutage, handleStreamFailure]);

  /** A check reached the site: the internet works. */
  const handleNetworkUp = useCallback(() => {
    const wasDown = networkDownRef.current;
    networkDownRef.current = false;
    // A try made since the internet came back is left alone.
    if (wasDown) retryNow(true);
  }, [retryNow]);

  /**
   * The browser says the internet is back, or that the device moved to
   * another network (Wi-Fi to mobile data), where old connections are dead.
   */
  const handleNewNetwork = useCallback(() => {
    networkDownRef.current = false;
    const reconnect = reconnectRef.current;
    if (reconnect) {
      if (
        !reconnect.waitingForNetwork &&
        reconnect.tries === 0 &&
        Date.now() - lastTryAtRef.current < SAME_SIGNAL_MS
      ) {
        return;
      }
      retryNow();
      // "Online" can come before the internet really works.
      networkCheckRef.current?.restart();
      return;
    }
    if (!liveRef.current) return;
    connectionLostRef.current = true;
    if (silentSinceRef.current === null) stopKeepAlive();
    if (hlsRef.current) {
      // Fetch the next segments now, not after hls.js's pause between
      // retries: often in time to play on without a gap.
      hlsRef.current.stopLoad();
      hlsRef.current.startLoad();
    } else if (silentSinceRef.current !== null) {
      handleStreamFailure(sessionRef.current, "network changed");
    }
  }, [handleStreamFailure, retryNow]);

  useEffect(() => {
    const networkCheck = createNetworkCheck({
      onUp: handleNetworkUp,
      onDown: handleNetworkDown,
    });
    networkCheckRef.current = networkCheck;
    return () => networkCheck.stop();
  }, [handleNetworkDown, handleNetworkUp]);

  useEffect(() => {
    const connection = (
      navigator as Navigator & { connection?: EventTarget & { type?: string } }
    ).connection;
    let networkType = connection?.type;
    // "change" also fires for new speed estimates; only a move between
    // networks matters.
    const onConnectionChange = () => {
      const type = connection?.type;
      if (type === networkType) return;
      networkType = type;
      if (type === "none") handleNetworkDown();
      else handleNewNetwork();
    };
    const catchUp = () => {
      if (!reconnectRef.current) return;
      if (Date.now() - lastTryAtRef.current >= SAME_SIGNAL_MS) retryNow();
      networkCheckRef.current?.restart();
    };
    // If a phone did pause the page: catch up when it runs again ("resume",
    // possibly still in the background) or is opened.
    const onVisible = () => {
      if (document.visibilityState === "visible") catchUp();
    };
    window.addEventListener("offline", handleNetworkDown);
    window.addEventListener("online", handleNewNetwork);
    connection?.addEventListener?.("change", onConnectionChange);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("resume", catchUp);
    return () => {
      window.removeEventListener("offline", handleNetworkDown);
      window.removeEventListener("online", handleNewNetwork);
      connection?.removeEventListener?.("change", onConnectionChange);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("resume", catchUp);
    };
  }, [handleNetworkDown, handleNewNetwork, retryNow]);

  /**
   * Browsers block plain http audio on a secure page, but play it in a tab of
   * its own.
   */
  const openInTab = useCallback(
    (station: Station) => {
      // The station playing here would play over the one in the new tab.
      stopPlayback();
      randomRef.current = null;
      // Next and previous go on from this station.
      currentStationRef.current = station;
      setCurrentStation(station);
      setErrorMessage(null);
      addToRecent(station);
      trackEvent("stream_open_new_tab", stationEventParams(station));
      window.open(
        fixStreamUrl(station.url_resolved || station.url),
        "_blank",
        "noopener,noreferrer",
      );
    },
    [stopPlayback],
  );

  const startStation = useCallback(
    (station: Station, queue?: Station[], source?: string) => {
      unlockCues();
      unlockKeepAlive();
      cuedRef.current = false;
      setIsCued(false);
      if (queue && queue.length > 0) {
        queueRef.current = queue;
      } else if (
        !queueRef.current.some((item) => item.stationuuid === station.stationuuid)
      ) {
        queueRef.current = [station];
      }
      setQueueLength(queueRef.current.length);

      if (isInsecureOnly(station)) {
        openInTab(station);
        return;
      }

      if (
        currentStationRef.current?.stationuuid === station.stationuuid &&
        isPlayingRef.current
      ) {
        return;
      }

      failPendingPlay("abandoned");
      abandonReconnect();
      clearStallTimer();
      liveRef.current = false;
      beginPendingPlay(
        station,
        source ?? (randomRef.current ? "surprise_me" : "direct"),
      );

      currentStationRef.current = station;
      setCurrentStation(station);
      setIsPlaying(true);
      setErrorMessage(null);

      // A surprise is added once it plays: ten that fail in a row would
      // otherwise push out the whole history.
      if (!randomRef.current) addToRecent(station);

      // Called synchronously so play() runs inside the user's tap.
      void loadStream(station, 0);
    },
    [
      abandonReconnect,
      beginPendingPlay,
      clearStallTimer,
      failPendingPlay,
      loadStream,
      openInTab,
      setIsPlaying,
    ],
  );

  const cueStation = useCallback((station: Station, queue?: Station[]) => {
    if (currentStationRef.current && !cuedRef.current) return;
    cuedRef.current = true;
    setIsCued(true);
    currentStationRef.current = station;
    setCurrentStation(station);
    queueRef.current = queue && queue.length > 0 ? queue : [station];
    setQueueLength(queueRef.current.length);
  }, []);

  const startRandom = useCallback(() => {
    const random = randomRef.current;
    if (!random || random.tried.size >= RANDOM_TRIES) return false;
    const untried = random.pool.filter(
      (item) =>
        !random.tried.has(item.stationuuid) &&
        item.stationuuid !== currentStationRef.current?.stationuuid,
    );
    // http-only stations open a new tab, so they are only picked when the
    // listener's selection has nothing else, never when moving on by itself.
    const playable = untried.filter((item) => !isInsecureOnly(item));
    const choices =
      playable.length > 0 || random.tried.size > 0 || document.hidden
        ? playable
        : untried;
    if (choices.length === 0) return false;
    const pick = choices[Math.floor(Math.random() * choices.length)];
    random.tried.add(pick.stationuuid);
    startStation(pick, random.pool, random.source);
    return true;
  }, [startStation]);

  useEffect(() => {
    startRandomRef.current = startRandom;
  }, [startRandom]);

  const setShuffle = useCallback((value: boolean) => {
    shuffleRef.current = value;
    setShuffleState(value);
    if (!value) {
      shuffleHistoryRef.current = [];
      shuffleForwardRef.current = [];
    }
  }, []);

  /** Remembers the current station, so "previous" can go back to it. */
  const rememberForPrevious = useCallback(() => {
    const current = currentStationRef.current;
    if (!current || cuedRef.current) return;
    shuffleHistoryRef.current = [...shuffleHistoryRef.current, current].slice(
      -SHUFFLE_HISTORY_LIMIT,
    );
  }, []);

  const playStation = useCallback(
    (station: Station, queue?: Station[], source?: string) => {
      // The listener chose a station: next/previous follow its list again,
      // unless they turned shuffle on themselves.
      if (shuffleRef.current && autoShuffleRef.current) setShuffle(false);
      shuffleForwardRef.current = [];
      randomRef.current = null;
      startStation(station, queue, source);
    },
    [setShuffle, startStation],
  );

  const setShufflePool = useCallback((pool: Station[]) => {
    shufflePoolRef.current = pool;
    setShufflePoolSize(pool.length);
  }, []);

  const playRandom = useCallback(
    (stations: Station[]) => {
      const pool = stations.filter(canSuggest);
      if (pool.length === 0) return;
      // Surprise me turns on shuffle, so the next button (including the one
      // in the phone's notification) gives another surprise.
      setShufflePool(pool);
      if (!shuffleRef.current) {
        autoShuffleRef.current = true;
        setShuffle(true);
      }
      rememberForPrevious();
      shuffleForwardRef.current = [];
      randomRef.current = { pool, tried: new Set() };
      if (!startRandom()) {
        randomRef.current = null;
        startStation(pool[0], pool);
      }
    },
    [
      rememberForPrevious,
      startRandom,
      startStation,
      setShuffle,
      setShufflePool,
    ],
  );

  // Stations a surprise picks from on the current page (e.g. the filtered list).
  const surprisePoolRef = useRef<Station[] | null>(null);
  const setSurprisePool = useCallback((pool: Station[] | null) => {
    surprisePoolRef.current = pool;
  }, []);

  // Stations the play button starts from while none is loaded.
  const startPoolRef = useRef<Station[] | null>(null);
  const setStartPool = useCallback((pool: Station[] | null) => {
    startPoolRef.current = pool;
  }, []);

  const surprise = useCallback(() => {
    const pagePool = surprisePoolRef.current;
    if (pagePool?.some(canSuggest)) {
      playRandom(pagePool);
      return;
    }
    if (queueRef.current.filter(canSuggest).length >= 2) {
      playRandom(queueRef.current);
      return;
    }
    const current = currentStationRef.current;
    void fetch(`/api/stations?limit=${CATALOGUE_LIMIT}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { stations?: unknown } | null) => {
        const list = Array.isArray(data?.stations) ? data.stations : [];
        // The listener may have started a station meanwhile.
        if (currentStationRef.current !== current) return;
        const stations = list.filter(isStationLike).map(toStation);
        if (stations.some(canSuggest)) playRandom(stations);
        else notify({ message: SURPRISE_FAILED });
      })
      .catch(() => notify({ message: SURPRISE_FAILED }));
  }, [notify, playRandom]);

  const toggleShuffle = useCallback(() => {
    if (shuffleRef.current) {
      setShuffle(false);
      return;
    }
    autoShuffleRef.current = false;
    setShuffle(true);
    if (shufflePoolRef.current.length < 2) {
      setShufflePool(
        queueRef.current.filter((item) => !isNonHinduReligious(item)),
      );
    }
    if (shufflePoolRef.current.length >= 2) return;
    // Opened from a single station page: shuffle through the whole catalogue.
    void fetch(`/api/stations?limit=${CATALOGUE_LIMIT}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { stations?: unknown } | null) => {
        const list = Array.isArray(data?.stations) ? data.stations : [];
        const stations = list
          .filter(isStationLike)
          .map(toStation)
          .filter(canSuggest);
        if (stations.length >= 2 && shufflePoolRef.current.length < 2) {
          setShufflePool(stations);
        }
      })
      .catch(() => {
        // Offline: shuffle stays on and uses whatever pool there is.
      });
  }, [setShuffle, setShufflePool]);

  const togglePlay = useCallback(() => {
    const station = currentStationRef.current;
    if (!station) {
      const pool = startPoolRef.current;
      if (pool && pool.length > 0) {
        // Unlike a surprise, this leaves shuffle off: next follows the pool.
        randomRef.current = { pool, tried: new Set(), source: "player_bar" };
        if (startRandom()) return;
        randomRef.current = null;
      }
      surprise();
      return;
    }
    randomRef.current = null;

    if (cuedRef.current) {
      // First play of a station cued by its page, from the player bar.
      startStation(station, undefined, "player_bar");
      return;
    }

    if (isPlayingRef.current) {
      stopPlayback();
      return;
    }

    if (isInsecureOnly(station)) {
      openInTab(station);
      return;
    }

    // A retry of a station that has not played yet is a new attempt; a
    // resume after listening is not.
    if (!reportedRef.current.has(station.stationuuid)) {
      beginPendingPlay(station, "retry");
    }
    unlockCues();
    unlockKeepAlive();
    setIsPlaying(true);
    setErrorMessage(null);
    // Reload so a live stream resumes at "now", not where it was paused.
    void loadStream(station, attemptRef.current);
  }, [
    beginPendingPlay,
    loadStream,
    openInTab,
    setIsPlaying,
    startRandom,
    startStation,
    stopPlayback,
    surprise,
  ]);

  const step = useCallback(
    (direction: 1 | -1) => {
      if (shuffleRef.current) {
        const current = currentStationRef.current;
        if (direction === -1) {
          const canGoBack =
            shuffleHistoryRef.current.length > 0 || queueRef.current.length > 1;
          if (current && canGoBack) {
            shuffleForwardRef.current = [
              ...shuffleForwardRef.current,
              current,
            ].slice(-SHUFFLE_HISTORY_LIMIT);
          }
          const previous = shuffleHistoryRef.current.pop();
          if (previous) {
            randomRef.current = null;
            startStation(previous);
            return;
          }
        } else {
          const next = shuffleForwardRef.current.pop();
          if (next) {
            rememberForPrevious();
            randomRef.current = null;
            startStation(next);
            return;
          }
        }
        const pool = shufflePoolRef.current;
        if (direction === 1 && pool.length >= 2) {
          rememberForPrevious();
          randomRef.current = { pool, tried: new Set() };
          if (!startRandomRef.current()) randomRef.current = null;
          return;
        }
      }
      // Passes over stations that only play when picked, unless the whole
      // list is of that kind (a search for them, say).
      const suggestable = queueRef.current.filter(
        (item) =>
          item.stationuuid === currentStationRef.current?.stationuuid ||
          !isNonHinduReligious(item),
      );
      // http-only stations open a new tab, which is no use on a lock screen.
      const queue = (
        suggestable.length > 1 ? suggestable : queueRef.current
      ).filter(
        (item) =>
          item.stationuuid === currentStationRef.current?.stationuuid ||
          !document.hidden ||
          !isInsecureOnly(item),
      );
      if (queue.length < 2) return;
      const index = queue.findIndex(
        (item) => item.stationuuid === currentStationRef.current?.stationuuid,
      );
      const nextIndex = (index + direction + queue.length) % queue.length;
      randomRef.current = null;
      startStation(queue[nextIndex]);
    },
    [rememberForPrevious, startStation],
  );

  const playNext = useCallback(() => step(1), [step]);
  const playPrevious = useCallback(() => step(-1), [step]);

  const setVolume = useCallback((value: number) => {
    writeVolume(Math.min(1, Math.max(0, value)));
  }, []);

  const toggleFavorite = useCallback(
    (station: Station) => {
      const name = getStationDisplayName(station.name);
      const index = favoriteStations.findIndex(
        (s) => s.stationuuid === station.stationuuid,
      );
      if (index !== -1) {
        writeStations(
          FAVORITES_KEY,
          favoriteStations.filter((s) => s.stationuuid !== station.stationuuid),
        );
        notify({
          message: `Removed ${name} from favorites`,
          action: {
            label: "Undo",
            onClick: () => {
              const latest = parseStations(
                readRaw(FAVORITES_KEY),
                FAVORITES_LIMIT,
              );
              if (latest.some((s) => s.stationuuid === station.stationuuid)) {
                return;
              }
              const restored = [...latest];
              restored.splice(Math.min(index, restored.length), 0, station);
              writeStations(FAVORITES_KEY, restored.slice(0, FAVORITES_LIMIT));
            },
          },
        });
        return;
      }
      if (favoriteStations.length >= FAVORITES_LIMIT) {
        // Never drop an older favorite silently.
        notify({
          message: `You can keep up to ${FAVORITES_LIMIT} favorites. Remove one to add ${name}.`,
        });
        return;
      }
      writeStations(FAVORITES_KEY, [station, ...favoriteStations]);
      notify({ message: `Added ${name} to favorites` });
    },
    [favoriteStations, notify],
  );

  const clearRecent = useCallback(() => {
    const previous = parseStations(readRaw(RECENT_KEY), RECENT_LIMIT);
    if (previous.length === 0) return;
    writeStations(RECENT_KEY, []);
    notify({
      message: "Listening history cleared",
      action: {
        label: "Undo",
        onClick: () => writeStations(RECENT_KEY, previous),
      },
    });
  }, [notify]);

  const isFavorite = useCallback(
    (stationId: string) =>
      favoriteStations.some((s) => s.stationuuid === stationId),
    [favoriteStations],
  );

  // Keyboard shortcuts: Space play/pause (a surprise when nothing is
  // loaded yet), N next, P previous, S surprise.
  useEffect(() => {
    // Whether the focused control was reached with Tab (keeps Space/Enter
    // for itself) or merely clicked (Space is play/pause).
    let tabbedToFocus = false;
    const handlePointerDown = () => {
      tabbedToFocus = false;
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        tabbedToFocus = true;
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      const keyboardFocusedControl =
        tabbedToFocus &&
        target instanceof HTMLElement &&
        target.closest("button, a, [role='button'], [role='menuitem']") !== null;

      if (event.code === "Space") {
        if (keyboardFocusedControl) return;
        event.preventDefault();
        if (target instanceof HTMLElement && target !== document.body) {
          target.blur();
        }
        togglePlay();
        return;
      }
      if (event.shiftKey) return;

      switch (event.key.toLowerCase()) {
        case "n":
          event.preventDefault();
          playNext();
          break;
        case "p":
          event.preventDefault();
          playPrevious();
          break;
        case "s":
          event.preventDefault();
          surprise();
          break;
      }
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [togglePlay, playNext, playPrevious, surprise]);

  // Lock screen, notification and headphone-button controls.
  const actionsRef = useRef({ togglePlay, stopPlayback, playNext, playPrevious });
  useEffect(() => {
    actionsRef.current = { togglePlay, stopPlayback, playNext, playPrevious };
  }, [togglePlay, stopPlayback, playNext, playPrevious]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ["play", () => !isPlayingRef.current && actionsRef.current.togglePlay()],
      ["pause", () => isPlayingRef.current && actionsRef.current.stopPlayback()],
      ["stop", () => actionsRef.current.stopPlayback()],
      ["nexttrack", () => actionsRef.current.playNext()],
      ["previoustrack", () => actionsRef.current.playPrevious()],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Action not supported by this browser.
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          // ignore
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !currentStation) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: getStationDisplayName(currentStation.name),
        artist: `Live · ${getStationPlace(currentStation)}`,
        // Tells the listener what ⏭ does on the lock screen or car display.
        album: shuffle
          ? "Isai Flow · Shuffle: ⏭ for a surprise"
          : "Isai Flow – Tamil Radio",
        artwork: [{ src: getArtworkUrl(currentStation), sizes: "512x512" }],
      });
    } catch {
      // MediaMetadata unsupported
    }
  }, [currentStation, shuffle]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = currentStation
      ? isPlaying
        ? "playing"
        : "paused"
      : "none";
  }, [currentStation, isPlaying]);

  const handlePlaying = useCallback(() => {
    clearConnectTimer();
    clearStallTimer();
    liveRef.current = true;
    const station = currentStationRef.current;
    if (station) {
      liveLinkRef.current =
        attemptRef.current %
        Math.max(
          1,
          getStreamCandidates(station, window.location.protocol === "https:")
            .length,
        );
    }
    const reconnect = reconnectRef.current;
    if (reconnect && station) {
      trackEvent("stream_reconnect", {
        ...stationEventParams(station),
        wait_ms: Date.now() - reconnect.since,
        tries: reconnect.tries,
      });
    }
    clearReconnect();
    networkDownRef.current = false;
    connectionLostRef.current = false;
    if (randomRef.current && station) addToRecent(station);
    randomRef.current = null;
    ignorePauseRef.current = false;
    setIsBuffering(false);
    setIsPlaying(true);

    // Audio started: the attempt the listener made succeeded.
    const pending = pendingPlayRef.current;
    if (pending) {
      pendingPlayRef.current = null;
      trackEvent("station_play", {
        ...stationEventParams(pending.station),
        play_source: pending.source,
        wait_ms: Date.now() - pending.startedAt,
      });
    }

    if (station) forgetFailedStations([station.stationuuid]);

    // Count the play with Radio Browser once per station per visit.
    if (station && !reportedRef.current.has(station.stationuuid)) {
      reportedRef.current.add(station.stationuuid);
      void reportStationPlay(station.stationuuid);
    }
  }, [clearConnectTimer, clearReconnect, clearStallTimer, setIsPlaying]);

  const handlePause = useCallback(() => {
    // Switching streams fires "pause"; only a real pause (for example from
    // the lock screen or a phone call) should update the UI.
    if (ignorePauseRef.current) return;
    // A live stream whose connection closed "ends" (with a pause first);
    // handleEnded reconnects it.
    if (liveRef.current && audioRef.current?.ended) return;
    // A stall no longer matters once paused.
    clearStallTimer();
    networkCheckRef.current?.stop();
    stopKeepAlive();
    silentSinceRef.current = null;
    setIsPlaying(false);
    setIsBuffering(false);
  }, [clearStallTimer, setIsPlaying]);

  const handleAudioError = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || (!audio.getAttribute("src") && !hlsRef.current)) return;
    handleStreamFailure(
      sessionRef.current,
      `media error ${audio.error?.code ?? ""} ${audio.error?.message ?? ""}`.trim(),
    );
  }, [handleStreamFailure]);

  const handleEnded = useCallback(() => {
    handleStreamFailure(sessionRef.current, "stream ended");
  }, [handleStreamFailure]);

  const handleWaiting = useCallback(() => {
    setIsBuffering(true);
    // A reconnect has its own connect timeout.
    if (
      !liveRef.current ||
      reconnectRef.current ||
      silentSinceRef.current !== null
    ) {
      return;
    }
    silentSinceRef.current = Date.now();
    startKeepAlive();
    const session = sessionRef.current;
    if (
      networkDownRef.current ||
      (connectionLostRef.current && !hlsRef.current)
    ) {
      // The network dropped earlier and the downloaded audio has run out.
      handleStreamFailure(session, "network lost");
      return;
    }
    // A hiccup, or no internet? A failed check reconnects at once.
    networkCheckRef.current?.start();
    // hls.js retries a dropped connection itself, without losing its place.
    if (hlsRef.current && !connectionLostRef.current) return;
    stallTimerRef.current = window.setTimeout(() => {
      stallTimerRef.current = null;
      handleStreamFailure(session, "stalled");
    }, STALL_TIMEOUT_MS);
  }, [handleStreamFailure]);

  useEffect(
    () => () => {
      destroyHls();
      clearConnectTimer();
      stopCue();
      stopKeepAlive();
    },
    [destroyHls, clearConnectTimer],
  );

  const canSkip =
    Boolean(currentStation) &&
    (queueLength > 1 || (shuffle && shufflePoolSize > 1));

  // Cast (Chromecast) and AirPlay through the Remote Playback API. HLS
  // streams play through Media Source and can't be cast; the picker then
  // explains that itself.
  useEffect(() => {
    const audio = audioRef.current as
      | (HTMLAudioElement & { remote?: RemotePlayback })
      | null;
    const remote = audio?.remote;
    if (!remote || typeof remote.watchAvailability !== "function") return;
    let watchId: number | null = null;
    remote
      .watchAvailability((available) => setCastAvailable(available))
      .then((id) => {
        watchId = id;
      })
      .catch(() => {
        // Availability can't be watched here (desktop Chrome with
        // preload=none, for one); the picker still works on a tap.
        setCastAvailable(true);
      });
    return () => {
      if (watchId !== null) remote.cancelWatchAvailability(watchId).catch(() => {});
    };
  }, []);

  const openCastPicker = useCallback(() => {
    const audio = audioRef.current as
      | (HTMLAudioElement & {
          remote?: RemotePlayback;
          webkitShowPlaybackTargetPicker?: () => void;
        })
      | null;
    if (!audio) return;
    if (typeof audio.webkitShowPlaybackTargetPicker === "function") {
      audio.webkitShowPlaybackTargetPicker();
      return;
    }
    audio.remote?.prompt().catch((error: unknown) => {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "AbortError") return;
      notify({
        message: currentStationRef.current
          ? "This station can't be sent to a Cast or AirPlay device. Try another, or connect over Bluetooth."
          : "Play a station first, then cast it.",
      });
    });
  }, [notify]);

  const value: PlayerContextValue = useMemo(
    () => ({
      currentStation,
      isPlaying,
      isBuffering,
      isReconnecting,
      volume,
      recentStations,
      favoriteStations,
      errorMessage,
      queueLength,
      canSkip,
      shuffle,
      toggleShuffle,
      castAvailable,
      openCastPicker,
      playStation,
      cueStation,
      isCued,
      playRandom,
      surprise,
      setSurprisePool,
      setStartPool,
      togglePlay,
      playNext,
      playPrevious,
      setVolume,
      toggleFavorite,
      isFavorite,
      clearRecent,
      notify,
    }),
    [
      currentStation,
      isPlaying,
      isBuffering,
      isReconnecting,
      volume,
      recentStations,
      favoriteStations,
      errorMessage,
      queueLength,
      canSkip,
      shuffle,
      toggleShuffle,
      castAvailable,
      openCastPicker,
      playStation,
      cueStation,
      isCued,
      playRandom,
      surprise,
      setSurprisePool,
      setStartPool,
      togglePlay,
      playNext,
      playPrevious,
      setVolume,
      toggleFavorite,
      isFavorite,
      clearRecent,
      notify,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        className="hidden"
        preload="none"
        x-webkit-airplay="allow"
        onError={handleAudioError}
        onWaiting={handleWaiting}
        onEnded={handleEnded}
        onPlaying={handlePlaying}
        onPause={handlePause}
      />
      {errorMessage ? (
        <div
          role="alert"
          className="pointer-events-none fixed inset-x-4 bottom-28 z-[60] mx-auto max-w-sm rounded-xl border border-[var(--danger)]/40 bg-[#fdf0ee]/95 px-4 py-3 text-center text-sm text-[#8a2c1e] shadow-lg backdrop-blur-md sm:bottom-32"
        >
          {errorMessage}
        </div>
      ) : notice ? (
        <div
          key={notice.id}
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-28 z-[60] mx-auto flex max-w-sm items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/95 px-4 py-3 text-sm text-[var(--text)] shadow-lg backdrop-blur-md sm:bottom-32"
        >
          <span className="min-w-0 flex-1">{notice.message}</span>
          {notice.action ? (
            <button
              type="button"
              onClick={() => {
                notice.action?.onClick();
                setNotice(null);
              }}
              className="shrink-0 rounded-lg px-2 py-1 font-semibold text-[var(--accent-bright)] hover:bg-ink/5"
            >
              {notice.action.label}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="-mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-ink/5 hover:text-[var(--text)]"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ) : null}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return ctx;
}
