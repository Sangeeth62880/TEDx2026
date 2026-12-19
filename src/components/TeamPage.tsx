"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { content, siteCopy, tba } from "@/content/content";
import { members, teamGroups, teamPage, type TeamMember } from "@/data/team";
import { documentBox } from "@/lib/documentBox";
import { useReducedMotion } from "@/lib/motion";
import { navigationEase, scrollToSection } from "@/lib/scroll";
import { PrimaryButton } from "./global/PrimaryButton";
import { connectBaselineField } from "./team/BaselineField";
import styles from "./team.module.css";

const { columns, header, hover, nav, tiles } = teamPage;
const pad = (value: number) => String(value).padStart(2, "0");
const total = pad(members.length);

const variables = {
  "--columns-desktop": columns.desktop, "--columns-tablet": columns.tablet, "--columns-mobile": columns.mobile,
  "--gap": `${teamPage.gapPx}px`, "--hover-ms": `${hover.ms}ms`, "--dim": hover.dim, "--mark-ms": `${nav.markMs}ms`,
  "--enter-after": `${header.gridMs}ms`, "--rise-ms": `${header.riseMs}ms`, "--rise": `${header.risePx}px`, "--stagger": `${header.staggerMs}ms`,
  "--tile-step": `${tiles.staggerMs}ms`, "--tile-ms": `${tiles.fadeMs}ms`, "--tile-from": tiles.scaleFrom,
} as CSSProperties;

/** False while a route transition still covers the page. */
const uncovered = () => {
  const { routeChanging, routeClearing } = document.documentElement.dataset;
  return routeChanging === undefined || routeClearing !== undefined;
};

function Portrait({ photo, alt, focus, eager }: { photo: NonNullable<TeamMember["photo"]>; alt: string; focus: string; eager: boolean }) {
  const set = (format: string) => [480, 800].map(edge =>
    `${photo.base}-tile-${edge}.${format} ${Math.round(photo.width * edge / Math.max(photo.width, photo.height))}w`).join(", ");
  const sizes = "(max-width: 47.99rem) 46vw, (max-width: 63.99rem) 24vw, 15vw";
  return <picture>
    <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
    <img src={`${photo.base}-tile-800.webp`} srcSet={set("webp")} sizes={sizes} width={photo.width} height={photo.height}
      alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" style={{ objectPosition: focus }} />
  </picture>;
}

function Tile({ member, eager }: { member: TeamMember; eager: boolean }) {
  const name = tba(member.name), role = tba(member.role), label = member.photoAlt || `${name}, ${role}`;
  const body = <>
    <span className={styles.frame}>
      <span className={styles.plus} aria-hidden="true" />
      <span className={styles.photo} data-photo>
        {member.photo && <Portrait photo={member.photo} alt={label} focus={member.focus ?? teamPage.defaultFocus} eager={eager} />}
      </span>
      <span className={`${styles.cross} ${styles.corner}`} aria-hidden="true" />
    </span>
    <span className={styles.caption} aria-hidden={member.photo ? true : undefined}>
      <span className={`display ${styles.name}`}>{name}</span>
      <span className={styles.role}>{role}{member.linkedin && <span aria-hidden="true"> ↗</span>}</span>
    </span>
  </>;
  // Unlinked tiles take focus too, so the keyboard reaches the same name and role as the pointer.
  return member.linkedin
    ? <a className={styles.tile} href={member.linkedin} target="_blank" rel="noopener noreferrer" data-cursor="link">{body}</a>
    : <div className={styles.tile} role="group" aria-label={label} tabIndex={0}>{body}</div>;
}

function Group({ group, first }: { group: typeof teamGroups[number]; first: boolean }) {
  const root = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const section = root.current!, list = section.querySelector("ul")!;
    const ready = new AbortController();
    for (const photo of list.querySelectorAll<HTMLElement>("[data-photo]")) {
      const image = photo.querySelector("img");
      const show = () => { photo.dataset.photo = "ready"; };
      if (!image || image.complete) show();
      else {
        image.addEventListener("load", show, { signal: ready.signal });
        image.addEventListener("error", show, { signal: ready.signal });
      }
    }
    let seen: IntersectionObserver | undefined;
    const watch = () => {
      seen = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        seen?.disconnect();
        // The wave runs along the diagonals of whatever grid this breakpoint uses.
        const across = getComputedStyle(list).gridTemplateColumns.split(" ").length;
        [...list.children].forEach((tile, index) => {
          (tile as HTMLElement).style.setProperty("--order", String(index % across + Math.floor(index / across)));
        });
        section.dataset.seen = "";
      }, { threshold: tiles.threshold });
      seen.observe(section);
    };
    if (uncovered()) watch();
    else for (const event of ["route:clearing", "route:revealed"])
      window.addEventListener(event, () => { if (!seen) watch(); }, { signal: ready.signal });
    return () => { ready.abort(); seen?.disconnect(); };
  }, [reduced]);

  return <section ref={root} id={group.id} tabIndex={-1} className={styles.group} aria-labelledby={`${group.id}-heading`} data-team-group>
    <h2 id={`${group.id}-heading`}>
      <span className={`display ${styles.groupName}`}>{group.name}</span> <span className={`label ${styles.count}`}>{pad(group.members.length)}</span>
    </h2>
    <ul className={styles.tiles} role="list">
      {group.members.map(member => <li key={member.id}><Tile member={member} eager={first} /></li>)}
    </ul>
  </section>;
}

