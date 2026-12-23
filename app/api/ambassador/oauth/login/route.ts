import { NextResponse } from "next/server";
import {
  buildBackendCookieHeader,
  extractAmbassadorCookies,
  getAmbassadorBackendUrl,
  getPublicOrigin,
} from "@/lib/ambassadorBackend";
import { ambassadorTracks, isAmbassadorTrack } from "@/lib/ambassadorTracks";
import { REQUEST_TIMEOUT_MS, applyCookieJar, readIncomingCookieJar, rememberTrack } from "../../shared";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const trackParam = url.searchParams.get("type")?.trim().toLowerCase();
  const track = isAmbassadorTrack(trackParam) ? trackParam : "";
  // "from" only says which portal to return to. "type" also creates the account on a first sign-in.
  const fromParam = url.searchParams.get("from");
  const portal = track || (isAmbassadorTrack(fromParam) ? fromParam : "");
  const portalPath = portal ? ambassadorTracks[portal].path : "/ambassador";
  const query = track ? `?type=${track}` : "";
  const publicOrigin = getPublicOrigin(request);
  const isSecure = publicOrigin.startsWith("https://");
  const backendUrl = getAmbassadorBackendUrl();
  const incomingJar = await readIncomingCookieJar();
  const cookieHeader = buildBackendCookieHeader(incomingJar);

  try {
    const upstream = await fetch(`${backendUrl}/ambassador/oauth/login/${query}`, {
      method: "GET",
      redirect: "manual",
      headers: {
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const updatedCookies = extractAmbassadorCookies(upstream.headers);
    const location = upstream.headers.get("location");

    if (upstream.status >= 300 && upstream.status < 400 && location) {
      if (location.startsWith("https://accounts.google.com/")) {
        const googleUrl = new URL(location);
        const redirectUri = googleUrl.searchParams.get("redirect_uri");
        if (redirectUri) {
          const callbackOrigin = new URL(redirectUri).origin;
          if (callbackOrigin !== publicOrigin) {
            // Backend owns GOOGLE_OAUTH_REDIRECT_URI; let the browser run OAuth directly on the backend origin so session state matches.
            return NextResponse.redirect(`${backendUrl}/ambassador/oauth/login/${query}`, { status: 302 });
          }
        }
        const response = NextResponse.redirect(location, { status: 302 });
        if (portal) rememberTrack(response, portal, isSecure);
        applyCookieJar(response, updatedCookies, isSecure);
        return response;
      }

      const response = NextResponse.redirect(new URL(portalPath, publicOrigin), { status: 302 });
      applyCookieJar(response, updatedCookies, isSecure);
      return response;
    }

    const response = NextResponse.redirect(new URL(`${portalPath}?oauth_error=unavailable`, publicOrigin), { status: 302 });
    applyCookieJar(response, updatedCookies, isSecure);
    return response;
  } catch {
    return NextResponse.redirect(new URL(`${portalPath}?oauth_error=network`, publicOrigin), { status: 302 });
  }
}
