import type { Metadata } from "next";
import type { ReactNode } from "react";
import { artwork, content, siteCopy } from "@/content/content";
import { body, display, mono, unbounded } from "@/fonts/site";
import { HuntCounter } from "@/components/AnomalyMark";
import { RouteStage } from "@/components/RouteStage";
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
  // Parse the guard before the page body. Keeping the payload opaque lets
  // React recover the layout without mounting a client-side script element.
  const guard = `<style>html{background:#0E0D0F;scrollbar-gutter:stable}
          html[data-loading]{overflow:hidden}
          [data-boot-overlay]{display:none}
          html[data-loading]:not([data-calibration-running]) [data-boot-overlay]{display:grid;position:fixed;inset:0;z-index:9999;background:#0E0D0F;align-items:end;padding:0 var(--gutter,24px) 2.9rem;color:#aaa8a5}
          html[data-loading] main,html[data-loading] header,html[data-loading] [data-hud]{visibility:hidden;opacity:0}
          html[data-loading] [data-reveal]{opacity:0}
          html[data-loading]:not([data-calibration-running]) canvas[data-hero-canvas]{opacity:0}
          html[data-loading]:not([data-calibration-running]) .calibration{visibility:hidden}
        </style>
    <script>if(location.pathname==="/" && !(${process.env.NODE_ENV === "development"} && new URLSearchParams(location.search).get("debug")==="hero")){performance.mark("calibration:document");document.documentElement.dataset.loading="1";}</script>
    <noscript><style>html[data-loading] main,html[data-loading] header{visibility:visible!important}
          [data-boot-overlay]{display:none!important}
          html[data-loading] [data-reveal]{opacity:1!important}
        </style></noscript>`;
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable} ${unbounded.variable}`}>
      <body>
        <div hidden dangerouslySetInnerHTML={{ __html: guard }} />
        <div data-boot-overlay className="label">{siteCopy.calibrating}</div>
        <RouteStage>{children}<PersistentStage className={styles.canvas} /><HuntCounter /></RouteStage>
      </body>
    </html>
  );
}
