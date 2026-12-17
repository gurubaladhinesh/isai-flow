"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export const STATION_DEFAULT_ARTWORK = "/station-default.svg";

export function getStationArtworkUrl(favicon?: string | null): string {
  const candidate = favicon?.trim();
  return candidate || STATION_DEFAULT_ARTWORK;
}

interface StationArtworkProps {
  src?: string | null;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}

export function StationArtwork({
  src,
  alt,
  sizes,
  className = "object-cover",
  priority,
}: StationArtworkProps) {
  const [failed, setFailed] = useState(false);
  const imageSrc = failed ? STATION_DEFAULT_ARTWORK : getStationArtworkUrl(src);

  return (
    // Station logos live on hundreds of third-party hosts, so they are shown
    // as-is rather than routed through (and billed to) the image optimiser.
    <Image
      unoptimized={imageSrc.startsWith("http")}
      src={imageSrc}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      priority={priority}
      onError={() => setFailed(true)}
    />
  );
}

interface StationArtworkThumbProps {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
  decoding?: "async" | "sync" | "auto";
}

export function StationArtworkThumb({
  src,
  alt,
  className = "h-full w-full object-cover",
  loading = "lazy",
  decoding = "async",
}: StationArtworkThumbProps) {
  const [failed, setFailed] = useState(false);
  const imageSrc = failed ? STATION_DEFAULT_ARTWORK : getStationArtworkUrl(src);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // A logo that failed before hydration never fires React's onError, so
  // check once on mount and swap in the default artwork.
  useEffect(() => {
    const img = imgRef.current;
    if (
      img &&
      img.complete &&
      img.naturalWidth === 0 &&
      !img.src.endsWith(STATION_DEFAULT_ARTWORK)
    ) {
      img.src = STATION_DEFAULT_ARTWORK;
    }
  }, []);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={imageSrc}
      alt={alt}
      className={className}
      loading={loading}
      decoding={decoding}
      onError={(event) => {
        const target = event.currentTarget;
        if (target.src.endsWith(STATION_DEFAULT_ARTWORK)) return;
        setFailed(true);
        target.src = STATION_DEFAULT_ARTWORK;
      }}
    />
  );
}
