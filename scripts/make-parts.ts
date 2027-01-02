import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { ALL_PARTS } from "./tamil-parts";

/**
 * Records the parts of Voyra's Tamil sentences with the open Tamil voice of
 * AI4Bharat (MIT licence). It runs on this computer, so there is no limit.
 * README.md says how to install the voice. Needs ffmpeg.
 *
 *   npm run voice:parts -- path/to/python path/to/the/folder/ta
 */
const [python, model] = process.argv.slice(2);
if (!python || !model) throw new Error("Usage: npm run voice:parts -- path/to/python path/to/the/folder/ta");
const FOLDER = "public/voice/parts";
const LIST = "lib/voice/parts.json";

const before: Record<string, string> = JSON.parse(readFileSync(LIST, "utf8"));
const nameOf = (text: string) => `parts/${createHash("sha256").update(text).digest("hex").slice(0, 10)}`;
const list = Object.fromEntries(ALL_PARTS.map((text) => [text, nameOf(text)]));
mkdirSync(FOLDER, { recursive: true });

const missing = ALL_PARTS.filter((text) => before[text] !== list[text] || !existsSync(`public/voice/${list[text]}.mp3`));
console.log(`${missing.length} of ${ALL_PARTS.length} parts to record`);
if (missing.length > 0) {
  const jobs = missing.map((text) => ({ text, file: `public/voice/${list[text]}.mp3` }));
  const run = spawnSync(python, ["scripts/say_parts.py", model], { input: JSON.stringify(jobs), stdio: ["pipe", "inherit", "inherit"] });
  if (run.status !== 0) throw new Error("The voice stopped. Nothing was changed in the list.");
}
writeFileSync(LIST, `${JSON.stringify(list, null, 1)}\n`);
// Parts of sentences that no longer exist.
const used = new Set(Object.values(list).map((name) => `${name.slice("parts/".length)}.mp3`));
for (const file of readdirSync(FOLDER)) if (!used.has(file)) rmSync(`${FOLDER}/${file}`);
