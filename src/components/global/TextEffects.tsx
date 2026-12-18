"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { documentBox } from "@/lib/documentBox";
import { baselineCollapse } from "@/lib/baseline";
import { scrambleText } from "@/lib/scramble";
import styles from "./global.module.css";

type HeadingProps = { text: string; id?: string; className?: string; as?: "h1" | "h2" };

export function SliceRevealBands({ text }: { text: string }) {
  return Array.from({ length: 4 }, (_, band) => <span key={band}>{text}</span>);
}

export function SliceReveal({ text, id, className = "", as: Heading = "h2" }: HeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const clips = useRef<HTMLSpanElement>(null);
  const revealed = useRef(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || revealed.current) return;
    const node = heading.current!;
    const bands = [...clips.current!.children] as HTMLElement[];
    let animation: gsap.core.Tween | undefined;
    let release: (() => void) | undefined;
    function settle() {
      animation?.kill();
      animation = undefined;
      delete node.dataset.slice;
      gsap.set(bands, { clearProps: "transform" });
      release?.();
      release = undefined;
    }

    const enter = () => {
      if (revealed.current || document.documentElement.hasAttribute("data-route-changing")) return;
      revealed.current = true;
      release = claimAnomaly(motionPriority.reveal, settle);
      if (!release) return settle();
      const distance = Math.min(128, window.innerWidth * 0.16);
      node.dataset.slice = "moving";
      animation = gsap.fromTo(bands, {
        x: (index: number) => index % 2 === 0 ? -distance : distance,
      }, {
        x: 0,
        duration: 0.57,
        stagger: 0.035,
        ease: "expo.out",
        onComplete: settle,
      });
    };
    const target = ScrollTrigger.create({ trigger: node, start: "top 86%", once: true, onEnter: enter });
    const routeReveal = () => { if (node.getBoundingClientRect().top < innerHeight * .86) enter(); };
    window.addEventListener("route:revealed", routeReveal);

    if (!revealed.current && node.getBoundingClientRect().top >= window.innerHeight * 0.86) {
      node.dataset.slice = "pending";
    }
    return () => {
      window.removeEventListener("route:revealed", routeReveal);
      target.kill();
      settle();
    };
  }, [reduced]);

  return (
    <Heading ref={heading} className={`display ${styles.slice} ${className}`} id={id}>
      <span className={styles.sliceText}>{text}</span>
      <span className={styles.bands} ref={clips} aria-hidden="true">
        <SliceRevealBands text={text} />
      </span>
    </Heading>
  );
}

export function WordScrub({ text, className, steppedExit = false }: { text: string; className?: string; steppedExit?: boolean }) {
  const root = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const parts = text.split(/(\s+)/u);

  useEffect(() => {
    if (reduced) return;
    const node = root.current!;
    const section = steppedExit ? node.closest("section")! : null;
    const words = [...node.querySelectorAll<HTMLElement>("[data-word]")];
    const sectionBox = section && documentBox(section);
    const hero = section && document.getElementById("hero");
    const heroBox = hero && documentBox(hero);
    const measure = () => { sectionBox?.measure(); heroBox?.measure(); };
    ScrollTrigger.addEventListener("refresh", measure);
    let release: (() => void) | undefined;
    let idle: ReturnType<typeof setTimeout>;
    const clear = () => words.forEach((word) => { word.style.opacity = ""; });
    function relinquish() {
      clearTimeout(idle);
      release?.();
      release = undefined;
    }
    function settle() {
      clear();
      relinquish();
    }
    function paint(progress: number) {
      const exit = sectionBox ? baselineCollapse(sectionBox.read()) : 0;
      const handoff = Boolean(heroBox && heroBox.read().bottom > 0);
      const minimum = section ? .66 : .2;
      words.forEach((word, index) => {
        const entrance = gsap.utils.clamp(0, 1, (progress - index / words.length * 0.68) / 0.32);
        const localExit = gsap.utils.clamp(0, 1, (exit - index / words.length * .28) / .72);
        const visibility = 1 - Math.floor(localExit * 4) / 4;
        const opacity = ((handoff ? minimum : minimum + entrance * (1 - minimum)) * visibility).toFixed(3);
        if (word.style.opacity !== opacity) word.style.opacity = opacity;
      });
    }

    const trigger = ScrollTrigger.create({
      trigger: node,
      start: "top 92%",
      endTrigger: section ?? node,
      end: section ? "top 6%" : "bottom 53%",
      onUpdate: ({ progress }) => {
        if (progress === 0 || progress === 1) {
          relinquish();
          paint(progress);
          return;
        }
        release ??= claimAnomaly(motionPriority.scroll, settle);
        if (!release) return clear();
        paint(progress);
        clearTimeout(idle);
        idle = setTimeout(relinquish, 120);
      },
    });
    const updateExit = () => paint(trigger.progress);
    if (steppedExit) window.addEventListener("scroll", updateExit, { passive: true });
    paint(trigger.progress);
    return () => {
      trigger.kill();
      window.removeEventListener("scroll", updateExit);
      ScrollTrigger.removeEventListener("refresh", measure);
      settle();
    };
  }, [reduced, steppedExit, text]);

  return (
    <p ref={root} className={className}>
      {parts.map((part, index) => index % 2 === 1 ? part : <span key={index} data-word>{part}</span>)}
    </p>
  );
}

export function Decrypt({ text, run, className }: { text: string; run: number; className?: string }) {
  const target = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!run || reduced) return;
    return scrambleText(target.current!, text, motionPriority.interaction);
  }, [run, reduced, text]);

  return (
    <span className={`label ${className ?? ""}`}>
      <span className={styles.srOnly}>{text}</span>
      <span ref={target} aria-hidden="true" data-decrypt-label>{text}</span>
    </span>
  );
}

const drifted = new WeakSet<Document>();

export function WrongLetter({ id, text, className = "" }: HeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shifted = useRef<HTMLSpanElement>(null);
  const chars = Array.from(text);
  const position = chars.findIndex((char, index) => index >= Math.floor(chars.length / 2) && /\p{L}/u.test(char));
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || position < 0) return;
    const node = heading.current!;
    const letter = shifted.current!;
    let release: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout>;

    function settle() {
      clearTimeout(timer);
      delete letter.dataset.drift;
      release?.();
      release = undefined;
    }

    const trigger = ScrollTrigger.create({
      trigger: node,
      start: "top 80%",
      once: true,
      onEnter: () => {
        const document = node.ownerDocument;
        if (drifted.has(document)) return;
        release = claimAnomaly(motionPriority.reveal, settle);
        if (!release) return;
        drifted.add(document);
        letter.dataset.drift = "true";
        timer = setTimeout(settle, 300);
      },
    });

    return () => {
      trigger.kill();
      settle();
    };
  }, [position, reduced]);

  return (
    <h2 className={`display ${className}`} ref={heading} id={id} aria-label={text}>
      {position < 0 ? text : <>{chars.slice(0, position).join("")}<span ref={shifted} className={styles.wrongLetter}>{chars[position]}</span>{chars.slice(position + 1).join("")}</>}
    </h2>
  );
}
