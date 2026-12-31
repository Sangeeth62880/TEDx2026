import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { defaultCatalogue, parseCatalogue, type Product } from "./merch";
import { getTicketsBackendUrl, readBackend } from "./ticketsBackend";

const url = () => `${getTicketsBackendUrl()}/merch/`;

/** Straight from the backend, waiting while it wakes up. Null if it cannot be reached. */
export async function readFreshCatalogue(waitMs = 50_000): Promise<Product[] | null> {
  try {
    const response = await readBackend(url(), { cache: "no-store" }, waitMs);
    return response.ok ? parseCatalogue(await response.json()) : null;
  } catch {
    return null;
  }
}

/** For rendering a page, kept and refreshed the way `getSite` is. */
export async function getCatalogue(): Promise<Product[]> {
  const building = process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
  try {
    const response = await readBackend(url(), { next: { revalidate: 60 } }, building ? 45_000 : 8_000);
    return (response.ok && parseCatalogue(await response.json())) || defaultCatalogue;
  } catch {
    return defaultCatalogue;
  }
}
