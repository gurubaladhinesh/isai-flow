import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StationPlayControls } from "@/src/components/StationPlayControls";
import { makeStation } from "@/src/test/stations";

const player = vi.hoisted(() => ({
  playStation: vi.fn(),
  cueStation: vi.fn(),
  togglePlay: vi.fn(),
  toggleFavorite: vi.fn(),
  isFavorite: () => false,
  opensInTab: () => true,
  isCued: false,
  currentStation: null,
  isPlaying: false,
}));
vi.mock("@/src/context/PlayerContext", () => ({ usePlayer: () => player }));

afterEach(cleanup);

it("says when Play live opens a new tab", () => {
  render(<StationPlayControls station={makeStation()} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Play live (opens in a new tab)" }),
  );
  expect(player.playStation).toHaveBeenCalledOnce();
});
