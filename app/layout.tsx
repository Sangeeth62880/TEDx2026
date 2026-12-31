import type { Metadata } from "next";
import type { ReactNode } from "react";
import { artwork, content } from "@/content/content";
import { body, display, mono } from "@/fonts/site";
import { RouteStage } from "@/components/RouteStage";
import { PersistentStage } from "@/components/HeroCanvas";
import { SiteProvider } from "@/components/SiteProvider";
import { getCatalogue } from "@/lib/merchData";
import { getSite } from "@/lib/siteData";
import styles from "./foundation.module.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${content.event.title} | ${artwork.logo.alt}`,
    template: `%s | ${content.event.title}`,
  },
  description: content.about.statement,
  // Built from the logo by scripts/favicon.py.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [site, products] = await Promise.all([getSite(), getCatalogue()]);
  const merchPhotos = (products ?? []).flatMap(({ photos }) => photos.map(photo => "src" in photo ? { src: photo.src } : { base: photo.base }));
  // Parse the guard before the page body. Keeping the payload opaque lets
  // React recover the layout without mounting a client-side script element.
  const guard = `<style>html{background:#0E0D0F;scrollbar-gutter:stable}
          html[data-loading]{overflow:hidden}
          [data-boot-overlay]{display:none}
          html[data-loading]:not([data-calibration-running]) [data-boot-overlay]{display:block;position:fixed;inset:0;z-index:9999;background:#0E0D0F}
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
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <div hidden dangerouslySetInnerHTML={{ __html: guard }} />
        <div data-boot-overlay aria-hidden="true" />
        <SiteProvider initial={site}>
          <RouteStage merchPhotos={merchPhotos} persistent={<PersistentStage className={styles.canvas} />}>{children}</RouteStage>
        </SiteProvider>
      </body>
    </html>
  );
}
