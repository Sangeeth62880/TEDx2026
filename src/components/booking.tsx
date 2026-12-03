import { siteCopy, type SiteContent } from "@/content/content";

export function EventFacts({ event, map }: {
  event: SiteContent["event"];
  map?: SiteContent["links"]["map"];
}) {
  const { schedule, venue } = event;
  if (!schedule && !venue) return null;

  return (
    <div className="event-facts">
      {schedule && <time dateTime={schedule.startsAt}>
        {new Intl.DateTimeFormat("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone: schedule.timeZone,
          timeZoneName: "short",
        }).format(new Date(schedule.startsAt))}
      </time>}
      {venue && <p>{map ? <a href={map.url} aria-label={`${venue} · ${map.label}`}>{venue}</a> : venue}</p>}
    </div>
  );
}

export function BookAction({ booking }: { booking: SiteContent["event"]["booking"] }) {
  return booking.state === "open" ? <a className="ticket" href={booking.action.url}>{booking.action.label}</a> : null;
}

export function BookingDetails({ event, map }: { event: SiteContent["event"]; map: SiteContent["links"]["map"] }) {
  return (
    <div className="booking-details">
      <EventFacts event={event} map={map} />
      {event.booking.state === "unconfirmed" && <p>{siteCopy.bookingPending}</p>}
      {event.booking.state === "closed" && <p>{event.booking.status}</p>}
      <BookAction booking={event.booking} />
    </div>
  );
}
