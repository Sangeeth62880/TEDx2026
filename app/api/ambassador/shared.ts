import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  AMB_CSRF_COOKIE,
  AMB_MESSAGES_COOKIE,
  AMB_SESSION_COOKIE,
  buildBackendCookieHeader,
  extractAmbassadorCookies,
  getAmbassadorBackendUrl,
  getPublicOrigin,
  mergeCookieJars,
  parseAmbassadorHtml,
  type AmbassadorCookieJar,
  type AmbassadorTrack,
} from "@/lib/ambassadorBackend";
import { ambassadorTracks, isAmbassadorTrack } from "@/lib/ambassadorTracks";

export const REQUEST_TIMEOUT_MS = 55_000;

/** A redirect within this site. The path alone, so a forged host header cannot change where it leads. */
export function redirectWithin(path: string) {
  return new NextResponse(null, { status: 302, headers: { Location: path } });
}

/** Refuses form posts from other sites. Browsers always send Origin with a POST. */
export function refuseOtherSites(request: Request): NextResponse | null {
  if (request.headers.get("origin") === getPublicOrigin(request)) return null;
  return NextResponse.json({ ok: false, error: "Open this page on the TEDxCUSAT site and try again." }, { status: 403, headers: { "Cache-Control": "no-store" } });
}

/** Remembers which portal started the sign-in, so Google sends the visitor back to it. */
const TRACK_COOKIE = "tedx_amb_track";

export function rememberTrack(response: NextResponse, track: AmbassadorTrack, secure: boolean) {
  response.cookies.set(TRACK_COOKIE, track, { httpOnly: true, sameSite: "lax", secure, path: "/api/ambassador", maxAge: 60 * 60 });
}

export async function readPortalPath(): Promise<string> {
  const track = (await cookies()).get(TRACK_COOKIE)?.value;
  return isAmbassadorTrack(track) ? ambassadorTracks[track].path : "/ambassador";
}

export async function readIncomingCookieJar(): Promise<AmbassadorCookieJar> {
  const store = await cookies();
  return {
    sessionId: store.get(AMB_SESSION_COOKIE)?.value ?? null,
    csrfToken: store.get(AMB_CSRF_COOKIE)?.value ?? null,
    messages: store.get(AMB_MESSAGES_COOKIE)?.value ?? null,
  };
}

export function applyCookieJar(
  response: NextResponse,
  jar: AmbassadorCookieJar,
  secure: boolean = process.env.NODE_ENV === "production",
) {
  const base = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/api/ambassador",
    maxAge: 60 * 60 * 24 * 14,
  };

  if (jar.sessionId !== undefined) {
    if (jar.sessionId) response.cookies.set(AMB_SESSION_COOKIE, jar.sessionId, base);
    else response.cookies.delete({ name: AMB_SESSION_COOKIE, path: "/api/ambassador" });
  }
  if (jar.csrfToken !== undefined) {
    if (jar.csrfToken) response.cookies.set(AMB_CSRF_COOKIE, jar.csrfToken, base);
    else response.cookies.delete({ name: AMB_CSRF_COOKIE, path: "/api/ambassador" });
  }
  if (jar.messages !== undefined) {
    if (jar.messages) response.cookies.set(AMB_MESSAGES_COOKIE, jar.messages, base);
    else response.cookies.delete({ name: AMB_MESSAGES_COOKIE, path: "/api/ambassador" });
  }
}

export async function fetchAmbassadorPortal(jar: AmbassadorCookieJar) {
  const backendUrl = getAmbassadorBackendUrl();
  const cookieHeader = buildBackendCookieHeader(jar);
  const upstream = await fetch(`${backendUrl}/ambassador/`, {
    method: "GET",
    cache: "no-store",
    headers: {
      Accept: "text/html",
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!upstream.ok) {
    throw new Error(`Ambassador backend returned ${upstream.status}`);
  }
  const html = await upstream.text();
  const updatedJar = extractAmbassadorCookies(upstream.headers);
  return {
    snapshot: parseAmbassadorHtml(html),
    cookies: mergeCookieJars(jar, updatedJar),
    updatedCookies: updatedJar,
  };
}
