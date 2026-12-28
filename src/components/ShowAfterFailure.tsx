"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import {
  readFailedIds,
  subscribeFailedStations,
} from "@/src/lib/failed-stations";

const readNoFailedIds = () => "";

/** Shows its children once the station has failed to play on this device. */
export function ShowAfterFailure({
  stationId,
  children,
}: {
  stationId: string;
  children: ReactNode;
}) {
  const failedIds = useSyncExternalStore(
    subscribeFailedStations,
    readFailedIds,
    readNoFailedIds,
  );
  return failedIds.split(",").includes(stationId) ? children : null;
}
