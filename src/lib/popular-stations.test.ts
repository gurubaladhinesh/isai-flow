import { describe, expect, it } from "vitest";
import {
  getConfirmedFrequencies,
  getPopularStationTitle,
} from "@/src/lib/popular-stations";

const india = (name: string) => ({ name, country: "India" });
const cir = { name: "SLBC CIR", country: "Sri Lanka" };

describe("popular stations", () => {
  it("have a title and frequencies under their Radio Browser names", () => {
    for (const [name, frequency] of [
      ["Hello FM 106.4", "106.4"],
      ["Suryan FM 93.5 Chennai", "93.5"],
      ["Radio Mirchi 98.3 Chennai", "98.3"],
      ["Radio City 91.1 Chennai", "91.1"],
      ["big-fm-tamil", "92.7"],
    ]) {
      expect(getPopularStationTitle(india(name)), name).toContain(frequency);
      expect(getConfirmedFrequencies(india(name))?.[0], name).toContain(
        `${frequency} MHz: Chennai`,
      );
    }
  });

  it("show no frequency without an official source", () => {
    for (const station of [india("AIR KODAI FM"), cir]) {
      expect(getPopularStationTitle(station)).not.toBeNull();
      expect(getConfirmedFrequencies(station)).toBeNull();
    }
  });

  it("don't share a title between two listings", () => {
    expect(getPopularStationTitle(india("Big FM Tamil 92.7"))).toBeNull();
    expect(getConfirmedFrequencies(india("Big FM Tamil 92.7"))).not.toBeNull();
  });

  it("aren't confused with other stations", () => {
    for (const station of [
      { name: "Sooriyan Fm Sri Lanka", country: "Sri Lanka" },
      { name: 'CIRV-HD3 88.9 "Thaalam FM"', country: "Canada" },
      { name: "Hello FM", country: "Malaysia" },
      india("sooriyanfm"),
      india("cityfmtamil"),
    ]) {
      expect(getPopularStationTitle(station), station.name).toBeNull();
      expect(getConfirmedFrequencies(station), station.name).toBeNull();
    }
  });
});
