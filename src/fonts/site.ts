import localFont from "next/font/local";

export const display = localFont({
  src: "./anybody.woff2",
  variable: "--font-display",
  weight: "100 900",
  preload: true,
  display: "swap",
  adjustFontFallback: false,
});

export const body = localFont({
  src: "./host-grotesk.woff2",
  variable: "--font-body",
  weight: "300 800",
  preload: true,
  display: "swap",
});

export const mono = localFont({
  src: "./geist-mono.woff2",
  variable: "--font-mono",
  weight: "100 900",
  preload: true,
  display: "swap",
  adjustFontFallback: false,
});

export const unbounded = localFont({
  src: "./unbounded.woff2",
  variable: "--font-unbounded",
  weight: "200 900",
  preload: false,
  display: "swap",
  adjustFontFallback: false,
});
