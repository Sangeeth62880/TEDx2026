import styles from "./site-footer.module.css";

/** The hero's word at rest. Each letter sits behind its own baseline, so the footer can raise it from there. */
export function FooterWordmark({ title }: { title: string }) {
  return <div className={styles.wordmark} role="img" aria-label={title} data-footer-wordmark>
    <div className={`display ${styles.word}`} aria-hidden="true">
      {[...title].map((letter, index) => <span key={index} className={styles.slot}><span className={styles.letter} data-footer-letter>{letter}</span></span>)}
    </div>
  </div>;
}
