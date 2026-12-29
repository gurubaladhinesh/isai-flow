import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RecentStations } from "@/src/components/RecentStations";
import type { Station } from "@/src/lib/station";
import { makeStation } from "@/src/test/stations";

const player = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));
vi.mock("@/src/context/PlayerContext", () => ({
  usePlayer: () => player.current,
}));

const playStation = vi.fn();
const togglePlay = vi.fn();
const onPlay = vi.fn();
const vijay = makeStation({ name: "Vijay FM", bitrate: 128 });
const bakthi = makeStation({ name: "Tamil Bakthi" });

function renderRecent(currentStation: Station | null, isPlaying: boolean) {
  player.current = {
    recentStations: [vijay, bakthi],
    playStation,
    togglePlay,
    currentStation,
    isPlaying,
  };
  render(<RecentStations rowClassName="" onPlay={onPlay} />);
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("RecentStations", () => {
  it("plays a station from anywhere on its row", () => {
    renderRecent(null, false);
    expect(screen.queryByText(/kbps/)).toBeNull();
    fireEvent.click(screen.getByText("Tamil Bakthi"));
    expect(playStation).toHaveBeenCalledWith(bakthi, [vijay, bakthi]);
    expect(onPlay).toHaveBeenCalledOnce();
  });

  it("pauses the station that is playing", () => {
    renderRecent(vijay, true);
    fireEvent.click(screen.getByRole("button", { name: "Pause Vijay FM" }));
    expect(togglePlay).toHaveBeenCalledOnce();
    expect(playStation).not.toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
  });
});
