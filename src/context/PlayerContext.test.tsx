import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { useEffect } from "react";
import {
  PlayerProvider,
  refreshStoredStations,
  usePlayer,
} from "@/src/context/PlayerContext";
import { markStationFailed, readFailedIds } from "@/src/lib/failed-stations";
import { makeStation } from "@/src/test/stations";
import type { Station } from "@/src/lib/station";

// ---- Module mocks ---------------------------------------------------------

const mocks = vi.hoisted(() => ({
  reportStationPlay: vi.fn(() => Promise.resolve()),
  playCue: vi.fn<(volume: number) => Promise<void>>(() => Promise.resolve()),
  startKeepAlive: vi.fn(),
  stopKeepAlive: vi.fn(),
  stopCue: vi.fn(),
  checkStream: vi.fn<typeof import("@/src/lib/stream-check").checkStream>(),
  hlsInstances: [] as Array<{
    src: string | null;
    config?: Record<string, unknown>;
    handlers: Map<string, Array<(event: string, data: unknown) => void>>;
    emit: (event: string, data?: unknown) => void;
    startLoad: ReturnType<typeof vi.fn>;
    stopLoad: ReturnType<typeof vi.fn>;
    recoverMediaError: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  }>,
}));

vi.mock("@/src/lib/radio-browser-hosts", () => ({
  reportStationPlay: mocks.reportStationPlay,
}));

vi.mock("@/src/lib/stream-check", () => ({ checkStream: mocks.checkStream }));

vi.mock("@/src/lib/cue", () => ({
  playOutageCue: mocks.playCue,
  stopCue: mocks.stopCue,
  unlockCues: () => {},
}));

vi.mock("@/src/lib/keep-alive", () => ({
  startKeepAlive: mocks.startKeepAlive,
  stopKeepAlive: mocks.stopKeepAlive,
  unlockKeepAlive: () => {},
}));

vi.mock("hls.js", () => {
  class FakeHls {
    static Events = {
      ERROR: "hlsError",
      MANIFEST_PARSED: "hlsManifestParsed",
    };
    static ErrorTypes = {
      NETWORK_ERROR: "networkError",
      MEDIA_ERROR: "mediaError",
    };
    static isSupported() {
      return true;
    }
    src: string | null = null;
    handlers = new Map<string, Array<(event: string, data: unknown) => void>>();
    startLoad = vi.fn();
    stopLoad = vi.fn();
    recoverMediaError = vi.fn();
    destroy = vi.fn();
    constructor(public config?: Record<string, unknown>) {
      mocks.hlsInstances.push(this);
    }
    on(event: string, handler: (event: string, data: unknown) => void) {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    }
    once(event: string, handler: (event: string, data: unknown) => void) {
      const wrapped = (e: string, data: unknown) => {
        this.handlers.set(
          event,
          (this.handlers.get(event) ?? []).filter((h) => h !== wrapped),
        );
        handler(e, data);
      };
      this.on(event, wrapped);
    }
    emit(event: string, data: unknown = {}) {
      for (const handler of [...(this.handlers.get(event) ?? [])]) {
        handler(event, data);
      }
    }
    loadSource(src: string) {
      this.src = src;
    }
    attachMedia() {}
  }
  return { default: FakeHls };
});

// ---- Fake <audio> -----------------------------------------------------------

/**
 * What the next audio.play() call does: "start" resolves (the stream is
 * accepted but only counts as live once a "playing" event fires), an error
 * name rejects with that DOMException.
 */
type PlayOutcome = "start" | "NotSupportedError" | "NotAllowedError";

let playOutcomes: PlayOutcome[] = [];
let defaultOutcome: PlayOutcome = "start";
/** The src of each audio.play() call, in order. */
let playedSources: string[] = [];
let pauseCount = 0;

function installFakeAudio() {
  playOutcomes = [];
  defaultOutcome = "start";
  playedSources = [];
  pauseCount = 0;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    playedSources.push(this.getAttribute("src") ?? "(hls)");
    const outcome = playOutcomes.shift() ?? defaultOutcome;
    if (outcome === "start") return Promise.resolve();
    return Promise.reject(new DOMException("fake", outcome));
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {
    pauseCount += 1;
  });
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
}

// ---- Fake Media Session (lock screen) ---------------------------------------

const mediaHandlers = new Map<string, MediaSessionActionHandler | null>();
const fakeMediaSession = {
  metadata: null as unknown,
  playbackState: "none" as MediaSessionPlaybackState,
  setActionHandler(action: string, handler: MediaSessionActionHandler | null) {
    mediaHandlers.set(action, handler);
  },
};

class FakeMediaMetadata {
  constructor(public init: MediaMetadataInit) {}
}

// ---- Harness ---------------------------------------------------------------

let player: ReturnType<typeof usePlayer>;

/** Exposes the latest player value to the test after every commit. */
function Probe() {
  const value = usePlayer();
  useEffect(() => {
    player = value;
  });
  return null;
}

function setup() {
  render(
    <PlayerProvider>
      <Probe />
    </PlayerProvider>,
  );
  const audio = document.querySelector("audio");
  if (!audio) throw new Error("audio element missing");
  return { audio };
}

