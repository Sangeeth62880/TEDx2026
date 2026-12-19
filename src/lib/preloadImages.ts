/** Runs once when the loader is gone and the browser is idle, so it never competes with the first screen. */
export function whenIdle(run: () => void) {
  const root = document.documentElement, hasIdle = typeof window.requestIdleCallback === "function";
  let idle: number | undefined;
  const queue = () => {
    if (idle !== undefined || root.hasAttribute("data-loading")) return;
    loader.disconnect();
    idle = hasIdle ? requestIdleCallback(run, { timeout: 2000 }) : window.setTimeout(run, 1000);
  };
  const loader = new MutationObserver(queue);
  loader.observe(root, { attributeFilter: ["data-loading"] });
  queue();
  return () => {
    loader.disconnect();
    if (idle !== undefined) (hasIdle ? cancelIdleCallback : clearTimeout)(idle);
  };
}

/**
 * Loads a section's lazy photos once the section is within one viewport. Native lazy loading judges each image on its
 * own, so cards further along a sideways row would still be empty when they slide in. The rest follow in idle time,
 * because a dragged scrollbar can land anywhere.
 */
export function preloadImages(root: ParentNode) {
  const load = (parent: ParentNode) => {
    for (const image of parent.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) image.loading = "eager";
  };
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      near.unobserve(entry.target);
      load(entry.target);
    }
  }, { rootMargin: "100% 0px" });
  for (const section of root.querySelectorAll("section, footer")) near.observe(section);
  const stop = whenIdle(() => load(root));
  return () => { near.disconnect(); stop(); };
}
