/**
 * Development only, behind `?blankcheck=1`: flags scroll positions where less than `minimum` of the viewport shows
 * content. The caller checks NODE_ENV, so production builds never include this file.
 */
const columns = 16, rows = 10, everyMs = 100, minimum = .4, visibleFrom = .6;

/** Decorative surfaces carry `data-content-density` and set `isDense` while they show enough to count as content. */
export type DenseElement = HTMLElement & { isDense?: boolean };
export type BlankSample = { y: number; content: number; sections: string[]; /** One line per row, "#" where a point hit content. */ map: string[] };

declare global {
  interface Window { blankCheck?: () => BlankSample }
}

const hasText = (element: Element) => [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim());

export function connectBlankCheck() {
  const root = document.documentElement;
  const style = document.head.appendChild(document.createElement("style"));
  // Hit testing skips `pointer-events: none`, which every decorative canvas has.
  style.textContent = `html[data-blank-sampling] * { pointer-events: auto !important; }
    html[data-blank]::after { content: ""; position: fixed; inset: 0; z-index: 99999; border: 4px solid red; pointer-events: none; }`;

  function sample(): BlankSample {
    const opacities = new Map<Element, number>();
    const opacity = (element: Element | null): number => {
      if (!element) return 1;
      let value = opacities.get(element);
      if (value === undefined) opacities.set(element, value = Number(getComputedStyle(element).opacity) * opacity(element.parentElement));
      return value;
    };
    const isContent = (element: Element) => {
      if (opacity(element) < visibleFrom) return false;
      if (element.hasAttribute("data-content-density")) return Boolean((element as DenseElement).isDense);
      if (element instanceof HTMLImageElement) return element.complete && element.naturalWidth > 0;
      return element instanceof HTMLVideoElement || element instanceof HTMLCanvasElement || hasText(element);
    };
    /** Anything behind an opaque surface is not on screen. */
    const covers = (element: Element) => opacity(element) > .95 && /^rgb\(/.test(getComputedStyle(element).backgroundColor);

    root.dataset.blankSampling = "";
    const map: string[] = [];
    for (let row = 0; row < rows; row++) {
      let line = "";
      for (let column = 0; column < columns; column++) {
        let mark = ".";
        for (const element of document.elementsFromPoint((column + .5) / columns * innerWidth, (row + .5) / rows * innerHeight)) {
          if (element.closest("[data-blank-ignore]")) continue;
          if (isContent(element)) { mark = "#"; break; }
          if (covers(element)) break;
        }
        line += mark;
      }
      map.push(line);
    }
    delete root.dataset.blankSampling;
    const sections = [...document.querySelectorAll("main section[id], main [data-route-entry], footer[id]")].filter(element => {
      const box = element.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight;
    }).map(element => element.id);
    return { y: Math.round(scrollY), map, content: map.join("").replaceAll(".", "").length / (columns * rows), sections: [...new Set(sections)] };
  }

  let last = -Infinity, trailing: ReturnType<typeof setTimeout> | undefined;
  function check() {
    trailing = undefined;
    last = performance.now();
    // The loader and the route covers are not scroll positions.
    if (root.matches("[data-loading], [data-route-changing]")) return;
    const result = sample(), blank = result.content < minimum;
    root.toggleAttribute("data-blank", blank);
    if (blank) console.warn(`[blankcheck] ${Math.round(result.content * 100)}% content at y=${result.y} in ${result.sections.join(" + ")}`);
  }
  function scrolled() {
    if (trailing !== undefined) return;
    // A scroll event comes before that frame's scrubs. The timeout lands after them, so this sees what was painted.
    trailing = setTimeout(check, Math.max(0, last + everyMs - performance.now()));
  }
  window.blankCheck = sample;
  window.addEventListener("scroll", scrolled, { passive: true });
  return () => {
    clearTimeout(trailing);
    window.removeEventListener("scroll", scrolled);
    root.removeAttribute("data-blank");
    style.remove();
    delete window.blankCheck;
  };
}
