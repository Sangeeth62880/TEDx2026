import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { defaultSite, parseSite, type SiteDetails } from "./site";
import { getTicketsBackendUrl, readBackend } from "./ticketsBackend";

const url = () => `${getTicketsBackendUrl()}/site/`;

/** Straight from the backend, waiting while it wakes up. Null if it cannot be reached. */
export async function readFreshSite(waitMs = 50_000): Promise<SiteDetails | null> {
  try {
    const response = await readBackend(url(), { cache: "no-store" }, waitMs);
    return response.ok ? parseSite(await response.json()) : null;
  } catch {
    return null;
  }
}

/**
 * For rendering a page. The last answer is kept and refreshed in the background after a minute, so a sleeping backend
 * never holds a page up. Only a build waits for it to wake: without any answer the pages start from the defaults.
 */
export async function getSite(): Promise<SiteDetails> {
  const building = process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
  try {
    const response = await readBackend(url(), { next: { revalidate: 60 } }, building ? 45_000 : 8_000);
    return (response.ok && parseSite(await response.json())) || defaultSite;
  } catch {
    return defaultSite;
  }
}
