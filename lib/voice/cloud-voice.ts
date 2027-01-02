import type { SpeechLanguage } from "@/lib/agent/language";

/** The natural voice from /api/voyra/speech, played while it is still arriving. */
export interface CloudVoice {
  prepare: () => void;
  /** False until the browser allows sound, and for a while after a failure, so answers do not wait for it. */
  isReady: () => boolean;
  /** True when the answer was spoken or cancelled. False means that another voice must say it. */
  speak: (text: string, language: SpeechLanguage) => Promise<boolean>;
  cancel: () => void;
}

const SAMPLE_RATE = 24_000;
const FIRST_SOUND_MS = 9_000;
const REST_AFTER_FAILURE_MS = 60_000;
/** A small head start, so a slow network does not cut words. */
const HEAD_START_S = 0.15;
const MAX_REMEMBERED = 30;

/** 16-bit samples become numbers from -1 to 1. A sample may be split over two pieces, so the odd byte waits. */
export function createSampleReader(): (bytes: Uint8Array) => Float32Array<ArrayBuffer> {
  let odd: number | null = null;
  return (bytes) => {
    const all = odd === null ? bytes : new Uint8Array([odd, ...bytes]);
    odd = all.length % 2 === 1 ? all[all.length - 1]! : null;
    const view = new DataView(all.buffer, all.byteOffset, all.length - (all.length % 2));
    return Float32Array.from({ length: view.byteLength / 2 }, (_, i) => view.getInt16(i * 2, true) / 32_768);
  };
}

export function createCloudVoice(): CloudVoice {
  let audio: AudioContext | null = null;
  let restsUntil = 0;
  let stop: (() => void) | null = null;
  /** Questions such as "Which city?" come back often, and then need no download. */
  const remembered = new Map<string, Float32Array<ArrayBuffer>[]>();

  const prepare = () => {
    if (typeof AudioContext === "undefined") return;
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume();
  };

  async function speak(text: string, language: SpeechLanguage): Promise<boolean> {
    stop?.();
    const context = audio;
    if (!context) return false;
    const abort = new AbortController();
    const playing = new Set<AudioBufferSourceNode>();
    let isCancelled = false;
    let hasSound = false;
    let endsAt = 0;
    let onQuiet: (() => void) | null = null;
    stop = () => {
      isCancelled = true;
      abort.abort();
      for (const source of playing) source.stop();
      playing.clear();
      onQuiet?.();
    };

    const play = (samples: Float32Array<ArrayBuffer>) => {
      if (isCancelled || samples.length === 0) return;
      const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.copyToChannel(samples, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      endsAt = Math.max(endsAt, context.currentTime + HEAD_START_S);
      source.start(endsAt);
      endsAt += buffer.duration;
      hasSound = true;
      playing.add(source);
      source.onended = () => {
        playing.delete(source);
        if (playing.size === 0) onQuiet?.();
      };
    };

    const key = `${language} ${text}`;
    try {
      const known = remembered.get(key);
      if (known) known.forEach(play);
      else {
        const pieces: Float32Array<ArrayBuffer>[] = [];
        for await (const samples of download(text, language, abort)) {
          pieces.push(samples);
          play(samples);
        }
        if (pieces.length === 0 && !isCancelled) throw new Error("No sound");
        if (remembered.size >= MAX_REMEMBERED) remembered.delete(remembered.keys().next().value!);
        if (!isCancelled) remembered.set(key, pieces);
      }
    } catch {
      if (isCancelled) return true;
      restsUntil = Date.now() + REST_AFTER_FAILURE_MS;
      // Half an answer was heard already. Starting again with another voice would only confuse; the screen has it all.
      if (!hasSound) return false;
    }
    if (playing.size > 0 && !isCancelled) await new Promise<void>((resolve) => { onQuiet = resolve; });
    return true;
  }

  return { prepare, speak, isReady: () => audio?.state === "running" && Date.now() >= restsUntil, cancel: () => stop?.() };
}

async function* download(text: string, language: SpeechLanguage, abort: AbortController): AsyncGenerator<Float32Array<ArrayBuffer>> {
  const timer = setTimeout(() => abort.abort(), FIRST_SOUND_MS);
  try {
    const response = await fetch("/api/voyra/speech", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, language }), signal: abort.signal,
    });
    if (!response.ok || !response.body) throw new Error(`Status ${response.status}`);
    const reader = response.body.getReader();
    const toSamples = createSampleReader();
    for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
      clearTimeout(timer);
      yield toSamples(piece.value);
    }
  } finally {
    clearTimeout(timer);
  }
}
