import { preload } from "react-dom";
import { Finale } from "@/components/Finale";
import { SiteHeader } from "@/components/SiteHeader";
import { Team } from "@/components/Team";
import { Speakers } from "@/components/Speakers";
import { About } from "@/components/About";
import { HeroCanvas } from "@/components/HeroCanvas";
import { HeroHeadline } from "@/components/HeroHeadline";
import { RouteLink } from "@/components/RouteStage";
import { Corners, Cursor } from "@/components/global/Cursor";
import { TextLink } from "@/components/global/Links";
import { artwork, content, siteCopy, TODO, tba, type EventStatus } from "@/content/content";
import styles from "./foundation.module.css";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ debug?: string; status?: string }>;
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

  const statusPreview = process.env.NODE_ENV === "development" &&
    (params.status === "soon" || params.status === "open" || params.status === "soldout") ? params.status as EventStatus : undefined;
  const { event } = content;
  const title = tba(event.title);

  return <>
    <SiteHeader />
    <Cursor />
    <RouteLink href="/merch" className={`label ${styles.merchChip}`} data-cursor="link" data-reveal>
      <span aria-hidden="true"><Corners /></span>{siteCopy.merchLive}
    </RouteLink>
    <main>
      <div className={styles.page}>
        <section data-route-entry id="hero" tabIndex={-1} className={styles.subject} aria-labelledby="theme" aria-describedby="hero-artwork" data-hud-index="01" data-hud-name={siteCopy.subject}>
          <p className={`label ${styles.eyebrow}`}>
            <span>{siteCopy.theme} {title}</span>
            <span>{siteCopy.date.toUpperCase()} {tba(event.date)}</span>
            {event.venue !== TODO && <span>{tba(event.venue)}</span>}
          </p>
          <div className={styles.frameInstruments} aria-hidden="true">
            <i className={styles.frameCross} /><i className={styles.frameCross} />
            <i className={styles.frameCross} /><i className={styles.frameCross} />
            <div className={styles.ticksTop} /><div className={styles.ticksRight} />
            <span className={`label ${styles.frameLabel}`}>{siteCopy.subjectFrame}</span>
          </div>
          <div id="hero-plane" className={styles.plane}>
            <div className={styles.fallback} data-hero-fallback>
              <picture>
                <source media="(max-width: 47.99rem)" srcSet={artwork.subject.mobile} />
                <img src={artwork.subject.src} width={artwork.subject.width} height={artwork.subject.height}
                  fetchPriority="high" alt="" />
              </picture>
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
      <div className={styles.continuation}>
        <About />
        <Speakers speakers={content.speakers} />
        <Team members={content.team} />
        <Finale statusPreview={statusPreview} />
      </div>
    </main>
  </>;
}
