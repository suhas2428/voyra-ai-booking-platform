/**
 * Every name VOYRA shows in English letters, as Tamil speakers say it. The
 * first spelling is read aloud. The others are ways the browser may write the
 * same word when it listens in Tamil.
 */
const NAMES: Record<string, readonly [string, ...string[]]> = {
  // Cities
  "Chennai": ["சென்னை", "மெட்ராஸ்"], "Coimbatore": ["கோயம்புத்தூர்", "கோயமுத்தூர்", "கோயம்பத்தூர்", "கோவை"], "Madurai": ["மதுரை"],
  "Tiruchirappalli": ["திருச்சி", "ட்ரிச்சி", "திருச்சிராப்பள்ளி"], "Salem": ["சேலம்"], "Tirunelveli": ["திருநெல்வேலி", "நெல்லை"],
  "Bengaluru": ["பெங்களூரு", "பெங்களூர்", "பங்களூர்"], "Kochi": ["கொச்சி", "கொச்சின்", "எர்ணாகுளம்"],
  "Puducherry": ["புதுச்சேரி", "பாண்டிச்சேரி", "பாண்டி"], "Hyderabad": ["ஹைதராபாத்", "ஐதராபாத்"], "Mysuru": ["மைசூரு", "மைசூர்"],
  "Thiruvananthapuram": ["திருவனந்தபுரம்", "ட்ரிவேண்ட்ரம்"],

  // Places and bus stops
  "T Nagar": ["டி நகர்", "தி நகர்", "டீ நகர்"], "Guindy": ["கிண்டி"], "Chennai Central": ["சென்னை சென்ட்ரல்", "சென்ட்ரல்"],
  "Adyar": ["அடையாறு", "அடையார்"], "Velachery": ["வேளச்சேரி"], "Anna Nagar": ["அண்ணா நகர்", "அண்ணாநகர்"], "Marina Beach": ["மெரினா பீச்", "மெரினா"],
  "Airport (Meenambakkam)": ["மீனம்பாக்கம் ஏர்போர்ட்", "மீனம்பாக்கம்", "ஏர்போர்ட்", "விமான நிலையம்"], "Koyambedu": ["கோயம்பேடு"],
  "Tambaram": ["தாம்பரம்"], "Kilambakkam": ["கிளாம்பாக்கம்"],
  "Gandhipuram": ["காந்திபுரம்"], "RS Puram": ["ஆர் எஸ் புரம்", "ஆர்எஸ் புரம்", "ஆர்எஸ்புரம்"], "Peelamedu": ["பீளமேடு"], "Ukkadam": ["உக்கடம்"],
  "Coimbatore Junction": ["கோயம்புத்தூர் ஜங்ஷன்"], "Saravanampatti": ["சரவணம்பட்டி"], "Singanallur": ["சிங்காநல்லூர்"],
  "Lakshmi Mills": ["லட்சுமி மில்ஸ்"], "Hope College": ["ஹோப் காலேஜ்", "ஹோப்ஸ் காலேஜ்"],
  "Periyar Bus Stand": ["பெரியார் பஸ் ஸ்டாண்ட்", "பெரியார்"], "Mattuthavani": ["மாட்டுத்தாவணி"], "Meenakshi Temple": ["மீனாட்சி அம்மன் கோவில்", "மீனாட்சி கோவில்", "மீனாட்சி கோயில்"],
  "Anna Nagar Madurai": ["மதுரை அண்ணா நகர்"], "KK Nagar": ["கே கே நகர்", "கேகே நகர்"], "Thiruparankundram": ["திருப்பரங்குன்றம்"],
  "Arappalayam": ["ஆரப்பாளையம்"], "Kappalur": ["கப்பலூர்"],
  "Chathiram Bus Stand": ["சத்திரம் பஸ் ஸ்டாண்ட்", "சத்திரம்"], "Central Bus Stand": ["சென்ட்ரல் பஸ் ஸ்டாண்ட்"], "Srirangam": ["ஸ்ரீரங்கம்"],
  "Thillai Nagar": ["தில்லை நகர்"], "Trichy Junction": ["திருச்சி ஜங்ஷன்"], "NIT Trichy": ["என் ஐ டி திருச்சி", "என்ஐடி"], "Palpannai": ["பால்பண்ணை"], "Samayapuram": ["சமயபுரம்"],
  "New Bus Stand": ["புது பஸ் ஸ்டாண்ட்", "புதிய பஸ் ஸ்டாண்ட்"], "Salem Junction": ["சேலம் ஜங்ஷன்"], "Hasthampatti": ["அஸ்தம்பட்டி", "ஹஸ்தம்பட்டி"], "Fairlands": ["ஃபேர்லேண்ட்ஸ்"],
  "Yercaud Foothills": ["ஏற்காடு அடிவாரம்"], "Kondalampatti": ["கொண்டலாம்பட்டி"], "Five Roads": ["ஐந்து ரோடு", "அஞ்சு ரோடு"], "Seelanaickenpatti": ["சீலநாயக்கன்பட்டி"],
  "Tirunelveli Junction": ["திருநெல்வேலி ஜங்ஷன்"], "Nellaiappar Temple": ["நெல்லையப்பர் கோவில்", "நெல்லையப்பர் கோயில்"], "Palayamkottai": ["பாளையங்கோட்டை"],
  "New Bus Stand Nellai": ["நெல்லை புது பஸ் ஸ்டாண்ட்"], "Vannarpettai": ["வண்ணாரப்பேட்டை", "வண்ணார்பேட்டை"], "Melapalayam": ["மேலப்பாளையம்"], "KTC Nagar": ["கே டி சி நகர்"],
  "Majestic": ["மெஜஸ்டிக்"], "Indiranagar": ["இந்திரா நகர்", "இந்திராநகர்"], "Koramangala": ["கோரமங்களா"], "MG Road": ["எம் ஜி ரோடு", "எம்ஜி ரோடு"],
  Jayanagar: ["ஜெயநகர்", "ஜெய நகர்"], Whitefield: ["ஒயிட்ஃபீல்டு", "வைட்ஃபீல்ட்", "ஒயிட்பீல்ட்"],
  "Electronic City": ["எலக்ட்ரானிக் சிட்டி"], "Madiwala": ["மடிவாளா"], "Silk Board": ["சில்க் போர்டு"],
  "Ernakulam South": ["எர்ணாகுளம் சவுத்"], "Fort Kochi": ["ஃபோர்ட் கொச்சி", "போர்ட் கொச்சி"], "Edappally": ["இடப்பள்ளி"], "Kaloor": ["கலூர்"],
  "Kakkanad": ["காக்கநாடு"], "Vyttila": ["வைட்டிலா"], "Marine Drive": ["மரைன் டிரைவ்"], "Aluva": ["ஆலுவா"],
  "White Town": ["ஒயிட் டவுன்", "வைட் டவுன்"], "Pondy Bus Stand": ["பாண்டி பஸ் ஸ்டாண்ட்"], "Rock Beach": ["ராக் பீச்"], "Auroville": ["ஆரோவில்"],
  "Lawspet": ["லாஸ்பேட்டை"], "Villianur": ["வில்லியனூர்"], "Indira Gandhi Square": ["இந்திரா காந்தி சதுக்கம்"], "Kalapet": ["காலாப்பட்டு"],
  "Charminar": ["சார்மினார்"], "Banjara Hills": ["பஞ்சாரா ஹில்ஸ்"], "HITEC City": ["ஹைடெக் சிட்டி"], "Ameerpet": ["அமீர்பேட்டை", "அமீர்பேட்"],
  "Secunderabad Station": ["செகந்திராபாத் ஸ்டேஷன்"], "Gachibowli": ["கச்சிபௌலி"], "LB Nagar": ["எல் பி நகர்"], "Lakdikapul": ["லக்டிகாபுல்"],
  "Mysuru Palace": ["மைசூர் பேலஸ்", "மைசூர் அரண்மனை"], "Suburban Bus Stand": ["சபர்பன் பஸ் ஸ்டாண்ட்"], "Chamundi Hills": ["சாமுண்டி ஹில்ஸ்", "சாமுண்டி மலை"],
  "Vijayanagar": ["விஜய நகர்", "விஜயநகர்"], "Gokulam": ["கோகுலம்"], "Mysuru Junction": ["மைசூர் ஜங்ஷன்"], "Columbia Asia Junction": ["கொலம்பியா ஏசியா ஜங்ஷன்"],
  "Thampanoor": ["தம்பானூர்"], "Kovalam": ["கோவளம்"], "Technopark": ["டெக்னோபார்க்"], "Palayam": ["பாளையம்"], "Pattom": ["பட்டம்"], "East Fort": ["ஈஸ்ட் ஃபோர்ட்"],
  "Kazhakkoottam": ["கழக்கூட்டம்"],

  // Bus operators
  "Nila Travels": ["நிலா டிராவல்ஸ்"], "Vaigai Night Lines": ["வைகை நைட் லைன்ஸ்"], "Kurinji Coaches": ["குறிஞ்சி கோச்சஸ்"],
  "Sembaruthi Roadways": ["செம்பருத்தி ரோட்வேஸ்"], "Pournami Sleepers": ["பௌர்ணமி ஸ்லீப்பர்ஸ்"], "Thendral Transport": ["தென்றல் டிரான்ஸ்போர்ட்"],
  "Malar Motors": ["மலர் மோட்டார்ஸ்"], "Kadal Line Buses": ["கடல் லைன் பஸ்"],

  // Theatres
  "Nilavu Cinemas": ["நிலவு சினிமாஸ்"], "Marina Talkies": ["மெரினா டாக்கீஸ்"], "Vaanavil Screens": ["வானவில் ஸ்க்ரீன்ஸ்"], "Kovai Kottagai": ["கோவை கொட்டகை"],
  "Siruvani Cinemas": ["சிறுவாணி சினிமாஸ்"], "Vaigai Talkies": ["வைகை டாக்கீஸ்"], "Kempu Theatre": ["கெம்பு தியேட்டர்"], "Kaayal Cinemas": ["காயல் சினிமாஸ்"],

  // Films
  "Kadaisi Bus": ["கடைசி பஸ்"], "Malligai Express": ["மல்லிகை எக்ஸ்பிரஸ்"], "Irandaam Mazhai": ["இரண்டாம் மழை", "ரெண்டாம் மழை"], "Paper Rocket Paati": ["பேப்பர் ராக்கெட் பாட்டி"],
  "Neela Theru": ["நீலத் தெரு", "நீல தெரு"], "Yaanai Paathai": ["யானைப் பாதை", "யானை பாதை"], "Signal Kidaikkala": ["சிக்னல் கிடைக்கல"],
  "Night Shift at Egmore": ["எழும்பூர் நைட் ஷிஃப்ட்"], "Uppu Kaatru": ["உப்புக் காற்று", "உப்பு காற்று"], "Kaayal Radio": ["காயல் ரேடியோ"],

  // Ride apps
  "Rapido": ["ராபிடோ", "ரேபிடோ", "ரேப்பிடோ"], "Uber": ["ஊபர்", "உபர்", "ஊபேர்"], "Ola": ["ஓலா"], "Namma Yatri": ["நம்ம யாத்ரி"],

  // Words on tickets
  "AC Seater / Sleeper": ["ஏசி சீட்டர் ஸ்லீப்பர்"], "Non-AC Sleeper": ["நான் ஏசி ஸ்லீப்பர்"], "Non-AC Seater": ["நான் ஏசி சீட்டர்"], "AC Sleeper": ["ஏசி ஸ்லீப்பர்"],
  "AC Seater": ["ஏசி சீட்டர்"], "PDF": ["பி டி எஃப்"], "WhatsApp": ["வாட்ஸ்அப்"], "VOYRA": ["வாய்ரா"],
};

