import { clampUnit } from "./baseline";

export function subjectsTransition(top: number) {
  return clampUnit((.92 - top / innerHeight) / .74);
}
