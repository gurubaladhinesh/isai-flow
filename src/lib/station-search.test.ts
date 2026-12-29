import { describe, expect, it } from "vitest";
import { stationMatchesQuery } from "@/src/lib/station-search";
import { makeStation } from "@/src/test/stations";

describe("stationMatchesQuery", () => {
  it("finds a religion's stations that don't name it", () => {
    const catholic = makeStation({ name: "Tamil Catholic Radio" });
    const quran = makeStation({ name: "Quran in Tamil" });
    expect(stationMatchesQuery(catholic, "Christian")).toBe(true);
    expect(stationMatchesQuery(quran, "islamic")).toBe(true);
    expect(stationMatchesQuery(quran, "christian")).toBe(false);
    expect(stationMatchesQuery(makeStation({ name: "Vijay FM" }), "christian")).toBe(false);
  });
});