/** Advances fake time and lets promises and React updates settle. */
async function advance(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function fire(audio: HTMLAudioElement, type: string) {
  await act(async () => {
    audio.dispatchEvent(new Event(type));
  });
}

async function play(station: Station, queue?: Station[]) {
  act(() => player.playStation(station, queue));
  await advance();
}

function twoLinkStation(overrides: Partial<Station> = {}) {
  return makeStation({
    url_resolved: "https://a.example/live",
    url: "https://b.example/live",
    ...overrides,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  installFakeAudio();
  mocks.reportStationPlay.mockClear();
  mocks.playCue.mockClear();
  mocks.checkStream.mockReset().mockResolvedValue("none");
  mocks.startKeepAlive.mockClear();
  mocks.stopKeepAlive.mockClear();
  mocks.hlsInstances.length = 0;
  mediaHandlers.clear();
  fakeMediaSession.metadata = null;
  fakeMediaSession.playbackState = "none";
  Object.defineProperty(navigator, "mediaSession", {
    value: fakeMediaSession,
    configurable: true,
  });
  vi.stubGlobal("MediaMetadata", FakeMediaMetadata);
  // The reconnect's internet check reaches the site's server by default.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(null, { status: 200 }))),
  );
  // Failed attempts are logged on purpose; keep test output readable.
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// ---- Tests -----------------------------------------------------------------

describe("starting a station", () => {
  it("connects to the first link and goes live on the playing event", async () => {
    const { audio } = setup();
    const station = twoLinkStation();

    await play(station);

    expect(playedSources).toEqual(["https://a.example/live"]);
    expect(player.currentStation?.stationuuid).toBe(station.stationuuid);
    expect(player.isPlaying).toBe(true);
    expect(player.isBuffering).toBe(true);

    await fire(audio, "playing");

    expect(player.isBuffering).toBe(false);
    expect(player.isPlaying).toBe(true);
    expect(player.errorMessage).toBeNull();
  });

  it("saves the station to Recent, newest first, without duplicates", async () => {
    setup();
    const first = makeStation();
    const second = makeStation();

    await play(first);
    await play(second);
    await play(first);

    expect(player.recentStations.map((s) => s.stationuuid)).toEqual([
      first.stationuuid,
      second.stationuuid,
    ]);
  });

  it("reports a play to Radio Browser once per station per visit", async () => {
    const { audio } = setup();
    const station = makeStation();

    await play(station);
    await fire(audio, "playing");
    await fire(audio, "playing");

    expect(mocks.reportStationPlay).toHaveBeenCalledTimes(1);
    expect(mocks.reportStationPlay).toHaveBeenCalledWith(station.stationuuid);
  });

  it("asks for https when a station lists a plain-http link", async () => {
    setup();
    await play(
      makeStation({
        url_resolved: "http://a.example/live",
        url: "https://b.example/live",
      }),
    );
    expect(playedSources).toEqual(["https://a.example/live"]);
  });

  it("does not restart a station that is already playing", async () => {
    setup();
    const station = makeStation();
    await play(station);
    await play(station);
    expect(playedSources).toHaveLength(1);
  });
});

describe("stations that only stream over http", () => {
  const http = "http://only-http.example/live";
  const station = makeStation({ url_resolved: http, url: http });
  let open: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    open = vi.spyOn(window, "open").mockReturnValue(null);
  });
  afterEach(() => open.mockRestore());

  it("open in a new tab at once, and stop what plays here", async () => {
    setup();
    const other = makeStation();
    await play(other);
    await play(station);
    expect(open).toHaveBeenCalledExactlyOnceWith(
      http,
      "_blank",
      "noopener,noreferrer",
    );
    expect(playedSources).toEqual([other.url_resolved]);
    expect(player.isPlaying).toBe(false);
    expect(player.currentStation).toEqual(station);
    expect(player.errorMessage).toBeNull();
    expect(player.recentStations[0].stationuuid).toBe(station.stationuuid);
  });

  it("open from the player bar when cued by their page", async () => {
    setup();
    act(() => player.cueStation(station));
    act(() => player.togglePlay());
    act(() => player.togglePlay());
    expect(open).toHaveBeenCalledTimes(2);
    expect(player.isPlaying).toBe(false);
  });

  it("open on next and previous, which then go on from there", async () => {
    setup();
    const [a, b] = [makeStation(), makeStation()];
    await play(a, [a, station, b]);
    act(() => player.playNext());
    expect(open).toHaveBeenCalledTimes(1);
    expect(player.isPlaying).toBe(false);
    act(() => player.playNext());
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);
    expect(player.isPlaying).toBe(true);
    act(() => player.playPrevious());
    expect(open).toHaveBeenCalledTimes(2);
    act(() => player.playPrevious());
    expect(player.currentStation?.stationuuid).toBe(a.stationuuid);
  });

  it("are passed over by next on a lock screen, and by surprises", async () => {
    setup();
    const [a, b] = [makeStation(), makeStation()];
    await play(a, [a, station, b]);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => player.playNext());
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);
    hidden.mockRestore();

    defaultOutcome = "NotSupportedError";
    act(() => player.playRandom([station, a]));
    await advance(5_000);
    expect(open).not.toHaveBeenCalled();
  });

  it("play here once the catalogue has an https link for a saved one", async () => {
    setup();
    act(() => player.toggleFavorite(station));
    const secure = { ...station, url_resolved: "https://only-http.example/live" };
    act(() => refreshStoredStations([secure]));
    expect(player.favoriteStations[0].url_resolved).toBe(secure.url_resolved);
  });
});

