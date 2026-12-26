import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  extractCsrfCookie,
  getTicketsBackendUrl,
  parseRegistrationErrors,
  parseRegistrationHtml,
  readBackend,
  type TicketFormField,
} from "@/lib/ticketsBackend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CSRF_COOKIE_NAME = "tedx_reg_csrf";
const REQUEST_TIMEOUT_MS = 55_000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function setCsrfCookie(response: NextResponse, value: string | null) {
  if (!value) return;
  response.cookies.set(CSRF_COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/tickets",
    maxAge: 60 * 60 * 12,
  });
}

/** The backend's page for the ticket named in this request's address, where its form is also posted. */
function formUrl(request: Request) {
  const ticket = new URL(request.url).searchParams.get("ticket") ?? "";
  return `${getTicketsBackendUrl()}/?${new URLSearchParams({ ticket })}`;
}

async function fetchBackendForm(url: string) {
  const upstream = await readBackend(url, {
    cache: "no-store",
    headers: { Accept: "text/html" },
  });
  if (!upstream.ok) {
    throw new Error(`Registration backend returned ${upstream.status}`);
  }
  const html = await upstream.text();
  return {
    snapshot: parseRegistrationHtml(html),
    csrfCookie: extractCsrfCookie(upstream.headers),
  };
}

export async function GET(request: Request) {
  try {
    const { snapshot, csrfCookie } = await fetchBackendForm(formUrl(request));
    const response = NextResponse.json({ ok: true, snapshot }, {
      headers: { "Cache-Control": "no-store" },
    });
    setCsrfCookie(response, csrfCookie);
    return response;
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        ok: false,
        error: timedOut
          ? "The registration server is waking up and timed out. Please retry."
          : "Unable to reach the registration server right now.",
      },
      { status: timedOut ? 504 : 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, nonFieldError: "Invalid form submission payload.", errors: {} },
      { status: 400 },
    );
  }

  const csrfToken = String(incoming.get("csrfmiddlewaretoken") ?? "");
  const paymentQuote = String(incoming.get("payment_quote") ?? "");
  const cookieStore = await cookies();
  let csrfCookie = cookieStore.get(CSRF_COOKIE_NAME)?.value ?? "";

  if (!csrfToken || !paymentQuote || !csrfCookie) {
    try {
      const fresh = await fetchBackendForm(formUrl(request));
      const response = NextResponse.json(
        {
          ok: false,
          nonFieldError: "Registration session refreshed. Review the payment details and submit again.",
          errors: {},
          snapshot: fresh.snapshot,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
      setCsrfCookie(response, fresh.csrfCookie);
      return response;
    } catch {
      return NextResponse.json(
        { ok: false, nonFieldError: "Session expired and registration server could not be reached.", errors: {} },
        { status: 502 },
      );
    }
  }

  const screenshot = incoming.get("payment_screenshot");
  if (!(screenshot instanceof File) || screenshot.size === 0) {
    return NextResponse.json(
      { ok: false, nonFieldError: "Review the highlighted fields before submitting.", errors: { payment_screenshot: ["Select a PNG or JPEG payment screenshot."] } },
      { status: 400 },
    );
  }
  if (screenshot.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, nonFieldError: "Review the highlighted fields before submitting.", errors: { payment_screenshot: ["Choose an image smaller than 5 MB."] } },
      { status: 400 },
    );
  }
  const validMime = ["image/png", "image/jpeg"].includes(screenshot.type);
  const validExt = /\.(png|jpe?g)$/i.test(screenshot.name || "");
  if (screenshot.type ? !validMime : !validExt) {
    return NextResponse.json(
      { ok: false, nonFieldError: "Review the highlighted fields before submitting.", errors: { payment_screenshot: ["Upload a PNG or JPEG image."] } },
      { status: 400 },
    );
  }

  const outbound = new FormData();
  outbound.set("csrfmiddlewaretoken", csrfToken);
  outbound.set("payment_quote", paymentQuote);
  const textFields: Exclude<TicketFormField, "payment_screenshot">[] = [
    "full_name",
    "email",
    "phone",
    "institution",
    "referral_code",
    "utr",
  ];
  for (const field of textFields) {
    outbound.set(field, String(incoming.get(field) ?? "").trim());
  }
  outbound.set("payment_screenshot", screenshot, screenshot.name || "payment-proof.png");

  const backendUrl = getTicketsBackendUrl();
  const origin = new URL(backendUrl).origin;

  try {
    const upstream = await fetch(formUrl(request), {
      method: "POST",
      body: outbound,
      redirect: "manual",
      headers: {
        Cookie: `csrftoken=${csrfCookie}`,
        Origin: origin,
        Referer: `${backendUrl}/`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const rotatedCsrf = extractCsrfCookie(upstream.headers);
    if (rotatedCsrf) csrfCookie = rotatedCsrf;

    const location = upstream.headers.get("location") ?? "";
    if (upstream.status >= 300 && upstream.status < 400 && location.includes("/registration/complete")) {
      const response = NextResponse.json(
        {
          ok: true,
          status: "submitted",
          message: "Submission received. The TEDxCUSAT team reviews registrations and UPI payments before confirming attendance.",
        },
        { headers: { "Cache-Control": "no-store" } },
      );
      setCsrfCookie(response, csrfCookie);
      return response;
    }

    if (upstream.status === 403) {
      const fresh = await fetchBackendForm(formUrl(request));
      const response = NextResponse.json(
        {
          ok: false,
          nonFieldError: "Your security token expired. Please verify the payment details and submit again.",
          errors: {},
          snapshot: fresh.snapshot,
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
      setCsrfCookie(response, fresh.csrfCookie);
      return response;
    }

    const html = await upstream.text();
    const snapshot = parseRegistrationHtml(html);
    const parsedErrors = parseRegistrationErrors(html);

    if (snapshot.state !== "open" && !parsedErrors.nonFieldError && Object.keys(parsedErrors.errors).length === 0) {
      const response = NextResponse.json(
        {
          ok: false,
          nonFieldError: [snapshot.statusMessage || "Registration is currently unavailable.", snapshot.statusDetail].filter(Boolean).join(" "),
          errors: {},
          snapshot,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
      setCsrfCookie(response, csrfCookie);
      return response;
    }

    const response = NextResponse.json(
      {
        ok: false,
        nonFieldError: parsedErrors.nonFieldError || "Review the highlighted fields before submitting.",
        errors: parsedErrors.errors,
        snapshot,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
    setCsrfCookie(response, csrfCookie);
    return response;
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return NextResponse.json(
      {
        ok: false,
        nonFieldError: timedOut
          ? "The registration server took too long to respond. Please check if your submission went through or retry."
          : "Unable to submit to the registration server. Please retry.",
        errors: {},
      },
      { status: timedOut ? 504 : 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
