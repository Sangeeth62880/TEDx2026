import { StaticHome } from "@/components/static-home";
import { content } from "@/content/content";

export const metadata = { title: `${content.event.title} · ${content.event.theme}` };

export default function Home() {
  return <StaticHome data={content} />;
}
