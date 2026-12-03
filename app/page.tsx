import Image from "next/image";
import { Finale } from "@/components/Finale";
import { MobileMenu } from "@/components/MobileMenu";
import { Team } from "@/components/Team";
import { Speakers } from "@/components/Speakers";
import { About } from "@/components/About";
import { HeroCanvas } from "@/components/HeroCanvas";
import { HeroHeadline } from "@/components/HeroHeadline";
import { NavLink, TextLink } from "@/components/global/Links";
import { PrimaryButton } from "@/components/global/PrimaryButton";
import { artwork, content, siteCopy, type EventStatus, type Speaker } from "@/content/content";
import styles from "./foundation.module.css";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ debug?: string; speakers?: string; team?: string; status?: string }>;
}) {
  const params = await searchParams;
  if (params.debug === "hero") {
    return (
      <main className={styles.debug}>
        <HeroCanvas debug className={styles.canvas} />
      </main>
    );
  }

  let roster = content.team;
  let demo: Speaker[] | undefined;
  if (process.env.NODE_ENV === "development") {
    const sampleSize = ["12", "24", "40"].includes(params.team ?? "") ? Number(params.team) : undefined;
    if (sampleSize || (params.team !== "live" && roster.length === 0)) {
      roster = (await import("@/content/team.fixture")).teamFixture(sampleSize ?? 12);
    }
    if (params.speakers === "redacted") demo = [];
    else if (params.speakers === "mock" || content.speakers.length === 0) {
      demo = (await import("@/content/speakers.mock")).speakerMock;
    }
  }
  const lineup = demo ?? content.speakers.map(speaker => speaker.hidden
    ? { hidden: true, name: "", role: "", org: "", talk: "", bio: "", photo: "" }
    : speaker);
  const statusPreview = process.env.NODE_ENV === "development" &&
    (params.status === "soon" || params.status === "open" || params.status === "soldout") ? params.status as EventStatus : undefined;
  const { event } = content;
  const { about, speakers, tickets } = siteCopy.navigation;

  return (
    <main>
      <div className={styles.page}>
        <header className={styles.masthead}>
          <a href="/" aria-label={artwork.logo.alt}>
            <Image {...artwork.logo} className={styles.logo} unoptimized />
          </a>
          <nav className={styles.nav} aria-label={siteCopy.navigation.label}>
            <NavLink href="#about" index="01">{about}</NavLink>
            <NavLink href="#speakers" index="02">{speakers}</NavLink>
            <PrimaryButton href="#tickets">{tickets}</PrimaryButton>
          </nav>
          <MobileMenu />
        </header>
        <section id="hero" tabIndex={-1} className={styles.subject} aria-labelledby="theme" data-hud-index="01" data-hud-name={siteCopy.subject}>
          <p className={`label ${styles.eyebrow}`}>
            <span>{siteCopy.theme} {event.title}</span>
            <span>{event.date}</span>
            <span>{event.venue}</span>
          </p>
          <div id="hero-plane" className={styles.plane} aria-hidden="true"><noscript><img src={artwork.subject.src} alt="" /></noscript></div>
          <div className={styles.registration}>
            <HeroHeadline title={event.title} />
            <div className={styles.explore}>
              <TextLink href="#speakers">{siteCopy.exploreSpeakers}</TextLink>
            </div>
          </div>
        </section>
        <HeroCanvas className={styles.canvas} />
      </div>
      <div className={styles.continuation}>
        <About />
        <Speakers speakers={lineup} />
        <Team members={roster} />
        <Finale statusPreview={statusPreview} />
      </div>
    </main>
  );
}
