import { NextResponse } from "next/server";
import {
  buildBackendCookieHeader,
  extractAmbassadorCookies,
  getAmbassadorBackendUrl,
  getPublicOrigin,
  mergeCookieJars,
  parseAmbassadorHtml,
} from "@/lib/ambassadorBackend";
import {
  REQUEST_TIMEOUT_MS,
  applyCookieJar,
  fetchAmbassadorPortal,
  readIncomingCookieJar,
  refuseOtherSites,
} from "./shared";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const isSecure = getPublicOrigin(request).startsWith("https://");
  const incomingJar = await readIncomingCookieJar();
  try {
    const { snapshot, updatedCookies } = await fetchAmbassadorPortal(incomingJar);
    const response = NextResponse.json(
      { ok: true, snapshot },
      { headers: { "Cache-Control": "no-store" } },
    );
    applyCookieJar(response, updatedCookies, isSecure);
    return response;
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        ok: false,
        error: timedOut
          ? "The ambassador server is waking up and timed out. Please retry."
          : "Unable to reach the ambassador server right now.",
      },
      { status: timedOut ? 504 : 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  const refused = refuseOtherSites(request);
  if (refused) return refused;
  let ambassadorType = "";
  let csrfToken = "";
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body = await request.json();
      ambassadorType = String(body?.ambassador_type ?? "").trim();
      csrfToken = String(body?.csrfmiddlewaretoken ?? "").trim();
    } else {
      const form = await request.formData();
      ambassadorType = String(form.get("ambassador_type") ?? "").trim();
      csrfToken = String(form.get("csrfmiddlewaretoken") ?? "").trim();
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid onboarding submission payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (ambassadorType !== "ca" && ambassadorType !== "fy") {
    return NextResponse.json(
      { ok: false, error: "Select Campus Ambassador or First Year Ambassador." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const incomingJar = await readIncomingCookieJar();
  if (!incomingJar.sessionId) {
    return NextResponse.json(
      { ok: false, error: "Your session expired. Sign in with Google again." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const isSecure = getPublicOrigin(request).startsWith("https://");
  const backendUrl = getAmbassadorBackendUrl();
  const origin = new URL(backendUrl).origin;
  const effectiveCsrf = csrfToken || incomingJar.csrfToken || "";
  if (!effectiveCsrf) {
    try {
      const fresh = await fetchAmbassadorPortal(incomingJar);
      const response = NextResponse.json(
        { ok: false, error: "Security token refreshed. Please submit again.", snapshot: fresh.snapshot },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
      applyCookieJar(response, fresh.updatedCookies, isSecure);
      return response;
    } catch {
      return NextResponse.json(
        { ok: false, error: "Unable to reach the ambassador server right now." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const body = new URLSearchParams({
    csrfmiddlewaretoken: effectiveCsrf,
    ambassador_type: ambassadorType,
  });

  try {
    const cookieHeader = buildBackendCookieHeader(incomingJar);
    const upstream = await fetch(`${backendUrl}/ambassador/`, {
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
    const mergedAfterPost = mergeCookieJars(incomingJar, postUpdated);

    if (upstream.status >= 300 && upstream.status < 400) {
      const fresh = await fetchAmbassadorPortal(mergedAfterPost);
      const response = NextResponse.json(
        { ok: true, snapshot: fresh.snapshot },
        { headers: { "Cache-Control": "no-store" } },
      );
      applyCookieJar(response, mergeCookieJars(postUpdated, fresh.updatedCookies), isSecure);
      return response;
    }

    if (upstream.status === 403) {
      const fresh = await fetchAmbassadorPortal(mergedAfterPost);
      const response = NextResponse.json(
        { ok: false, error: "Security token expired. Please try again.", snapshot: fresh.snapshot },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
      applyCookieJar(response, mergeCookieJars(postUpdated, fresh.updatedCookies), isSecure);
      return response;
    }

    const html = await upstream.text();
    const snapshot = parseAmbassadorHtml(html);
    const response = NextResponse.json(
      {
        ok: false,
        error: snapshot.onboarding?.fieldError || snapshot.onboarding?.nonFieldError || "Could not create your ambassador account.",
        snapshot,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
    applyCookieJar(response, postUpdated, isSecure);
    return response;
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        ok: false,
        error: timedOut
          ? "The ambassador server took too long to respond. Please retry."
          : "Unable to create your ambassador account right now.",
      },
      { status: timedOut ? 504 : 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
