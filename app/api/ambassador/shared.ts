import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import {
  AMB_CSRF_COOKIE,
  AMB_MESSAGES_COOKIE,
  AMB_SESSION_COOKIE,
  buildBackendCookieHeader,
  extractAmbassadorCookies,
  getAmbassadorBackendUrl,
  mergeCookieJars,
  parseAmbassadorHtml,
  type AmbassadorCookieJar,
} from "@/lib/ambassadorBackend";

export const REQUEST_TIMEOUT_MS = 55_000;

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
