import { siteCopy, tba, type TeamMember } from "@/content/content";
import styles from "./team.module.css";

export function TeamPortrait({ member, sizes }: { member: TeamMember; sizes: string }) {
  const { photo, name } = member;
  const label = tba(name);
  if (!photo) {
    const initials = label === "TBA" ? label : label.split(/\s+/).map(word => word[0]).filter(Boolean);
    return <span className={`team-initials ${styles.initials}`} aria-hidden="true">{Array.isArray(initials) ? [initials[0], initials.length > 1 ? initials.at(-1) : ""].join("").toUpperCase() : initials}</span>;
  }
  const set = (format: string) => [640, 1280, 2000].map(width => `${photo.base}-${width}.${format} ${width}w`).join(", ");
  return <picture className={styles.portrait}>
    <source srcSet={set("avif")} sizes={sizes} type="image/avif" />
    <img src={`${photo.base}-640.webp`} srcSet={set("webp")} sizes={sizes} width={photo.width} height={photo.height}
      decoding="async" loading="lazy" alt={photo.alt || label || siteCopy.teamDisplay} />
  </picture>;
}
