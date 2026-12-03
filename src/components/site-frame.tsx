import type { ReactNode } from "react";
import { siteCopy, type SiteContent } from "@/content/content";

type PagePath = "/" | "/team" | "/merch" | "/tickets";

export function SiteHeader({ data, path }: { data: SiteContent; path: PagePath }) {
  const { event } = data;
  const home = path === "/" ? "" : "/";
  const items = [
    (event.about || event.aboutFigure) && { href: `${home}#about`, label: siteCopy.about },
    (data.speakers.length || data.lineupStatus) && { href: `${home}#speakers`, label: siteCopy.speakers },
    data.journey.length > 0 && { href: `${home}#journey`, label: siteCopy.journey },
    { href: "/team", label: siteCopy.team },
    { href: "/merch", label: siteCopy.store },
    { href: "/tickets", label: siteCopy.tickets },
  ];

  return (
    <header className="masthead shell">
      <a className="skip-content" href="#main-content">{siteCopy.skipContent}</a>
      <a className="site-mark" href="/" aria-label={event.title}>
        {event.lockup ? <img src={event.lockup.src} alt={event.lockup.alt} width={event.lockup.width} height={event.lockup.height} /> : event.title}
      </a>
      <nav aria-label={siteCopy.navigation}>
        {items.map(item => item && <a key={item.href} href={item.href}
          aria-current={item.href === path ? "page" : undefined}>{item.label}</a>)}
      </nav>
    </header>
  );
}

export function SiteFooter({ data }: { data: SiteContent }) {
  const { event, links } = data;
  const contacts = [...links.contacts, ...links.social];
  if (!contacts.length && !event.footerCopy) return null;

  return (
    <footer className="site-footer shell" id="contact">
      <div>
        <h2>{siteCopy.contact}</h2>
        {event.footerCopy && <p>{event.footerCopy}</p>}
      </div>
      {contacts.length > 0 && <ul aria-label={siteCopy.contactLinks}>
        {contacts.map(link => <li key={link.url}><a href={link.url}>{link.label}</a></li>)}
      </ul>}
    </footer>
  );
}

export function DirectoryPage({ path, title, data, children }: {
  path: Exclude<PagePath, "/">;
  title: string;
  data: SiteContent;
  children: ReactNode;
}) {
  return (
    <div className="anomaly directory">
      <SiteHeader data={data} path={path} />
      <main className="directory-main shell" id="main-content" tabIndex={-1}>
        <h1>{title}</h1>
        {children}
      </main>
      <SiteFooter data={data} />
    </div>
  );
}
