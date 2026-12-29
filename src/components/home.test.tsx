import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RightNow } from "@/src/components/RightNow";
import { StationDirectory } from "@/src/components/StationDirectory";
import { FAILED_FOR_MS, markStationFailed } from "@/src/lib/failed-stations";
import { makeStation } from "@/src/test/stations";
import type { Station } from "@/src/lib/station";

const player = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));
vi.mock("@/src/context/PlayerContext", () => ({
  usePlayer: () => player.current,
}));

const playStation = vi.fn();
const togglePlay = vi.fn();
const toggleFavorite = vi.fn();
const setStartPool = vi.fn();

function setPlayer(currentStation: Station | null, isPlaying = false, isCued = false) {
  player.current = {
    playStation,
    togglePlay,
    toggleFavorite,
    setStartPool,
    currentStation,
    isPlaying,
    isCued,
    isFavorite: () => false,
  };
}

const vijay = makeStation({ name: "Vijay FM" });
const bakthi = makeStation({ name: "Tamil Bakthi" });
const retro = makeStation({ name: "80s Tamil Hits" });
const stations = [vijay, bakthi, retro];

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  setPlayer(null);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("StationDirectory", () => {
  it("plays a station, with next/previous following the list on screen", () => {
    render(<StationDirectory stations={stations} />);
    fireEvent.click(screen.getByRole("button", { name: "Play Tamil Bakthi" }));
    expect(playStation).toHaveBeenCalledWith(bakthi, [retro, bakthi, vijay]);
  });

  it("keeps next/previous to the station's genre, whatever is on screen", () => {
    const other = makeStation({ name: "Amman Bakthi" });
    render(
      <StationDirectory stations={[bakthi, vijay]} catalogue={[...stations, other]} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Play Tamil Bakthi" }));
    expect(playStation).toHaveBeenCalledWith(bakthi, [other, bakthi]);
  });

  it("pauses the station that is playing", () => {
    setPlayer(bakthi, true);
    render(<StationDirectory stations={stations} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause Tamil Bakthi" }));
    expect(togglePlay).toHaveBeenCalledOnce();
    expect(playStation).not.toHaveBeenCalled();
  });

  it("starts a station that is only cued in the player bar", () => {
    setPlayer(bakthi, false, true);
    render(<StationDirectory stations={stations} />);
    fireEvent.click(screen.getByRole("button", { name: "Play Tamil Bakthi" }));
    expect(playStation).toHaveBeenCalledOnce();
  });

  it("links to station pages and saves favorites", () => {
    render(<StationDirectory stations={stations} />);
    const link = screen.getByRole("link", { name: "Vijay FM station page" });
    expect(link.getAttribute("href")).toContain(vijay.stationuuid);
    fireEvent.click(
      screen.getByRole("button", { name: "Add Vijay FM to favorites" }),
    );
    expect(toggleFavorite).toHaveBeenCalledWith(vijay);
  });

  it("says so when nothing matches", () => {
    render(<StationDirectory stations={[]} />);
    expect(screen.getByText(/No stations match/)).toBeTruthy();
  });
});

describe("RightNow", () => {
  const firstPick = () =>
    screen.getAllByRole("listitem")[0].textContent;

  it("follows the listener's clock until they choose a time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 1, 5, 5, 0));
    render(<RightNow stations={stations} />);
    expect(screen.getByText(/Bakthi and Carnatic/)).toBeTruthy();
    expect(firstPick()).toContain("Tamil Bakthi");

    fireEvent.click(screen.getByRole("button", { name: "Night" }));
    expect(screen.getByText(/Old melodies/)).toBeTruthy();
    expect(firstPick()).toContain("80s Tamil Hits");
  });

  it("plays a pick with the picks as its queue", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 1, 5, 5, 0));
    render(<RightNow stations={stations} />);
    fireEvent.click(screen.getByRole("button", { name: "Play Vijay FM" }));
    expect(playStation).toHaveBeenCalledWith(
      vijay,
      [bakthi, vijay, retro],
      "right_now",
    );
  });

  it("gives the player bar's play button the picks on screen", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 1, 5, 5, 0));
    const { unmount } = render(<RightNow stations={stations} />);
    expect(setStartPool).toHaveBeenLastCalledWith([bakthi, vijay, retro]);
    fireEvent.click(screen.getByRole("button", { name: "Night" }));
    expect(setStartPool.mock.lastCall![0][0]).toBe(retro);
    unmount();
    expect(setStartPool).toHaveBeenLastCalledWith(null);
  });

  it("moves the sun with the clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 1, 5, 16, 0));
    const { container } = render(<RightNow stations={stations} />);
    const sun = () => {
      const place = container
        .querySelector("[data-sky-light]")!
        .getAttribute("transform")!;
      return place.match(/[\d.]+/g)!.map(Number);
    };
    for (let hour = 17; hour < 20; hour += 1) {
      const [x, y] = sun();
      act(() => vi.advanceTimersByTime(60 * 60_000));
      expect(sun()[0]).toBeGreaterThan(x);
      expect(sun()[1]).toBeGreaterThan(y);
    }
  });

  it("stops suggesting a station that fails, for half an hour", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 1, 5, 5, 0));
    render(<RightNow stations={stations} />);
    act(() => markStationFailed(bakthi.stationuuid));
    expect(screen.queryByText("Tamil Bakthi")).toBeNull();
    act(() => vi.advanceTimersByTime(FAILED_FOR_MS + 60_000));
    expect(screen.getByText("Tamil Bakthi")).toBeTruthy();
  });

  it("shows a festival on its day until the listener chooses a time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 13, 23, 59));
    render(<RightNow stations={stations} />);
    expect(screen.queryByRole("button", { name: "Pongal" })).toBeNull();

    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText(/இனிய பொங்கல்/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Share on WhatsApp" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Night" }));
    expect(screen.queryByText(/இனிய பொங்கல்/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pongal" }));
    expect(screen.getByText(/இனிய பொங்கல்/)).toBeTruthy();
  });

  it("can show a festival early, from the page's address", () => {
    window.history.replaceState(null, "", "/?festival=pongal");
    render(<RightNow stations={stations} />);
    window.history.replaceState(null, "", "/");
    expect(screen.getByText(/இனிய பொங்கல்/)).toBeTruthy();
  });

  it("shows Margazhi only at dawn", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 30, 6, 59));
    render(<RightNow stations={stations} />);
    expect(screen.getByRole("button", { name: "Margazhi" })).toBeTruthy();
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.queryByRole("button", { name: "Margazhi" })).toBeNull();
  });

  it("links to the stations of a festival's religion, without suggesting them", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 11, 25, 12, 0));
    const catholic = makeStation({ name: "Tamil Catholic Radio" });
    render(<RightNow stations={[...stations, catholic]} />);
    expect(
      screen.getByRole("link", { name: "Christian stations" }).getAttribute("href"),
    ).toBe("/?q=christian#all-stations");
    expect(screen.queryByText("Tamil Catholic Radio")).toBeNull();
  });

  it("is built on the server without guessing the time", () => {
    const html = renderToString(<RightNow stations={stations} />);
    expect(html).toContain("Vijay FM");
    expect(html).not.toContain('aria-pressed="true"');
  });
});
