import { openingCopy, siteCopy, type SiteContent } from "@/content/content";
import { HeroOpening } from "./opening/hero-opening";
import { AboutFigure } from "./about-figure";
import { SpeakerLineup } from "./speaker-lineup";
import { JourneyArchive } from "./journey-archive";
import { BookAction, BookingDetails, EventFacts } from "./booking";
import { SiteFooter, SiteHeader } from "./site-frame";

export function StaticHome({ data }: { data: SiteContent }) {
  const { event, speakers, journey, gallery, links } = data;
  const hasAbout = Boolean(event.about || event.aboutFigure);
  const hasSpeakers = Boolean(speakers.length || data.lineupStatus);
  const hasHeroDetails = Boolean(event.schedule || event.venue || event.booking.state === "open");

  return (
    <div className="anomaly" id="top">
      <SiteHeader data={data} path="/" />
      <main id="main-content" tabIndex={-1}>
        <section className={event.hero ? "opening opening-with-art shell" : "opening shell"} aria-labelledby="title">
          <div className="register" aria-hidden="true" />
          {event.lockup && event.hero?.particleCutout && (
            <HeroOpening mark={event.lockup.src} cutout={event.hero.particleCutout} label={openingCopy.skip} />
          )}
          {event.hero && <div className="opening-image">
            <img src={event.hero.portrait.src} alt={event.hero.portrait.alt}
              width={event.hero.portrait.width} height={event.hero.portrait.height} fetchPriority="high" />
          </div>}
          <h1 id="title" tabIndex={-1}>{event.theme}</h1>
          {hasHeroDetails && <div className="opening-details">
            <EventFacts event={event} />
            <BookAction booking={event.booking} />
          </div>}
        </section>
        {hasAbout && <section className="section shell about" id="about">
          <div><h2>{siteCopy.aboutTitle}</h2>{event.about && <p>{event.about}</p>}</div>
          {event.aboutFigure && <AboutFigure figure={event.aboutFigure} />}
        </section>}
        {hasSpeakers && <section className="section shell" id="speakers">
          <h2>{siteCopy.speakers}</h2>
          {speakers.length > 0 ? <SpeakerLineup speakers={speakers} /> : <p>{data.lineupStatus}</p>}
        </section>}
        {journey.length > 0 && <section className="section shell journey" id="journey">
          <h2>{siteCopy.journeyTitle}</h2>
          <JourneyArchive editions={[...journey].sort((a, b) => a.year - b.year).map(edition => ({
            ...edition,
            figures: gallery.filter(item => item.editionId === edition.id),
          }))} />
        </section>}
        <section className="section shell booking" id="booking">
          <h2>{siteCopy.tickets}</h2>
          <BookingDetails event={event} map={links.map} />
        </section>
      </main>
      <SiteFooter data={data} />
    </div>
  );
}
