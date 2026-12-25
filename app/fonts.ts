import localFont from "next/font/local";

/*
 * All three are under the SIL Open Font License (texts in app/fonts).
 * The .woff copies there are for the share image, which can't read .woff2.
 */

const redaction = localFont({
  src: "./fonts/Redaction35-Regular.woff2",
  weight: "400",
  variable: "--font-redaction",
  adjustFontFallback: "Times New Roman",
});

const familjen = localFont({
  src: [
    { path: "./fonts/FamiljenGrotesk-Regular.woff2", weight: "400" },
    { path: "./fonts/FamiljenGrotesk-Medium.woff2", weight: "500" },
    { path: "./fonts/FamiljenGrotesk-SemiBold.woff2", weight: "600" },
  ],
  variable: "--font-familjen",
});

const departure = localFont({
  src: "./fonts/DepartureMono-Regular.woff2",
  weight: "400",
  variable: "--font-departure",
  adjustFontFallback: false,
});

export const fontVariables = [redaction, familjen, departure].map((f) => f.variable).join(" ");
