import { siteCopy, tba, type TeamMember } from "@/content/content";
import { DustImage } from "./DustImage";
import styles from "./team.module.css";

export function TeamPortrait({ member, sizes, lens = true }: { member: TeamMember; sizes: string; lens?: boolean }) {
  const { photo, name } = member;
  const label = tba(name);
  if (!photo) {
    const initials = label === "TBA" ? label : label.split(/\s+/).map(word => word[0]).filter(Boolean);
    return <span className={`team-initials ${styles.initials}`} aria-hidden="true">{Array.isArray(initials) ? [initials[0], initials.length > 1 ? initials.at(-1) : ""].join("").toUpperCase() : initials}</span>;
  }
  return <DustImage photo={photo} transition={lens ? "static" : "viewport"} className={styles.portrait}
    imageProps={{ sizes, alt: photo.alt || label || siteCopy.teamDisplay }} />;
}