describe("when a stream fails", () => {
  it("tries every link, waits, tries them all once more, then explains", async () => {
    setup();
    defaultOutcome = "NotSupportedError";

    await play(twoLinkStation());

    // Both links fail fast, then the player pauses before a second round.
    expect(playedSources).toEqual([
      "https://a.example/live",
      "https://b.example/live",
    ]);
    expect(player.errorMessage).toBeNull();

    await advance(1_499);
    expect(playedSources).toHaveLength(2);

    await advance(1);
    expect(playedSources).toEqual([
      "https://a.example/live",
      "https://b.example/live",
      "https://a.example/live",
      "https://b.example/live",
    ]);
    expect(player.isPlaying).toBe(false);
    expect(player.isBuffering).toBe(false);
    expect(player.errorMessage).toMatch(/isn’t responding/);
    expect(screen.getByRole("alert").textContent).toMatch(/isn’t responding/);
  });

  it("recovers when a link works on the second round", async () => {
    const { audio } = setup();
    playOutcomes = ["NotSupportedError", "NotSupportedError", "start"];

    await play(twoLinkStation());
    await advance(1_500);
    await fire(audio, "playing");

    expect(playedSources).toHaveLength(3);
    expect(player.isPlaying).toBe(true);
    expect(player.errorMessage).toBeNull();
  });

  it("treats a media error event like a failed link", async () => {
    const { audio } = setup();

    await play(twoLinkStation());
    await fire(audio, "error");

    expect(playedSources).toEqual([
      "https://a.example/live",
      "https://b.example/live",
    ]);
  });

  it("says a silent station is slow after 5 seconds, and plays it if it starts", async () => {
    const { audio } = setup();
    await play(makeStation());
    await advance(4_999);
    expect(screen.queryByRole("status")).toBeNull();

    await advance(1);
    expect(screen.getByRole("status").textContent).toMatch(/Still trying/);
    expect(player.errorMessage).toBeNull();
    expect(player.isBuffering).toBe(true);

    await advance(4_000);
    await fire(audio, "playing");
    expect(screen.queryByRole("status")).toBeNull();
    await advance(20_000);
    // The same connection all along, never started over.
    expect(playedSources).toHaveLength(1);
    expect(player.isPlaying).toBe(true);
    expect(player.errorMessage).toBeNull();
  });

  it("drops the slow message when the listener stops waiting", async () => {
    setup();
    await play(makeStation());
    await advance(5_000);
    expect(screen.queryByRole("status")).not.toBeNull();
    act(() => player.togglePlay());
    expect(screen.queryByRole("status")).toBeNull();
    await advance(20_000);
    expect(player.errorMessage).toBeNull();

    // Stopped before the message was due: it never comes.
    await play(makeStation());
    await advance(1_000);
    act(() => player.togglePlay());
    await advance(20_000);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("starts over once when the check gets audio but the player doesn't", async () => {
    const { audio } = setup();
    mocks.checkStream.mockResolvedValue("fast");
    const station = makeStation({ bitrate: 64 });
    await play(station);
    await advance(5_000);
    expect(mocks.checkStream).toHaveBeenCalledWith(
      station.url_resolved,
      64,
      expect.anything(),
    );
    expect(playedSources).toEqual([station.url_resolved, station.url_resolved]);

    // Only once, and still within the same 20 seconds.
    await advance(14_999);
    expect(mocks.checkStream).toHaveBeenCalledTimes(1);
    expect(playedSources).toHaveLength(2);
    expect(player.errorMessage).toBeNull();
    await fire(audio, "playing");
    await advance(20_000);
    expect(player.isPlaying).toBe(true);
    expect(player.errorMessage).toBeNull();
  });

  it("gives a slow station 40 seconds, on the same connection", async () => {
    setup();
    mocks.checkStream.mockResolvedValue("slow");
    await play(makeStation());
    await advance(5_000);
    expect(screen.getByRole("status").textContent).toMatch(/is slow to start. Still connecting/);
    await advance(34_999);
    expect(player.errorMessage).toBeNull();
    expect(playedSources).toHaveLength(1);
    await advance(1);
    expect(player.errorMessage).toMatch(/isn’t responding/);
    expect(mocks.checkStream).toHaveBeenCalledTimes(1);
  });

  it("doesn't check a slow station again when its next link is tried", async () => {
    const { audio } = setup();
    mocks.checkStream.mockResolvedValue("slow");
    await play(twoLinkStation());
    await advance(6_000);
    await fire(audio, "error");
    expect(playedSources).toHaveLength(2);
    await advance(20_000);
    expect(mocks.checkStream).toHaveBeenCalledTimes(1);
  });

  it("stops the check, and ignores its answer, once the station plays", async () => {
    const { audio } = setup();
    let answer: (result: "fast") => void = () => {};
    mocks.checkStream.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await play(makeStation());
    await advance(5_000);
    expect(screen.queryByRole("status")).toBeNull();
    await fire(audio, "playing");
    expect(mocks.checkStream.mock.calls[0][2].aborted).toBe(true);
    await act(async () => answer("fast"));
    expect(playedSources).toHaveLength(1);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("checks neither quick starts, surprises nor HLS streams", async () => {
    const { audio } = setup();
    await play(makeStation());
    await fire(audio, "playing");
    await advance(10_000);
    act(() => player.playRandom([makeStation(), makeStation()]));
    await advance(15_000);
    await play(makeStation({ hls: 1 }));
    await advance(5_000);
    expect(screen.getByRole("status").textContent).toMatch(/Still trying/);
    expect(mocks.checkStream).not.toHaveBeenCalled();
  });

  it("asks the listener to try again after 20 silent seconds, without retrying", async () => {
    const { audio } = setup();
    const [a, b] = [makeStation(), makeStation()];

    await play(a, [a, b]);
    await advance(19_999);
    expect(player.errorMessage).toBeNull();

    await advance(1);
    expect(player.errorMessage).toMatch(/isn’t responding. Please try again/);
    expect(player.isPlaying).toBe(false);
    await advance(3_000);
    expect(playedSources).toHaveLength(1);
    expect(player.currentStation?.stationuuid).toBe(a.stationuuid);

    // The player bar's play button is the retry, with a fresh 20 seconds.
    act(() => player.togglePlay());
    await advance(19_000);
    await fire(audio, "playing");
    await advance(30_000);
    expect(playedSources).toEqual([a.url_resolved, a.url_resolved]);
    expect(player.isPlaying).toBe(true);
    expect(player.errorMessage).toBeNull();
  });

  it("shares the 20 seconds between a station's links", async () => {
    setup();
    playOutcomes = ["NotSupportedError", "start"];
    await play(twoLinkStation());
    expect(playedSources).toHaveLength(2);
    await advance(19_999);
    expect(player.errorMessage).toBeNull();
    await advance(1);
    expect(playedSources).toHaveLength(2);
    expect(player.errorMessage).toMatch(/isn’t responding/);
  });

  it("clears the error once another station is chosen", async () => {
    setup();
    defaultOutcome = "NotSupportedError";
    await play(makeStation());
    await advance(1_500);
    expect(player.errorMessage).not.toBeNull();

    defaultOutcome = "start";
    await play(makeStation());
    expect(player.errorMessage).toBeNull();
  });

  it("waits for a tap, without an error, when autoplay is blocked", async () => {
    setup();
    playOutcomes = ["NotAllowedError"];

    await play(twoLinkStation());

    expect(playedSources).toHaveLength(1);
    expect(player.isPlaying).toBe(false);
    expect(player.isBuffering).toBe(false);
    expect(player.errorMessage).toBeNull();
  });
});

describe("pause and resume", () => {
  it("pauses, then reconnects so a live stream resumes at now", async () => {
    const { audio } = setup();
    await play(makeStation({ url_resolved: "https://live.example/x" }));
    await fire(audio, "playing");

    act(() => player.togglePlay());
    expect(player.isPlaying).toBe(false);
    expect(pauseCount).toBeGreaterThan(0);

    act(() => player.togglePlay());
    await advance();
    expect(player.isPlaying).toBe(true);
    expect(playedSources).toEqual([
      "https://live.example/x",
      "https://live.example/x",
    ]);
  });

  it("ignores pause events caused by switching streams", async () => {
    const { audio } = setup();
    await play(makeStation());

    await fire(audio, "pause");
    expect(player.isPlaying).toBe(true);
  });

  it("follows a real pause from outside the page, like a phone call", async () => {
    const { audio } = setup();
    await play(makeStation());
    await fire(audio, "playing");

    await fire(audio, "pause");
    expect(player.isPlaying).toBe(false);
  });

  it("toggles with the Space key, except while typing", async () => {
    const { audio } = setup();
    await play(makeStation());
    await fire(audio, "playing");

    fireEvent.keyDown(window, { code: "Space", key: " " });
    expect(player.isPlaying).toBe(false);

    const input = document.createElement("input");
    document.body.append(input);
    fireEvent.keyDown(input, { code: "Space", key: " " });
    expect(player.isPlaying).toBe(false);
    input.remove();
  });

  it("plays or pauses with Space even after a different button was clicked", async () => {
    const { audio } = setup();
    await play(makeStation());
    await fire(audio, "playing");

    const button = document.createElement("button");
    const onClick = vi.fn();
    button.addEventListener("click", onClick);
    document.body.append(button);
    button.focus();
    fireEvent.pointerDown(button);
    const event = new KeyboardEvent("keydown", {
      code: "Space",
      key: " ",
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      button.dispatchEvent(event);
    });
    expect(player.isPlaying).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).not.toBe(button);
    button.remove();
  });

  it("leaves Space to a button reached with the keyboard", async () => {
    const { audio } = setup();
    await play(makeStation());
    await fire(audio, "playing");

    const button = document.createElement("button");
    document.body.append(button);
    fireEvent.keyDown(window, { key: "Tab" });
    button.focus();
    fireEvent.keyDown(button, { code: "Space", key: " " });
    expect(player.isPlaying).toBe(true);
    button.remove();
  });
});

describe("keyboard shortcuts", () => {
  it("N and P move through the queue", async () => {
    setup();
    const [a, b, c] = [makeStation(), makeStation(), makeStation()];
    await play(a, [a, b, c]);

    fireEvent.keyDown(window, { key: "n" });
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);

    fireEvent.keyDown(window, { key: "p" });
    fireEvent.keyDown(window, { key: "P" });
    expect(player.currentStation?.stationuuid).toBe(c.stationuuid);
  });

  it("ignores shortcuts with modifier keys or while typing", async () => {
    setup();
    const [a, b] = [makeStation(), makeStation()];
    await play(a, [a, b]);

    fireEvent.keyDown(window, { key: "n", ctrlKey: true });
    fireEvent.keyDown(window, { key: "n", metaKey: true });
    const input = document.createElement("input");
    document.body.append(input);
    fireEvent.keyDown(input, { key: "n" });
    input.remove();
    expect(player.currentStation?.stationuuid).toBe(a.stationuuid);
  });

  it("Space plays a surprise when no station is loaded yet", async () => {
    setup();
    const pool = [makeStation(), makeStation()];
    act(() => player.setSurprisePool(pool));

    fireEvent.keyDown(window, { code: "Space", key: " " });
    await advance();
    expect(pool.map((s) => s.stationuuid)).toContain(
      player.currentStation?.stationuuid,
    );
  });

  it("Space plays one of the page's start stations first, moving on if it fails", async () => {
    setup();
    const picks = [1, 2, 3].map((n) => makeStation({ name: `Tamil Pick ${n}` }));
    act(() => {
      player.setSurprisePool([makeStation({ name: "Tamil Other" })]);
      player.setStartPool(picks);
    });
    playOutcomes = ["NotSupportedError"];
    fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    await advance();
    const urls = picks.map((item) => item.url_resolved);
    expect(urls).toContain(playedSources[0]);
    expect(urls).toContain(playedSources.at(-1));
    expect(playedSources.at(-1)).not.toBe(playedSources[0]);
    expect(player.isPlaying).toBe(true);
    // Next moves through the same stations, without shuffle.
    expect(player.shuffle).toBe(false);
    expect(player.queueLength).toBe(3);
  });

  it("S plays a surprise from the page's pool", async () => {
    setup();
    const pool = [makeStation(), makeStation()];
    act(() => player.setSurprisePool(pool));

    fireEvent.keyDown(window, { key: "s" });
    await advance();

    expect(pool.map((s) => s.stationuuid)).toContain(
      player.currentStation?.stationuuid,
    );
    expect(player.shuffle).toBe(true);
  });
});

describe("next and previous", () => {
  it("moves through the queue and wraps around", async () => {
    setup();
    const [a, b, c] = [makeStation(), makeStation(), makeStation()];
    await play(a, [a, b, c]);
    expect(player.queueLength).toBe(3);

    act(() => player.playNext());
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);

    act(() => player.playPrevious());
    act(() => player.playPrevious());
    expect(player.currentStation?.stationuuid).toBe(c.stationuuid);

    act(() => player.playNext());
    expect(player.currentStation?.stationuuid).toBe(a.stationuuid);
  });

  it("does nothing with a single station", async () => {
    setup();
    const only = makeStation();
    await play(only);
    act(() => player.playNext());
    expect(player.currentStation?.stationuuid).toBe(only.stationuuid);
    expect(playedSources).toHaveLength(1);
  });
});

describe("stations of religions other than Hinduism", () => {
  const christian = makeStation({ name: "Tamil Christian Radio" });
  const jesus = makeStation({ name: "Jesus FM", tags: "tamil" });
  const [a, b] = [makeStation(), makeStation()];

  it("are never a surprise, also when shuffle goes on", async () => {
    setup();
    act(() => player.playRandom([christian, a, jesus, b]));
    for (let turn = 0; turn < 8; turn += 1) {
      await advance();
      expect([a.stationuuid, b.stationuuid]).toContain(
        player.currentStation?.stationuuid,
      );
      act(() => player.playNext());
    }
  });

  it("play when clicked, and next passes over them", async () => {
    setup();
    await play(christian, [a, christian, jesus, b]);
    expect(player.currentStation?.stationuuid).toBe(christian.stationuuid);
    act(() => player.playNext());
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);
    act(() => player.playPrevious());
    expect(player.currentStation?.stationuuid).toBe(a.stationuuid);
  });

  it("can be stepped through in a list of nothing else", async () => {
    setup();
    await play(christian, [christian, jesus]);
    act(() => player.playNext());
    expect(player.currentStation?.stationuuid).toBe(jesus.stationuuid);
  });
});

