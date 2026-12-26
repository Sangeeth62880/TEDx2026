"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { defaultSite, type SiteDetails } from "@/lib/site";

const Site = createContext<SiteDetails>(defaultSite);
/** The event and its tickets, as staff last saved them. */
export const useSite = () => useContext(Site);

/** Starts from what the server knew when it built the page, then asks once for anything newer. */
export function SiteProvider({ initial, children }: { initial: SiteDetails; children: ReactNode }) {
  const [site, setSite] = useState(initial);
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/site", { signal: request.signal })
      .then(response => response.ok ? response.json() : null)
      .then((payload: { site?: SiteDetails } | null) => {
        const latest = payload?.site;
        // Unchanged details keep the same object, so nothing on the page renders again.
        if (latest) setSite(current => JSON.stringify(current) === JSON.stringify(latest) ? current : latest);
      })
      .catch(() => {});
    return () => request.abort();
  }, []);
  return <Site value={site}>{children}</Site>;
}
