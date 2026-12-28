import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { ShowAfterFailure } from "@/src/components/ShowAfterFailure";
import {
  forgetFailedStations,
  markStationFailed,
} from "@/src/lib/failed-stations";

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

it("shows only while the station is known to have failed", () => {
  render(<ShowAfterFailure stationId="a">Doesn’t play here</ShowAfterFailure>);
  const shown = () => screen.queryByText("Doesn’t play here") !== null;
  expect(shown()).toBe(false);
  act(() => markStationFailed("b"));
  expect(shown()).toBe(false);
  act(() => markStationFailed("a"));
  expect(shown()).toBe(true);
  // The player forgets a failure once the station plays.
  act(() => forgetFailedStations(["a"]));
  expect(shown()).toBe(false);
});
