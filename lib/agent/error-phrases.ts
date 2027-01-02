import type { ErrorCode, ServiceError } from "@/lib/services/errors";
import type { Phrase } from "./language";
import { inPlace } from "./tamil/names";

/** Service errors are written in English. A Tamil speaker hears them in Tamil. */
type Translation = Omit<Phrase, "en">;

const BY_CODE: Record<ErrorCode, Translation> = {
  INVALID_INPUT: { tanglish: "Andha detail sariyaa illa. Innoru thadava sollunga.", ta: "அந்த விவரம் சரியா இல்லைங்க. இன்னொரு தடவை சொல்லுங்க." },
  NOT_FOUND: { tanglish: "Adhu kidaikkala. Vera onnu sollunga.", ta: "அது கிடைக்கலைங்க. வேற ஒண்ணு சொல்லுங்க." },
  SEATS_TAKEN: { tanglish: "Andha seat ah ippo dhaan vera oruthar eduthutaanga. Vera seat sollunga.", ta: "அந்த சீட்டை இப்போ தான் வேற ஒருத்தர் எடுத்துட்டாங்க. வேற சீட் சொல்லுங்க." },
  HOLD_EXPIRED: { tanglish: "Seat hold panna 5 nimisham mudinjiduchu. Marupadiyum seat sollunga.", ta: "சீட் வச்சிருந்த 5 நிமிஷம் முடிஞ்சிடுச்சு. மறுபடியும் சீட் சொல்லுங்க." },
  TOKEN_EXPIRED: { tanglish: "5 nimisham thaandiduchu. Booking ah marupadiyum check pannunga.", ta: "5 நிமிஷம் தாண்டிடுச்சு. புக்கிங்கை மறுபடியும் சரிபாருங்க." },
  TOKEN_INVALID: { tanglish: "Andha confirmation ippo selladhu. Marupadiyum check pannunga.", ta: "அந்த உறுதி இப்போ செல்லாதுங்க. புக்கிங்கை மறுபடியும் சரிபாருங்க." },
  DEPARTED: { tanglish: "Idhu already kelambiduchu, so book illa cancel panna mudiyaadhu.", ta: "இது ஏற்கனவே கிளம்பிடுச்சு, அதனால புக் பண்ணவோ கேன்சல் பண்ணவோ முடியாதுங்க." },
  ALREADY_CANCELLED: { tanglish: "Indha booking already cancel aayiduchu.", ta: "இந்த புக்கிங் ஏற்கனவே கேன்சல் ஆயிடுச்சு." },
  TOO_MANY_MESSAGES: { tanglish: "Innaiku romba ticket anuppiyaachu. Button ah use panni anuppunga.", ta: "இன்னைக்கு நிறைய டிக்கெட் அனுப்பியாச்சு. இதை பட்டன் மூலமா அனுப்புங்க." },
  LOGIN_REQUIRED: { tanglish: "Mudhalla login pannunga. Unga booking apdiye irukkum.", ta: "முதல்ல லாகின் பண்ணுங்க. உங்க விவரம் அப்படியே இருக்கும்." },
  UNAVAILABLE: { tanglish: "Ippo connect panna mudiyala. Internet check pannitu marupadiyum sollunga.", ta: "இப்போ கனெக்ட் பண்ண முடியலைங்க. இன்டர்நெட் பார்த்துட்டு மறுபடியும் சொல்லுங்க." },
  UNKNOWN: { tanglish: "Engaloda side la edho prachanai. Konja neram kazhichu sollunga.", ta: "எங்க பக்கம் ஏதோ பிரச்சனைங்க. கொஞ்ச நேரம் கழிச்சு மறுபடியும் சொல்லுங்க." },
};

