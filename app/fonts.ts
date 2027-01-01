import localFont from "next/font/local";

// Anek Tamil by Ek Type (SIL Open Font License), kept in the project so builds need no network.
// One family, two files: the browser picks by character. The Tamil file also holds the ₹ sign.
export const anekLatin = localFont({
  src: "./fonts/anek-tamil-latin.woff2",
  variable: "--font-anek-latin",
  weight: "100 800",
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    { prop: "font-stretch", value: "75% 125%" },
    { prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-200B, U+200E-206F, U+20AC, U+2122, U+2212" },
  ],
});

export const anekTamil = localFont({
  src: "./fonts/anek-tamil-tamil.woff2",
  variable: "--font-anek-tamil",
  weight: "100 800",
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    { prop: "font-stretch", value: "75% 125%" },
    { prop: "unicode-range", value: "U+0964-0965, U+0B82-0BFA, U+200C-200D, U+20B9, U+25CC" },
  ],
});
