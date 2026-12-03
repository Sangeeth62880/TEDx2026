import Image from "next/image";
import { HeroCanvas } from "@/components/HeroCanvas";
import { HeroHeadline } from "@/components/HeroHeadline";
import { NavLink, TextLink } from "@/components/global/Links";
import { PrimaryButton } from "@/components/global/PrimaryButton";
import { artwork, content, siteCopy, TODO } from "@/content/content";
import styles from "./foundation.module.css";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ debug?: string }>;
}) {
  if ((await searchParams).debug === "hero") {
    return (
      <main className={styles.debug}>
        <HeroCanvas debug className={styles.canvas} />
      </main>
    );
  }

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
        </header>
        <section id="hero" className={styles.subject} aria-labelledby="theme">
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
        <section id="about" className={styles.about} tabIndex={-1} aria-labelledby="about-heading">
          <h2 id="about-heading" className="label">{siteCopy.about}</h2>
          <p className="display">{content.about.statement}</p>
        </section>
        <section id="speakers" className={styles.anchor} tabIndex={-1} aria-labelledby="speakers-heading">
          <h2 id="speakers-heading" className="label">{speakers}</h2>
          {content.speakers.length === 0 ? <p className="label">{TODO}</p> :
            <ul>{content.speakers.map(({ name, role }) => <li key={name}>{name} · {role}</li>)}</ul>}
        </section>
        <section id="tickets" className={styles.anchor} tabIndex={-1} aria-labelledby="tickets-heading">
          <h2 id="tickets-heading" className="label">{tickets}</h2>
          {event.ticketUrl === TODO ? <p className="label">{TODO}</p> : <TextLink href={event.ticketUrl}>{tickets}</TextLink>}
        </section>
      </div>
    </main>
  );
}
