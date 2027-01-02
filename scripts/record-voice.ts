import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { FIXED_PHRASES } from "@/lib/agent/fixed-phrases";
import { say, type SpeechLanguage } from "@/lib/agent/language";
import { SAMPLE_RATE, splitAtPauses } from "./split-recording";
import { ALL_PARTS } from "./tamil-parts";

/**
 * Records the sentences that never change, and the parts of the Tamil ones that do, with the natural voice, through a
 * running VOYRA site that has a Gemini key. Needs ffmpeg.
 *
 * The free plan allows only about 10 requests a day for each voice model, so one
 * request holds several sentences, and the recording is cut at the pauses.
 * Finished recordings are kept, so it can be stopped and started again.
 *
 *   npm run voice:record -- https://your-site.vercel.app
 */
const SITE = process.argv[2] ?? "http://localhost:3000";
const FOLDER = "public/voice";
const LIST = "lib/voice/recordings.json";
const MOST_TEXTS = 20;
const MOST_LETTERS = 420;
const PAUSE_MS = 21_000;
const MAX_TRIES = 3;

type Recordings = Record<SpeechLanguage, Record<string, string>>;
const wanted: { speechLanguage: SpeechLanguage; speechText: string }[] = [
  ...FIXED_PHRASES.flatMap((phrase) => [say(phrase, "ta"), say(phrase, "en")]),
  ...ALL_PARTS.map((speechText) => ({ speechLanguage: "ta-IN" as const, speechText })),
];
const before: Recordings = JSON.parse(readFileSync(LIST, "utf8"));
const after: Recordings = { "ta-IN": {}, "en-IN": {} };
mkdirSync(FOLDER, { recursive: true });
for (const { speechLanguage, speechText } of wanted) {
  const name = before[speechLanguage][speechText];
  if (name && existsSync(`${FOLDER}/${name}.mp3`)) after[speechLanguage][speechText] = name;
}
const save = () => writeFileSync(LIST, `${JSON.stringify(after, null, 2)}\n`);

/** Short and long texts take turns, which makes a misplaced cut easy to notice. */
function mixed(texts: string[]): string[] {
  const sorted = [...texts].sort((a, b) => a.length - b.length);
  const half = Math.ceil(sorted.length / 2);
  return sorted.slice(0, half).flatMap((text, i) => [text, ...sorted.slice(half + i, half + i + 1)]);
}

function nextGroup(missing: string[], size: number): string[] {
  const group: string[] = [];
  for (const text of missing) {
    if (group.length >= size || (group.length > 0 && group.join("").length + text.length > MOST_LETTERS)) break;
    group.push(text);
  }
  return mixed(group);
}

async function record(texts: string[], language: SpeechLanguage): Promise<Int16Array[] | number | null> {
  const response = await fetch(`${SITE}/api/voyra/speech`, {
    method: "POST", headers: { "content-type": "application/json", origin: new URL(SITE).origin },
    body: JSON.stringify({ text: texts.join(" <long pause> "), language }),
  });
  if (!response.ok) return response.status;
  const sound = await response.arrayBuffer();
  const samples = new Int16Array(sound, 0, Math.floor(sound.byteLength / 2));
  if (process.env.KEEP_IN) writeFileSync(`${process.env.KEEP_IN}/${Date.now()}.json`, JSON.stringify({ texts, sound: Buffer.from(sound).toString("base64") }));
  return splitAtPauses(samples, texts);
}

for (const language of ["ta-IN", "en-IN"] as const) {
  const isMissing = (text: string) => !after[language][text];
  const texts = [...new Set(wanted.filter((reply) => reply.speechLanguage === language).map((reply) => reply.speechText))];
  let size = MOST_TEXTS;
  let refusals = 0;
  for (let missing = texts.filter(isMissing); missing.length > 0; missing = texts.filter(isMissing)) {
    const group = nextGroup(missing, size);
    const pieces = await record(group, language);
    if (pieces === null || typeof pieces === "number") {
      console.log(pieces === null ? `  ${group.length} texts could not be told apart` : `  status ${pieces}`);
      if (pieces === null) size = Math.max(4, Math.ceil(size / 2));
      else if (++refusals >= MAX_TRIES) throw new Error(`The voice is not available now. ${missing.length} texts are left. Run this again later; finished recordings are kept.`);
      await wait(PAUSE_MS);
      continue;
    }
    refusals = 0;
    size = Math.min(MOST_TEXTS, size + 4);
    group.forEach((text, n) => {
      const name = `${language.slice(0, 2)}-${createHash("sha256").update(text).digest("hex").slice(0, 10)}`;
      const input = Buffer.from(pieces[n]!.buffer, pieces[n]!.byteOffset, pieces[n]!.byteLength);
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", "-", "-b:a", "64k", `${FOLDER}/${name}.mp3`], { input });
      after[language][text] = name;
      console.log(`${name} ${(pieces[n]!.length / SAMPLE_RATE).toFixed(1)}s ${text}`);
    });
    save();
    console.log(`  ${missing.length - group.length} left`);
  }
}
save();
// Recordings of sentences that were reworded.
const used = new Set(Object.values(after).flatMap((list) => Object.values(list)));
for (const file of readdirSync(FOLDER)) if (!used.has(file.replace(".mp3", ""))) rmSync(`${FOLDER}/${file}`);
