import { clampUnit } from "./baseline";

export function finaleProgress(tickets: DOMRect, footer: DOMRect, height: number) {
  return {
    gather: clampUnit((height * .84 - tickets.top) / (height * .79)),
    restore: clampUnit((height * .94 - footer.top) / (height * .64)),
  };
}

export function returnEase(t: number) {
  // Solve x on the cubic Bézier before reading its y coordinate.
  let lo = 0, hi = 1;
  for (let i = 0; i < 16; i++) {
    const u = (lo + hi) / 2, v = 1 - u;
    const x = 3 * v * v * u * .76 + 3 * v * u * u * .24 + u ** 3;
    if (x < t) lo = u; else hi = u;
  }
  const u = (lo + hi) / 2;
  return u * u * (3 - 2 * u);
}
