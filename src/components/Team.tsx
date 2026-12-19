"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { siteCopy, tba, type TeamMember } from "@/content/content";
import { motionPriority, useReducedMotion } from "@/lib/motion";
import { passageLengths } from "./speakers/passage";
import { resetRouteScroll } from "@/lib/scroll";
import { scrambleText } from "@/lib/scramble";
import { teamRoster } from "@/lib/teamRoster";
import { PrimaryButton } from "./global/PrimaryButton";
import { TeamPath, type TeamOpening } from "./TeamPath";
import { TeamPortrait } from "./TeamPortrait";
import { useTeamLens } from "./useTeamLens";
import styles from "./team.module.css";

const teamHash = (hash: string) => hash === "#team" || hash.startsWith("#team-");
const pageURL = () => location.pathname + location.search;

export function Team({ members }: { members: TeamMember[] }) {
  const wall = useRef<HTMLDivElement>(null);
  const portraits = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const section = useRef<HTMLElement>(null);
  const tapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touched = useRef(false);
  const current = useRef<TeamOpening | null>(null);
  const closeRequested = useRef(false);
  const previousRestoration = useRef<ScrollRestoration>("auto");
  const [nearWall, setNearWall] = useState(false);
  const [opening, setOpening] = useState<TeamOpening | null>(null);
  const [closing, setClosing] = useState(false);
  const [selected, setSelected] = useState(-1);
  const stopDecryption = useRef<(() => void) | undefined>(undefined);
  const roster = useMemo(() => teamRoster(members), [members]);
  const small = members.length <= 8;
  const reduced = useReducedMotion();

  useTeamLens(wall, portraits, surface, reduced || small || !nearWall);

  useEffect(() => {
    const root = wall.current;
    if (!root || small || reduced || nearWall) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      setNearWall(true);
    }, { rootMargin: "25% 0px" });
    watch.observe(root);
    return () => watch.disconnect();
  }, [small, reduced, nearWall]);

  const setHash = useCallback((index: number) => {
    const slug = roster[index]?.slug;
    if (!slug || !history.state?.teamOverlay || location.hash === "#team-" + slug) return;
    history.replaceState(history.state, "", "#team-" + slug);
  }, [roster]);

  const open = useCallback((index: number, trigger: HTMLElement | null, x: number, y: number, burst: boolean) => {
    if (current.current || small) return;
    previousRestoration.current = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const state = { index, x, y, scroll: scrollY, opener: trigger };
    current.current = state;
    history.pushState({ ...history.state, teamOverlay: true }, "", "#team-" + roster[index].slug);
    if (burst && !reduced) window.dispatchEvent(new CustomEvent("dust:burst", { detail: { x, y } }));
    stopDecryption.current?.();
    setOpening(state);
  }, [roster, small, reduced]);

  const close = useCallback(() => {
    if (!current.current || closeRequested.current) return;
    closeRequested.current = true;
    setClosing(true);
    if (history.state?.teamOverlay) history.back();
  }, []);

  const finish = useCallback(() => {
    if (teamHash(location.hash)) history.replaceState({ ...history.state, teamOverlay: false }, "", pageURL());
    history.scrollRestoration = previousRestoration.current;
    current.current = null;
    closeRequested.current = false;
    clearTimeout(tapTimer.current);
    setSelected(-1);
    setOpening(null);
    setClosing(false);
  }, []);

  useEffect(() => {
    const onBack = () => {
      if (current.current && !history.state?.teamOverlay) {
        closeRequested.current = true;
        setClosing(true);
      }
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);

  useEffect(() => {
    if (small || document.documentElement.hasAttribute("data-route-changing") || !teamHash(location.hash)) return;
    const hash = location.hash;
    const index = hash === "#team" ? 0 : roster.findIndex(entry => "#team-" + entry.slug === hash);
    if (index < 0) return;
    function land() {
      if (current.current || document.documentElement.hasAttribute("data-loading") || document.querySelector(".calibration")) return;
      observer.disconnect();
      if (location.hash !== hash) return;
      const host = section.current!;
      resetRouteScroll(host, false);
      history.replaceState({ ...history.state, teamOverlay: false }, "", pageURL());
      const box = host.getBoundingClientRect();
      open(index, null, innerWidth / 2, Math.min(innerHeight / 2, box.top + box.height / 2), false);
    }
    const observer = new MutationObserver(land);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-loading"] });
    observer.observe(document.body, { childList: true });
    land();
    return () => observer.disconnect();
    // Handle inbound links once. The navigation link subsequently scrolls to the wall.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => {
    stopDecryption.current?.();
    clearTimeout(tapTimer.current);
  }, []);

  function activate(event: MouseEvent<HTMLElement>, index: number, burst: boolean) {
    const trigger = event.currentTarget;
    const box = event.detail === 0 ? trigger.getBoundingClientRect() : undefined;
    open(index, trigger, box ? box.left + box.width / 2 : event.clientX,
      box ? box.top + box.height / 2 : event.clientY, burst);
  }

  function pick(event: MouseEvent<HTMLButtonElement>, index: number) {
    if (touched.current && event.detail !== 0 && !reduced) {
      const { currentTarget, clientX, clientY } = event;
      setSelected(index);
      clearTimeout(tapTimer.current);
      tapTimer.current = setTimeout(() => open(index, currentTarget, clientX, clientY, true), 220);
      return;
    }
    activate(event, index, true);
  }

  function nameReveal(node: HTMLElement, name: string) {
    stopDecryption.current?.();
    const caption = node.querySelector<HTMLElement>("[data-team-name]");
    if (caption && !reduced && name !== "TBA") stopDecryption.current = scrambleText(caption, name, motionPriority.interaction);
  }

  const columns = Math.max(1, Math.ceil(Math.sqrt(members.length * 1.5)));
  const wallStyle = {
    "--columns": columns, "--inline-count": Math.max(1, members.length), "--rows": Math.max(1, Math.ceil(members.length / columns)),
    "--mobile-rows": Math.max(1, Math.ceil(members.length / 3)),
  } as CSSProperties;

  return <>
    <div className={styles.hold} data-team-hold style={{ "--team-run": passageLengths(0).team } as CSSProperties}><section id="team" ref={section} tabIndex={-1} className={styles.section} aria-labelledby="team-heading" data-hud-index="05" data-hud-name={siteCopy.observersName}>
      <div className={styles.wallIntro}>
        <h2 id="team-heading" className="label">{siteCopy.observers}</h2>
        <p className={`display ${styles.total}`}>{String(members.length).padStart(2, "0")}</p>
        <p className="label">{siteCopy.teamCount}</p>
        {!small && <>
          <PrimaryButton onClick={event => activate(event, 0, false)}>{siteCopy.viewTeam}</PrimaryButton>
          <p className={`label ${styles.hint}`}><span>{siteCopy.teamHover}</span><span>{siteCopy.teamTap}</span></p>
        </>}
      </div>
      <div ref={wall} className={`${styles.wall} ${small ? styles.inline : ""}`} style={wallStyle} data-team-wall>
        <div className={styles.contacts} ref={portraits}>
          {(small ? members : roster.map(entry => entry.member)).map((member, index) => {
            const name = tba(member.name), role = tba(member.role);
            const caption = <span className={styles.caption}><span data-team-name>{name}</span><small>{role}</small></span>;
            return small ? <figure key={index} data-team-item>
              <TeamPortrait member={member} sizes="16vw" /><figcaption>{caption}</figcaption>
            </figure> : <button key={roster[index].slug} type="button" className={styles.contact} data-team-item
              data-team-tapped={selected === index ? "" : undefined} data-team-column-end={(index + 1) % columns === 0 ? "" : undefined}
              aria-label={`${name}, ${role}`} data-cursor="media" data-cursor-label={siteCopy.resolve}
              onPointerEnter={event => { if (event.pointerType !== "touch") nameReveal(event.currentTarget, name); }}
              onPointerDown={event => { touched.current = event.pointerType === "touch"; }}
              onFocus={event => { if (!touched.current) nameReveal(event.currentTarget, name); }}
              onClick={event => pick(event, index)}>
              <TeamPortrait member={member} lens={!small} sizes="(max-width: 47.99rem) 25vw, 13vw" />
              <span aria-hidden="true">{caption}</span>
            </button>;
          })}
        </div>
        {!small && !reduced && nearWall && <canvas ref={surface} data-team-lens="wall" aria-hidden="true" hidden />}
      </div>
    </section></div>
    {opening && <TeamPath roster={roster} opening={opening} closing={closing} close={close} finish={finish} setHash={setHash} />}
  </>;
}
