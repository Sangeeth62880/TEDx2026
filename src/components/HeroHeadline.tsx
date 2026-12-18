import styles from "../../app/foundation.module.css";

export function HeroHeadline({ title }: { title: string }) {
  return (
    <h1 id="theme" data-reveal className={`display ${styles.title}`} aria-label={title}>
      {[...title].map((letter, index) => (
        <span className={styles.glyph} key={index}>{letter}</span>
      ))}
    </h1>
  );
}
