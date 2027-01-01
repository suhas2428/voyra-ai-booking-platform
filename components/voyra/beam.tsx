"use client";

import { useEffect, useRef, useState } from "react";
import { startLevelMeter } from "@/lib/voice/level-meter";
import type { VoiceStatus } from "@/lib/voice/session";

/** The headlight. It follows the microphone's volume where the browser allows that. */
export function Beam({ status }: { status: VoiceStatus }) {
  const light = useRef<HTMLDivElement>(null);
  const [hasLevel, setHasLevel] = useState(false);
  const isListening = status === "listening";

  useEffect(() => {
    if (!isListening || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let isOver = false;
    let stop: (() => void) | null = null;
    void startLevelMeter((level) => light.current?.style.setProperty("--level", level.toFixed(3))).then((stopMeter) => {
      if (isOver) return stopMeter?.();
      stop = stopMeter;
      setHasLevel(stopMeter !== null);
    });
    return () => {
      isOver = true;
      stop?.();
      setHasLevel(false);
    };
  }, [isListening]);

  return <div ref={light} aria-hidden="true" data-status={status} data-has-level={hasLevel} className="voyra-beam pointer-events-none absolute inset-y-0 left-10 right-0 md:left-12" />;
}
