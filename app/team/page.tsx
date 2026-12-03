import { TeamPage } from "@/components/event-pages";
import { content, siteCopy } from "@/content/content";

export const metadata = { title: `${siteCopy.team} · ${content.event.title}` };

export default function Team() {
  return <TeamPage data={content} />;
}
