import { clampUnit } from "./baseline";

export function subjectsTransition(section: HTMLElement) {
  return clampUnit((.92 - section.getBoundingClientRect().top / innerHeight) / .74);
}
