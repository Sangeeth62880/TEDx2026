"use client";

import { useEffect, useState } from "react";
import { SHOW_CLOSED_TICKETS, type TicketStatus, type TicketType } from "@/config/tickets";
import { content, siteCopy, tba } from "@/content/content";
import { formatPrice, getTicketStatus, nextStatusChange } from "@/lib/ticketTypes";
import { useReferralQuery } from "@/lib/useReferralQuery";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { Corners } from "./global/Corners";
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
const saleDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "Asia/Kolkata" });

function statusLine({ saleStart, saleEnd }: TicketType, status: TicketStatus) {
  if (status === "coming_soon" && saleStart) return `Opens ${saleDate.format(Date.parse(saleStart))}`;
  if (status === "open" && saleEnd) return `Open · until ${saleDate.format(Date.parse(saleEnd))}`;
  return statusLabels[status];
}

/** Why a ticket's own address sent the visitor back here. */
const notices: Record<string, string> = {
  sold_out: "That ticket is sold out",
  coming_soon: "That ticket is not on sale yet",
  closed: "That ticket is closed",
  not_found: "Ticket not found",
};

/** Read once and taken out of the address, so a reload or a shared link does not repeat it. */
function useNotice() {
  const [notice, setNotice] = useState<string>();
  useEffect(() => {
    const url = new URL(location.href), reason = url.searchParams.get("notice");
    if (reason === null) return;
    if (Object.hasOwn(notices, reason)) setNotice(notices[reason]);
    url.searchParams.delete("notice");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }, []);
  return notice;
}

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
  const notice = useNotice();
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

          {notice && <p className={`label ${styles.notice}`} role="status">{notice}</p>}

          <ul className={styles.cards}>
            {types.map((type, index) => {
              const status = statuses[index];
              if (status === "closed" && !SHOW_CLOSED_TICKETS) return null;
              const description = tba(type.description);
              return (
                <li key={type.id} className={styles.card} data-ticket-type={type.slug} data-ticket-status={status} aria-labelledby={`ticket-${type.id}`}>
                  <span className={styles.cardCorners} aria-hidden="true"><Corners /></span>
                  <h2 id={`ticket-${type.id}`} className={`display ${styles.cardName}`}>{type.name}</h2>
                  <p className={`display ${styles.cardPrice}`}>{formatPrice(type.price)}</p>
                  <p className={styles.cardCopy} data-tba={description === "TBA" || undefined}>{description}</p>
                  {!!type.perks?.length && <ul className={`label ${styles.cardPerks}`}>
                    {type.perks.map(perk => <li key={perk}>{perk}</li>)}
                  </ul>}
                  <p className={`label ${styles.cardStatus}`}>
                    <span>{statusLine(type, status)}</span>
                    {type.requiresStudentId && <span>Student ID required</span>}
                    {type.attendeesPerTicket > 1 && <span>Admits {type.attendeesPerTicket}</span>}
                  </p>
                  <div className={styles.cardAction}>
                    {status === "open"
                      ? <PrimaryButton href={`/tickets/${type.slug}${query}`} clientRoute>Buy</PrimaryButton>
                      : <PrimaryButton disabled>{status === "coming_soon" ? "Soon" : statusLabels[status]}</PrimaryButton>}
                  </div>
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