describe("Surprise me", () => {
  it("is what play does until a station is loaded, then it plays and pauses", async () => {
    const { audio } = setup();
    const pool = [makeStation(), makeStation(), makeStation()];
    act(() => player.setSurprisePool(pool));
    act(() => player.togglePlay());
    await advance();
    await fire(audio, "playing");
    const picked = player.currentStation?.stationuuid;
    expect(pool.map((s) => s.stationuuid)).toContain(picked);

    act(() => player.togglePlay());
    expect(player.isPlaying).toBe(false);
    act(() => player.togglePlay());
    await advance();
    expect(player.isPlaying).toBe(true);
    expect(player.currentStation?.stationuuid).toBe(picked);
  });

  it("says so when the stations can't be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("x"))));
    setup();
    act(() => player.togglePlay());
    await advance();
    expect(screen.getByRole("status").textContent).toMatch(/internet/);
  });

  it("only ever picks definitely Tamil stations, on next as well", async () => {
    setup();
    const mixed = Array.from({ length: 10 }, () =>
      makeStation({ language: "hindi,malayalam,tamil", state: "Kerala" }),
    );
    const tamil = [makeStation(), makeStation()];
    const tamilIds = tamil.map((s) => s.stationuuid);

    act(() => player.playRandom([...mixed, ...tamil]));
    await advance();
    expect(tamilIds).toContain(player.currentStation?.stationuuid);
    for (let i = 0; i < 5; i += 1) {
      act(() => player.playNext());
      await advance();
      expect(tamilIds).toContain(player.currentStation?.stationuuid);
    }
  });

  it("prefers stations a secure page can play", async () => {
    setup();
    const httpOnly = makeStation({
      url: "http://x.example/live",
      url_resolved: "http://x.example/live",
    });
    const secure = makeStation();

    act(() => player.playRandom([httpOnly, secure]));
    await advance();

    expect(player.currentStation?.stationuuid).toBe(secure.stationuuid);
  });

  it("tries up to ten stations of the same selection, waiting 0.2 s less each time", async () => {
    setup();
    const pool = Array.from({ length: 14 }, () => makeStation());

    act(() => player.playRandom(pool));
    // 5 s, 4.8 s, 4.6 s … down to 3.2 s for the tenth.
    for (let tries = 1; tries < 10; tries += 1) {
      await advance(5_000 - (tries - 1) * 200 - 1);
      expect(playedSources).toHaveLength(tries);
      await advance(1);
      expect(playedSources).toHaveLength(tries + 1);
    }
    expect(player.isPlaying).toBe(true);

    await advance(3_199);
    expect(player.errorMessage).toBeNull();
    await advance(1);
    expect(playedSources).toHaveLength(10);
    expect(new Set(playedSources).size).toBe(10);
    const urls = pool.map((s) => s.url_resolved);
    expect(playedSources.every((src) => urls.includes(src))).toBe(true);
    expect(player.isPlaying).toBe(false);
    expect(player.errorMessage).toMatch(/Please try again/);
    // Slow is not the same as broken.
    expect(readFailedIds()).toBe("");
  });

  it("adds only the surprise that plays to Recent", async () => {
    const { audio } = setup();
    const heard = makeStation();
    await play(heard);
    await fire(audio, "playing");

    act(() => player.playRandom(Array.from({ length: 5 }, () => makeStation())));
    await advance(6_000);
    await fire(audio, "playing");
    expect(player.recentStations.map((s) => s.stationuuid)).toEqual([
      player.currentStation?.stationuuid,
      heard.stationuuid,
    ]);
  });

  it("moves on at once from a pick that refuses, and ends with a small selection", async () => {
    setup();
    defaultOutcome = "NotSupportedError";
    const pool = Array.from({ length: 4 }, () => makeStation());

    act(() => player.playRandom(pool));
    await advance();

    expect([...playedSources].sort()).toEqual(
      pool.map((s) => s.url_resolved).sort(),
    );
    expect(player.isPlaying).toBe(false);
    expect(player.errorMessage).not.toBeNull();
  });

  it("stops moving on once a pick starts playing", async () => {
    const { audio } = setup();
    const pool = [makeStation(), makeStation(), makeStation()];

    act(() => player.playRandom(pool));
    await advance();
    await fire(audio, "playing");
    const playing = player.currentStation?.stationuuid;

    await advance(60_000);
    expect(player.currentStation?.stationuuid).toBe(playing);
    expect(playedSources).toHaveLength(1);
  });
});

describe("stations that failed", () => {
  it("are remembered, without moving on from the one that was chosen", async () => {
    setup();
    defaultOutcome = "NotSupportedError";
    const [a, b] = [makeStation(), makeStation()];
    await play(a, [a, b]);
    await advance(5_000);
    expect(player.currentStation?.stationuuid).toBe(a.stationuuid);
    expect(player.errorMessage).not.toBeNull();
    expect(readFailedIds()).toBe(a.stationuuid);
  });

  it("are forgotten once they play", async () => {
    const { audio } = setup();
    const a = makeStation();
    markStationFailed(a.stationuuid);
    await play(a);
    await fire(audio, "playing");
    expect(readFailedIds()).toBe("");
  });

  it("are not blamed when three surprises in a row fail", async () => {
    setup();
    defaultOutcome = "NotSupportedError";
    act(() => player.playRandom([makeStation(), makeStation(), makeStation()]));
    await advance(5_000);
    expect(player.errorMessage).not.toBeNull();
    expect(readFailedIds()).toBe("");
  });
});

