"use client";

import { useEffect } from "react";

/** Registers /sw.js (production only, so local development stays simple). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((error) => console.warn("Service worker not registered", error));
  }, []);
  return null;
}
