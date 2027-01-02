/** Numbers the way people say them in everyday Tamil, in both directions. */
const SMALL = [
  "பூஜ்ஜியம்", "ஒண்ணு", "ரெண்டு", "மூணு", "நாலு", "அஞ்சு", "ஆறு", "ஏழு", "எட்டு", "ஒம்பது",
  "பத்து", "பதினொண்ணு", "பன்னிரண்டு", "பதிமூணு", "பதினாலு", "பதினஞ்சு", "பதினாறு", "பதினேழு", "பதினெட்டு", "பத்தொம்பது",
];
/** [alone, before another number]: இருபது, இருபத்தி நாலு. */
const TENS: [string, string][] = [
  ["இருபது", "இருபத்தி"], ["முப்பது", "முப்பத்தி"], ["நாற்பது", "நாற்பத்தி"], ["ஐம்பது", "ஐம்பத்தி"],
  ["அறுபது", "அறுபத்தி"], ["எழுபது", "எழுபத்தி"], ["எண்பது", "எண்பத்தி"], ["தொண்ணூறு", "தொண்ணூத்தி"],
];
const HUNDREDS: [string, string][] = [
  ["நூறு", "நூத்தி"], ["இருநூறு", "இருநூத்தி"], ["முந்நூறு", "முந்நூத்தி"], ["நானூறு", "நானூத்தி"], ["ஐநூறு", "ஐநூத்தி"],
  ["அறுநூறு", "அறுநூத்தி"], ["எழுநூறு", "எழுநூத்தி"], ["எண்ணூறு", "எண்ணூத்தி"], ["தொள்ளாயிரம்", "தொள்ளாயிரத்தி"],
];
const THOUSANDS = ["ஆயிரம்", "ரெண்டாயிரம்", "மூவாயிரம்", "நாலாயிரம்", "ஐயாயிரம்", "ஆறாயிரம்", "ஏழாயிரம்", "எட்டாயிரம்", "ஒம்பதாயிரம்", "பத்தாயிரம்"];
const LARGEST = 99_999;

/** 1050 becomes "ஆயிரத்தி ஐம்பது". */
export function numberInTamil(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > LARGEST) return String(value);
  if (value < SMALL.length) return SMALL[value]!;
  if (value < 100) return joinTens(TENS[Math.floor(value / 10) - 2]!, value % 10);
  if (value < 1000) return joinTens(HUNDREDS[Math.floor(value / 100) - 1]!, value % 100);
  const thousands = Math.floor(value / 1000);
  const word = THOUSANDS[thousands - 1] ?? `${numberInTamil(thousands)} ஆயிரம்`;
  return joinTens([word, word.replace(/ம்$/, "த்தி")], value % 1000);
}
const joinTens = ([alone, joined]: [string, string], rest: number) => (rest === 0 ? alone : `${joined} ${numberInTamil(rest)}`);

/** 3 becomes "மூணாம்", as in மூணாம் தேதி. */
export const ordinalInTamil = (value: number): string => numberInTamil(value).replace(/ு$/, "ாம்");

/** Every Tamil digit word, for finding a phone number inside a sentence. */
export const TAMIL_DIGITS: readonly string[] = SMALL.slice(0, 10);

/** "9:30" becomes "ஒம்பதரை மணி", "9:35" becomes "ஒம்பது மணி முப்பத்தி அஞ்சு நிமிஷம்". */
export function clockInTamil(hour: number, minute: number): string {
  const word = numberInTamil(hour);
  const stem = word.replace(/ு$/, "");
  if (minute === 30) return `${stem}ரை மணி`;
  if (minute === 15) return `${stem}ே கால் மணி`;
  if (minute === 45) return `${stem}ே முக்கால் மணி`;
  const whole = `${hour === 1 ? "ஒரு" : hour === 11 ? "பதினோரு" : word} மணி`;
  return minute === 0 ? whole : `${whole} ${numberInTamil(minute)} நிமிஷம்`;
}

/* ------------------------------------------------------------ listening */

