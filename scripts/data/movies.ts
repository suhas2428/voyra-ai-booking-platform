export interface MovieSeed {
  id: string; title: string; titleTa: string; language: string; genres: string[];
  runtimeMin: number; certificate: string; synopsis: string;
}

/** Ten fictional films. Posters with the same id live in public/posters. */
export const MOVIES: MovieSeed[] = [
  { id: "kadaisi-bus", title: "Kadaisi Bus", titleTa: "கடைசி பஸ்", language: "Tamil", genres: ["Thriller"], runtimeMin: 138, certificate: "UA 16+", synopsis: "The last bus up the Kolli Hills leaves with eleven passengers. At the next checkpoint, the conductor counts twelve." },
  { id: "malligai-express", title: "Malligai Express", titleTa: "மல்லிகை எக்ஸ்பிரஸ்", language: "Tamil", genres: ["Action", "Comedy"], runtimeMin: 149, certificate: "UA 13+", synopsis: "A truck full of Madurai jasmine must reach a wedding in Chennai by sunrise. Three rival drivers would rather it did not." },
  { id: "irandaam-mazhai", title: "Irandaam Mazhai", titleTa: "இரண்டாம் மழை", language: "Tamil", genres: ["Romance"], runtimeMin: 131, certificate: "U", synopsis: "They met under one umbrella in 2009. The same bus stop floods again, and so does everything they never said." },
  { id: "paper-rocket-paati", title: "Paper Rocket Paati", titleTa: "பேப்பர் ராக்கெட் பாட்டி", language: "Tamil", genres: ["Family", "Comedy"], runtimeMin: 122, certificate: "U", synopsis: "A retired maths teacher in Mahendragiri decides her grandson's school project should actually reach space." },
  { id: "neela-theru", title: "Neela Theru", titleTa: "நீலத் தெரு", language: "Tamil", genres: ["Crime"], runtimeMin: 144, certificate: "A", synopsis: "Every door on one Puducherry street is painted blue overnight. A tired inspector has until morning to learn why." },
  { id: "yaanai-paathai", title: "Yaanai Paathai", titleTa: "யானைப் பாதை", language: "Tamil", genres: ["Adventure"], runtimeMin: 127, certificate: "U", synopsis: "A young forest guard follows one old elephant along a path that no map has shown for a hundred years." },
  { id: "signal-kidaikkala", title: "Signal Kidaikkala", titleTa: "சிக்னல் கிடைக்கல", language: "Tamil", genres: ["Comedy"], runtimeMin: 118, certificate: "U", synopsis: "A village with no phone signal wins a national award for the happiest people. Then the tower arrives." },
  { id: "night-shift-at-egmore", title: "Night Shift at Egmore", titleTa: "எழும்பூர் நைட் ஷிஃப்ட்", language: "English", genres: ["Horror", "Comedy"], runtimeMin: 112, certificate: "UA 16+", synopsis: "The new station announcer has one rule: never announce the 2:40 train. Tonight somebody is waiting for it." },
  { id: "uppu-kaatru", title: "Uppu Kaatru", titleTa: "உப்புக் காற்று", language: "Tamil", genres: ["Drama"], runtimeMin: 135, certificate: "UA 7+", synopsis: "In the salt pans of Thoothukudi, two sisters inherit forty acres of white ground and one very old debt." },
  { id: "kaayal-radio", title: "Kaayal Radio", titleTa: "காயல் ரேடியோ", language: "Malayalam", genres: ["Musical", "Drama"], runtimeMin: 129, certificate: "U", synopsis: "A houseboat cook runs a pirate radio station from the backwaters, and one listener keeps calling back." },
];

export interface TheatreSeed {
  id: string; cityId: string; name: string; area: string; features: string[];
  /** One list of films per screen; they rotate through the day. */
  screens: { name: string; layoutId: string; basePriceInr: number; movieIds: string[] }[];
}

