import { describe, expect, it } from "vitest";
import {
  fixStreamUrl,
  formatDataPerHour,
  getStationWebsite,
  formatStreamCost,
  isLowDataStation,
  getStreamCandidates,
  isHlsStream,
  isInsecureOnly,
} from "@/src/lib/stream";
import { makeStation } from "@/src/test/stations";

describe("getStreamCandidates", () => {
  it("tries the resolved URL first, then the original", () => {
    const station = makeStation({
      url_resolved: "https://a.example/live",
      url: "https://b.example/playlist.pls",
    });
    expect(getStreamCandidates(station)).toEqual([
      "https://a.example/live",
      "https://b.example/playlist.pls",
    ]);
  });

  it("drops duplicates and blank URLs", () => {
    const station = makeStation({
      url_resolved: "https://a.example/live",
      url: "  https://a.example/live  ",
    });
    expect(getStreamCandidates(station)).toEqual(["https://a.example/live"]);
    expect(
      getStreamCandidates(makeStation({ url_resolved: "", url: "" })),
    ).toEqual([]);
  });

  it("upgrades plain http to https on a secure page", () => {
    const station = makeStation({
      url_resolved: "http://a.example/live",
      url: "http://a.example/live",
    });
    expect(getStreamCandidates(station, true)).toEqual([
      "https://a.example/live",
    ]);
  });

  it("keeps the http link as a fallback on an http page", () => {
    const station = makeStation({
      url_resolved: "HTTP://a.example/live",
      url: "",
    });
    expect(getStreamCandidates(station, false)).toEqual([
      "https://a.example/live",
      "HTTP://a.example/live",
    ]);
  });

  it("asks a server's front page for its audio first", () => {
    const station = makeStation({
      url_resolved: "http://a.example:8006/",
      url: "http://a.example:8006/",
    });
    expect(getStreamCandidates(station)).toEqual([
      "https://a.example:8006/;",
      "https://a.example:8006/",
    ]);
  });
});

describe("fixStreamUrl", () => {
  it("adds ; to a link to a server's front page", () => {
    expect(fixStreamUrl("https://a.example:8006/")).toBe(
      "https://a.example:8006/;",
    );
    expect(fixStreamUrl("http://a.example:8006")).toBe(
      "http://a.example:8006/;",
    );
  });

  it("leaves every other link alone", () => {
    for (const url of [
      "",
      "https://a.example/live",
      "https://a.example:8006/;",
      "https://a.example:8006/;stream.mp3",
      "https://a.example/?mp=/live",
    ]) {
      expect(fixStreamUrl(url)).toBe(url);
    }
  });
});

describe("getStationWebsite", () => {
  const url = "https://a.example/live?token=1";

  it("returns a real website", () => {
    const homepage = "https://a.example/";
    expect(getStationWebsite(makeStation({ url, homepage }))).toBe(homepage);
  });

  it("hides a homepage that is the stream itself", () => {
    for (const homepage of [url, "http://A.example/live/", "", "a.example"]) {
      expect(getStationWebsite(makeStation({ url, homepage }))).toBe("");
    }
  });
});

describe("isHlsStream", () => {
  it("detects .m3u8 links, with or without a query string", () => {
    const station = makeStation();
    expect(isHlsStream("https://a.example/live.m3u8", station)).toBe(true);
    expect(isHlsStream("https://a.example/live.M3U8?token=1", station)).toBe(
      true,
    );
    expect(isHlsStream("https://a.example/live.mp3", station)).toBe(false);
    expect(isHlsStream("https://a.example/m3u8-guide.mp3", station)).toBe(
      false,
    );
  });

  it("trusts Radio Browser's hls flag", () => {
    expect(
      isHlsStream("https://a.example/live", makeStation({ hls: 1 })),
    ).toBe(true);
  });
});

describe("isInsecureOnly", () => {
  it("is true only when every link is plain http", () => {
    expect(
      isInsecureOnly(
        makeStation({ url: "http://a.example", url_resolved: "http://b.example" }),
      ),
    ).toBe(true);
    expect(
      isInsecureOnly(
        makeStation({ url: "http://a.example", url_resolved: "https://b.example" }),
      ),
    ).toBe(false);
    expect(isInsecureOnly(makeStation({ url: "", url_resolved: "" }))).toBe(
      false,
    );
  });
});

describe("formatDataPerHour", () => {
  it("converts kbps to megabytes per hour", () => {
    expect(formatDataPerHour(128)).toBe("~58 MB/hr");
    expect(formatDataPerHour(64)).toBe("~29 MB/hr");
    expect(formatDataPerHour(320)).toBe("~144 MB/hr");
  });

  it("is null when the bitrate is unknown", () => {
    expect(formatDataPerHour(0)).toBeNull();
    expect(formatDataPerHour(Number.NaN)).toBeNull();
  });
});

describe("formatStreamCost", () => {
  it("shows bitrate and data per hour together", () => {
    expect(formatStreamCost(128)).toBe("128 kbps · ~58 MB/hr");
    expect(formatStreamCost(0)).toBeNull();
  });
});

describe("isLowDataStation", () => {
  it("counts known bitrates up to 64 kbps", () => {
    expect(isLowDataStation(makeStation({ bitrate: 32 }))).toBe(true);
    expect(isLowDataStation(makeStation({ bitrate: 64 }))).toBe(true);
    expect(isLowDataStation(makeStation({ bitrate: 96 }))).toBe(false);
    expect(isLowDataStation(makeStation({ bitrate: 0 }))).toBe(false);
  });
});
