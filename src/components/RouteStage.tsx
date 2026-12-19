"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useEffect, useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { artwork, content } from "@/content/content";
import { RouteDustDirector } from "@/gl/RouteDustDirector";
import { GridWave } from "@/lib/grid/wave";
import { preloadImages } from "@/lib/preloadImages";
import { Corners } from "./global/Cursor";
import { TicketLockOn, ticketFrame } from "./TicketLockOn";

const routeVariants = { "/": "dust", "/merch": "dust", "/tickets": "lock", "/team": "grid" } as const;
const variantFor = (path: string) => routeVariants[path as keyof typeof routeVariants];
import { claimAnomaly, motionPriority, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { refreshRouteScroll, connectGlobalMotion, lockScroll, nextFrame, resetRouteScroll } from "@/lib/scroll";

type Follow = (event: MouseEvent<HTMLAnchorElement>) => boolean;
const Navigation = createContext<Follow>(() => false);
export const useRouteNavigation = () => useContext(Navigation);

export function RouteLink({ onClick, onPointerEnter, onFocus, ...props }: ComponentProps<typeof Link>) {
  const follow = useRouteNavigation();
  const router = useRouter();
  const prefetch = () => {
    if (props.href === "/tickets") prefetchTickets(router);
    if (props.href === "/team") router.prefetch("/team");
  };
  return <Link {...props} prefetch={false}
    onPointerEnter={event => { onPointerEnter?.(event); prefetch(); }}
    onFocus={event => { onFocus?.(event); prefetch(); }}
    onClick={event => {
    onClick?.(event);
    follow(event);
  }} />;
}

let portraitPrefetched = false;
function prefetchTickets(router: ReturnType<typeof useRouter>) {
  router.prefetch("/tickets");
  if (portraitPrefetched) return;
  portraitPrefetched = true;
  const portrait = new Image();
  portrait.fetchPriority = "low";
  portrait.src = artwork.hero.portrait;
}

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
  revealing?: boolean;
  lock?: boolean;
  /** Home and Team trade places through the baseline grid. Leaving Team runs it from the bottom right. */
  grid?: { reversed: boolean };
  /** Back and Forward return to where the visitor left the page. */
  restore?: number;
  readyAt?: number;
  opener?: HTMLElement;
  cancel?: () => void;
  snapshotReady?: () => void;
  unlock: () => void;
  release?: () => void;
  timeout?: ReturnType<typeof setTimeout>;
};

