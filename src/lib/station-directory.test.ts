import { describe, expect, it } from "vitest";
import { getPrimaryGenre } from "@/src/lib/categories";
import { groupStationsByLetter } from "@/src/lib/station-directory";
import { makeStation } from "@/src/test/stations";

const named = (name: string) => makeStation({ name });

describe("groupStationsByLetter", () => {
  it("orders numbers, then A to Z, then other scripts", () => {
    const groups = groupStationsByLetter(
      ["தமிழ் வானொலி", "Vijay FM", "90s-tamil", "abi FM", "Ālaya"].map(named),
    );
    expect(groups.map((group) => group.letter)).toEqual(["#", "A", "V", "அ"]);
  });

  it("sorts by the readable name, ignoring case", () => {
    const [group] = groupStationsByLetter(
      ["Tamil Radio", "tamil-amuthu", "TAMIL 10", "tamil 9"].map(named),
    );
    expect(group.stations.map((station) => station.name)).toEqual([
      "tamil 9",
      "TAMIL 10",
      "tamil-amuthu",
      "Tamil Radio",
    ]);
  });

  it("skips leading punctuation and keeps every station", () => {
    const groups = groupStationsByLetter([named("(Oli) FM"), named("***")]);
    expect(groups.map((group) => group.letter)).toEqual(["#", "O"]);
  });
});

describe("getPrimaryGenre", () => {
  it("prefers the more telling genre over FM and film", () => {
    expect(getPrimaryGenre(named("Dharisanam FM"))?.slug).toBe("devotional");
    expect(getPrimaryGenre(named("80s Tamil Hits"))?.slug).toBe("retro");
    expect(getPrimaryGenre(named("Covai FM"))?.slug).toBe("fm");
    expect(getPrimaryGenre(named("Tamil Amuthu"))).toBeUndefined();
  });
});
