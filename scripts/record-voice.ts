import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { FIXED_PHRASES } from "@/lib/agent/fixed-phrases";
import { say, type SpeechLanguage } from "@/lib/agent/language";
import { SAMPLE_RATE, splitAtPauses } from "./split-recording";

/**
 * Records the sentences that never change with the natural voice, through a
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
const PER_REQUEST = 6;
const PAUSE_MS = 21_000;
const MAX_TRIES = 3;

type Recordings = Record<SpeechLanguage, Record<string, string>>;
const wanted = FIXED_PHRASES.flatMap((phrase) => [say(phrase, "ta"), say(phrase, "en")]);
const before: Recordings = JSON.parse(readFileSync(LIST, "utf8"));
const after: Recordings = { "ta-IN": {}, "en-IN": {} };
mkdirSync(FOLDER, { recursive: true });
for (const { speechLanguage, speechText } of wanted) {
  const name = before[speechLanguage][speechText];
  if (name && existsSync(`${FOLDER}/${name}.mp3`)) after[speechLanguage][speechText] = name;
}
const save = () => writeFileSync(LIST, `${JSON.stringify(after, null, 2)}\n`);

async function record(texts: string[], language: SpeechLanguage): Promise<Int16Array[]> {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const response = await fetch(`${SITE}/api/voyra/speech`, {
      method: "POST", headers: { "content-type": "application/json", origin: new URL(SITE).origin },
      body: JSON.stringify({ text: texts.join(" <long pause> "), language }),
    });
    if (response.ok) {
      const sound = await response.arrayBuffer();
      const pieces = splitAtPauses(new Int16Array(sound, 0, Math.floor(sound.byteLength / 2)), texts);
      if (pieces) return pieces;
      console.log("  the sentences could not be told apart");
    } else console.log(`  status ${response.status}`);
    await wait(PAUSE_MS);
  }
  throw new Error("The voice is not available now. Run this again later; finished recordings are kept.");
}

for (const language of ["ta-IN", "en-IN"] as const) {
  const missing = [...new Set(wanted.filter((reply) => reply.speechLanguage === language).map((reply) => reply.speechText))].filter((text) => !after[language][text]);
  for (let i = 0; i < missing.length; i += PER_REQUEST) {
    const texts = missing.slice(i, i + PER_REQUEST);
    const pieces = await record(texts, language);
    texts.forEach((text, n) => {
      const name = `${language.slice(0, 2)}-${createHash("sha256").update(text).digest("hex").slice(0, 10)}`;
      const input = Buffer.from(pieces[n]!.buffer, pieces[n]!.byteOffset, pieces[n]!.byteLength);
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", "-", "-b:a", "64k", `${FOLDER}/${name}.mp3`], { input });
      after[language][text] = name;
      console.log(`${name} ${(pieces[n]!.length / SAMPLE_RATE).toFixed(1)}s ${text}`);
    });
    save();
  }
}
save();
// Recordings of sentences that were reworded.
const used = new Set(Object.values(after).flatMap((list) => Object.values(list)));
for (const file of readdirSync(FOLDER)) if (!used.has(file.replace(".mp3", ""))) rmSync(`${FOLDER}/${file}`);
