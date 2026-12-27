"use client";

import { useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import type { Station } from "@/src/lib/station";
import { stationEventParams, trackEvent } from "@/src/lib/analytics";
import { getStreamUrl } from "@/src/lib/playlist";

/** The station's stream address, with copy and open buttons. */
export function StreamLink({ station }: { station: Station }) {
  const url = getStreamUrl(station);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  if (!url) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
      trackEvent("stream_link_copy", stationEventParams(station));
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied(null), 2500);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-ink/[0.04] px-3 py-2.5">
        <code className="min-w-0 flex-1 select-all truncate text-xs text-[var(--text)] sm:text-sm">
          {url}
        </code>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-ink/5 px-4 py-2 text-sm font-medium text-[var(--text)] transition hover:border-[var(--accent)]/50"
        >
          {copied === "yes" ? (
            <Check className="h-4 w-4 text-[var(--accent-bright)]" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
          <span aria-live="polite">
            {copied === "yes"
              ? "Copied"
              : copied === "failed"
                ? "Select the link to copy it"
                : "Copy stream URL"}
          </span>
        </button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          onClick={() =>
            trackEvent("stream_open_new_tab", {
              ...stationEventParams(station),
              place: "station_page",
            })
          }
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-ink/5 px-4 py-2 text-sm font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
        >
          <ExternalLink className="h-4 w-4" />
          <span>Open stream in a new tab</span>
        </a>
      </div>
    </div>
  );
}

/** Download link for the playlist of every station. */
export function PlaylistDownloadLink({
  href,
  count,
}: {
  href: string;
  count: number;
}) {
  return (
    <a
      href={href}
      download
      onClick={() => trackEvent("playlist_download", { station_count: count })}
      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--accent-bright)]"
    >
      <Download className="h-4 w-4" />
      <span>Download M3U playlist ({count} stations)</span>
    </a>
  );
}
