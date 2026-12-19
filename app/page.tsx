import type { CSSProperties } from "react";
import { preload } from "react-dom";
import { DustImage } from "@/components/DustImage";
import { PastSpeakers } from "@/components/PastSpeakers";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Speakers } from "@/components/Speakers";
import { Countdown } from "@/components/Countdown";
import { About } from "@/components/About";
import { HeroCanvas } from "@/components/HeroCanvas";
import { HeroHeadline } from "@/components/HeroHeadline";
import { Cursor } from "@/components/global/Cursor";
import { TextLink } from "@/components/global/Links";
import { artwork, content, siteCopy, TODO, tba } from "@/content/content";
import { countdownSection } from "@/data/countdown";
import { pastEditions } from "@/data/pastSpeakers";
import styles from "./foundation.module.css";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ debug?: string }>;
}) {
  const params = process.env.NODE_ENV === "development" ? await searchParams : {};
  if (process.env.NODE_ENV === "development" && params.debug === "hero") {
    return (
      <main className={styles.debug}>
        <HeroCanvas debug className={styles.canvas} />
      </main>
    );
  }

  preload(artwork.hero.portrait, { as: "image", crossOrigin: "anonymous", fetchPriority: "high" });
  preload(artwork.hero.depth, { as: "image", crossOrigin: "anonymous", fetchPriority: "high" });

  const { event } = content;
  const title = tba(event.title);

  return <>
    <SiteHeader />
    <Cursor />
    <main>
      <div className={styles.page}>
        <section data-route-entry id="hero" tabIndex={-1} className={styles.subject} aria-labelledby="theme" aria-describedby="hero-artwork" data-hud-index="01" data-hud-name={siteCopy.subject}>
          <p className={`label ${styles.eyebrow}`}>
            <span>{siteCopy.date.toUpperCase()} {tba(event.date)}</span>
            {event.venue !== TODO && <span>{tba(event.venue)}</span>}
          </p>
          <div className={styles.frameInstruments} aria-hidden="true">
            <i className={styles.frameCross} /><i className={styles.frameCross} />
            <i className={styles.frameCross} /><i className={styles.frameCross} />
            <div className={styles.ticksTop} /><div className={styles.ticksRight} />
          </div>
          <div id="hero-plane" data-content-density className={styles.plane}>
            <div className={styles.fallback} data-hero-fallback>
              <DustImage fallback={artwork.subject.src} mobileSource={artwork.subject.mobile} dimensions={artwork.subject}
                transition="static" imageProps={{ fetchPriority: "high", loading: "eager" }} />
            </div>
          </div>
          <span className={styles.sr} id="hero-artwork">{siteCopy.heroArtwork}</span>
          <div className={styles.registration}>
            <HeroHeadline title={title} />
            <div className={styles.explore}>
              <TextLink href="#speakers">{siteCopy.exploreSpeakers}</TextLink>
            </div>
          </div>
        </section>
      </div>
      <div className={styles.continuation} style={{ "--countdown-hold": `${countdownSection.holdVh}svh`, "--countdown-view": `${100 - countdownSection.peekVh}svh` } as CSSProperties}>
        <About />
        <Speakers />
        <Countdown />
        {pastEditions.length > 0 && <PastSpeakers />}
        <SiteFooter home index={pastEditions.length ? "06" : "05"} />
      </div>
    </main>
  </>;
}
