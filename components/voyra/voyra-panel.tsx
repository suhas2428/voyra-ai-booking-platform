"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CloseIcon, MicIcon, PauseIcon, SendIcon } from "@/components/ui/icons";
import type { Conversation } from "@/lib/agent/conversation";
import type { SpeechLanguage } from "@/lib/agent/language";
import { MAX_MESSAGE_LENGTH } from "@/lib/agent/types";
import type { VoiceProblem, VoiceState, VoiceStatus } from "@/lib/voice/session";
import { Beam } from "./beam";
import { BookingLine, BookingStub } from "./booking-stub";
import type { VoyraClient } from "./voyra-client";

const STATUS_LABELS: Record<VoiceStatus, string> = {
  idle: "Tap to talk", listening: "Listening", thinking: "Thinking", speaking: "Speaking", paused: "Paused",
};
const MIC_LABELS: Record<VoiceStatus, string> = {
  idle: "Start listening", listening: "Pause listening", thinking: "Voyra is thinking", speaking: "Interrupt and speak", paused: "Listen again",
};
const PROBLEMS: Record<VoiceProblem, string> = {
  denied: "The microphone is blocked. Allow it from the lock icon in the address bar, or type below.",
  "no-mic": "No microphone was found. Connect one, or type below.",
  network: "Speech recognition lost its connection. Check the internet and tap the mic, or type below.",
  language: "This browser cannot listen in that language. Switch the language, or type below.",
  unsupported: "This browser cannot listen. Chrome can. You can type everything below instead.",
  silence: "Voyra stopped after 60 seconds of silence. Nothing was booked. Tap the mic to go on.",
};
const EXAMPLES: Record<SpeechLanguage, string[]> = {
  "en-IN": [
    "Naalaiku night Chennai la irunthu Madurai ku rendu sleeper ticket book pannu",
    "Innaiku evening Coimbatore la oru padam, moonu ticket, middle row",
    "Ippo T Nagar la irunthu Guindy ku bike venum, entha app best?",
  ],
  "ta-IN": [
    "நாளைக்கு நைட்டு சென்னையில இருந்து மதுரைக்கு ரெண்டு ஸ்லீப்பர் டிக்கெட் புக் பண்ணு",
    "இன்னைக்கு சாயங்காலம் கோயம்புத்தூர்ல ஒரு படம், மூணு டிக்கெட், நடு வரிசை",
    "இப்போ டி நகர்ல இருந்து கிண்டிக்கு பைக் வேணும், எந்த ஆப் பெஸ்ட்?",
  ],
};

interface VoyraPanelProps { voyra: VoyraClient; isLive: boolean; startsTyping: boolean; onClose: () => void }

