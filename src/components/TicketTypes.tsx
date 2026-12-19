"use client";

import { useEffect, useState } from "react";
import type { TicketStatus, TicketType } from "@/config/tickets";
import { content, siteCopy, tba } from "@/content/content";
import { formatPrice, getTicketStatus, nextStatusChange } from "@/lib/ticketTypes";
import { useReferralQuery } from "@/lib/useReferralQuery";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { PrimaryButton } from "./global/PrimaryButton";
import { SliceReveal } from "./global/TextEffects";
import styles from "./tickets.module.css";

const statusLabels: Record<TicketStatus, string> = {
  open: "Open",
  sold_out: siteCopy.soldOut,
  coming_soon: "Coming soon",
  closed: "Closed",
};

const longestTimeout = 2 ** 31 - 1;
const saleDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** The visitor's clock, moved on when a sale window opens or closes. `renderedAt` keeps hydration in step with the server. */
function useSaleClock(types: TicketType[], renderedAt: number) {
  const [now, setNow] = useState(renderedAt);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update() {
      const time = Date.now();
      setNow(time);
      const next = nextStatusChange(types, time);
      if (next !== undefined) timer = setTimeout(update, Math.min(next - time, longestTimeout));
    }
    update();
    return () => clearTimeout(timer);
  }, [types]);
  return now;
}

export function TicketTypes({ types, renderedAt }: { types: TicketType[]; renderedAt: number }) {
  const now = useSaleClock(types, renderedAt);
  const query = useReferralQuery();
  const statuses = types.map(type => getTicketStatus(type, now));
  const overall = (["open", "coming_soon", "sold_out"] as const).find(status => statuses.includes(status)) ?? "closed";
  const displayDate = tba(content.event.date);
  const displayVenue = tba(content.event.venue);

  return (
    <>
      <div className={styles.ground} aria-hidden="true" />
      <SiteHeader tickets />

      <main className={styles.page}>
        <section id="tickets-page" data-route-entry tabIndex={-1} className={styles.section} aria-labelledby="tickets-title">
          <div className={`label ${styles.eyebrowRow}`}>
            <span>06</span>
            <span className={styles.statusBadge} data-status={overall}>{statusLabels[overall]}</span>
          </div>

          <SliceReveal as="h1" text={siteCopy.navigation.tickets.toUpperCase()} id="tickets-title" className={styles.title} />

          <dl className={`label ${styles.metadata}`}>
            <div>
              <dt>{siteCopy.date}</dt>
              <dd data-tba={displayDate === "TBA" || undefined}>
                {displayDate === "TBA" ? displayDate : <time dateTime={content.event.calendarDate}>{displayDate}</time>}
              </dd>
            </div>
            <div>
              <dt>{siteCopy.venue}</dt>
              <dd data-tba={displayVenue === "TBA" || undefined}>{displayVenue}</dd>
            </div>
          </dl>

          <ul className={styles.cards}>
            {types.map((type, index) => {
              const status = statuses[index];
              const description = tba(type.description);
              const sale = status === "coming_soon" && type.saleStart ? `Opens ${saleDate.format(Date.parse(type.saleStart))}`
                : status === "open" && type.saleEnd ? `Until ${saleDate.format(Date.parse(type.saleEnd))}` : undefined;
              return (
                <li key={type.id} className={styles.card} data-ticket-type={type.slug} data-ticket-status={status} aria-labelledby={`ticket-${type.id}`}>
                  <div className={`label ${styles.cardStatus}`}>
                    <span className={styles.statusBadge} data-status={status}>{statusLabels[status]}</span>
                    {sale && <span>{sale}</span>}
                  </div>
                  <h2 id={`ticket-${type.id}`} className={`display ${styles.cardName}`}>{type.name}</h2>
                  <p className={styles.cardPrice}>{formatPrice(type.price)}</p>
                  <p className={styles.cardCopy} data-tba={description === "TBA" || undefined}>{description}</p>
                  <ul className={`label ${styles.cardFacts}`}>
                    <li>{admits(type)}</li>
                    {type.requiresStudentId && <li>Student ID required</li>}
                    {type.perks?.map(perk => <li key={perk}>{perk}</li>)}
                  </ul>
                  {status === "open"
                    ? <PrimaryButton href={`/tickets/${type.slug}${query}`} clientRoute>Buy</PrimaryButton>
                    : <PrimaryButton disabled>{statusLabels[status]}</PrimaryButton>}
                </li>
              );
            })}
          </ul>
        </section>
        <SiteFooter tickets />
      </main>
    </>
  );
}

export function admits({ attendeesPerTicket }: TicketType) {
  return `Admits ${attendeesPerTicket}`;
}