export const THEATRES: TheatreSeed[] = [
  { id: "nilavu-tnagar", cityId: "chennai", name: "Nilavu Cinemas", area: "T Nagar", features: ["Dolby sound", "Parking"], screens: [
    { name: "Screen 1", layoutId: "hall-large", basePriceInr: 180, movieIds: ["kadaisi-bus", "malligai-express"] },
    { name: "Screen 2", layoutId: "hall-small", basePriceInr: 160, movieIds: ["irandaam-mazhai", "paper-rocket-paati"] }] },
  { id: "marina-talkies", cityId: "chennai", name: "Marina Talkies", area: "Royapettah", features: ["Single-screen charm", "Filter coffee bar"], screens: [
    { name: "Main Hall", layoutId: "hall-large", basePriceInr: 150, movieIds: ["neela-theru", "uppu-kaatru"] },
    { name: "Mini Hall", layoutId: "hall-small", basePriceInr: 140, movieIds: ["night-shift-at-egmore", "kaayal-radio"] }] },
  { id: "vaanavil-velachery", cityId: "chennai", name: "Vaanavil Screens", area: "Velachery", features: ["4K laser", "Wheelchair access"], screens: [
    { name: "Audi 1", layoutId: "hall-large", basePriceInr: 190, movieIds: ["yaanai-paathai", "kadaisi-bus"] },
    { name: "Audi 2", layoutId: "hall-small", basePriceInr: 170, movieIds: ["signal-kidaikkala", "malligai-express"] }] },
  { id: "kovai-kottagai", cityId: "coimbatore", name: "Kovai Kottagai", area: "RS Puram", features: ["Dolby sound", "Parking"], screens: [
    { name: "Screen 1", layoutId: "hall-large", basePriceInr: 160, movieIds: ["malligai-express", "kadaisi-bus"] },
    { name: "Screen 2", layoutId: "hall-small", basePriceInr: 150, movieIds: ["paper-rocket-paati", "irandaam-mazhai"] }] },
  { id: "siruvani-cinemas", cityId: "coimbatore", name: "Siruvani Cinemas", area: "Peelamedu", features: ["4K laser", "Wheelchair access"], screens: [
    { name: "Screen 1", layoutId: "hall-large", basePriceInr: 170, movieIds: ["yaanai-paathai", "neela-theru"] },
    { name: "Screen 2", layoutId: "hall-small", basePriceInr: 150, movieIds: ["signal-kidaikkala", "kaayal-radio"] }] },
  { id: "vaigai-talkies", cityId: "madurai", name: "Vaigai Talkies", area: "Anna Nagar", features: ["Dolby sound", "Jigarthanda stall"], screens: [
    { name: "Screen 1", layoutId: "hall-large", basePriceInr: 140, movieIds: ["malligai-express", "uppu-kaatru"] },
    { name: "Screen 2", layoutId: "hall-small", basePriceInr: 130, movieIds: ["kadaisi-bus", "signal-kidaikkala"] }] },
  { id: "kempu-theatre", cityId: "bengaluru", name: "Kempu Theatre", area: "Indiranagar", features: ["4K laser", "Metro nearby"], screens: [
    { name: "Audi 1", layoutId: "hall-large", basePriceInr: 220, movieIds: ["night-shift-at-egmore", "kadaisi-bus"] },
    { name: "Audi 2", layoutId: "hall-small", basePriceInr: 200, movieIds: ["neela-theru", "irandaam-mazhai"] }] },
  { id: "kaayal-cinemas", cityId: "kochi", name: "Kaayal Cinemas", area: "Kaloor", features: ["Dolby sound", "Parking"], screens: [
    { name: "Screen 1", layoutId: "hall-large", basePriceInr: 170, movieIds: ["kaayal-radio", "yaanai-paathai"] },
    { name: "Screen 2", layoutId: "hall-small", basePriceInr: 150, movieIds: ["paper-rocket-paati", "night-shift-at-egmore"] }] },
];
