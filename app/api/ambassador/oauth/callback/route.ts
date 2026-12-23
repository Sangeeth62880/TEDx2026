import { NextResponse } from "next/server";
import {
  buildBackendCookieHeader,
  extractAmbassadorCookies,
  getAmbassadorBackendUrl,
  getPublicOrigin,
} from "@/lib/ambassadorBackend";
import { REQUEST_TIMEOUT_MS, applyCookieJar, readIncomingCookieJar, readPortalPath } from "../../shared";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const publicOrigin = getPublicOrigin(request);
  const isSecure = publicOrigin.startsWith("https://");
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
    const response = NextResponse.redirect(new URL(portalPath, publicOrigin), { status: 302 });
    applyCookieJar(response, updatedCookies, isSecure);
    return response;
  } catch {
    return NextResponse.redirect(new URL(`${portalPath}?oauth_error=callback`, publicOrigin), { status: 302 });
  }
}
