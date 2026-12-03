import Image from "next/image";
import { artwork, content, siteCopy } from "@/content/content";
import styles from "./foundation.module.css";

export default function Home() {
  const { event } = content;

  return (
    <main className={styles.page}>
      <header className={styles.masthead}>
        <Image {...artwork.logo} className={styles.logo} unoptimized />
      </header>
      <section className={styles.subject} aria-labelledby="theme">
        <p className={`label ${styles.subjectLabel}`}>{siteCopy.subject}</p>
        <h1 id="theme" className={`display ${styles.title}`}>{event.title}</h1>
        <Image
          {...artwork.subject}
          className={styles.portrait}
          sizes="(max-width: 768px) max(42rem, 208vw), min(79vw, 87rem)"
          fetchPriority="high"
        />
        <dl className={`label ${styles.details}`}>
          <div><dt>{siteCopy.date}</dt><dd>{event.date}</dd></div>
          <div><dt>{siteCopy.venue}</dt><dd>{event.venue}</dd></div>
        </dl>
      </section>
    </main>
  );
}
