import { useSyncExternalStore } from "react";

function subscribeToClock(onTick: () => void): () => void {
  const timer = setInterval(onTick, 500);
  return () => clearInterval(timer);
}

/** Whole seconds until a moment, updating live. Null on the server. */
export function useSecondsLeft(endsAtMs: number | null): number | null {
  const nowSeconds = useSyncExternalStore(subscribeToClock, () => Math.floor(Date.now() / 1000), () => null);
  if (endsAtMs === null || nowSeconds === null) return null;
  return Math.max(0, Math.floor(endsAtMs / 1000) - nowSeconds);
}
