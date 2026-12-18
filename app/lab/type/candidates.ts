import localFont from "next/font/local";
import { labCopy } from "@/content/content";

const bricolage = localFont({
  src: "../../../src/fonts/bricolage-grotesque.woff2",
  weight: "200 800",
  preload: false,
  adjustFontFallback: false,
});

const unbounded = localFont({
  src: "../../../src/fonts/unbounded.woff2",
  weight: "200 900",
  preload: false,
  adjustFontFallback: false,
});

const syne = localFont({
  src: "../../../src/fonts/syne.woff2",
  weight: "400 800",
  preload: false,
  adjustFontFallback: false,
});

const geist = localFont({
  src: "../../../src/fonts/geist.woff2",
  weight: "100 900",
  preload: false,
  adjustFontFallback: false,
});

const instrument = localFont({
  src: "../../../src/fonts/instrument-sans.woff2",
  weight: "400 700",
  preload: false,
  adjustFontFallback: false,
});

const jetbrains = localFont({
  src: "../../../src/fonts/jetbrains-mono.woff2",
  weight: "100 800",
  preload: false,
  adjustFontFallback: false,
});

const { families } = labCopy;

export const displays = [
  { id: "anybody", name: families.anybody, font: "var(--font-display)", widths: [112, 124] as const },
  { id: "bricolage", name: families.bricolage, font: bricolage.style.fontFamily, widths: [88, 100] as const },
  { id: "unbounded", name: families.unbounded, font: unbounded.style.fontFamily, heroSize: "15.5cqi" },
  { id: "syne", name: families.syne, font: syne.style.fontFamily, heroSize: "13.7cqi" },
];

export const bodies = [
  { id: "host", name: families.host, font: "var(--font-body)" },
  { id: "instrument", name: families.instrument, font: instrument.style.fontFamily },
  { id: "geist", name: families.geist, font: geist.style.fontFamily },
];

export const monos = [
  { id: "geist-mono", name: families.geistMono, font: "var(--font-mono)" },
  { id: "jetbrains", name: families.jetbrains, font: jetbrains.style.fontFamily },
];
