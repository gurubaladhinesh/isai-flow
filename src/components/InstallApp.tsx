"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";
import {
  getInstallState,
  getServerInstallState,
  promptInstall,
  subscribeInstall,
} from "@/src/lib/install";
import { trackEvent } from "@/src/lib/analytics";
import { usePlayer } from "@/src/context/PlayerContext";

const DISMISS_KEY = "isai-flow-install-dismissed";
// After "Not now", wait this long before offering the banner again.
const DISMISS_DAYS = 14;
// How long after the page opens the banner appears, unless a station starts
// playing sooner.
const BANNER_DELAY_MS = 3000;

function useInstallState() {
  return useSyncExternalStore(
    subscribeInstall,
    getInstallState,
    getServerInstallState,
  );
}

async function install(source: string) {
  trackEvent("install_prompt", { source });
  const accepted = await promptInstall();
  trackEvent(accepted ? "install_accepted" : "install_dismissed", { source });
}

function IosSteps() {
  return (
    <span>
      Tap <Share className="inline h-3.5 w-3.5 -translate-y-px" aria-label="Share" />{" "}
      Share, then <strong>Add to Home Screen</strong>.
    </span>
  );
}

/** "Install app" link for the sidebar and the mobile menu. */
export function InstallAppButton({ className = "" }: { className?: string }) {
  const installState = useInstallState();
  const [showIosSteps, setShowIosSteps] = useState(false);

  if (installState === "prompt") {
    return (
      <button
        type="button"
        onClick={() => void install("menu")}
        className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-[var(--accent-bright)] transition hover:bg-ink/5 ${className}`}
      >
        <Download className="h-4 w-4" />
        Install app
      </button>
    );
  }

  if (installState === "ios") {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={() => setShowIosSteps((value) => !value)}
          aria-expanded={showIosSteps}
          className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-medium text-[var(--accent-bright)] transition hover:bg-ink/5"
        >
          <Download className="h-4 w-4" />
          Add to Home Screen
        </button>
        {showIosSteps ? (
          <p className="px-2.5 pb-2 text-xs text-[var(--muted)]">
            <IosSteps />
          </p>
        ) : null}
      </div>
    );
  }

  return null;
}

function recentlyDismissed(): boolean {
  try {
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return Number.isFinite(at) && Date.now() - at < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

/**
 * A small banner above the player, shown a few seconds after the page opens
 * (or as soon as a station plays). Its Install button uses the site's own
 * install prompt, so Chrome installs the real app rather than a home-screen
 * shortcut with a Chrome badge.
 */
export function InstallBanner() {
  const installState = useInstallState();
  const { currentStation } = usePlayer();
  const [dismissed, setDismissed] = useState(true);
  const [delayPassed, setDelayPassed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDelayPassed(true), BANNER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    // localStorage is only readable after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDismissed(recentlyDismissed());
  }, []);

  if (dismissed || (!delayPassed && !currentStation)) return null;
  if (installState !== "prompt" && installState !== "ios") return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Storage full or blocked: hide for this visit only.
    }
    setDismissed(true);
  };

  return (
    <div
      role="region"
      aria-label="Install Isai Flow"
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]/95 p-3 text-sm shadow-xl backdrop-blur sm:bottom-28"
    >
      <div className="min-w-0 flex-1">
        <div className="font-medium text-[var(--text)]">Install Isai Flow</div>
        <div className="text-xs text-[var(--muted)]">
          {installState === "ios" ? (
            <IosSteps />
          ) : (
            "One tap from your home screen, with lock-screen controls."
          )}
        </div>
      </div>
      {installState === "prompt" ? (
        <button
          type="button"
          onClick={() => {
            void install("banner");
          }}
          className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-bright)]"
        >
          Install
        </button>
      ) : null}
      <button
        type="button"
        onClick={dismiss}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--muted)] hover:bg-ink/5 hover:text-[var(--text)]"
        aria-label="Not now"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
