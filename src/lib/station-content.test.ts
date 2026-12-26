import { describe, expect, it } from "vitest";
import {
  buildStationAbout,
  buildStationDescription,
  buildStationFaqs,
  buildStationTitle,
} from "@/src/lib/station-content";
import { getStationFacts, getStationFactsTitle } from "@/src/lib/station-facts";
import { needsNewTab } from "@/src/lib/stream";
import { makeStation } from "@/src/test/stations";

const cir = makeStation({
  name: "SLBC CIR",
  country: "Sri Lanka",
  state: "Colombo",
  url: "http://220.247.234.207:8000/cirstream",
  url_resolved: "http://220.247.234.207:8000/cirstream",
});

describe("getStationFacts", () => {
  it("finds the well-known stations by the names Radio Browser uses", () => {
    for (const name of [
      "Hello FM 106.4",
      "Suryan FM 93.5 Chennai",
      "Radio Mirchi 98.3 Chennai",
      "Radio City 91.1 Chennai",
      "Big FM Tamil 92.7",
      "big-fm-tamil",
      "AIR KODAI FM",
      "Akashvani Kodaikanal",
    ]) {
      expect(getStationFacts({ name, country: "India" }), name).not.toBeNull();
    }
    expect(getStationFacts(cir)?.heading).toContain("Colombo International");
  });

  it("does not match namesakes", () => {
    for (const [name, country] of [
      ["Sooriyan Fm Sri Lanka", "Sri Lanka"],
      ["sooriyanfm", "India"],
      ['CIRV-HD3 88.9 "Thaalam FM"(Tamil Stream) Toronto, ON', "Canada"],
      ["cityfmtamil", "India"],
      ["SLBC Tamil National Service", "Sri Lanka"],
      ["Hello FM", "Malaysia"],
    ]) {
      expect(getStationFacts({ name, country }), name).toBeNull();
    }
  });

  it("gives a written title to only one of a station's listings", () => {
    const titles = ["big-fm-tamil", "Big FM Tamil 92.7"].map((name) =>
      getStationFactsTitle({ name, country: "India" }),
    );
    expect(titles.filter(Boolean)).toHaveLength(1);
  });
});

describe("page titles", () => {
  it("uses the written title for a well-known station", () => {
    expect(buildStationTitle(cir)).toBe(
      "CIR Radio Live – Colombo International Radio (SLBC)",
    );
  });

  it("names the place when it is known", () => {
    expect(
      buildStationTitle(makeStation({ name: "Vijay FM", state: "Tamil Nādu" })),
    ).toBe("Vijay FM Live from Tamil Nadu – Listen Online Free");
    expect(
      buildStationTitle(
        makeStation({ name: "Akkini FI", state: "", country: "Switzerland" }),
      ),
    ).toBe("Akkini FM Live from Switzerland – Listen Online Free");
  });

  it("does not trust India without a state, or repeat or overfill", () => {
    expect(
      buildStationTitle(makeStation({ name: "germantamilfm", state: "" })),
    ).toBe("germantamilfm Live – Listen Online Free");
    expect(
      buildStationTitle(
        makeStation({ name: "Om Singapore", state: "", country: "Singapore" }),
      ),
    ).toBe("Om Singapore Live – Listen Online Free");
    expect(
      buildStationTitle(makeStation({ name: "A Very Long Station Name Here" })),
    ).toBe("A Very Long Station Name Here Live – Listen Online Free");
  });
});

describe("stations that can't play on the site", () => {
  const http = (url: string) =>
    makeStation({ name: "Http FM", url, url_resolved: url });

  it("knows which http links also work over https", () => {
    expect(needsNewTab(cir)).toBe(true);
    expect(needsNewTab(http("http://136.243.44.41:8513/stream"))).toBe(true);
    expect(needsNewTab(http("http://stream.zeno.fm/abc"))).toBe(false);
    expect(needsNewTab(http("http://notzeno.fm/abc"))).toBe(true);
    expect(needsNewTab(http("https://a.example/live"))).toBe(false);
    expect(needsNewTab(http("http://"))).toBe(true);
  });

  it("does not promise that they play in the browser page", () => {
    const station = http("http://136.243.44.41:8513/stream");
    expect(buildStationDescription(station)).not.toContain("in your browser");
    expect(buildStationAbout(station).join(" ")).toContain("new tab");
    expect(JSON.stringify(buildStationFaqs(station))).toContain("Open stream");
  });
});

describe("buildStationFaqs", () => {
  it("answers when CIR is on air before the general questions", () => {
    expect(buildStationFaqs(cir)[0].answer).toContain("7:00 to 9:00 AM");
  });

  it("leaves out what isn't known", () => {
    const text = JSON.stringify(
      buildStationFaqs(makeStation({ state: "", bitrate: 0 })),
    );
    expect(text).not.toContain("How much data");
    expect(text).not.toContain("based?");
  });
});