describe("shuffle", () => {
  it("Surprise me turns shuffle on, so next (also on the lock screen) gives another surprise", async () => {
    const { audio } = setup();
    const pool = Array.from({ length: 5 }, () => makeStation());

    act(() => player.playRandom(pool));
    await advance();
    await fire(audio, "playing");
    expect(player.shuffle).toBe(true);
    expect(player.canSkip).toBe(true);
    const first = player.currentStation;

    await act(async () =>
      mediaHandlers.get("nexttrack")?.({ action: "nexttrack" }),
    );
    await advance();
    const second = player.currentStation;
    expect(second?.stationuuid).not.toBe(first?.stationuuid);
    expect(pool.map((s) => s.stationuuid)).toContain(second?.stationuuid);
    expect(
      (fakeMediaSession.metadata as FakeMediaMetadata).init.album,
    ).toMatch(/Shuffle/);

    // Previous goes back to the station before the surprise.
    await act(async () =>
      mediaHandlers.get("previoustrack")?.({ action: "previoustrack" }),
    );
    expect(player.currentStation?.stationuuid).toBe(first?.stationuuid);
  });

  it("turning shuffle off restores normal next/previous", async () => {
    setup();
    const [a, b, c] = [makeStation(), makeStation(), makeStation()];
    act(() => player.playRandom([a, b, c]));
    await advance();
    act(() => player.toggleShuffle());
    expect(player.shuffle).toBe(false);

    await play(a, [a, b, c]);
    act(() => player.playNext());
    await advance();
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);
  });

  it("shuffles through the current list when switched on by hand", async () => {
    setup();
    const queue = Array.from({ length: 4 }, () => makeStation());
    await play(queue[0], queue);

    act(() => player.toggleShuffle());
    expect(player.shuffle).toBe(true);
    act(() => player.playNext());
    await advance();
    expect(player.currentStation?.stationuuid).not.toBe(queue[0].stationuuid);
    expect(queue.map((s) => s.stationuuid)).toContain(
      player.currentStation?.stationuuid,
    );
  });

  it("previous after Surprise me goes back to the station before it", async () => {
    setup();
    const chosen = makeStation();
    await play(chosen, [chosen, makeStation()]);
    act(() => player.playRandom([makeStation(), makeStation(), makeStation()]));
    await advance();
    expect(player.currentStation?.stationuuid).not.toBe(chosen.stationuuid);

    act(() => player.playPrevious());
    await advance();
    expect(player.currentStation?.stationuuid).toBe(chosen.stationuuid);
    expect(player.shuffle).toBe(true);
  });

  it("next after previous returns to the station that was playing", async () => {
    setup();
    const pool = Array.from({ length: 30 }, () => makeStation());
    act(() => player.playRandom(pool));
    await advance();
    const visited = [player.currentStation?.stationuuid];
    for (let i = 0; i < 3; i += 1) {
      act(() => player.playNext());
      await advance();
      visited.push(player.currentStation?.stationuuid);
    }
    for (const id of [visited[2], visited[1]]) {
      act(() => player.playPrevious());
      await advance();
      expect(player.currentStation?.stationuuid).toBe(id);
    }
    for (const id of [visited[2], visited[3]]) {
      act(() => player.playNext());
      await advance();
      expect(player.currentStation?.stationuuid).toBe(id);
    }
    // And back again.
    act(() => player.playPrevious());
    await advance();
    expect(player.currentStation?.stationuuid).toBe(visited[2]);
  });

  it("choosing a station ends shuffle only if Surprise me started it", async () => {
    setup();
    const [a, b, c] = [makeStation(), makeStation(), makeStation()];
    act(() => player.playRandom([a, b, c]));
    await advance();
    act(() => player.playNext());
    await advance();
    expect(player.shuffle).toBe(true);
    await play(a, [a, b, c]);
    expect(player.shuffle).toBe(false);
    act(() => player.playNext());
    await advance();
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);

    act(() => player.toggleShuffle());
    await play(c, [a, b, c]);
    expect(player.shuffle).toBe(true);
  });

  it("loads the whole catalogue when switched on from a single station", async () => {
    const catalogue = Array.from({ length: 3 }, () => makeStation());
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ stations: catalogue }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    setup();
    const only = makeStation();
    await play(only);
    expect(player.canSkip).toBe(false);

    act(() => player.toggleShuffle());
    await advance();
    expect(fetchMock).toHaveBeenCalledWith("/api/stations?limit=1000");
    expect(player.canSkip).toBe(true);

    act(() => player.playNext());
    await advance();
    expect(catalogue.map((s) => s.stationuuid)).toContain(
      player.currentStation?.stationuuid,
    );
  });
});

describe("HLS streams", () => {
  function hlsStation() {
    return makeStation({
      url_resolved: "https://hls.example/live.m3u8",
      url: "https://hls.example/backup.m3u8",
    });
  }

  async function startLiveHls() {
    const { audio } = setup();
    await startHls();
    const [hls] = mocks.hlsInstances;
    await act(async () => hls.emit("hlsManifestParsed"));
    await advance();
    await fire(audio, "playing");
    return { audio, hls };
  }

  it("fetches at once when the internet returns while audio still plays", async () => {
    const { hls } = await startLiveHls();
    await network("offline");
    await network("online");
    expect(hls.startLoad).toHaveBeenCalledTimes(1);
    expect(player.isReconnecting).toBe(false);
    expect(mocks.hlsInstances).toHaveLength(1);
  });

  it("reconnects without waiting for hls.js when the internet is down", async () => {
    const { audio } = await startLiveHls();
    noInternet();
    await fire(audio, "waiting");
    await advance();
    expect(player.isReconnecting).toBe(true);
  });

  async function startHls() {
    act(() => player.playStation(hlsStation()));
    await advance();
    await vi.dynamicImportSettled();
    await advance();
  }

  it("plays through hls.js once the playlist is parsed", async () => {
    setup();
    await startHls();

    const [hls] = mocks.hlsInstances;
    expect(hls.src).toBe("https://hls.example/live.m3u8");
    expect(playedSources).toHaveLength(0);

    await act(async () => hls.emit("hlsManifestParsed"));
    await advance();
    expect(playedSources).toHaveLength(1);
  });

  it("recovers once from a fatal network error, then moves to the next link", async () => {
    setup();
    await startHls();
    const [first] = mocks.hlsInstances;
    await act(async () => first.emit("hlsManifestParsed"));
    await advance();

    const fatal = { fatal: true, type: "networkError", details: "fragLoadError" };
    await act(async () => first.emit("hlsError", fatal));
    expect(first.startLoad).toHaveBeenCalledTimes(1);
    expect(mocks.hlsInstances).toHaveLength(1);

    await act(async () => first.emit("hlsError", fatal));
    await advance();
    await vi.dynamicImportSettled();
    await advance();

    expect(first.destroy).toHaveBeenCalled();
    expect(mocks.hlsInstances).toHaveLength(2);
    expect(mocks.hlsInstances[1].src).toBe("https://hls.example/backup.m3u8");
  });

  it("plays 20 s behind live and retries for longer, to ride out a drop", async () => {
    setup();
    await startHls();
    const [hls] = mocks.hlsInstances;
    expect(hls.config).toMatchObject({
      liveSyncDuration: 20,
      fragLoadPolicy: { default: { errorRetry: { maxNumRetry: 8 } } },
      playlistLoadPolicy: { default: { errorRetry: { maxNumRetry: 8 } } },
    });
  });

  it("leaves a mid-play stall to hls.js, then reconnects after a fatal error", async () => {
    const { audio } = setup();
    await startHls();
    const [first] = mocks.hlsInstances;
    await act(async () => first.emit("hlsManifestParsed"));
    await advance();
    await fire(audio, "playing");

    await fire(audio, "waiting");
    await advance(60_000);
    expect(mocks.hlsInstances).toHaveLength(1);
    expect(player.isReconnecting).toBe(false);

    const fatal = { fatal: true, type: "networkError", details: "fragLoadError" };
    await act(async () => first.emit("hlsError", fatal));
    await act(async () => first.emit("hlsError", fatal));
    expect(player.isReconnecting).toBe(true);
    await advance(1_000);
    await vi.dynamicImportSettled();
    await advance();
    // Back to the link that was playing, not the backup.
    expect(mocks.hlsInstances).toHaveLength(2);
    expect(mocks.hlsInstances[1].src).toBe("https://hls.example/live.m3u8");
  });

  it("ignores non-fatal hls.js errors", async () => {
    setup();
    await startHls();
    const [hls] = mocks.hlsInstances;
    await act(async () =>
      hls.emit("hlsError", { fatal: false, type: "networkError" }),
    );
    expect(mocks.hlsInstances).toHaveLength(1);
    expect(hls.destroy).not.toHaveBeenCalled();
  });
});

