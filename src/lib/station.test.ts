import { describe, expect, it } from "vitest";
import {
  getCountryLabel,
  getStationDisplayName,
  getStationLanguage,
  getStationPlace,
  isBlockedStation,
  isDefinitelyTamil,
  isStationLike,
  normalizeText,
  parseStationTags,
  toStation,
} from "@/src/lib/station";

describe("toStation", () => {
  it("keeps only the fields the app uses and fixes their types", () => {
    const station = toStation({
      stationuuid: "abc",
      name: "  Hello FM ",
      bitrate: "128" as unknown as number,
      clickcount: "not a number" as unknown as number,
      // Older saved records carried extra Radio Browser fields.
      ...({ votes: 12, geo_lat: 1.2 } as object),
    });
    expect(station.name).toBe("Hello FM");
    expect(station.bitrate).toBe(128);
    expect(station.clickcount).toBe(0);
    expect(station.url).toBe("");
    expect(station).not.toHaveProperty("votes");
  });
});

describe("isStationLike", () => {
  it("accepts records with an id and a name", () => {
    expect(isStationLike({ stationuuid: "a", name: "b" })).toBe(true);
    expect(isStationLike({ stationuuid: "a" })).toBe(false);
    expect(isStationLike(null)).toBe(false);
    expect(isStationLike("station")).toBe(false);
  });
});

describe("getStationDisplayName", () => {
  it("turns slug-like names into titles", () => {
    expect(getStationDisplayName("90s-tamil-melodies")).toBe(
      "90s Tamil Melodies",
    );
    expect(getStationDisplayName("Aanmeega_Sudar")).toBe("Aanmeega Sudar");
    expect(getStationDisplayName("suryan-fm-93-5")).toBe("Suryan FM 93.5");
  });

  it("corrects known typing mistakes", () => {
    expect(getStationDisplayName("Akkini FI")).toBe("Akkini FM");
    expect(getStationDisplayName("AIT Tirunelveli FM")).toBe(
      "AIR Tirunelveli FM",
    );
  });

  it("leaves names that already have spaces alone", () => {
    expect(getStationDisplayName("Kalai Fm-TAMIL extra")).toBe(
      "Kalai Fm-TAMIL extra",
    );
    expect(getStationDisplayName("   ")).toBe("Untitled Station");
  });
});

describe("small helpers", () => {
  it("splits tags", () => {
    expect(parseStationTags({ tags: "film, fm ,,news" })).toEqual([
      "film",
      "fm",
      "news",
    ]);
    expect(parseStationTags({ tags: "" })).toEqual([]);
  });

  it("prefers state, then country, for the place label", () => {
    expect(getStationPlace({ state: "Chennai", country: "India" })).toBe(
      "Chennai",
    );
    expect(getStationPlace({ state: "", country: "India" })).toBe("India");
    expect(getStationPlace({ state: "", country: "" })).toBe("Tamil");
  });

  it("ignores accents when normalising", () => {
    expect(normalizeText("Tamil Nādu")).toBe("tamil nadu");
  });
});

describe("getStationLanguage", () => {
  it("shows Tamil for stations that call themselves Tamil or list nothing", () => {
    expect(
      getStationLanguage({ name: "God's Blessing Tamil Radio", language: "english" }),
    ).toBe("Tamil");
    expect(getStationLanguage({ name: "தமிழ் வானொலி", language: "french" })).toBe(
      "Tamil",
    );
    expect(getStationLanguage({ name: "Suryan FM", language: "" })).toBe("Tamil");
  });

  it("keeps the listed languages otherwise", () => {
    expect(getStationLanguage({ name: "Tamil FM", language: "english,tamil" })).toBe(
      "English, Tamil",
    );
    expect(
      getStationLanguage({ name: "Radio Digital Malayali", language: "malayalam" }),
    ).toBe("Malayalam");
  });
});

describe("isDefinitelyTamil", () => {
  const check = (name: string, language: string, tags = "", state = "") =>
    isDefinitelyTamil({ name, language, tags, state });

  it("accepts stations that are only, or call themselves, Tamil", () => {
    expect(check("Oli 968", "tamil")).toBe(true);
    expect(check("Catholic Radio", "tamil,தமிழ்")).toBe(true);
    expect(check("God's Blessing Tamil Radio", "english")).toBe(true);
    expect(check("Suryan FM 93.5 Chennai", "", "fm,tamil music")).toBe(true);
  });

  it("accepts mixed-language stations only when they are in Tamil Nadu", () => {
    const rainbow = "FM Rainbow 101.4 Chennai";
    expect(check(rainbow, "english,tamil", "fm", "Tamil Nādu")).toBe(true);
    expect(check(rainbow, "english,tamil", "fm", "Tamilnadu")).toBe(true);
    expect(check("AR RADIO", "malayalam,tamil", "hits", "Kerala")).toBe(false);
    expect(check("Some FM", "english,hindi", "hits", "Tamil Nādu")).toBe(false);
  });

  it("rejects stations with Tamil among other languages, or no sign of it", () => {
    expect(check("AR RADIO", "hindi,malayalam,tamil", "hits")).toBe(false);
    expect(check("Akashvani Devikulam", "malayalam,tamil", "tamil")).toBe(false);
    expect(check("Some FM", "", "hits")).toBe(false);
  });
});

describe("isBlockedStation", () => {
  it("blocks stations from Pakistan, whatever their languages", () => {
    expect(
      isBlockedStation({ name: "Papa John's Pizza Pakistan", country: "Pakistan" }),
    ).toBe(true);
    expect(isBlockedStation({ name: "Some FM", country: " pakistan " })).toBe(true);
  });

  it("blocks stations that name Pakistan", () => {
    expect(isBlockedStation({ name: "Radio Pakistan Tamil", country: "" })).toBe(true);
  });

  it("keeps other stations", () => {
    expect(isBlockedStation({ name: "SLBC CIR", country: "Sri Lanka" })).toBe(false);
    expect(isBlockedStation({ name: "Suryan FM", country: "India" })).toBe(false);
  });
});

describe("getCountryLabel", () => {
  const uk = "The United Kingdom Of Great Britain And Northern Ireland";

  it("shortens the United Kingdom and leaves others alone", () => {
    expect(getCountryLabel(uk)).toBe("UK");
    expect(getCountryLabel("Sri Lanka")).toBe("Sri Lanka");
    expect(getStationPlace({ state: "", country: uk })).toBe("UK");
    expect(getStationPlace({ state: "England", country: uk })).toBe("England");
  });
});