export function VoyraPanel({ voyra, isLive, startsTyping, onClose }: VoyraPanelProps) {
  const { session, conversation } = voyra;
  const voice = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const talk = useSyncExternalStore(conversation.subscribe, conversation.getState, conversation.getState);
  const [isDemoChosen, setIsDemoChosen] = useState(false);
  const [language, setLanguage] = useState<SpeechLanguage>(voyra.savedLanguage);
  const hasTamilVoice = useSyncExternalStore(voyra.watchVoices, voyra.hasTamilVoice, () => true);
  const panel = usePanelHeight();
  const isDemo = !isLive || isDemoChosen;

  function chooseDemo(useDemo: boolean) {
    voyra.setDemo(useDemo);
    setIsDemoChosen(useDemo);
  }

  function chooseLanguage(next: SpeechLanguage) {
    setLanguage(next);
    voyra.setLanguage(next);
  }

  /** For buttons that disappear when pressed, so keyboard users stay inside the panel. */
  function runFromButton(work: () => Promise<void>) {
    panel.current?.focus();
    void work();
  }

  return (
    <section ref={panel} tabIndex={-1} aria-label="Voyra voice agent" onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
      className="voyra-panel fixed inset-x-0 bottom-0 z-30 border-t-2 border-amber bg-ink outline-none">
      <div className="mx-auto max-w-6xl space-y-2 px-3 pb-3 pt-2 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <p className="flex min-w-0 flex-wrap items-center gap-x-2.5 text-[0.95rem]">
            <span className="font-bold" role="status">{STATUS_LABELS[voice.status]}</span>
            {isDemo && <span className="rounded-[4px] bg-paper px-1.5 text-[0.86rem] font-bold text-ink">Demo Mode<span className="max-sm:sr-only">: scripted replies</span></span>}
          </p>
          <div className="flex items-center gap-1">
            <LanguageSwitch language={language} onChange={chooseLanguage} />
            <button type="button" onClick={onClose} aria-label="End and close Voyra" className="grid size-11 place-items-center rounded-control hover:bg-ink-raised"><CloseIcon className="size-6" /></button>
          </div>
        </div>

        <BookingLine />
        <div className="flex">
          <div className="relative flex min-w-0 flex-1 items-center gap-4 overflow-hidden md:bg-ink-raised md:px-4 md:py-2">
            <Beam status={voice.status} />
            <MicButton voice={voice} onTap={() => session.tapMic()} />
            <Transcript lines={talk.lines} voice={voice} language={language} onExample={(text) => runFromButton(() => session.submit(text))} />
          </div>
          <BookingStub />
        </div>

        {voice.problem && <p role="alert" className="border-l-4 border-vermilion pl-3 text-[0.95rem]">{PROBLEMS[voice.problem]}</p>}
        {language === "ta-IN" && !hasTamilVoice && (
          <p className="border-l-4 border-amber pl-3 text-[0.95rem]">This device has no Tamil voice, so Voyra asks questions in Tamil but reads prices and times in English. To hear everything in Tamil, add a Tamil voice in your device&apos;s speech settings, or try Microsoft Edge.</p>
        )}
        {talk.isBusy && !isDemo && <p className="text-[0.95rem]">Google&apos;s AI is busy, so Voyra used its own simple rules for this reply. Your booking is safe. <button type="button" onClick={() => chooseDemo(true)} className="min-h-8 font-bold underline underline-offset-4">Use Demo Mode for now</button></p>}
        {isLive && isDemoChosen && <p className="text-[0.95rem]">Replies are scripted now. <button type="button" onClick={() => chooseDemo(false)} className="min-h-8 font-bold underline underline-offset-4">Go back to the AI</button></p>}

        {talk.pending && (
          <div role="group" aria-label="Confirm" className="flex gap-3">
            <Button className="flex-1 sm:flex-none" variant={talk.pending.kind === "cancel" ? "danger" : "primary"} disabled={voice.status === "thinking"} onClick={() => runFromButton(() => session.run(() => conversation.confirm()))}>
              {talk.pending.kind === "cancel" ? "Yes, cancel it" : "Confirm (demo payment)"}
            </Button>
            <Button className="flex-1 sm:flex-none" variant="outline" disabled={voice.status === "thinking"} onClick={() => runFromButton(() => session.run(async () => conversation.decline()))}>
              {talk.pending.kind === "cancel" ? "Keep it" : "No"}
            </Button>
          </div>
        )}
        <TextBox isWaiting={voice.status === "thinking"} startsFocused={startsTyping} onSend={(text) => void session.submit(text)} />
        <p className="text-[0.84rem] leading-snug text-mist max-sm:sr-only">
          Your browser may send your voice to its maker to turn it into text{isLive ? ", and your words and Voyra's answers go to Google Gemini" : ""}. Never say passwords or OTPs.
        </p>
      </div>
    </section>
  );
}

/** Tells the page how tall the panel is, so nothing stays hidden behind it. */
function usePanelHeight() {
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--voyra-panel", `${element.offsetHeight}px`));
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--voyra-panel");
    };
  }, []);
  return panel;
}

function MicButton({ voice, onTap }: { voice: VoiceState; onTap: () => void }) {
  const isListening = voice.status === "listening";
  return (
    <button type="button" onClick={onTap} aria-label={MIC_LABELS[voice.status]} aria-disabled={voice.status === "thinking"}
      className={`relative grid size-14 shrink-0 place-items-center rounded-full border-[3px] transition-transform duration-150 active:scale-95 md:size-16 ${isListening ? "border-paper bg-amber text-ink" : "border-amber bg-ink text-amber"}`}>
      {isListening ? <PauseIcon className="size-7" /> : <MicIcon className="size-7" />}
    </button>
  );
}