export function RouteStage({ children, persistent }: { children: ReactNode; persistent: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const reduced = useReducedMotion();
  const page = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const mask = useRef<HTMLDivElement>(null);
  const brackets = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLSpanElement>(null);
  const lockOn = useRef<TicketLockOn | null>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const wave = useRef<GridWave | null>(null);
  const saveScroll = useRef<(() => void) | undefined>(undefined);
  const director = useRef<RouteDustDirector | null>(null);
  const trip = useRef<Trip | null>(null);
  const mountedPath = useRef(path);
  const dispatchingHistory = useRef(false);
  const pendingHistory = useRef<PopStateEvent | null>(null);
  const prefetched = useRef(false);

  useLayoutEffect(() => {
    const dust = new RouteDustDirector(layer.current!);
    director.current = dust;
    const grid = wave.current = new GridWave(sheet.current!);
    const effect = new TicketLockOn(page.current!, overlay.current!, mask.current!, brackets.current!, caption.current!, dust);
    lockOn.current = effect;
    const disconnect = connectGlobalMotion();
    return () => {
      const current = trip.current;
      trip.current = null;
      clearTimeout(current?.timeout);
      current?.cancel?.();
      current?.snapshotReady?.();
      current?.unlock();
      current?.release?.();
      lockOn.current = null;
      director.current = null;
      wave.current = null;
      grid.hide();
      dust.destroy();
      disconnect();
    };
  }, []);

  // Compiled out of production builds.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !new URLSearchParams(location.search).has("blankcheck")) return;
    let stop: (() => void) | undefined, left = false;
    void import("@/lib/blankCheck").then(({ connectBlankCheck }) => { if (!left) stop = connectBlankCheck(); });
    return () => { left = true; stop?.(); };
  }, []);

  useEffect(() => preloadImages(page.current!), [path]);

  function begin(pathname: string, x: number, y: number, historyTravel: boolean, commit: () => void) {
    const dust = director.current;
    if (!dust) { commit(); return; }
    const reduced = prefersReducedMotion();
    const destinationLock = variantFor(pathname) === "lock";
    const sourceLock = variantFor(mountedPath.current) === "lock";
    const lock = !reduced && (destinationLock || sourceLock);
    const toGrid = variantFor(pathname) === "grid", fromGrid = variantFor(mountedPath.current) === "grid";
    const grid = !reduced && !lock && (toGrid || fromGrid) ? { reversed: fromGrid } : undefined;
    if (!historyTravel) saveScroll.current?.();
    const current: Trip = {
      path: pathname, reduced, duration: reduced ? 100 : historyTravel ? 150 : 600,
      covered: false, lock, grid, restore: historyTravel ? savedScroll(history.state) : undefined, unlock: lockScroll(), release: claimAnomaly(motionPriority.route, () => {}),
    };
    trip.current = current;
    document.documentElement.dataset.routeChanging = "";
    if (grid) document.documentElement.dataset.routeWave = "";
    if (lock) document.documentElement.dataset.ticketLock = destinationLock ? "arrive" : "depart";
    window.dispatchEvent(new Event("route:leaving"));
    if (document.activeElement instanceof HTMLElement) {
      current.opener = document.activeElement;
      current.opener.blur();
    }

    function commitCovered() {
      if (trip.current !== current) return;
      current.covered = true;
      current.timeout = setTimeout(() => reveal(current, false), 8000);
      try { commit(); }
      catch { finishTrip(current, false); }
    }

    const effect = lockOn.current;
    if (lock && effect) {
      const origin = { x, y };
      const source = sourceLock ? ticketFrame() : undefined;
      const collapse = historyTravel ? 100 : 500;
      const revealAt = destinationLock && !historyTravel ? 700 : collapse;
      const expandFor = historyTravel ? 200 : 600;
      const started = performance.now();
      const finishAfterReveal = historyTravel ? 200 : 800;
      let frame = 0;
      let startedEntry = false;
      let destination: DOMRect | undefined;
      let phase = "";
      current.cancel = () => { cancelAnimationFrame(frame); effect.clear(); };
      const tick = (now: number) => {
        if (trip.current !== current) return;
        const elapsed = Math.max(0, now - started);
        document.documentElement.dataset.lockElapsed = String(Math.round(elapsed));
        if (elapsed < collapse) {
          effect.collapse(origin, elapsed, collapse, source);
        } else {
          if (!current.covered) {
            effect.lock(origin, 0, destinationLock && !historyTravel);
            commitCovered();
            if (trip.current !== current) return;
          }
          const revealStart = Math.max(revealAt, (current.readyAt ?? Infinity) - started);
          if (elapsed < revealStart) {
            effect.lock(origin, elapsed - collapse, destinationLock && !historyTravel);
          } else if (!destinationLock && !historyTravel) {
            // Switch from the contracted frame to the destination's usual dust reveal.
            void dust.play("reveal", origin, 700, false).then(() => finishTrip(current, true));
            effect.clear();
            return;
          } else {
            destination ??= destinationLock
              ? ticketFrame()
              : document.getElementById("hero")?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
            if (destination) {
              const resolvingFor = elapsed - revealStart;
              const progress = Math.min(1, resolvingFor / expandFor);
              effect.resolve(origin, destination, progress, !historyTravel && resolvingFor < 300);
              const next = progress === 1 ? "settled" : "expanding";
              if (destinationLock && phase !== next) {
                phase = next;
                document.documentElement.dataset.ticketFrame = next;
              }
              if (destinationLock && !startedEntry && resolvingFor >= (historyTravel ? 0 : 100)) {
                startedEntry = true;
                window.dispatchEvent(new Event("tickets:entrance"));
              }
              if (resolvingFor >= finishAfterReveal) { finishTrip(current, true); return; }
            }
          }
        }
        frame = requestAnimationFrame(tick);
      };
      document.documentElement.dataset.lockOrigin = `${x},${y}`;
      if (page.current) page.current.inert = true;
      tick(started);
    } else if (reduced && document.startViewTransition) {
      let arrived = false;
      const transition = document.startViewTransition(() => new Promise<void>(resolve => {
        current.snapshotReady = () => { arrived = mountedPath.current === pathname; resolve(); };
        commitCovered();
      }));
      const finish = () => finishTrip(current, arrived);
      void transition.ready.catch(() => {});
      void transition.finished.then(finish, finish);
    } else {
      const covered = grid && wave.current ? wave.current.play("cover", grid.reversed) : dust.play("cover", { x, y }, current.duration, reduced);
      void covered.then(commitCovered);
    }
  }

  function finishTrip(current: Trip, arrived: boolean) {
    if (trip.current !== current) return;
    clearTimeout(current.timeout);
    trip.current = null;
    current.cancel?.();
    if (current.grid) wave.current?.hide();
    delete document.documentElement.dataset.routeChanging;
    delete document.documentElement.dataset.routeClearing;
    delete document.documentElement.dataset.routeWave;
    delete document.documentElement.dataset.ticketLock;
    delete document.documentElement.dataset.ticketFrame;
    delete document.documentElement.dataset.lockElapsed;
    delete document.documentElement.dataset.lockOrigin;
    if (page.current) page.current.inert = false;
    if (!arrived && current.opener?.isConnected) current.opener.focus({ preventScroll: true });
    current.release?.();
    current.unlock();
    if (arrived) {
      if (current.lock) {
        refreshRouteScroll();
        document.querySelector<HTMLElement>("main [data-route-entry]")?.focus({ preventScroll: true });
      }
      window.dispatchEvent(new Event("route:revealed"));
    } else window.dispatchEvent(new Event("route:cancelled"));
    const pending = pendingHistory.current;
    pendingHistory.current = null;
    if (pending) travel(pending);
  }

  function reveal(current: Trip, arrived: boolean) {
    if (trip.current !== current || current.revealing) return;
    if (current.lock) { finishTrip(current, arrived); return; }
    current.revealing = true;
    clearTimeout(current.timeout);
    if (current.snapshotReady) { current.snapshotReady(); return; }
    if (current.grid && wave.current) {
      // The page answers again as soon as its cells start to clear.
      document.documentElement.dataset.routeClearing = "";
      if (page.current) page.current.inert = false;
      current.unlock();
      window.dispatchEvent(new Event("route:clearing"));
      void wave.current.play("clear", current.grid.reversed).then(() => finishTrip(current, arrived));
      return;
    }
    const duration = current.duration === 600 ? 700 : current.duration;
    void director.current?.play("reveal", { x: innerWidth / 2, y: innerHeight / 2 }, duration, current.reduced)
      .then(() => finishTrip(current, arrived));
  }

  const follow: Follow = event => {
    const link = event.currentTarget;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey ||
      link.target || link.hasAttribute("download") || link.origin !== location.origin || link.pathname === mountedPath.current) return false;
    if (!variantFor(link.pathname)) return false;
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

  function travel(event: PopStateEvent) {
    const forward = () => {
      dispatchingHistory.current = true;
      window.dispatchEvent(new PopStateEvent("popstate", { state: event.state }));
      dispatchingHistory.current = false;
    };
    if (mountedPath.current === location.pathname) forward();
    else begin(location.pathname, innerWidth / 2, innerHeight / 2, true, forward);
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
      if (trip.current) pendingHistory.current = event;
      else travel(event);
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

  useLayoutEffect(() => {
    mountedPath.current = path;
    director.current?.idle((path === "/merch" || path === "/tickets") && !reduced, path === "/tickets");
    const current = trip.current;
    if (!current?.covered || path !== current.path) return;
    if (current.lock) {
      resetRouteScroll(undefined, false);
      const place = current.restore ?? document.getElementById(location.hash.slice(1)) ?? undefined;
      const arrive = () => { current.readyAt = performance.now(); };
      if (place === undefined) { arrive(); return; }
      resetRouteScroll(place, false);
      // Journey's pin adds its length in an effect after this commit. Land again before the lock opens.
      let cancel = nextFrame(() => {
        cancel = nextFrame(() => {
          if (trip.current !== current) return;
          refreshRouteScroll();
          resetRouteScroll(place);
          arrive();
        });
      });
      return () => cancel();
    }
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
    void Promise.allSettled([document.fonts.ready, ...images.map(image => {
      image.loading = "eager";
      return image.decode();
    }),
    // Journey's pin adds its length in an effect after this commit, which decoding alone may outrun.
    new Promise<void>(resolve => { nextFrame(() => { nextFrame(() => resolve()); }); }),
    ]).then(() => {
      if (!stale) {
        // Pinned sections have their final length by now, so land again before anything shows.
        refreshRouteScroll();
        resetRouteScroll(place);
        reveal(current, true);
      }
    });
    return () => { stale = true; };
    // A destination is ready when its pathname commits to the root layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, reduced]);

  useEffect(() => {
    if (path !== "/" || prefetched.current) return;
    let idle: number | undefined;
    const hasIdle = typeof window.requestIdleCallback === "function";
    function prefetch() {
      if (prefetched.current || idle !== undefined) return;
      const load = () => {
        prefetched.current = true;
        router.prefetch("/merch");
        router.prefetch("/team");
        prefetchTickets(router);
        const width = innerWidth < 768 ? innerWidth : innerWidth / 2;
        const desired = width * devicePixelRatio;
        const size = desired <= 640 ? 640 : desired <= 1280 ? 1280 : 2000;
        for (const item of content.merch) {
          for (const photo of item.images) {
            const image = new Image();
            image.fetchPriority = "low";
            image.src = `${photo.base}-${size}.avif`;
          }
        }
      };
      idle = hasIdle ? window.requestIdleCallback(load, { timeout: 3000 }) : window.setTimeout(load, 1200);
    }
    if (!document.documentElement.hasAttribute("data-loading")) prefetch();
    const observer = new MutationObserver(() => {
      if (!document.documentElement.hasAttribute("data-loading")) prefetch();
    });
    observer.observe(document.documentElement, { attributeFilter: ["data-loading"] });
    return () => {
      if (idle !== undefined) {
        if (hasIdle) window.cancelIdleCallback(idle);
        else clearTimeout(idle);
      }
      observer.disconnect();
    };
  }, [path, router]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const start = performance.getEntriesByName("tickets:document")[0]?.startTime;
    if (path !== "/tickets" || start === undefined || performance.getEntriesByName("tickets:interactive").length) return;
    root.dataset.ticketBoot = "";
    root.dataset.loading = "1";
    const effect = lockOn.current;
    if (!effect) return;
    const unlock = lockScroll();
    const origin = { x: innerWidth / 2, y: innerHeight / 2 };
    const reduced = prefersReducedMotion();
    let frame = 0;
    let released = false;
    let revealed = false;
    const end = reduced ? 200 : 1600;
    function finish() {
      clearTimeout(deadline);
      cancelAnimationFrame(frame);
      delete root.dataset.loading;
      delete root.dataset.ticketBoot;
      effect?.clear();
      unlock();
    }
    function release() {
      if (released) return;
      released = true;
      performance.mark("tickets:interactive");
      finish();
      window.dispatchEvent(new Event("route:revealed"));
    }
    const deadline = setTimeout(release, Math.max(0, end - (performance.now() - start)));
    function tick(now: number) {
      const elapsed = now - start;
      const revealAt = reduced ? 0 : 700;
      if (elapsed < revealAt) {
        const bounds = ticketFrame();
        if (bounds) effect?.intro(origin, bounds, elapsed / revealAt);
      } else if (!revealed) {
        revealed = true;
        delete root.dataset.loading;
        effect?.clear();
        if (!reduced) window.dispatchEvent(new Event("tickets:entrance"));
      }
      if (elapsed >= end) release();
      else frame = requestAnimationFrame(tick);
    }
    tick(performance.now());
    return finish;
  }, [path]);

  return <Navigation.Provider value={follow}>
    <div ref={page} data-route-page>{children}</div>
    {persistent}
    <div ref={overlay} data-ticket-overlay aria-hidden="true">
      <div ref={mask} data-ticket-mask />
      <div ref={brackets} data-ticket-brackets hidden>
        <Corners />
        <span className="label" ref={caption} />
      </div>
    </div>
    <canvas ref={layer} data-blank-ignore data-route-dust="idle" aria-hidden="true" />
    <canvas ref={sheet} data-blank-ignore data-route-grid="idle" aria-hidden="true" />
  </Navigation.Provider>;
}