function DepartmentIndex() {
  const list = useRef<HTMLUListElement>(null);
  const mark = useRef<HTMLLIElement>(null);
  const [active, setActive] = useState(teamGroups[0]?.id);

  useEffect(() => {
    const boxes = teamGroups.map(({ id }) => ({ id, box: documentBox(document.getElementById(id)!) }));
    const update = () => {
      const y = scrollY, line = innerHeight * nav.activeAt;
      setActive((boxes.findLast(({ box }) => box.read(y).top <= line) ?? boxes[0]).id);
    };
    const measure = () => { boxes.forEach(({ box }) => box.measure()); update(); };
    const tracker = ScrollTrigger.create({ id: "team-index", start: 0, end: "max", onUpdate: update, onRefresh: measure });
    measure();
    return () => tracker.kill();
  }, []);

  useLayoutEffect(() => {
    const root = list.current!;
    const place = () => {
      const item = root.querySelector<HTMLElement>('[aria-current="true"]')!;
      mark.current!.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop + Math.min(item.offsetHeight, 32) / 2}px)`;
      if (root.scrollWidth > root.clientWidth) root.scrollTo({ left: item.offsetLeft - (root.clientWidth - item.offsetWidth) / 2, behavior: "smooth" });
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(root);
    return () => resize.disconnect();
  }, [active]);

  function go(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const section = document.getElementById(id);
    if (!section) return;
    event.preventDefault();
    // Replace, so Back leaves the page instead of stepping through departments.
    history.replaceState(history.state, "", "#" + id);
    section.focus({ preventScroll: true });
    scrollToSection(section, { duration: nav.scrollS, easing: navigationEase });
  }

  return <nav className={styles.index} aria-label={teamPage.index}>
    <ul ref={list} role="list">
      {teamGroups.map(group => <li key={group.id}>
        <a href={`#${group.id}`} className="label" aria-current={group.id === active || undefined} data-cursor="link" onClick={event => go(event, group.id)}>
          <span>{group.name}</span><span className={styles.count}>{pad(group.members.length)}</span>
        </a>
      </li>)}
      <li ref={mark} className={styles.mark} role="presentation" aria-hidden="true"><span className={styles.cross} /></li>
    </ul>
  </nav>;
}

export function TeamPage() {
  const field = useRef<HTMLCanvasElement>(null);
  const count = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const date = tba(content.event.date);

  useEffect(() => connectBaselineField(field.current!, uncovered, reduced), [reduced]);

  useEffect(() => {
    const node = count.current!;
    if (reduced) return;
    const state = { value: 0 };
    let tween: gsap.core.Tween | undefined;
    const start = () => {
      tween ??= gsap.to(state, {
        value: members.length, duration: header.countMs / 1000, delay: (header.gridMs + header.staggerMs) / 1000, ease: "power2.out",
        onUpdate: () => { node.textContent = pad(Math.round(state.value)); },
      });
    };
    node.textContent = pad(0);
    const events = ["route:clearing", "route:revealed"];
    if (uncovered()) start();
    else events.forEach(event => window.addEventListener(event, start));
    return () => {
      events.forEach(event => window.removeEventListener(event, start));
      tween?.kill();
      node.textContent = total;
    };
  }, [reduced]);

  return <div id="team" data-route-entry tabIndex={-1} className={styles.team} style={variables}>
    <header className={styles.head}>
      <canvas ref={field} className={styles.field} aria-hidden="true" data-baseline-field />
      <h1 className={`label ${styles.enter}`}>{teamPage.label}</h1>
      <p ref={count} className={`display ${styles.total} ${styles.enter}`} data-team-total>{total}</p>
      <p className={`label ${styles.enter}`}>{teamPage.line}</p>
      <p className={`label ${styles.hint} ${styles.enter}`}>{teamPage.hint}</p>
    </header>
    <div className={styles.body}>
      <DepartmentIndex />
      <div className={styles.groups}>
        {teamGroups.map((group, index) => <Group key={group.id} group={group} first={index === 0} />)}
      </div>
    </div>
    {date !== "TBA" && <div className={styles.signOff}>
      <p className="display">{teamPage.signOff(date)}</p>
      <PrimaryButton href="/tickets" clientRoute>{siteCopy.navigation.tickets}</PrimaryButton>
    </div>}
  </div>;
}
