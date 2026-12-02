import { openingCopy, type SiteContent } from "@/content/content";
import { HeroOpening } from "./opening/hero-opening";

export function StaticHome({ data }: { data: SiteContent }) {
  const { event, speakers, journey, gallery, links } = data;
  const booking = event.booking;
  const schedule = event.schedule && new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long", timeStyle: "short", timeZone: event.schedule.timeZone,
  }).format(new Date(event.schedule.startsAt));
  const hasAbout = Boolean(event.about || event.aboutFigure);
  const hasSpeakers = Boolean(speakers.length || data.lineupStatus);
  const hasFooter = Boolean(event.footerCopy || links.contacts.length || links.social.length);
  const hasBooking = Boolean(schedule || event.venue || booking.state !== "unconfirmed");
  const items = [
    hasAbout && { href: "#about", label: "About" },
    hasSpeakers && { href: "#speakers", label: "Speakers" },
    journey.length > 0 && { href: "#journey", label: "Journey" },
    data.team.length > 0 && { href: "/team", label: "Team" },
    links.store && { href: links.store.url, label: links.store.label },
  ];

  return (
    <div className="anomaly" id="top">
      <header className="masthead shell">
        <a className="site-mark" href="/" aria-label={event.title}>
          {event.lockup ? <img src={event.lockup.src} alt={event.lockup.alt} /> : event.title}
        </a>
        {(items.some(Boolean) || booking.state === "open") && (
          <nav aria-label="Main navigation">
            {items.map(item => item && <a key={item.href} href={item.href}>{item.label}</a>)}
            {booking.state === "open" && <a className="ticket" href={booking.action.url}>{booking.action.label}</a>}
          </nav>
        )}
      </header>
      <main>
        <section className={event.hero ? "opening opening-with-art shell" : "opening shell"} aria-labelledby="title">
          <div className="register" aria-hidden="true" />
          {event.lockup && event.hero?.particleCutout && (
            <HeroOpening mark={event.lockup.src} cutout={event.hero.particleCutout} label={openingCopy.skip} />
          )}
          {event.hero && <div className="opening-image"><img src={event.hero.portrait.src} alt={event.hero.portrait.alt} /></div>}
          <h1 id="title" tabIndex={-1}>{event.theme}</h1>
          {hasBooking && <div className="opening-details">
            <div>{schedule && <time dateTime={event.schedule?.startsAt}>{schedule}</time>}{event.venue && <p>{event.venue}</p>}</div>
            {booking.state === "open" && <a className="ticket" href={booking.action.url}>{booking.action.label}</a>}
          </div>}
        </section>
        {hasAbout && <section className="section shell about" id="about">
          <div><h2>About TEDxCUSAT</h2>{event.about && <p>{event.about}</p>}</div>
          {event.aboutFigure && <figure>
            <img src={event.aboutFigure.image.src} alt={event.aboutFigure.image.alt} />
            {event.aboutFigure.caption && <figcaption>{event.aboutFigure.caption}</figcaption>}
          </figure>}
        </section>}
        {hasSpeakers && <section className="section shell" id="speakers">
          <h2>Speakers</h2>
          {data.lineupStatus && <p>{data.lineupStatus}</p>}
          <div className={speakers.length > 1 ? "editorial-index" : undefined}>
            {speakers.length > 1 && <div className="index-links">
              {speakers.map(speaker => <a key={speaker.id} href={`#${speaker.id}`}>{speaker.name}<small>{speaker.role}</small></a>)}
            </div>}
            <div className="index-feature">
              {speakers.map(speaker => <article id={speaker.id} key={speaker.id}>
                {speaker.portrait && <img src={speaker.portrait.src} alt={speaker.portrait.alt} />}
                <h3>{speaker.name}</h3><p>{speaker.role}</p>
                {speaker.talkTitle && <p>{speaker.talkTitle}</p>}
                {speaker.bio && <p>{speaker.bio}</p>}
              </article>)}
            </div>
          </div>
        </section>}
        {journey.length > 0 && <section className="section shell journey" id="journey">
          <h2>Our Journey</h2>
          <div className="editorial-index">
            <div className="index-links">
              {journey.map(edition => <a key={edition.id} href={`#${edition.id}`}>{edition.year}<small>{edition.theme}</small></a>)}
            </div>
            <div className="index-feature">
              {journey.map(edition => <article id={edition.id} key={edition.id}>
                <h3>{edition.year} <span>{edition.theme}</span></h3>
                {edition.description && <p>{edition.description}</p>}
                {gallery.filter(item => item.editionId === edition.id).map(item => <figure key={item.image.src}><img src={item.image.src} alt={item.image.alt}/>{item.caption && <figcaption>{item.caption}</figcaption>}</figure>)}
                {edition.archiveLink && <a href={edition.archiveLink.url}>{edition.archiveLink.label}</a>}
              </article>)}
            </div>
          </div>
        </section>}
        {hasBooking && <section className="section shell booking" id="booking">
          <div><h2>{event.title}</h2>{schedule && <time dateTime={event.schedule?.startsAt}>{schedule}</time>}{event.venue && <p>{event.venue}</p>}</div>
          {booking.state === "open" && <a className="ticket" href={booking.action.url}>{booking.action.label}</a>}
          {booking.state === "closed" && <p>{booking.status}</p>}
        </section>}
      </main>
      {hasFooter && <footer className="section shell" id="contact">
        {event.footerCopy && <p>{event.footerCopy}</p>}
        {[...links.contacts, ...links.social].map(link => <a key={link.url} href={link.url}>{link.label}</a>)}
      </footer>}
    </div>
  );
}
