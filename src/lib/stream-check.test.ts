import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkStream, STREAM_CHECK_MS } from "@/src/lib/stream-check";

let closed: boolean;

/** A stream that sends `first` bytes at once, then `perSecond` every second. */
function stubStream(first: number, perSecond = 0, status = 200) {
  closed = false;
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, { signal }: { signal: AbortSignal }) => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          if (first) controller.enqueue(new Uint8Array(first));
          const id = setInterval(() => {
            if (perSecond) controller.enqueue(new Uint8Array(perSecond));
          }, 1_000);
          signal.addEventListener("abort", () => {
            closed = true;
            clearInterval(id);
            controller.error(new DOMException("stopped", "AbortError"));
          });
        },
      });
      return Promise.resolve(new Response(body, { status }));
    }),
  );
}

async function check(kbps = 128, ms = STREAM_CHECK_MS) {
  const result = checkStream(
    "https://a.example/live",
    kbps,
    new AbortController().signal,
  );
  await vi.advanceTimersByTimeAsync(ms);
  return result;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("checkStream", () => {
  it("is fast once more audio arrives than could have played, and stops there", async () => {
    stubStream(64_000);
    expect(await check(128, 0)).toBe("fast");
    expect(closed).toBe(true);
  });

  it("is slow when audio trickles in", async () => {
    stubStream(0, 1_000);
    expect(await check()).toBe("slow");
    expect(closed).toBe(true);
  });

  it("is slow, not fast, when audio arrives only as fast as it plays", async () => {
    stubStream(0, 16_000);
    expect(await check()).toBe("slow");
  });

  it("does not take the first few kilobytes of a low-bitrate stream for speed", async () => {
    stubStream(15_000, 1_000);
    expect(await check(24)).toBe("slow");
  });

  it("assumes a bitrate when it is unknown", async () => {
    stubStream(40_000);
    expect(await check(0)).toBe("slow");
    stubStream(64_000);
    expect(await check(0)).toBe("fast");
  });

  it("is none when the station answers but sends nothing", async () => {
    stubStream(0);
    expect(await check()).toBe("none");
  });

  it("is none when refused, not allowed or not a live stream", async () => {
    stubStream(100_000, 0, 401);
    expect(await check()).toBe("none");
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("CORS"))));
    expect(await check()).toBe("none");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Not found")));
    expect(await check()).toBe("none");
  });

  it("closes its connection when the player no longer needs it", async () => {
    stubStream(0, 1_000);
    const player = new AbortController();
    const result = checkStream("https://a.example/live", 128, player.signal);
    await vi.advanceTimersByTimeAsync(500);
    player.abort();
    expect(await result).toBe("none");
    expect(closed).toBe(true);
  });
});