function Transcript({ lines, voice, language, onExample }: { lines: ReturnType<Conversation["getState"]>["lines"]; voice: VoiceState; language: SpeechLanguage; onExample: (text: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A long answer is shown from its first word; the browser stops at the end for short ones.
    const last = box.current?.querySelector<HTMLElement>("li:last-child");
    box.current?.scrollTo({ top: voice.transcript ? box.current.scrollHeight : last?.offsetTop ?? 0 });
  }, [lines, voice.transcript]);

  if (lines.length === 0 && !voice.transcript) {
    return (
      <div className="relative min-w-0 flex-1 py-1">
        <p className="board-sm text-[1.2rem]">Where to? Say it in Tamil, English or Tanglish.</p>
        <ul className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto py-1 md:flex-wrap" aria-label="Examples">
          {EXAMPLES[language].map((text) => (
            <li key={text} className="shrink-0 md:shrink"><button type="button" onClick={() => onExample(text)} className="min-h-10 max-w-[17rem] rounded-control border border-mist/60 bg-ink/60 px-3 py-1 text-left text-[0.9rem] leading-snug hover:bg-ink md:max-w-none">{text}</button></li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div ref={box} tabIndex={0} role="group" aria-label="Conversation" className="relative max-h-32 min-w-0 flex-1 space-y-1 overflow-y-auto py-1 md:max-h-36">
      <div role="log"><ol className="space-y-1">
        {lines.map((line) => (
          <li key={line.id} className={line.role === "user" ? "text-[0.95rem] text-mist" : "text-[1.05rem] font-semibold leading-snug"}>
            <span className="sr-only">{line.role === "user" ? "You: " : "Voyra: "}</span>{line.text}
          </li>
        ))}
      </ol></div>
      {/* Hidden from screen readers, which would read out every half-heard word */}
      {voice.transcript && <p aria-hidden="true" data-testid="live-transcript" className="board-sm text-[1.3rem] text-paper">{voice.transcript}</p>}
    </div>
  );
}

const LANGUAGES: { value: SpeechLanguage; label: string; name: string }[] = [
  { value: "ta-IN", label: "தமிழ்", name: "Listen in Tamil" }, { value: "en-IN", label: "English", name: "Listen in English" },
];

function LanguageSwitch({ language, onChange }: { language: SpeechLanguage; onChange: (language: SpeechLanguage) => void }) {
  const name = useId();
  return (
    <fieldset className="flex rounded-control border border-ink-line">
      <legend className="sr-only">Listening language</legend>
      {LANGUAGES.map(({ value, label, name: description }) => (
        <label key={value} title={description} className="grid min-h-10 cursor-pointer place-items-center rounded-control px-2.5 text-[0.92rem] font-bold has-checked:bg-paper has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-amber">
          <input type="radio" name={name} value={value} checked={language === value} onChange={() => onChange(value)} className="sr-only" />{label}
        </label>
      ))}
    </fieldset>
  );
}

function TextBox({ isWaiting, startsFocused, onSend }: { isWaiting: boolean; startsFocused: boolean; onSend: (text: string) => void }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (startsFocused) input.current?.focus(); }, [startsFocused]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || isWaiting) return;
    onSend(text);
    setText("");
    input.current?.focus(); // The Send button turns off now, and would lose the focus.
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input ref={input} value={text} onChange={(event) => setText(event.target.value)} maxLength={MAX_MESSAGE_LENGTH} aria-label="Type to Voyra" placeholder="Or type here" autoComplete="off" enterKeyHint="send" className="field min-w-0 flex-1" />
      <Button type="submit" disabled={isWaiting || !text.trim()} aria-label="Send" className="!px-4"><SendIcon className="size-6" /></Button>
    </form>
  );
}