const spoken = new Map(Object.entries(NAMES).map(([name, tamil]) => [name.toLowerCase(), tamil]));
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** Longest first, so "Anna Nagar Madurai" is found before "Madurai". */
const anyName = new RegExp(`(?<![A-Za-z])(?:${Object.keys(NAMES).sort((a, b) => b.length - a.length).map(escape).join("|")})(?![A-Za-z])`, "gi");

const CITIES = new Set(["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Bengaluru", "Kochi", "Puducherry", "Hyderabad", "Mysuru", "Thiruvananthapuram"]);
export const isCity = (name: string): boolean => CITIES.has(name);

/** How a name sounds in Tamil. A name that is not listed, such as a person's, stays as it is. */
export const tamilName = (name: string): string => spoken.get(name.toLowerCase())?.[0] ?? name;
/** Every Tamil spelling of a name. */
export const tamilSpellings = (name: string): readonly string[] => spoken.get(name.toLowerCase()) ?? [];
/** Replaces every known English name inside a sentence. */
export const withTamilNames = (text: string): string => text.replace(anyName, tamilName);

const PULLI = "\u0BCD";
/** "to Madurai": சென்னைக்கு, சேலத்துக்கு, கோயம்புத்தூருக்கு. */
export function toPlace(name: string): string {
  const tamil = tamilName(name);
  if (/ம்$/.test(tamil)) return tamil.replace(/ம்$/, "த்துக்கு");
  if (/ா$/.test(tamil)) return `${tamil}வுக்கு`;
  if (!tamil.endsWith(PULLI)) return /[\u0B80-\u0BFF]$/.test(tamil) ? `${tamil}க்கு` : `${tamil} க்கு`;
  // பீச் + க்கு doubles the last letter (பீச்சுக்கு), ஸ்டாண்ட் + க்கு does not.
  const last = tamil.at(-2)!;
  const isDoubled = "கசடதப".includes(last) && tamil.at(-3) !== PULLI;
  return `${tamil.slice(0, -1)}${isDoubled ? `${PULLI}${last}` : ""}ுக்கு`;
}
/** "in Madurai": மதுரையில, சேலத்துல, கோயம்புத்தூர்ல. */
export function inPlace(name: string): string {
  const tamil = tamilName(name);
  if (/ம்$/.test(tamil)) return tamil.replace(/ம்$/, "த்துல");
  if (/[ைிீ]$/.test(tamil)) return `${tamil}யில`;
  if (/ா$/.test(tamil)) return `${tamil}வுல`;
  return /[\u0B80-\u0BFF]$/.test(tamil) ? `${tamil}ல` : `${tamil} ல`;
}