/** The site's server stops answering; `internet.up = true` brings it back. */
function noInternet() {
  const internet = { up: false };
  const fetchMock = vi.fn(() =>
    internet.up
      ? Promise.resolve(new Response(null, { status: 200 }))
      : Promise.reject(new TypeError("Failed to fetch")),
  );
  vi.stubGlobal("fetch", fetchMock);
  return Object.assign(internet, { fetchMock });
}

async function network(type: "online" | "offline") {
  await act(async () => {
    window.dispatchEvent(new Event(type));
  });
  await advance();
}

describe("when the connection drops mid-play", () => {
  async function playLive(station = twoLinkStation()) {
    const { audio } = setup();
    await play(station);
    await fire(audio, "playing");
    playedSources = [];
    return { audio, station };
  }

  it("reconnects to the same link instead of moving on or showing an error", async () => {
    const { audio } = await playLive();

    await fire(audio, "error");
    expect(player.isReconnecting).toBe(true);
    expect(player.isPlaying).toBe(true);
    expect(player.isBuffering).toBe(true);
    expect(player.errorMessage).toBeNull();

    await advance(1_000);
    expect(playedSources).toEqual(["https://a.example/live"]);

    await fire(audio, "playing");
    expect(player.isReconnecting).toBe(false);
    expect(player.isBuffering).toBe(false);
  });

  it("keeps trying, never more than 3 seconds apart", async () => {
    const { audio } = await playLive();
    defaultOutcome = "NotSupportedError";

    await fire(audio, "error");
    await advance(500);
    expect(playedSources).toHaveLength(1);
    await advance(1_000);
    expect(playedSources).toHaveLength(2);
    await advance(2_000);
    expect(playedSources).toHaveLength(3);
    await advance(2_999);
    expect(playedSources).toHaveLength(3);
    await advance(1);
    expect(playedSources).toHaveLength(4);
    await advance(3_000);
    expect(playedSources).toHaveLength(5);
    expect(new Set(playedSources)).toEqual(new Set(["https://a.example/live"]));
    expect(player.errorMessage).toBeNull();
  });

  it("abandons a try that hangs, as one does with no internet", async () => {
    const { audio } = await playLive();

    await fire(audio, "error");
    await advance(500);
    expect(playedSources).toHaveLength(1);
    // The try never plays, and a stall during it doesn't restart the clock.
    await fire(audio, "waiting");
    await advance(6_000);
    await advance(1_000);
    expect(playedSources).toHaveLength(2);
  });

  it("gives every third try longer, for a station that is slow to start", async () => {
    const { audio } = await playLive();

    await fire(audio, "error");
    await advance(500); // try 1
    await advance(6_000 + 1_000); // try 2
    await advance(6_000 + 2_000); // try 3: the slow one
    expect(playedSources).toHaveLength(3);
    await advance(14_000);
    expect(playedSources).toHaveLength(3);
    await fire(audio, "playing");
    expect(player.isReconnecting).toBe(false);
  });

  it("retries at once, with short pauses again, when the network changes", async () => {
    const { audio } = await playLive();
    defaultOutcome = "NotSupportedError";

    await fire(audio, "error");
    await advance(500 + 1_000 + 2_000 + 3_000);
    expect(playedSources).toHaveLength(4);

    // A try is under way on the old network; the new one replaces it.
    await advance(3_000);
    expect(playedSources).toHaveLength(5);
    defaultOutcome = "start";
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await advance();
    expect(playedSources).toHaveLength(6);

    // If that fails too, the next try comes after 0.5 s, not 3 s.
    await fire(audio, "error");
    await advance(500);
    expect(playedSources).toHaveLength(7);
  });

  it("retries at once when the site's server answers again after failing", async () => {
    const { audio } = await playLive();
    let internet = false;
    const fetchMock = vi.fn(() =>
      internet
        ? Promise.resolve(new Response(null, { status: 200 }))
        : Promise.reject(new TypeError("Failed to fetch")),
    );
    vi.stubGlobal("fetch", fetchMock);

    await fire(audio, "error");
    await advance(500);
    expect(playedSources).toHaveLength(1); // this try hangs
    await advance(2_000);
    expect(fetchMock).toHaveBeenCalled();
    expect(fetchMock.mock.calls[0]).toEqual([
      expect.stringMatching(/^\/favicon\.svg\?online=\d+$/),
      expect.objectContaining({ method: "HEAD", cache: "no-store" }),
    ]);

    internet = true;
    await advance(2_000);
    // Replaced the hung try without waiting for its 6-second timeout.
    expect(playedSources).toHaveLength(2);

    await fire(audio, "playing");
    const calls = fetchMock.mock.calls.length;
    await advance(10_000);
    expect(fetchMock.mock.calls.length).toBe(calls); // checks stop
  });

  it("reconnects a stream that stalls for 6 seconds", async () => {
    const { audio } = await playLive();

    await fire(audio, "waiting");
    await advance(5_999);
    expect(player.isReconnecting).toBe(false);
    await advance(1);
    expect(player.isReconnecting).toBe(true);
  });

  it("does not reconnect a stall that recovers by itself", async () => {
    const { audio } = await playLive();

    await fire(audio, "waiting");
    await advance(5_000);
    await fire(audio, "playing");
    await advance(10_000);
    expect(player.isReconnecting).toBe(false);
    expect(playedSources).toHaveLength(0);
  });

  it("reconnects a stream that ended, without showing it as paused", async () => {
    const { audio } = await playLive();
    Object.defineProperty(audio, "ended", { value: true, configurable: true });

    await fire(audio, "pause");
    await fire(audio, "ended");
    expect(player.isPlaying).toBe(true);
    expect(player.isReconnecting).toBe(true);
  });

  it("waits while offline and reconnects as soon as the network is back", async () => {
    const { audio } = await playLive();
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    noInternet();

    await fire(audio, "error");
    await advance(30_000);
    expect(playedSources).toHaveLength(0);

    onLine.mockReturnValue(true);
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await advance();
    expect(playedSources).toEqual(["https://a.example/live"]);
    onLine.mockRestore();
  });

  it("gives up after five minutes and says so", async () => {
    const { audio } = await playLive();
    defaultOutcome = "NotSupportedError";

    await fire(audio, "error");
    await advance(5 * 60_000);

    expect(player.isReconnecting).toBe(false);
    expect(player.isPlaying).toBe(false);
    expect(player.errorMessage).toMatch(/Lost the connection/);
    const tries = playedSources.length;
    await advance(60_000);
    expect(playedSources).toHaveLength(tries);
  });

  it("stops reconnecting when the listener pauses", async () => {
    const { audio } = await playLive();

    await fire(audio, "error");
    act(() => player.togglePlay());
    await advance(10_000);

    expect(player.isReconnecting).toBe(false);
    expect(player.isPlaying).toBe(false);
    expect(playedSources).toHaveLength(0);
  });

  it("checks for internet every half second for as long as it is down", async () => {
    const { audio } = await playLive();
    const internet = noInternet();
    await fire(audio, "error");
    await advance(60_000);
    const before = internet.fetchMock.mock.calls.length;
    await advance(10_000);
    expect(internet.fetchMock.mock.calls.length - before).toBe(20);

    internet.up = true;
    playedSources = [];
    await advance(500);
    expect(playedSources).toHaveLength(1);
    // Answered once: only the station is retried from now on.
    const calls = internet.fetchMock.mock.calls.length;
    await advance(3_000);
    expect(internet.fetchMock.mock.calls.length).toBe(calls);
  });

  it("starts reconnecting the moment the audio stops when offline", async () => {
    const { audio } = await playLive();
    noInternet();
    await network("offline");
    expect(player.isReconnecting).toBe(false); // downloaded audio plays on

    await fire(audio, "waiting");
    expect(player.isReconnecting).toBe(true);
  });

  it("reconnects at once if the internet returned before the audio ran out", async () => {
    const { audio } = await playLive();
    await network("offline");
    await network("online");
    expect(playedSources).toHaveLength(0);

    await fire(audio, "waiting");
    await advance();
    expect(playedSources).toEqual(["https://a.example/live"]);
    await fire(audio, "playing");
    expect(mocks.playCue).not.toHaveBeenCalled();
  });

  it("does not interrupt a try made after the internet came back", async () => {
    const { audio } = await playLive();
    const internet = noInternet();
    await network("offline");
    await fire(audio, "waiting");
    await advance(3_000);
    playedSources = [];

    internet.up = true;
    await network("online");
    await network("online");
    await advance(5_000);
    expect(playedSources).toHaveLength(1);
  });

  it("reconnects when the site answers even if the browser says offline", async () => {
    const { audio } = await playLive();
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await fire(audio, "error");
    await advance(500);
    expect(playedSources).toEqual(["https://a.example/live"]);
    onLine.mockRestore();
  });

  it("waits out an outage of up to 30 minutes", async () => {
    const { audio } = await playLive();
    const internet = noInternet();
    await fire(audio, "error");
    await advance(29 * 60_000);
    expect(player.isReconnecting).toBe(true);

    playedSources = [];
    internet.up = true;
    await advance(500);
    expect(playedSources).toHaveLength(1);
  });

  it("gives up after 30 minutes without internet", async () => {
    const { audio } = await playLive();
    noInternet();
    await fire(audio, "error");
    await advance(30 * 60_000 + 2_000);
    expect(player.isPlaying).toBe(false);
    expect(player.errorMessage).toMatch(/Lost the connection/);
  });

  it("retries as soon as the app is opened again", async () => {
    const { audio } = await playLive();
    await fire(audio, "error");
    await advance(500 + 2_500); // a try has been hanging
    expect(playedSources).toHaveLength(1);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await advance();
    expect(playedSources).toHaveLength(2);
  });

  it("ignores new speed estimates but follows a move to another network", async () => {
    const connection = Object.assign(new EventTarget(), { type: "wifi" });
    Object.defineProperty(navigator, "connection", {
      value: connection,
      configurable: true,
    });
    const { audio } = await playLive();
    await fire(audio, "error");
    await advance(500 + 2_500);
    expect(playedSources).toHaveLength(1);

    await act(async () => connection.dispatchEvent(new Event("change")));
    await advance();
    expect(playedSources).toHaveLength(1);

    connection.type = "cellular";
    await act(async () => connection.dispatchEvent(new Event("change")));
    await advance();
    expect(playedSources).toHaveLength(2);
    Reflect.deleteProperty(navigator, "connection");
  });

  it("still treats a failure before any audio as a broken link", async () => {
    const { audio } = setup();
    await play(twoLinkStation());

    await fire(audio, "error");
    await advance();
    expect(player.isReconnecting).toBe(false);
    expect(playedSources).toEqual([
      "https://a.example/live",
      "https://b.example/live",
    ]);
  });
});

