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

const DISMISS_KEY = "isai-flow-install-dismissed";
// After "Not now", wait this long before offering the banner again.
const DISMISS_DAYS = 14;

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
 * Phones only: a small Install button in the empty part of the page header,
 * so it covers nothing and moves nothing when it appears. (Under 360px there
 * is no room; the menu has the same button.) It uses the site's
 * own install prompt, so Chrome installs the real app rather than a
 * home-screen shortcut with a Chrome badge.
 */
export function InstallHeaderPrompt() {
  const installState = useInstallState();
  const [dismissed, setDismissed] = useState(true);
  const [showIosSteps, setShowIosSteps] = useState(false);

  useEffect(() => {
    // localStorage is only readable after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDismissed(recentlyDismissed());
  }, []);

  const ios = installState === "ios";
  if (dismissed || (installState !== "prompt" && !ios)) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Storage full or blocked: applies to this visit only.
    }
    setDismissed(true);
  };

  return (
    <>
      <div
        role="region"
        aria-label="Install Isai Flow"
        className="ml-auto mr-2 hidden h-9 items-center rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent-bright)] phone:flex max-[359px]:!hidden"
      >
        <button
          type="button"
          onClick={() => {
            if (ios) setShowIosSteps((value) => !value);
            else void install("banner");
          }}
          aria-expanded={ios ? showIosSteps : undefined}
          className="flex h-full items-center gap-1.5 pl-3 pr-1 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          Install
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="flex h-full w-8 items-center justify-center"
          aria-label="Not now"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {ios && showIosSteps ? (
        // Below the header row, pushing the page down rather than covering it.
        <p className="order-last mt-2 hidden w-full text-right text-xs text-[var(--muted)] phone:block">
          <IosSteps />
        </p>
      ) : null}
    </>
  );
}
