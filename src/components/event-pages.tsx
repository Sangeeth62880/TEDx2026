import { siteCopy, type SiteContent } from "@/content/content";
import { BookingDetails } from "./booking";
import { DirectoryPage } from "./site-frame";

export function TeamPage({ data }: { data: SiteContent }) {
  const groups = new Map<string, SiteContent["team"]>();
  for (const member of data.team) {
    const group = member.group ?? "";
    const list = groups.get(group);
    if (list) list.push(member);
    else groups.set(group, [member]);
  }
  const showPortraits = data.team.every(member => member.portrait);

  return (
    <DirectoryPage path="/team" title={siteCopy.team} data={data}>
      {groups.size === 0 && <p>{siteCopy.teamPending}</p>}
      {[...groups].map(([group, members]) => (
        <section className="credit-group" key={group} aria-label={group || siteCopy.team}>
          {group && <h2>{group}</h2>}
          <ul className="credits" role="list">
            {members.map(({ name, role, portrait }) => (
              <li key={`${name}:${role}`}>
                {showPortraits && portrait && <img src={portrait.src} alt={portrait.alt} loading="lazy" />}
                <div><strong>{name}</strong><p>{role}</p></div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </DirectoryPage>
  );
}

export function StorePage({ data }: { data: SiteContent }) {
  const { items } = data.merch;
  const store = data.links.store;
  return (
    <DirectoryPage path="/merch" title={siteCopy.store} data={data}>
      {items.length === 0 && !store && <p>{siteCopy.storePending}</p>}
      {store && <a className="directory-link" href={store.url}>{store.label}</a>}
      {items.length > 0 && <ul className="merch-list" role="list">
        {items.map(({ name, photo, priceLabel, purchase }) => (
          <li key={name}>
            <figure><img src={photo.src} alt={photo.alt} loading="lazy" /></figure>
            <h2>{name}</h2>
            {priceLabel && <p>{priceLabel}</p>}
            {purchase && <a className="directory-link" href={purchase.url}>{purchase.label}</a>}
          </li>
        ))}
      </ul>}
    </DirectoryPage>
  );
}

export function TicketsPage({ data }: { data: SiteContent }) {
  return (
    <DirectoryPage path="/tickets" title={siteCopy.tickets} data={data}>
      <BookingDetails event={data.event} map={data.links.map} />
    </DirectoryPage>
  );
}
