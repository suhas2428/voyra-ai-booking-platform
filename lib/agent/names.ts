import type { City, Movie, Place } from "@/lib/domain/types";
import { tamilSpellings } from "./tamil/names";

/** Finds cities, places and films in what people say: "Madras", "Kovai", "சென்னை", "T nagar". */
interface Named { id: string; name: string; nameTa?: string; aliases: string[] }

/** Lower case, no punctuation. Tamil vowel signs are kept because they are part of the letter. */
export function simplify(text: string): string {
  return text.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}\d]+/gu, " ").trim();
}

/** A final Tamil dot is dropped because it disappears when an ending is added: கோயம்புத்தூர் + க்கு. */
const stem = (name: string) => simplify(name).replace(/\u0BCD$/, "");

function allNames(item: Named): string[] {
  const names = [item.name, ...(item.nameTa ? [item.nameTa] : []), ...item.aliases, ...tamilSpellings(item.name)];
  // A final ம் changes before an ending: சேலம் + க்கு is சேலத்துக்கு.
  const changed = names.filter((name) => name.endsWith("ம்")).map((name) => simplify(name).replace(/ம்$/, "த்"));
  return [...new Set([...names.map(stem), ...changed])].filter(Boolean);
}

/** Number of single-letter edits between two words, stopping early once it is above the limit. */
function isWithinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return restA === restB || restA.slice(1) === restB || restA === restB.slice(1) || restA.slice(1) === restB.slice(1);
}

const MIN_FUZZY_LENGTH = 5;

/** One item by exact ID, name or nickname, allowing one wrong letter in longer names. */
export function findByName<T extends Named>(items: readonly T[], text: string): T | null {
  const wanted = stem(text);
  if (!wanted) return null;
  const exact = items.find((item) => item.id === text.trim().toLowerCase() || allNames(item).includes(wanted));
  if (exact) return exact;
  return items.find((item) => allNames(item).some((name) => name.length >= MIN_FUZZY_LENGTH && isWithinOneEdit(name, wanted))) ?? null;
}

/** Words in film titles that people also say for other reasons, as in "the last option". */
const COMMON_WORDS = new Set(["night", "kadaisi", "கடைசி", "நைட்", "signal"]);

export function findMovie(movies: readonly Movie[], text: string): Movie | null {
  const wanted = simplify(text);
  const named = movies.map((movie) => ({ movie, names: [movie.title, movie.titleTa, ...tamilSpellings(movie.title)].map(simplify) }));
  const whole = named.find(({ movie, names }) => movie.id === text || names.some((name) => wanted.includes(name) || name === wanted));
  if (whole) return whole.movie;
  // "Malligai" is enough for "Malligai Express". Short words are skipped because they are too common.
  const words = wanted.split(" ").filter((word) => word.length >= MIN_FUZZY_LENGTH && !COMMON_WORDS.has(word));
  const partial = named.filter(({ names }) => names.some((name) => name.split(" ").some((part) => words.includes(part))));
  return partial.length === 1 ? partial[0]!.movie : null;
}

export type Direction = "from" | "to" | null;
export interface Mention<T> { item: T; direction: Direction; start: number; end: number }

const FROM_AFTER = /^(?:\s*(?:y?i?la|le)?\s*(?:irunt?h?u|irundh?u|rundhu|lerndhu|lendhu|nerndhu)|[\p{L}\p{M}]{0,4}\s?(?:லிருந்து|லேருந்து|லேர்ந்து|லேந்து|இருந்து|ருந்து|ர்ந்து))/u;
const TO_AFTER = /^(?:\s*(?:u?kku|ukku|ku)(?![a-z])|[\p{L}\p{M}]{0,4}\s?க்(?:கு|கி)(?![\p{L}\p{M}]))/u;
const FROM_BEFORE = /(?:^|\s)(?:from|ஃப்ரம்|ப்ரம்)\s$/;
const TO_BEFORE = /(?:^|\s)(?:to|towards|டு|டூ)\s$/;

function directionAt(text: string, start: number, end: number): Direction {
  const before = text.slice(0, start);
  const after = text.slice(end);
  if (FROM_BEFORE.test(before) || FROM_AFTER.test(after)) return "from";
  return TO_BEFORE.test(before) || TO_AFTER.test(after) ? "to" : null;
}

/** Every item named in a sentence, in order, with "from" or "to" when the words around it say so. */
export function findMentions<T extends Named>(items: readonly T[], sentence: string): Mention<T>[] {
  const text = simplify(sentence);
  const names = items.flatMap((item) => allNames(item).map((name) => ({ item, name })))
    .sort((a, b) => b.name.length - a.name.length); // Longest first, so "Fort Kochi" wins over "Kochi".
  const found: Mention<T>[] = [];
  for (const { item, name } of names) {
    for (let start = text.indexOf(name); start !== -1; start = text.indexOf(name, start + 1)) {
      const end = start + name.length;
      const startsWord = start === 0 || text[start - 1] === " ";
      // Latin names need a word end, or a Tamil ending written in English letters ("Maduraikku").
      const rest = text.slice(end);
      const endsWord = /^(?:$|\s)/.test(rest) || !/[a-z]$/.test(name) || /^(?:y?i?la|u?kku|ku|il|le)(?:\s|$|irun|run)/.test(rest);
      const overlaps = found.some((m) => start < m.end && end > m.start);
      if (startsWord && endsWord && !overlaps) found.push({ item, direction: directionAt(text, start, end), start, end });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** Turns two mentions into a route. An unmarked name takes whichever end is still free. */
export function toRoute<T>(mentions: readonly Mention<T>[]): { from: T | null; to: T | null; loose: T | null } {
  const from = mentions.find((m) => m.direction === "from");
  const to = mentions.find((m) => m.direction === "to" && m !== from);
  const rest = mentions.filter((m) => m !== from && m !== to);
  if (!from && !to && rest.length >= 2) return { from: rest[0]!.item, to: rest[1]!.item, loose: null };
  if (from && !to && rest[0]) return { from: from.item, to: rest[0].item, loose: null };
  if (to && !from && rest[0]) return { from: rest[0].item, to: to.item, loose: null };
  return { from: from?.item ?? null, to: to?.item ?? null, loose: rest[0]?.item ?? null };
}

export type Cities = readonly City[];
export type Places = readonly Place[];
