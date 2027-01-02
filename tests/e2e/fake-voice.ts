import type { Page } from "@playwright/test";

/** Controls for the pretend microphone and voice that live inside the page. */
interface FakeVoice {
  hear: (text: string) => void;
  fail: (error: string) => void;
  finishSpeech: () => void;
  isListening: () => boolean;
  languages: string[];
  spoken: string[];
}
declare global { interface Window { fakeVoice: FakeVoice } }

/** Replaces the browser's speech recognition and speech, because a test machine has no microphone. */
export async function installFakeVoice(page: Page, { hasTamilVoice = false } = {}): Promise<void> {
  await page.addInitScript((withTamil) => {
    let active: FakeRecognition | null = null;
    let utterance: { onend: (() => void) | null } | null = null;
    const activate = (recognizer: FakeRecognition) => { active = recognizer; };
    class FakeRecognition {
      lang = ""; continuous = false; interimResults = false; maxAlternatives = 1;
      onresult: ((event: unknown) => void) | null = null;
      onerror: ((event: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;
      start() { activate(this); window.fakeVoice.languages.push(this.lang); }
      abort() { if (active === this) active = null; }
    }
    window.fakeVoice = {
      hear: (text) => active?.onresult?.({ results: [[{ transcript: text }]] }),
      fail: (error) => { const current = active; current?.onerror?.({ error }); current?.onend?.(); },
      finishSpeech: () => utterance?.onend?.(),
      isListening: () => active !== null,
      languages: [], spoken: [],
    };
    const voices = [{ lang: "en-IN", name: "Test" }, ...(withTamil ? [{ lang: "ta-IN", name: "Test Tamil" }] : [])];
    Object.assign(window, {
      webkitSpeechRecognition: FakeRecognition, SpeechRecognition: FakeRecognition,
      SpeechSynthesisUtterance: class { text: string; voice = null; lang = ""; onend = null; onerror = null; constructor(text: string) { this.text = text; } },
    });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => voices, cancel: () => {}, addEventListener: () => {}, removeEventListener: () => {},
      speak: (next: { text: string; onend: (() => void) | null }) => { window.fakeVoice.spoken.push(next.text); utterance = next; },
    } });
  }, hasTamilVoice);
}
