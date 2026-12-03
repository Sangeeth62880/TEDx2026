import { StorePage } from "@/components/event-pages";
import { content, siteCopy } from "@/content/content";

export const metadata = { title: `${siteCopy.store} · ${content.event.title}` };

export default function Store() {
  return <StorePage data={content} />;
}
