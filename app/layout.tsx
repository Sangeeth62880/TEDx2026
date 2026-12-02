import localFont from "next/font/local";
import type { ReactNode } from "react";
import "@/components/static-home.css";

const instrument = localFont({ src: "../src/fonts/instrumentsans.woff2", variable: "--instrument", weight: "400 700", display: "swap" });
const archivo = localFont({ src: "../src/fonts/archivo.woff2", variable: "--display", weight: "850", display: "swap" });

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${instrument.variable} ${archivo.variable}`}><body>{children}</body></html>;
}
