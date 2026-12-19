import type { Metadata } from "next";
import { content, siteCopy, tba } from "@/content/content";
import { Cursor } from "@/components/global/Cursor";
import { SliceReveal } from "@/components/global/TextEffects";
import { MerchCatalog } from "@/components/MerchCatalog";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import styles from "@/components/merch.module.css";

export const metadata: Metadata = { title: siteCopy.navigation.merch };

export default function MerchPage() {
  const info = tba(siteCopy.merchInfo);
  return <>
    <div className={styles.ground} aria-hidden="true" />
    <SiteHeader merch />
    <Cursor />
    <main className={styles.page}>
      <section id="merch" data-route-entry tabIndex={-1} aria-labelledby="merch-title">
        <div className={styles.intro}>
          <SliceReveal as="h1" text={siteCopy.merchTitle} id="merch-title" className={styles.title} />
          <div className={styles.introMeta}>
            <p className="label" data-tba={info === "TBA" || undefined}>{info}</p>
            <span className="label">{String(content.merch.length).padStart(2, "0")}</span>
          </div>
        </div>
        <MerchCatalog />
      </section>
      <SiteFooter />
    </main>
  </>;
}
