export const baselineMedia = "(max-width: 47.99rem)";
export const clampUnit = (n: number) => Math.min(1, Math.max(0, n));

export function baselineCollapse(section: Pick<DOMRect, "bottom">) {
  return clampUnit((innerHeight * .68 - section.bottom) / (innerHeight * .54));
}
