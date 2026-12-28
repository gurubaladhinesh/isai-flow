import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StationPlayControls } from "@/src/components/StationPlayControls";
import {
  forgetFailedStations,
  markStationFailed,
} from "@/src/lib/failed-stations";
import { makeStation } from "@/src/test/stations";

const player = vi.hoisted(() => ({
  playStation: vi.fn(),
  cueStation: vi.fn(),
  togglePlay: vi.fn(),
  toggleFavorite: vi.fn(),
  isFavorite: () => false,
  isCued: false,
  currentStation: null as unknown,
  isPlaying: false,
}));
vi.mock("@/src/context/PlayerContext", () => ({ usePlayer: () => player }));

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  player.isPlaying = false;
});
afterEach(cleanup);

const link = () => screen.queryByRole("link", { name: /Play live/ });
const button = () => screen.queryByRole("button", { name: "Play live" });

describe("Play live", () => {
  const http = "http://only-http.example/live";
  const station = makeStation({ url: http, url_resolved: http });

  it("becomes a new tab link only while an http station is known to fail", () => {
    render(<StationPlayControls station={station} />);
    expect(link()).toBeNull();
    fireEvent.click(button()!);
    expect(player.playStation).toHaveBeenCalledOnce();

    act(() => markStationFailed(station.stationuuid));
    expect(button()).toBeNull();
    expect(link()!.getAttribute("href")).toBe(http);
    expect(link()!.getAttribute("target")).toBe("_blank");

    act(() => forgetFailedStations([station.stationuuid]));
    expect(link()).toBeNull();
  });

  it("stops the station playing here when the tab opens", () => {
    player.isPlaying = true;
    markStationFailed(station.stationuuid);
    render(<StationPlayControls station={station} />);
    fireEvent.click(link()!);
    expect(player.togglePlay).toHaveBeenCalledOnce();
  });

  it("stays a button for an https station that failed", () => {
    const secure = makeStation();
    markStationFailed(secure.stationuuid);
    render(<StationPlayControls station={secure} />);
    expect(link()).toBeNull();
    expect(button()).toBeTruthy();
  });
});