describe("staying alive in the background during an outage", () => {
  /** Whether the inaudible loop is on, going by the last call. */
  const keptAlive = () =>
    (mocks.startKeepAlive.mock.invocationCallOrder.at(-1) ?? 0) >
    (mocks.stopKeepAlive.mock.invocationCallOrder.at(-1) ?? 0);

  async function playLive() {
    const { audio } = setup();
    await play(twoLinkStation());
    await fire(audio, "playing");
    return audio;
  }

  it("lasts from the drop until the station plays again", async () => {
    const audio = await playLive();
    expect(keptAlive()).toBe(false);
    const internet = noInternet();
    await network("offline");
    expect(keptAlive()).toBe(true); // before the audio runs out
    await fire(audio, "waiting");
    await advance(10 * 60_000);
    expect(keptAlive()).toBe(true);

    internet.up = true;
    await network("online");
    expect(keptAlive()).toBe(true); // still connecting
    await fire(audio, "playing");
    expect(keptAlive()).toBe(false);
  });

  it("ends when the listener pauses, or when the player gives up", async () => {
    const audio = await playLive();
    noInternet();
    await fire(audio, "error");
    act(() => player.togglePlay());
    expect(keptAlive()).toBe(false);

    act(() => player.togglePlay());
    await fire(audio, "playing");
    await fire(audio, "error");
    expect(keptAlive()).toBe(true);
    await advance(30 * 60_000 + 2_000);
    expect(keptAlive()).toBe(false);
  });

  it("is not used while paused", async () => {
    await playLive();
    act(() => player.togglePlay());
    await network("offline");
    expect(keptAlive()).toBe(false);
  });
});

describe("outage tone", () => {
  const cues = () => mocks.playCue.mock.calls.length;

  async function playLive() {
    const { audio } = setup();
    await play(twoLinkStation());
    await fire(audio, "playing");
    return audio;
  }

  it("plays one tone when the radio goes quiet, and none when it returns", async () => {
    const audio = await playLive();
    const internet = noInternet();
    await network("offline");
    expect(cues()).toBe(0); // still audible

    await fire(audio, "waiting");
    expect(cues()).toBe(1);
    await advance(20_000);
    expect(cues()).toBe(1);

    internet.up = true;
    await network("online");
    expect(cues()).toBe(1); // not until audio is really back

    await fire(audio, "playing");
    expect(cues()).toBe(1);
    expect(audio.volume).toBeCloseTo(0.8);
  });

  it("notices Wi-Fi that is connected but has no internet", async () => {
    const audio = await playLive();
    // Checks hang, as they do on such a network, until they are aborted.
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(new DOMException("fake", "AbortError")),
            );
          }),
      ),
    );
    await fire(audio, "waiting");
    await advance(1_900);
    expect(cues()).toBe(0);
    await advance(200);
    expect(cues()).toBe(1);
    expect(player.isReconnecting).toBe(true);
  });

  it("stays silent when only the station's own server fails", async () => {
    const audio = await playLive();
    await fire(audio, "error");
    await advance(1_000);
    await fire(audio, "playing");
    await fire(audio, "waiting");
    await advance(7_000);
    await fire(audio, "playing");
    expect(cues()).toBe(0);
    expect(audio.volume).toBeCloseTo(0.8);
  });

  it("stays silent on play, pause and changing station", async () => {
    const audio = await playLive();
    act(() => player.togglePlay());
    await advance();
    act(() => player.togglePlay());
    await fire(audio, "playing");
    await play(makeStation());
    await fire(audio, "playing");
    expect(cues()).toBe(0);
  });

  it("stays silent when a station is started without internet", async () => {
    const { audio } = setup();
    noInternet();
    await network("offline");
    await play(twoLinkStation());
    await fire(audio, "error");
    await advance(30_000);
    expect(cues()).toBe(0);
  });

  it("stays silent when the internet drops while paused", async () => {
    await playLive();
    act(() => player.togglePlay());
    noInternet();
    await network("offline");
    await advance(10_000);
    expect(cues()).toBe(0);
  });

  it("is not repeated when the listener pauses or changes station", async () => {
    const audio = await playLive();
    const internet = noInternet();
    await network("offline");
    await fire(audio, "waiting");
    expect(cues()).toBe(1);

    act(() => player.togglePlay());
    internet.up = true;
    await network("online");
    await play(makeStation());
    await fire(audio, "playing");
    expect(cues()).toBe(1);
    expect(audio.volume).toBeCloseTo(0.8);
  });
});

