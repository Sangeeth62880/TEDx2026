import {
  buildBackendCookieHeader,
  extractAmbassadorCookies,
  getAmbassadorBackendUrl,
  getPublicOrigin,
} from "@/lib/ambassadorBackend";
import { REQUEST_TIMEOUT_MS, applyCookieJar, readIncomingCookieJar, readPortalPath, redirectWithin } from "../../shared";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const isSecure = getPublicOrigin(request).startsWith("https://");
  const backendUrl = getAmbassadorBackendUrl();
  const portalPath = await readPortalPath();
  const incomingJar = await readIncomingCookieJar();
  const cookieHeader = buildBackendCookieHeader(incomingJar);

  try {
    const upstream = await fetch(`${backendUrl}/ambassador/oauth/callback/${url.search}`, {
      method: "GET",
      redirect: "manual",
      headers: {
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const updatedCookies = extractAmbassadorCookies(upstream.headers);
    const response = redirectWithin(portalPath);
    applyCookieJar(response, updatedCookies, isSecure);
    return response;
  } catch {
    return redirectWithin(`${portalPath}?oauth_error=callback`);
  }
}
