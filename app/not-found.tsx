import { LatticeMark } from "@/components/LatticeMark";
import { TextLink } from "@/components/global/Links";
import { siteCopy } from "@/content/content";
import styles from "./not-found.module.css";

export default function NotFound() {
  return <main className={styles.missing}>
    <h1 className="display">{siteCopy.anomalyDetected}</h1>
    <div className={styles.lattice}><LatticeMark cols={18} rows={8} missing /></div>
    <TextLink href="/">{siteCopy.returnHome}</TextLink>
  </main>;
}
