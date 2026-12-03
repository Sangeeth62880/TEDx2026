import { TicketsPage } from "@/components/event-pages";
import { content, siteCopy } from "@/content/content";

export const metadata = { title: `${siteCopy.tickets} · ${content.event.title}` };

export default function Tickets() {
  return <TicketsPage data={content} />;
}
