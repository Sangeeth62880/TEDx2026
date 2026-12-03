import type { Metadata } from "next";
import type { ReactNode } from "react";
import { artwork, content } from "@/content/content";
import { body, display, mono } from "@/fonts/site";
import { PersistentStage } from "@/components/HeroCanvas";
import styles from "./foundation.module.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${content.event.title} | ${artwork.logo.alt}`,
    template: `%s | ${content.event.title}`,
  },
  description: content.about.statement,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>{children}<PersistentStage className={styles.canvas} /></body>
    </html>
  );
}