/** Messages that say more than their code. The brackets catch the facts. */
const BY_MESSAGE: [RegExp, (...facts: string[]) => Translation][] = [
  [/^No seat like that is free here/, () => ({ tanglish: "Andha maadhiri seat free ah illa. Vera idam illa vera neram sollunga.", ta: "அந்த மாதிரி சீட் காலியா இல்லைங்க. வேற இடம், இல்லைன்னா வேற நேரம் சொல்லுங்க." })],
  [/^There are not (\d) free seats/, (count) => ({ tanglish: `Andha maadhiri ${count} seat free ah illa. Vera idam illa vera neram sollunga.`, ta: `அந்த மாதிரி ${count} சீட் காலியா இல்லைங்க. வேற இடம், இல்லைன்னா வேற நேரம் சொல்லுங்க.` })],
  [/^There is no seat (\w+) here/, (seat) => ({ tanglish: `${seat} nu oru seat inga illa. Vera seat sollunga.`, ta: `${seat}ன்னு ஒரு சீட் இங்க இல்லைங்க. வேற சீட் சொல்லுங்க.` })],
  [/^Seat (\w+) is already taken/, (seat) => ({ tanglish: `Seat ${seat} already book aayiduchu. Vera seat sollunga.`, ta: `சீட் ${seat} ஏற்கனவே புக் ஆயிடுச்சு. வேற சீட் சொல்லுங்க.` })],
  [/^"(.+)" is not a valid name/, () => ({ tanglish: "Andha peru sariyaa kekkala. Peru mattum sollunga.", ta: "அந்தப் பேரு சரியா கேக்கலைங்க. பேரை மட்டும் சொல்லுங்க." })],
  [/^This bus stops at (.+)\.$/, (stops) => ({ tanglish: `Indha bus ${stops} la nikkum.`, ta: `இந்த பஸ் நிக்கிற இடம்: ${stops}.` })],
  [/^Pickup and drop must be known places/, () => ({ tanglish: "Rendu idamum ore oor la irukkanum. Marupadiyum sollunga.", ta: "ரெண்டு இடமும் ஒரே ஊர்ல இருக்கணும். எங்க இருந்து எங்கன்னு மறுபடியும் சொல்லுங்க." })],
  [/^There is no booking (\w+) in your account/, (code) => ({ tanglish: `Unga account la ${code} nu booking illa.`, ta: `உங்க அக்கவுண்ட்ல ${code}ன்னு புக்கிங் இல்லைங்க.` })],
  [/^You have no upcoming booking to cancel/, () => ({ tanglish: "Cancel panna ungaluku booking edhuvum illa.", ta: "கேன்சல் பண்ண உங்களுக்கு புக்கிங் எதுவும் இல்லைங்க." })],
  [/has no more shows in (.+) that day/, (city) => ({ tanglish: `Andha padam andha naal ${city} la illa. Vera padam illa vera naal sollunga.`, ta: `அந்தப் படம் அன்னைக்கு ${inPlace(city ?? "")} இல்லைங்க. வேற படம், இல்லைன்னா வேற நாள் சொல்லுங்க.` })],
  [/^VOYRA does not serve/, () => ({ tanglish: "Andha oor ku ippo service illa. Vera oor sollunga.", ta: "அந்த ஊருக்கு இப்போ சர்வீஸ் இல்லைங்க. வேற ஊர் சொல்லுங்க." })],
  [/^Choose a date from today/, () => ({ tanglish: "Innaiku la irundhu 14 naal varaikkum dhaan book panna mudiyum. Vera naal sollunga.", ta: "இன்னைக்குல இருந்து 14 நாள் வரைக்கும் தான் புக் பண்ண முடியும். வேற நாள் சொல்லுங்க." })],
  [/^Choose two different cities/, () => ({ tanglish: "Kelambura oorum pora oorum onnaa irukku. Vera oor sollunga.", ta: "கிளம்புற ஊரும் போற ஊரும் ஒண்ணா இருக்கு. வேற ஊர் சொல்லுங்க." })],
  [/^Pickup and drop must be different/, () => ({ tanglish: "Pickup um drop um ore idama irukku. Vera idam sollunga.", ta: "கிளம்புற இடமும் போற இடமும் ஒண்ணா இருக்கு. வேற இடம் சொல்லுங்க." })],
  [/pickup time/i, () => ({ tanglish: "Andha neram sariyaa illa. Ippo irundhu varapora neram sollunga.", ta: "அந்த நேரம் சரியா இல்லைங்க. இனிமே வரப்போற நேரம் சொல்லுங்க." })],
  [/^That was a lot of messages/, () => ({ tanglish: "Romba messages vandhuduchu. Oru nimisham kazhichu sollunga.", ta: "நிறைய மெசேஜ் வந்துடுச்சு. ஒரு நிமிஷம் கழிச்சு சொல்லுங்க." })],
];

export function errorPhrase({ code, message }: ServiceError): Phrase {
  for (const [pattern, translate] of BY_MESSAGE) {
    const match = pattern.exec(message);
    if (match) return { en: message, ...translate(...match.slice(1)) };
  }
  return { en: message, ...BY_CODE[code] };
}
