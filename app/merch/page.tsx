import type { Metadata } from "next";
import { content, siteCopy, tba } from "@/content/content";
import { SliceReveal } from "@/components/global/TextEffects";
import { MerchCatalog } from "@/components/MerchCatalog";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getCatalogue } from "@/lib/merchData";
import styles from "@/components/merch.module.css";

export const metadata: Metadata = { title: siteCopy.navigation.merch };

export default async function MerchPage() {
  const products = await getCatalogue();
  const info = tba(siteCopy.merchInfo);
  return <>
    <div className={styles.ground} aria-hidden="true" />
    <SiteHeader merch />
    <main className={styles.page}>
      <section id="merch" data-route-entry tabIndex={-1} aria-labelledby="merch-title">
        <div className={styles.intro}>
          <SliceReveal as="h1" text={siteCopy.merchTitle} id="merch-title" className={styles.title} />
          <p className={`label ${styles.introMeta}`} data-tba={info === "TBA" || undefined}>{info}</p>
        </div>
        <MerchCatalog initial={products} />
      </section>
      <SiteFooter />
    </main>
  </>;
}
