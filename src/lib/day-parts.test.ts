import { describe, expect, it } from "vitest";
import {
  DAY_PARTS,
  getDayPartId,
  getMiddleMinutes,
  getSkyProgress,
  pickStations,
} from "@/src/lib/day-parts";
import { GENRES } from "@/src/lib/categories";
import { makeStation } from "@/src/test/stations";

const part = (id: string) => DAY_PARTS.find((item) => item.id === id)!;

describe("getDayPartId", () => {
  it.each([
    [0, "night"],
    [3, "night"],
    [4, "dawn"],
    [6, "dawn"],
    [7, "morning"],
    [10, "morning"],
    [11, "afternoon"],
    [15, "afternoon"],
    [16, "evening"],
    [19, "evening"],
    [20, "night"],
    [23, "night"],
  ])("puts hour %i in the %s", (hour, id) => {
    expect(getDayPartId(hour)).toBe(id);
  });
});

describe("getSkyProgress", () => {
  it.each([
    [4, 0],
    [12, 0.5],
    [16, 0.75],
    [18, 0.875],
    [20, 1],
  ])("puts the sun at hour %i at %f of the arc", (hour, progress) => {
    expect(getSkyProgress(hour * 60, false)).toBe(progress);
  });

  it("carries the moon past midnight", () => {
    expect(getSkyProgress(20 * 60, true)).toBe(0);
    expect(getSkyProgress(0, true)).toBe(0.5);
    expect(getSkyProgress(4 * 60, true)).toBe(1);
  });

  it("finds the middle of a part, also over midnight", () => {
    expect(getMiddleMinutes(part("evening"))).toBe(18 * 60);
    expect(getMiddleMinutes(part("night"))).toBe(0);
  });
});

describe("pickStations", () => {
  const film = makeStation({ name: "Tamil Film Hits" });
  const fm = makeStation({ name: "Covai FM" });
  const fm2 = makeStation({ name: "Nellai FM" });
  const comedy = makeStation({ name: "Tamil Comedy" });
  const bakthi = makeStation({ name: "Tamil Bakthi" });
  const all = [film, fm, fm2, comedy, bakthi];

  it("only uses genres that exist", () => {
    const slugs = GENRES.map((genre) => genre.slug);
    for (const { genres } of DAY_PARTS) {
      for (const slug of genres) expect(slugs).toContain(slug);
    }
  });

  it("takes turns between the genres, most played first", () => {
    expect(pickStations(all, part("evening"), 4)).toEqual([fm, film, comedy, fm2]);
  });

  it("fills up with the most played stations, without repeats", () => {
    expect(pickStations(all, part("dawn"), 3)).toEqual([bakthi, film, fm]);
    expect(pickStations(all, part("dawn"))).toHaveLength(all.length);
  });

  describe("at dawn", () => {
    const catholic = makeStation({ name: "Tamil Catholic Radio" });
    const healer = makeStation({ name: "healer-radio", tags: "tamil" });
    const sweety = makeStation({ name: "Sweety FM", tags: "tamil" });
    const blessing = makeStation({ name: "God's Blessing Tamil Radio" });
    const quran = makeStation({ name: "Quran in Tamil", tags: "islam" });
    const shaiva = makeStation({ name: "Shaiva Lahari Tamil" });
    const veena = makeStation({ name: "Tamil Veena" });

    it("puts Hindu stations first, then Carnatic", () => {
      const list = [catholic, veena, quran, bakthi, shaiva];
      expect(pickStations(list, part("dawn"), 3)).toEqual([bakthi, shaiva, veena]);
    });

    it("leaves out stations of other religions, even with room to spare", () => {
      const list = [catholic, healer, sweety, blessing, film, quran, veena, bakthi];
      expect(pickStations(list, part("dawn"))).toEqual([bakthi, veena, film]);
      expect(pickStations(list, null)).toEqual([film, veena, bakthi]);
    });
  });

  it("suggests the most played stations when the time isn't known", () => {
    expect(pickStations(all, null, 2)).toEqual([film, fm]);
  });

  it("leaves out stations with only http links", () => {
    const url = "http://stream.example/live";
    const blocked = makeStation({ name: "Bakthi", url, url_resolved: url });
    expect(pickStations([blocked, ...all], part("dawn"))).not.toContain(blocked);
  });

  it("leaves out stations that may not be Tamil", () => {
    const mixed = makeStation({
      name: "World Bakthi",
      language: "hindi,tamil",
      state: "Queensland",
    });
    expect(pickStations([mixed, ...all], part("dawn"))).not.toContain(mixed);
  });
});
