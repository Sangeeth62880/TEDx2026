import { clampUnit } from "./baseline";

export function finaleProgress(tickets: DOMRect, footer: DOMRect, height: number) {
  return {
    gather: clampUnit((height * .84 - tickets.top) / (height * .79)),
    restore: clampUnit((height * .94 - footer.top) / (height * .64)),
  };
}
