import { NextResponse } from "next/server";
import {
  buildBackendCookieHeader,
  extractAmbassadorCookies,
  getAmbassadorBackendUrl,
  getPublicOrigin,
  mergeCookieJars,
} from "@/lib/ambassadorBackend";
import {
  REQUEST_TIMEOUT_MS,
  applyCookieJar,
  fetchAmbassadorPortal,
  readIncomingCookieJar,
  refuseOtherSites,
} from "../shared";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const refused = refuseOtherSites(request);
  if (refused) return refused;
  let csrfToken = "";
  try {
    const body = await request.json();
    csrfToken = String(body?.csrfmiddlewaretoken ?? "").trim();
  } catch {
    // Allow empty body; fall back to cookie CSRF token.
  }

  const isSecure = getPublicOrigin(request).startsWith("https://");
  const incomingJar = await readIncomingCookieJar();
  const backendUrl = getAmbassadorBackendUrl();
  const origin = new URL(backendUrl).origin;
  const effectiveCsrf = csrfToken || incomingJar.csrfToken || "";

  if (!effectiveCsrf) {
    const clearedJar = { sessionId: null, messages: null };
    try {
      const fresh = await fetchAmbassadorPortal({ csrfToken: incomingJar.csrfToken });
      const response = NextResponse.json(
        { ok: true, snapshot: fresh.snapshot },
        { headers: { "Cache-Control": "no-store" } },
      );
      applyCookieJar(response, mergeCookieJars(clearedJar, fresh.updatedCookies), isSecure);
      return response;
    } catch {
      const response = NextResponse.json(
        { ok: true },
        { headers: { "Cache-Control": "no-store" } },
      );
      applyCookieJar(response, clearedJar, isSecure);
      return response;
    }
  }

  try {
    const cookieHeader = buildBackendCookieHeader(incomingJar);
    const body = new URLSearchParams({ csrfmiddlewaretoken: effectiveCsrf });
    const upstream = await fetch(`${backendUrl}/ambassador/logout/`, {
      method: "POST",
      body: body.toString(),
      redirect: "manual",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: cookieHeader,
        Origin: origin,
        Referer: `${backendUrl}/ambassador/`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const postUpdated = extractAmbassadorCookies(upstream.headers);
    const clearedSession = { ...postUpdated, sessionId: null };
    const mergedAfter = mergeCookieJars(incomingJar, clearedSession);
    const fresh = await fetchAmbassadorPortal(mergedAfter);

    const response = NextResponse.json(
      { ok: true, snapshot: fresh.snapshot },
      { headers: { "Cache-Control": "no-store" } },
    );
    applyCookieJar(response, mergeCookieJars(clearedSession, fresh.updatedCookies), isSecure);
    return response;
  } catch {
    const response = NextResponse.json(
      { ok: false, error: "Unable to sign out right now. Please retry." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
    return response;
  }
}
