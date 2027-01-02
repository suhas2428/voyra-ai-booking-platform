import type { SpeechLanguage } from "@/lib/agent/language";
import recordings from "./recordings.json";

/**
 * The natural voice. Sentences that never change are recorded files. Others come
 * from /api/voyra/speech and are played while they are still arriving.
 */
export interface CloudVoice {
  prepare: () => void;
  /** True when the answer was spoken or cancelled. False means that another voice must say it. */
  speak: (text: string, language: SpeechLanguage) => Promise<boolean>;
  cancel: () => void;
}

const SAMPLE_RATE = 24_000;
const FIRST_SOUND_MS = 9_000;
/** Google counts the free limit per minute. */
const REST_AFTER_FAILURE_MS = 30_000;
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

const RECORDINGS: Record<SpeechLanguage, Record<string, string>> = recordings;

/** Offline means that the site has no Gemini key, so only the recordings can be played. */
export function createCloudVoice({ isOnline }: { isOnline: boolean }): CloudVoice {
  let audio: AudioContext | null = null;
  let restsUntil = 0;
  let stop: (() => void) | null = null;
  /** Questions such as "Which city?" come back often, and then need no download. */
  const remembered = new Map<string, AudioBuffer[]>();

  const prepare = () => {
    if (typeof AudioContext === "undefined") return;
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume();
  };

  async function speak(text: string, language: SpeechLanguage): Promise<boolean> {
    stop?.();
    const context = audio;
    if (context?.state !== "running") return false;
    const recording = RECORDINGS[language][text];
    if (!recording && (!isOnline || Date.now() < restsUntil)) return false;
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

    const play = (buffer: AudioBuffer) => {
      if (isCancelled) return;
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
        const pieces: AudioBuffer[] = [];
        for await (const piece of recording ? loadRecording(context, recording, abort) : download(context, text, language, abort)) {
          pieces.push(piece);
          play(piece);
        }
        if (pieces.length === 0 && !isCancelled) throw new Error("No sound");
        if (remembered.size >= MAX_REMEMBERED) remembered.delete(remembered.keys().next().value!);
        if (!isCancelled) remembered.set(key, pieces);
      }
    } catch {
      if (isCancelled) return true;
      if (!recording) restsUntil = Date.now() + REST_AFTER_FAILURE_MS;
      // Half an answer was heard already. Starting again with another voice would only confuse; the screen has it all.
      if (!hasSound) return false;
    }
    if (playing.size > 0 && !isCancelled) await new Promise<void>((resolve) => { onQuiet = resolve; });
    return true;
  }

  return { prepare, speak, cancel: () => stop?.() };
}

async function* loadRecording(context: AudioContext, name: string, abort: AbortController): AsyncGenerator<AudioBuffer> {
  const response = await fetch(`/voice/${name}.mp3`, { signal: abort.signal });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  yield await context.decodeAudioData(await response.arrayBuffer());
}

async function* download(context: AudioContext, text: string, language: SpeechLanguage, abort: AbortController): AsyncGenerator<AudioBuffer> {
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
      const samples = toSamples(piece.value);
      if (samples.length === 0) continue;
      const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.copyToChannel(samples, 0);
      yield buffer;
    }
  } finally {
    clearTimeout(timer);
  }
}
