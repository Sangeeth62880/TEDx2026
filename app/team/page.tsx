import type { Metadata } from "next";
import { Cursor } from "@/components/global/Cursor";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TeamPage } from "@/components/TeamPage";
import styles from "@/components/team.module.css";
import { teamPage } from "@/data/team";

export const metadata: Metadata = {
  title: { absolute: teamPage.title },
  description: teamPage.description,
};

export default function Page() {
  return <>
    <SiteHeader team />
    <Cursor />
    <main className={styles.page}>
      <TeamPage />
      <SiteFooter team />
    </main>
  </>;
}