describe("lock screen and headphone controls", () => {
  it("shows the station and reflects play/pause", async () => {
    const { audio } = setup();
    await play(makeStation({ name: "suryan-fm-93-5", state: "Chennai" }));
    await fire(audio, "playing");

    const metadata = fakeMediaSession.metadata as FakeMediaMetadata;
    expect(metadata.init.title).toBe("Suryan FM 93.5");
    expect(metadata.init.artist).toBe("Live · Chennai");
    expect(fakeMediaSession.playbackState).toBe("playing");

    await act(async () => mediaHandlers.get("pause")?.({ action: "pause" }));
    expect(player.isPlaying).toBe(false);
    expect(fakeMediaSession.playbackState).toBe("paused");

    await act(async () => mediaHandlers.get("play")?.({ action: "play" }));
    expect(player.isPlaying).toBe(true);
  });

  it("skips stations from the lock screen", async () => {
    setup();
    const [a, b] = [makeStation(), makeStation()];
    await play(a, [a, b]);

    await act(async () =>
      mediaHandlers.get("nexttrack")?.({ action: "nexttrack" }),
    );
    expect(player.currentStation?.stationuuid).toBe(b.stationuuid);

    await act(async () =>
      mediaHandlers.get("previoustrack")?.({ action: "previoustrack" }),
    );
    expect(player.currentStation?.stationuuid).toBe(a.stationuuid);
  });
});

describe("volume", () => {
  it("is full on a phone, whose volume keys do the rest", () => {
    localStorage.setItem("isai-flow-volume", "0");
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { audio } = setup();
    expect(audio.volume).toBe(1);
    expect(localStorage.getItem("isai-flow-volume")).toBe("0");
  });

  it("applies, clamps and remembers the volume", async () => {
    const { audio } = setup();

    act(() => player.setVolume(0.3));
    expect(audio.volume).toBeCloseTo(0.3);
    expect(localStorage.getItem("isai-flow-volume")).toBe("0.3");

    act(() => player.setVolume(5));
    expect(player.volume).toBe(1);
  });
});

describe("favorites and history", () => {
  it("adds a favorite, and Undo restores one that was removed", async () => {
    setup();
    const [a, b] = [makeStation(), makeStation()];

    act(() => player.toggleFavorite(a));
    act(() => player.toggleFavorite(b));
    expect(player.favoriteStations.map((s) => s.stationuuid)).toEqual([
      b.stationuuid,
      a.stationuuid,
    ]);
    expect(screen.getByRole("status").textContent).toMatch(/Added/);

    act(() => player.toggleFavorite(a));
    expect(player.isFavorite(a.stationuuid)).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(player.favoriteStations.map((s) => s.stationuuid)).toEqual([
      b.stationuuid,
      a.stationuuid,
    ]);
  });

  it("never drops a favorite silently when the list is full", async () => {
    const full = Array.from({ length: 100 }, () => makeStation());
    localStorage.setItem("isai-flow-favorites", JSON.stringify(full));
    setup();

    act(() => player.toggleFavorite(makeStation()));

    expect(player.favoriteStations).toHaveLength(100);
    expect(player.favoriteStations[99].stationuuid).toBe(
      full[99].stationuuid,
    );
    expect(screen.getByRole("status").textContent).toMatch(/up to 100/);
  });

  it("clears history, and Undo brings it back", async () => {
    setup();
    await play(makeStation());
    await play(makeStation());

    act(() => player.clearRecent());
    expect(player.recentStations).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(player.recentStations).toHaveLength(2);
  });

  it("hides notices after a few seconds", async () => {
    setup();
    act(() => player.toggleFavorite(makeStation()));
    expect(screen.queryByRole("status")).not.toBeNull();

    await advance(5_000);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("ignores corrupt saved data instead of crashing", () => {
    localStorage.setItem("isai-flow-favorites", "{not json");
    localStorage.setItem("isai-flow-recent", JSON.stringify([{ bad: true }]));
    setup();
    expect(player.favoriteStations).toEqual([]);
    expect(player.recentStations).toEqual([]);
  });
});

describe("play analytics", () => {
  let gtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>;
  beforeEach(() => {
    gtag = vi.fn<(...args: unknown[]) => void>();
    window.gtag = gtag;
  });
  afterEach(() => {
    delete window.gtag;
  });

  function events(name: string) {
    return gtag.mock.calls
      .filter((call) => call[0] === "event" && call[1] === name)
      .map((call) => call[2] as Record<string, string | number>);
  }

  it("sends an attempt on tap, then a play once audio starts", async () => {
    const { audio } = setup();
    const station = makeStation();

    await play(station);
    expect(events("station_play_attempt")).toEqual([
      expect.objectContaining({ station_id: station.stationuuid, play_source: "direct" }),
    ]);
    expect(events("station_play")).toHaveLength(0);

    await advance(2_000);
    await fire(audio, "playing");
    expect(events("station_play")).toEqual([
      expect.objectContaining({ play_source: "direct", wait_ms: 2_000 }),
    ]);
    // Rebuffering later is not another play.
    await fire(audio, "playing");
    expect(events("station_play")).toHaveLength(1);
    expect(events("station_play_error")).toHaveLength(0);
  });

  it("reports why a play failed", async () => {
    setup();
    defaultOutcome = "NotSupportedError";

    await play(twoLinkStation());
    await advance(1_500);

    expect(events("station_play_error")).toEqual([
      expect.objectContaining({
        reason: "unreachable",
        detail: "NotSupportedError: fake",
        wait_ms: 1_500,
      }),
    ]);
  });

  it("reports silent stations", async () => {
    setup();
    await play(makeStation({ url_resolved: "https://silent.example/live", url: "" }));
    await advance(20_000);
    expect(events("station_play_error").at(-1)).toMatchObject({
      reason: "timeout",
    });
  });

  it("reports blocked autoplay and asks for another tap", async () => {
    setup();
    playOutcomes = ["NotAllowedError"];

    await play(twoLinkStation());

    expect(events("station_play_error")).toEqual([
      expect.objectContaining({ reason: "autoplay_blocked" }),
    ]);
    expect(screen.getByRole("status").textContent).toMatch(/press play again/);
  });

  it("reports a listener giving up while connecting", async () => {
    setup();
    await play(makeStation());
    act(() => player.togglePlay());
    expect(events("station_play_error")).toEqual([
      expect.objectContaining({ reason: "abandoned" }),
    ]);

    await play(makeStation());
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(events("station_play_error").at(-1)).toMatchObject({
      reason: "left_page",
      transport_type: "beacon",
    });
  });
});

describe("cueing a station page", () => {
  it("shows the station in the bar without playing, and the bar's play starts it", async () => {
    window.gtag = vi.fn();
    setup();
    const station = makeStation();

    act(() => player.cueStation(station));
    expect(player.currentStation?.stationuuid).toBe(station.stationuuid);
    expect(player.isCued).toBe(true);
    expect(player.isPlaying).toBe(false);
    expect(playedSources).toHaveLength(0);
    expect(player.recentStations).toHaveLength(0);

    act(() => player.togglePlay());
    await advance();
    expect(playedSources).toHaveLength(1);
    expect(player.isCued).toBe(false);
    expect(player.recentStations).toHaveLength(1);
    expect(window.gtag).toHaveBeenCalledWith(
      "event",
      "station_play_attempt",
      expect.objectContaining({ play_source: "player_bar" }),
    );
    delete window.gtag;
  });

  it("never replaces a station that was started", async () => {
    setup();
    const playing = makeStation();
    await play(playing);
    act(() => player.cueStation(makeStation()));
    expect(player.currentStation?.stationuuid).toBe(playing.stationuuid);
  });
});
