import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { StationPlayControls } from "@/src/components/StationPlayControls";
import { PlayerProvider } from "@/src/context/PlayerContext";
import { makeStation } from "@/src/test/stations";

afterEach(cleanup);

const url = "http://136.243.44.41:8513/stream";
const station = makeStation({ url, url_resolved: url });

it("offers the stream in a new tab instead of Play when asked to", () => {
  render(
    <PlayerProvider>
      <StationPlayControls station={station} openInNewTab />
    </PlayerProvider>,
  );
  const link = screen.getByRole("link", { name: "Open stream" });
  expect(link.getAttribute("href")).toBe(url);
  expect(link.getAttribute("target")).toBe("_blank");
  expect(screen.queryByRole("button", { name: "Play live" })).toBeNull();
});

it("shows Play otherwise", () => {
  render(
    <PlayerProvider>
      <StationPlayControls station={station} />
    </PlayerProvider>,
  );
  expect(screen.getByRole("button", { name: "Play live" })).toBeTruthy();
});
