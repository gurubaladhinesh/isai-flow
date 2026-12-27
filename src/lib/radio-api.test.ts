import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SAVED_STATIONS,
  getSlugById,
  getStationBySlug,
} from "@/src/lib/radio-api";

vi.mock("next/cache", () => ({ unstable_cache: (load: unknown) => load }));

const saved = SAVED_STATIONS[0];

describe("when Radio Browser is down", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
  });

  it("still finds saved stations and older links to them", async () => {
    expect(await getStationBySlug(saved.slug)).toMatchObject({
      slug: saved.slug,
      name: saved.name,
      url_resolved: saved.stream,
    });
    expect(await getSlugById(saved.ids[0])).toBe(saved.slug);
  });

  it("finds the station a duplicate was combined into", async () => {
    expect(await getStationBySlug("radio-jn")).toMatchObject({
      slug: "jn-fm-tamil",
    });
  });

  it("fails rather than saying an unsaved station doesn't exist", async () => {
    await expect(getStationBySlug("not-saved-yet")).rejects.toThrow("down");
  });
});

describe("when Radio Browser has dropped a station", () => {
  it("shows it as saved", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => new Response("[]")),
    );
    expect(await getStationBySlug(saved.slug)).toMatchObject({
      name: saved.name,
      url_resolved: saved.stream,
    });
    expect(await getStationBySlug("never-existed")).toBeNull();
  });
});
