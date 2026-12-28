import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StationsPageClient } from "@/src/components/StationsPageClient";
import { makeStation } from "@/src/test/stations";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/src/context/PlayerContext", () => ({
  refreshStoredStations: () => {},
  usePlayer: () => ({
    playRandom: vi.fn(),
    setSurprisePool: vi.fn(),
    playStation: vi.fn(),
    togglePlay: vi.fn(),
    toggleFavorite: vi.fn(),
    isFavorite: () => false,
    currentStation: null,
    isPlaying: false,
    isCued: false,
  }),
}));

const stations = [
  makeStation({ name: "Tamil Bakthi", country: "India" }),
  makeStation({ name: "80s Tamil Hits", country: "India" }),
  makeStation({ name: "Vijay FM", country: "Canada" }),
];

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

const moreButton = () => screen.getByRole("button", { name: /^More filters/ });

describe("genre and country chips", () => {
  it("keeps countries behind More, which then names the chosen one", () => {
    render(<StationsPageClient stations={stations} />);
    expect(moreButton().textContent).toBe("More");
    expect(moreButton().getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(moreButton());
    expect(moreButton().getAttribute("aria-expanded")).toBe("true");
    const list = document.getElementById("more-filters")!;
    const india = [...list.querySelectorAll("button")].find((button) =>
      button.textContent?.startsWith("India"),
    )!;
    india.focus();
    fireEvent.click(india);

    expect(moreButton().textContent).toBe("India");
    expect(moreButton().getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(moreButton());
    expect(screen.queryByRole("button", { name: "Play Vijay FM" })).toBeNull();
    expect(screen.getByRole("button", { name: "Play Tamil Bakthi" })).toBeTruthy();
  });

  it("shows genres outside More and goes back to More when one is picked", () => {
    render(<StationsPageClient stations={stations} />);
    const devotional = screen.getByRole("button", { name: /^Devotional/ });
    expect(devotional.closest("#more-filters")).toBeNull();
    fireEvent.click(devotional);
    expect(devotional.getAttribute("aria-pressed")).toBe("true");
    expect(moreButton().textContent).toBe("More");
    expect(screen.queryByRole("button", { name: "Play Vijay FM" })).toBeNull();
  });
});
