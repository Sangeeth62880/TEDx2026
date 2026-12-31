"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { documentBox } from "@/lib/documentBox";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { artwork, navigationSections, siteCopy } from "@/content/content";
import { followAnchor, NavLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { RouteLink } from "./RouteStage";
import { MobileMenu } from "./MobileMenu";
import styles from "./site-header.module.css";

export function SiteHeader({ merch = false, tickets = false, team = false, ambassador = false, coupons = false }: { merch?: boolean; tickets?: boolean; team?: boolean; ambassador?: boolean; coupons?: boolean }) {
  const route = tickets ? "tickets" : merch ? "merch" : team ? "team" : ambassador ? "ambassador" : coupons ? "coupons" : undefined;
  const hrefFor = (id: string) => id === "merch" || id === "tickets" || id === "team" ? `/${id}` : `${route ? "/" : ""}#${id}`;
  const header = useRef<HTMLElement>(null);
  const rail = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState<string | undefined>(route);

  useEffect(() => {
    const mast = header.current!;
    const title = document.getElementById("theme");
    const sections = Array.from(document.querySelectorAll<HTMLElement>("main [data-hud-name][id]"));
    let lastY = Math.max(0, window.scrollY);
    let turningPoint = lastY;
    let goingUp = false;
    let visible = true;
    let activeId: string | undefined;

    const titleBox = title && documentBox(title);
    const sectionBoxes = sections.map(section => ({ id: section.id, box: documentBox(section === document.querySelector("#journey") && section.parentElement?.classList.contains("pin-spacer") ? section.parentElement : section) }));
    const footer = route === "team" && document.getElementById("footer");
    const footerBox = footer && documentBox(footer);
    let mastHeight = mast.offsetHeight;
    function update() {
      const y = Math.max(0, window.scrollY);
      const nearTop = y <= 32;
      const titleBounds = titleBox && titleBox.read(y);
      const clearOfTitle = !titleBounds || titleBounds.top >= mastHeight || titleBounds.bottom <= 0;
      if (y !== lastY) {
        const up = y < lastY;
        if (up !== goingUp) {
          turningPoint = lastY;
          goingUp = up;
        }
        if (Math.abs(y - turningPoint) >= 12) visible = up;
        lastY = y;
      }
      // The Team page keeps its department index docked under the header, until the full-screen footer needs the room.
      if (nearTop || (footerBox && footerBox.read(y).top > mastHeight)) visible = true;
      mast.toggleAttribute("data-retracted", !(nearTop || (visible && clearOfTitle)));
      const section = sectionBoxes.findLast(section => section.box.read(y).top <= innerHeight * .44)?.id;
      const id = route ?? (section === "past-speakers" ? "speakers" : section);
      if (id !== activeId) {
        activeId = id;
        setActive(id);
      }
    }
    function measure() {
      titleBox?.measure();
      if (footerBox) footerBox.measure();
      mastHeight = mast.offsetHeight;
      sectionBoxes.forEach(section => section.box.measure());
      update();
    }
    // Links land sections full screen, so a header that came back on the way up leaves again.
    function arrive() {
      if (route || window.scrollY <= 32) return;
      lastY = turningPoint = window.scrollY;
      goingUp = visible = false;
      update();
    }
    const tracker = ScrollTrigger.create({ start: 0, end: "max", onUpdate: update, onRefresh: measure });
    window.addEventListener("anchor:arrive", arrive);
    measure();
    return () => {
      window.removeEventListener("anchor:arrive", arrive);
      tracker.kill();
    };
  }, [route]);

  useEffect(() => {
    const region = rail.current!, square = marker.current!;
    function register() {
      const link = region.querySelector<HTMLAnchorElement>('[aria-current="location"]');
      square.hidden = !link || !region.clientWidth;
      if (!link || square.hidden) return;
      const offset = link.pathname === "/tickets" ? 8 : 0;
      square.style.transform = `translateX(${link.offsetLeft - offset}px)`;
    }
    const resize = new ResizeObserver(register);
    resize.observe(region);
    register();
    return () => resize.disconnect();
  }, [active]);

  return <header ref={header} className={styles.header} data-site-header data-reveal>
    <div className={styles.frame} aria-hidden="true" />
    <a className={`label ${styles.skip}`} href={route ? `#${route}` : "#hero"} onClick={followAnchor}>{siteCopy.navigation.skip}</a>
    <RouteLink className={styles.brand} href="/" aria-label={artwork.logo.alt}>
      <Image {...artwork.logo} className={styles.logo} unoptimized />
    </RouteLink>
    <div className={styles.rail} data-nav-rail>
      <nav ref={rail} className={styles.nav} aria-label={siteCopy.navigation.label}>
        <span ref={marker} className={styles.marker} aria-hidden="true" hidden />
        {navigationSections.map(([id, label]) => id === "tickets" ?
          <PrimaryButton key={id} href={hrefFor(id)} active={active === id} clientRoute>{label}</PrimaryButton> :
          <NavLink key={id} href={hrefFor(id)} active={active === id}>{label}</NavLink>)}
      </nav>
      <MobileMenu activeId={active} hrefFor={hrefFor} />
    </div>
  </header>;
}
