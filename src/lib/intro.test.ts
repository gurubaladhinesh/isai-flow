import { expect, it, vi } from "vitest";
import { INTRO_MS, isIntroOn, startIntro, subscribeIntro } from "@/src/lib/intro";

it("runs once per page load, for three seconds", () => {
  vi.useFakeTimers();
  const listener = vi.fn();
  subscribeIntro(listener);
  expect(isIntroOn()).toBe(false);

  startIntro();
  startIntro();
  expect(isIntroOn()).toBe(true);
  vi.advanceTimersByTime(INTRO_MS);
  expect(isIntroOn()).toBe(false);
  expect(listener).toHaveBeenCalledTimes(2);

  startIntro();
  expect(isIntroOn()).toBe(false);
  vi.useRealTimers();
});