const UNITS: [RegExp, number][] = [
  [/(ஒன்று|ஒன்னு|ஒண்ணு|தொன்று|தொன்னு|தொண்ணு)$/, 1], [/(இரண்டு|ரெண்டு|ரண்டு|திரண்டு)$/, 2], [/(மூன்று|மூணு|மூனு)$/, 3], [/(நான்கு|நாலு)$/, 4],
  [/(ஐந்து|அஞ்சு|தைந்து|தஞ்சு)$/, 5], [/(ஆறு|தாறு)$/, 6], [/(ஏழு|தேழு)$/, 7], [/(எட்டு|தெட்டு)$/, 8], [/(ஒன்பது|ஒம்பது|தொன்பது|தொம்பது)$/, 9],
];
const TEENS: [RegExp, number][] = [
  [/^பத்து$/, 10], [/^பதினொ/, 11], [/^(பன்னிரண்|பன்னெண்|பன்னிரெண்)டு$/, 12], [/^பதிமூ/, 13], [/^பதினா(லு|ன்கு)$/, 14], [/^பதின(ைந்து|ஞ்சு)$/, 15], [/^பதினாறு$/, 16],
  [/^பதினேழு$/, 17], [/^பதினெட்டு$/, 18], [/^பத்தொ/, 19],
];
const TENS_STARTS: [RegExp, number][] = [
  [/^இரு[பவ](து|த்)/, 20], [/^முப்ப(து|த்)/, 30], [/^(நாற்ப|நாப்ப)(து|த்)/, 40], [/^(ஐம்ப|அம்ப)(து|த்)/, 50],
  [/^அறுப(து|த்)/, 60], [/^எழுப(து|த்)/, 70], [/^எண்ப(து|த்)/, 80], [/^தொண்ணூ(று|த்|ற்)/, 90],
];
const find = (table: [RegExp, number][], word: string) => table.find(([pattern]) => pattern.test(word))?.[1] ?? null;
const AGE = /^வய(சு|து)/;
/** A single number word is only turned into digits next to one of these. "ரெண்டு டிக்கெட்" stays. */
const COUNTED = /^(மணி|வயசு|வயது|தேதி|தேதிக்கு)/;

/** "வயசு இருபத்தி நாலு" becomes "வயசு 24", "ஒன்பதரை மணி" becomes "9:30 மணி", "அஞ்சாம் தேதி" becomes "5 தேதி". */
export function withDigits(text: string): string {
  const words = text.normalize("NFC").split(/(\s+|[,.])/).filter(Boolean);
  const wordAt = (i: number, step: 1 | -1) => {
    for (let at = i + step; at >= 0 && at < words.length; at += step) if (/\S/.test(words[at]!)) return { at, word: words[at]! };
    return null;
  };
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const next = wordAt(i, 1);
    const isCounted = COUNTED.test(next?.word ?? "") || AGE.test(wordAt(i, -1)?.word ?? "");
    const tens = find(TENS_STARTS, word);
    if (tens !== null) {
      const own = /(பது|வது|ணூறு)$/.test(word) ? 0 : find(UNITS, word);
      const unit = own ?? find(UNITS.map(([pattern, n]) => [new RegExp(`^${pattern.source}`), n]), next?.word ?? "") ?? 0;
      if (own === null && unit > 0 && next) words[next.at] = "";
      words[i] = String(tens + unit);
      continue;
    }
    // ஒன்பதரை is "nine and a half"; அஞ்சாம் is "fifth".
    const half = /ரை$/.test(word) ? wholeNumber(word.replace(/ரை$/, "ு")) : null;
    const nth = /ாம்$/.test(word) && /^தேதி/.test(next?.word ?? "") ? wholeNumber(word.replace(/ாம்$/, "ு")) : null;
    const plain = TEENS.some(([pattern]) => pattern.test(word)) || isCounted ? wholeNumber(word) : null;
    if (half !== null) words[i] = `${half}:30`;
    else if (nth ?? plain) words[i] = String(nth ?? plain);
  }
  return words.join("").replace(/\s+/g, " ").trim();
}
const wholeNumber = (word: string): number | null => find(TEENS, word) ?? find(UNITS.map(([pattern, n]) => [new RegExp(`^${pattern.source}`), n]), word === "ஒரு" ? "ஒண்ணு" : word);
