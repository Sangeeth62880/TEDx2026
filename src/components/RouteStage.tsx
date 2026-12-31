"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useEffect, useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { RouteDustDirector } from "@/gl/RouteDustDirector";

/** The ticket cards and each type's own page share one transition and one calm dust. */
const isTickets = (path: string) => path === "/tickets" || path.startsWith("/tickets/");
const isMerch = (path: string) => path === "/merch" || path.startsWith("/merch/");
const isAmbassador = (path: string) => path === "/ambassador" || path === "/campus-ambassador" || path === "/first-year-ambassador";
const routes = ["/", "/merch", "/tickets", "/team", "/ambassador", "/campus-ambassador", "/first-year-ambassador", "/coupons"];
/** Pages that share the dust transition. Any other link is an ordinary navigation. */
const hasTransition = (path: string) => routes.includes(isTickets(path) ? "/tickets" : isMerch(path) ? "/merch" : path);
import { claimAnomaly, motionPriority, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { refreshRouteScroll, connectGlobalMotion, lockScroll, nextFrame, resetRouteScroll } from "@/lib/scroll";

type MerchPhoto = { src: string } | { base: string };
type Follow = (event: MouseEvent<HTMLAnchorElement>) => boolean;
const Navigation = createContext<Follow>(() => false);
/** A merch photo to load early: one file, or a base with a file per width. */
const MerchPhotos = createContext<MerchPhoto[]>([]);
export const useRouteNavigation = () => useContext(Navigation);

export function RouteLink({ onClick, onPointerEnter, onFocus, ...props }: ComponentProps<typeof Link>) {
  const follow = useRouteNavigation();
  const router = useRouter();
  const photos = useContext(MerchPhotos);
  const prefetch = () => prefetchRoute(router, props.href, photos);
  return <Link {...props} prefetch={false}
    onPointerEnter={event => { onPointerEnter?.(event); prefetch(); }}
    onFocus={event => { onFocus?.(event); prefetch(); }}
    onClick={event => {
    onClick?.(event);
    follow(event);
  }} />;
}

const prefetchable = ["/merch", "/tickets", "/team"];
let photosRequested = false;
/** A page's code loads when a visitor reaches for its link, never with the page they are on. */
function prefetchRoute(router: ReturnType<typeof useRouter>, href: ComponentProps<typeof Link>["href"], photos: MerchPhoto[]) {
  if (typeof href !== "string" || !prefetchable.includes(href)) return;
  router.prefetch(href);
  if (href !== "/merch" || photosRequested) return;
  photosRequested = true;
  const width = innerWidth < 768 ? innerWidth : innerWidth / 2;
  const desired = width * devicePixelRatio;
  const size = desired <= 640 ? 640 : desired <= 1280 ? 1280 : 2000;
  for (const photo of photos) {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = "src" in photo ? photo.src : `${photo.base}-${size}.avif`;
  }
}

/** The cover never waits longer than this for a page's photos. A late one arrives in place, on a page that is already open. */
const photoWaitMs = 1200;

const scrollKey = "tedxScroll";
const savedScroll = (state: unknown) => {
  const value = (state as Record<string, unknown> | null)?.[scrollKey];
  return typeof value === "number" ? value : undefined;
};

type Trip = {
  path: string;
  duration: number;
  reduced: boolean;
  covered: boolean;
  /** Follows Back or Forward instead of adding an entry. */
  traversal: boolean;
  revealing?: boolean;
  /** Back and Forward return to where the visitor left the page. */
  restore?: number;
  opener?: HTMLElement;
  snapshotReady?: (arrived: boolean) => void;
  unlock: () => void;
  release?: () => void;
  timeout?: ReturnType<typeof setTimeout>;
};

export function RouteStage({ children, persistent, merchPhotos }: { children: ReactNode; persistent: ReactNode; merchPhotos: MerchPhoto[] }) {
  const path = usePathname();
  const router = useRouter();
  const reduced = useReducedMotion();
  const page = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const saveScroll = useRef<(() => void) | undefined>(undefined);
  const director = useRef<RouteDustDirector | null>(null);
  const trip = useRef<Trip | null>(null);
  const mountedPath = useRef(path);
  const dispatchingHistory = useRef(false);
  /** Back or Forward was pressed during a trip. The browser is already at its new entry; the page has yet to follow. */
  const pendingHistory = useRef<{ href: string; state: unknown } | null>(null);

  useLayoutEffect(() => {
    const dust = new RouteDustDirector(layer.current!);
    director.current = dust;
    const disconnect = connectGlobalMotion();
    return () => {
      const current = trip.current;
      trip.current = null;
      clearTimeout(current?.timeout);
      current?.snapshotReady?.(false);
      current?.unlock();
      current?.release?.();
      director.current = null;
      dust.destroy();
      disconnect();
    };
  }, []);

  function begin(pathname: string, x: number, y: number, historyTravel: boolean, commit: () => void) {
    const dust = director.current;
    if (!dust) { commit(); return; }
    const reduced = prefersReducedMotion();
    if (!historyTravel) saveScroll.current?.();
    const current: Trip = {
      path: pathname, reduced, duration: reduced ? 100 : historyTravel ? 150 : 600,
      covered: false, traversal: historyTravel, restore: historyTravel ? savedScroll(history.state) : undefined, unlock: lockScroll(), release: claimAnomaly(motionPriority.route, () => {}),
    };
    trip.current = current;
    document.documentElement.dataset.routeChanging = "";
    window.dispatchEvent(new Event("route:leaving"));
    if (document.activeElement instanceof HTMLElement) {
      current.opener = document.activeElement;
      current.opener.blur();
    }

    function commitCovered() {
      if (trip.current !== current) return;
      let go = commit;
      if (pendingHistory.current) {
        // The browser has moved on while the cover closed, so go where it is now. The first destination would never arrive.
        pendingHistory.current = null;
        current.traversal = true;
        current.path = location.pathname;
        current.restore = savedScroll(history.state);
        go = syncHistory;
      }
      current.covered = true;
      current.timeout = setTimeout(() => reveal(current, false), 8000);
      try { go(); }
      catch { finishTrip(current, false); return; }
      // Back and Forward led to the page that is already here.
      if (current.path === mountedPath.current) reveal(current, false);
    }

    if (reduced && document.startViewTransition) {
      let arrived = false;
      const transition = document.startViewTransition(() => new Promise<void>(resolve => {
        current.snapshotReady = value => { arrived = value; resolve(); };
        commitCovered();
      }));
      const finish = () => finishTrip(current, arrived);
      void transition.ready.catch(() => {});
      void transition.finished.then(finish, finish);
    } else {
      void dust.play("cover", { x, y }, current.duration, reduced).then(commitCovered);
    }
  }

  function finishTrip(current: Trip, arrived: boolean) {
    if (trip.current !== current) return;
    clearTimeout(current.timeout);
    trip.current = null;
    delete document.documentElement.dataset.routeChanging;
    if (!arrived && current.opener?.isConnected) current.opener.focus({ preventScroll: true });
    // The trip is kept by this page's effect. The link it left from belongs to the page that is gone.
    current.opener = undefined;
    current.release?.();
    current.unlock();
    if (arrived) {
      window.dispatchEvent(new Event("route:revealed"));
    } else window.dispatchEvent(new Event("route:cancelled"));
    const pending = pendingHistory.current;
    pendingHistory.current = null;
    if (pending) travel();
  }

  function reveal(current: Trip, arrived: boolean) {
    if (trip.current !== current || current.revealing) return;
    current.revealing = true;
    clearTimeout(current.timeout);
    if (current.snapshotReady) { current.snapshotReady(arrived); return; }
    const duration = current.duration === 600 ? 700 : current.duration;
    void director.current?.play("reveal", { x: innerWidth / 2, y: innerHeight / 2 }, duration, current.reduced)
      .then(() => finishTrip(current, arrived));
  }

  const follow: Follow = event => {
    const link = event.currentTarget;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey ||
      link.target || link.hasAttribute("download") || link.origin !== location.origin || link.pathname === mountedPath.current) return false;
    if (!hasTransition(link.pathname)) return false;
    event.preventDefault();
    if (trip.current) return true;
    const { pathname, search, hash } = link;
    const box = event.detail === 0 ? link.getBoundingClientRect() : undefined;
    const x = box ? box.left + box.width / 2 : event.clientX;
    const y = box ? box.top + box.height / 2 : event.clientY;
    begin(pathname, Math.max(0, Math.min(innerWidth, x)), Math.max(0, Math.min(innerHeight, y)), false,
      () => router.push(pathname + search + hash, { scroll: false }));
    return true;
  };

  /** Lets the router follow the browser to its current entry. Read now: an older entry's state would not match the address. */
  function syncHistory() {
    dispatchingHistory.current = true;
    window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    dispatchingHistory.current = false;
  }

  function travel() {
    if (mountedPath.current === location.pathname) syncHistory();
    else begin(location.pathname, innerWidth / 2, innerHeight / 2, true, syncHistory);
  }

  useEffect(() => {
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    // Each history entry carries its own scroll position, written once the page comes to rest.
    let rest: ReturnType<typeof setTimeout> | undefined;
    const save = saveScroll.current = () => {
      clearTimeout(rest);
      if (history.state && savedScroll(history.state) !== scrollY) history.replaceState({ ...history.state, [scrollKey]: scrollY }, "");
    };
    const scrolled = () => {
      clearTimeout(rest);
      if (!trip.current) rest = setTimeout(() => { if (!trip.current) save(); }, 200);
    };
    window.addEventListener("scroll", scrolled, { passive: true });
    function pop(event: PopStateEvent) {
      clearTimeout(rest);
      if (dispatchingHistory.current || (mountedPath.current === location.pathname && !trip.current)) return;
      event.stopImmediatePropagation();
      if (trip.current) pendingHistory.current = { href: location.href, state: history.state };
      else travel();
    }
    window.addEventListener("popstate", pop, true);
    return () => {
      window.removeEventListener("popstate", pop, true);
      window.removeEventListener("scroll", scrolled);
      clearTimeout(rest);
      saveScroll.current = undefined;
      history.scrollRestoration = restoration;
    };
    // The history listener reads the mounted path and active trip from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The browser places a reload or a link such as /#countdown before Journey's pin adds its length, which leaves it
  // screens away. Land again once the page has its final height, behind the loader, unless the visitor has moved on.
  useEffect(() => {
    if (location.pathname !== "/") return;
    const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const saved = entry && entry.type !== "navigate" ? savedScroll(history.state) : undefined;
    const place = saved ?? document.getElementById(location.hash.slice(1)) ?? undefined;
    if (place === undefined) return;
    const listening = new AbortController();
    const cancel = () => listening.abort();
    for (const type of ["wheel", "touchstart", "pointerdown", "keydown", "popstate"]) window.addEventListener(type, cancel, { passive: true, signal: listening.signal });
    const loaded = document.readyState === "complete" ? undefined : new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
    void Promise.all([document.fonts.ready, loaded]).then(() => nextFrame(() => {
      if (listening.signal.aborted || trip.current || location.pathname !== "/") return;
      cancel();
      refreshRouteScroll();
      resetRouteScroll(place, false);
    }));
    return cancel;
  }, []);

  useLayoutEffect(() => {
    mountedPath.current = path;
    director.current?.idle((isMerch(path) || isTickets(path) || isAmbassador(path) || path === "/coupons") && !reduced, isTickets(path));
    const current = trip.current, pending = pendingHistory.current;
    // The router writes the arriving page's address over the current entry. If Back or Forward has moved on meanwhile,
    // that is another page's entry, so give it its own address back.
    if (pending && current?.traversal && location.href !== pending.href) history.replaceState(pending.state, "", pending.href);
    if (!current?.covered || path !== current.path) return;
    clearTimeout(current.timeout);
    resetRouteScroll();
    const section = document.getElementById(location.hash.slice(1));
    const place = current.restore ?? section ?? undefined;
    if (place !== undefined) resetRouteScroll(place);
    (section ?? document.querySelector<HTMLElement>("main [data-route-entry]"))?.focus({ preventScroll: true });

    const images = Array.from(document.querySelectorAll<HTMLImageElement>("main img, [data-site-header] img"))
      .filter(image => {
        const box = image.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && box.top < innerHeight && box.bottom > 0 &&
          getComputedStyle(image).visibility !== "hidden";
      });
    let stale = false;
    let limit: ReturnType<typeof setTimeout> | undefined;
    const photos = Promise.allSettled([document.fonts.ready, ...images.map(image => {
      image.loading = "eager";
      return image.decode();
    })]);
    void Promise.all([
      Promise.race([photos, new Promise<void>(resolve => { limit = setTimeout(resolve, photoWaitMs); })]),
      // Journey's pin adds its length in an effect after this commit, which decoding alone may outrun.
      // A view transition draws no frames until its page is ready, so there a frame would never come.
      new Promise<void>(resolve => {
        if (current.snapshotReady) setTimeout(resolve, 34);
        else nextFrame(() => { nextFrame(() => resolve()); });
      }),
    ]).then(() => {
      clearTimeout(limit);
      if (!stale) {
        // Pinned sections have their final length by now, so land again before anything shows.
        refreshRouteScroll();
        resetRouteScroll(place);
        reveal(current, true);
      }
    });
    return () => { stale = true; clearTimeout(limit); };
    // A destination is ready when its pathname commits to the root layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, reduced]);

  return <Navigation.Provider value={follow}><MerchPhotos.Provider value={merchPhotos}>
    <div ref={page} data-route-page>{children}</div>
    {persistent}
    <canvas ref={layer} data-route-dust="idle" aria-hidden="true" />
  </MerchPhotos.Provider></Navigation.Provider>;
}
