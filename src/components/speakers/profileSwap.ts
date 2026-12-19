import gsap from "gsap";
import { speakersSection } from "@/data/speakers";

const timing = speakersSection.profile;

/**
 * Moves the profile text between speakers: lines slide inside their masks, the red rule draws itself. React decides
 * which profile is active; this only holds the outgoing one on screen while it leaves. A new change takes over from
 * wherever the last one stood.
 */
export function createProfileSwap(profiles: HTMLElement[], start: number) {
  const parts = profiles.map(profile => [...profile.querySelectorAll<HTMLElement>("[data-line] > *")]);
  let shown = start;
  let timeline: gsap.core.Timeline | undefined;

  function clear(index: number) {
    profiles[index].style.removeProperty("visibility");
    gsap.set(parts[index], { clearProps: "transform" });
  }

  function show(index: number, animate: boolean) {
    timeline?.kill();
    timeline = undefined;
    const from = shown;
    shown = index;
    profiles.forEach((_, i) => { if (!animate || (i !== from && i !== index)) clear(i); });
    if (!animate || from === index) return;
    const run = timeline = gsap.timeline({ onComplete: () => { clear(from); clear(index); timeline = undefined; } });
    profiles[from].style.visibility = "visible";
    parts[from].forEach((part, i) => {
      const at = i * timing.outStagger;
      if (part.hasAttribute("data-rule")) run.to(part, { scaleX: 0, duration: timing.out, ease: "power2.in" }, at);
      // A line that had not arrived yet stays hidden rather than crossing its mask.
      else if (Number(gsap.getProperty(part, "yPercent")) > 99) gsap.set(part, { yPercent: -100 });
      else run.to(part, { yPercent: -100, duration: timing.out, ease: "power2.in" }, at);
    });
    parts[index].forEach((part, i) => {
      const [hidden, rest] = part.hasAttribute("data-rule") ? [{ scaleX: 0 }, { scaleX: 1 }] : [{ yPercent: 100 }, { yPercent: 0 }];
      gsap.set(part, hidden);
      run.to(part, { ...rest, duration: timing.in, ease: "power3.out" }, timing.delay + i * timing.inStagger);
    });
  }

  return {
    show,
    destroy() {
      timeline?.kill();
      profiles.forEach((_, i) => clear(i));
    },
  };
}
