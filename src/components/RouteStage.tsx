"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useEffect, useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";
import { content } from "@/content/content";
import { RouteDustDirector } from "@/gl/RouteDustDirector";
import { Corners } from "./global/Cursor";
import { claimAnomaly, motionPriority, prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import { connectGlobalMotion, lockScroll, resetRouteScroll } from "@/lib/scroll";

type Follow = (event: MouseEvent<HTMLAnchorElement>) => boolean;
const Navigation = createContext<Follow>(() => false);
export const useRouteNavigation = () => useContext(Navigation);

export function RouteLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  const follow = useRouteNavigation();
  return <Link {...props} prefetch={false} onClick={event => {
    onClick?.(event);
    follow(event);
  }} />;
}

type Trip = {
  path: string;
  mode: "dust" | "lock";
  duration: number;
  reduced: boolean;
  covered: boolean;
  revealing?: boolean;
  snapshotReady?: () => void;
  unlock: () => void;
  release?: () => void;
  timeout?: ReturnType<typeof setTimeout>;
  sliceTimeout?: ReturnType<typeof setTimeout>;
};

export function RouteStage({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const reduced = useReducedMotion();
  const layer = useRef<HTMLCanvasElement>(null);
  const lockOverlay = useRef<HTMLDivElement>(null);
  const lockLabel = useRef<HTMLSpanElement>(null);
  const director = useRef<RouteDustDirector | null>(null);
  const trip = useRef<Trip | null>(null);
  const mountedPath = useRef(path);
  const dispatchingHistory = useRef(false);
  const pendingHistory = useRef<PopStateEvent | null>(null);
  const prefetched = useRef(false);

  useLayoutEffect(() => {
    const dust = new RouteDustDirector(layer.current!);
    director.current = dust;
    const disconnect = connectGlobalMotion();
    return () => {
      const current = trip.current;
      trip.current = null;
      clearTimeout(current?.timeout);
      clearTimeout(current?.sliceTimeout);
      if (lockOverlay.current) lockOverlay.current.dataset.routeLock = "idle";
      current?.snapshotReady?.();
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
    const lockMode = pathname === "/tickets" || mountedPath.current === "/tickets";
    const current: Trip = {
      path: pathname,
      mode: lockMode ? "lock" : "dust",
      reduced,
      duration: reduced ? 100 : historyTravel ? 150 : lockMode ? 650 : 600,
      covered: false, unlock: lockScroll(), release: claimAnomaly(motionPriority.route, () => {}),
    };
    trip.current = current;
    document.documentElement.dataset.routeChanging = "";
    window.dispatchEvent(new Event("route:leaving"));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    if (lockMode && !reduced && lockOverlay.current && lockLabel.current) {
      const overlay = lockOverlay.current;
      overlay.style.setProperty("--lock-x", `${x}px`);
      overlay.style.setProperty("--lock-y", `${y}px`);
      overlay.dataset.routeLock = historyTravel ? "locking-short" : "locking";
      delete overlay.dataset.lockSlice;
      lockLabel.current.textContent = "LOCKING";
      if (!historyTravel) {
        current.sliceTimeout = setTimeout(() => {
          if (trip.current === current && !current.revealing) {
            overlay.dataset.lockSlice = "1";
            setTimeout(() => { if (lockOverlay.current) delete lockOverlay.current.dataset.lockSlice; }, 100);
          }
        }, 500);
      }
    }

    function commitCovered() {
      if (trip.current !== current) return;
      current.covered = true;
      current.timeout = setTimeout(() => reveal(current, false), 8000);
      commit();
    }

    if (reduced && document.startViewTransition) {
      let arrived = false;
      const transition = document.startViewTransition(() => new Promise<void>(resolve => {
        current.snapshotReady = () => { arrived = mountedPath.current === pathname; resolve(); };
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
    clearTimeout(current.sliceTimeout);
    trip.current = null;
    if (lockOverlay.current) {
      lockOverlay.current.dataset.routeLock = "idle";
      delete lockOverlay.current.dataset.lockSlice;
    }
    delete document.documentElement.dataset.routeChanging;
    current.release?.();
    current.unlock();
    if (arrived) window.dispatchEvent(new Event("route:revealed"));
    const pending = pendingHistory.current;
    pendingHistory.current = null;
    if (pending) travel(pending);
  }

  function reveal(current: Trip, arrived: boolean) {
    if (trip.current !== current || current.revealing) return;
    current.revealing = true;
    clearTimeout(current.timeout);
    clearTimeout(current.sliceTimeout);
    if (current.snapshotReady) { current.snapshotReady(); return; }
    if (current.mode === "lock" && !current.reduced && lockOverlay.current && lockLabel.current) {
      lockOverlay.current.dataset.routeLock = current.duration < 600 ? "resolved-short" : "resolved";
      delete lockOverlay.current.dataset.lockSlice;
      lockLabel.current.textContent = "RESOLVED";
    }
    const duration = current.duration === 600 ? 700 : current.duration;
    void director.current?.play("reveal", { x: innerWidth / 2, y: innerHeight / 2 }, duration, current.reduced)
      .then(() => finishTrip(current, arrived));
  }

  const follow: Follow = event => {
    const link = event.currentTarget;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey ||
      link.target || link.hasAttribute("download") || link.origin !== location.origin || link.pathname === mountedPath.current) return false;
    if (link.pathname !== "/" && link.pathname !== "/merch" && link.pathname !== "/tickets") return false;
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
    function pop(event: PopStateEvent) {
      if (dispatchingHistory.current || (mountedPath.current === location.pathname && !trip.current)) return;
      event.stopImmediatePropagation();
      if (trip.current) pendingHistory.current = event;
      else travel(event);
    }
    window.addEventListener("popstate", pop, true);
    return () => {
      window.removeEventListener("popstate", pop, true);
      history.scrollRestoration = restoration;
    };
    // The history listener reads the mounted path and active trip from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    mountedPath.current = path;
    director.current?.idle((path === "/merch" || path === "/tickets") && !reduced);
    const current = trip.current;
    if (!current?.covered || path !== current.path) return;
    clearTimeout(current.timeout);
    resetRouteScroll();
    const section = document.getElementById(location.hash.slice(1));
    if (section) resetRouteScroll(section);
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
    })]).then(() => {
      if (!stale) {
        resetRouteScroll(section ?? undefined);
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
        router.prefetch("/tickets");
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

  return <Navigation.Provider value={follow}>
    {children}
    <canvas ref={layer} data-route-dust="idle" aria-hidden="true" />
    <div ref={lockOverlay} className="route-lock-overlay" data-route-lock="idle" aria-hidden="true">
      <div className="route-lock-box">
        <Corners />
        <span ref={lockLabel} className="label route-lock-label">LOCKING</span>
      </div>
    </div>
  </Navigation.Provider>;
}
