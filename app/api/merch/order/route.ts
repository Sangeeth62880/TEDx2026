import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isProductSlug, parseOffer, type MerchOffer } from "@/lib/merch";
import { extractCsrfCookie, getTicketsBackendUrl, readBackend } from "@/lib/ticketsBackend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Its own cookie, so a merch order and a ticket form open together do not replace each other's token. */
const CSRF_COOKIE_NAME = "tedx_merch_csrf";
const REQUEST_TIMEOUT_MS = 55_000;
const FIELDS = ["size", "quantity", "full_name", "email", "phone", "utr"];
const noStore = { "Cache-Control": "no-store" };

type Answer = { ok: boolean; error?: string; errors?: Record<string, string[]>; offer?: MerchOffer; number?: string; amount?: number };

function answer(body: Answer, status: number, csrfCookie?: string | null) {
  const response = NextResponse.json(body, { status, headers: noStore });
  if (csrfCookie) {
    response.cookies.set(CSRF_COOKIE_NAME, csrfCookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/merch",
      maxAge: 60 * 60 * 12,
    });
  }
  return response;
}

const timedOut = (error: unknown) => error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");

/** The backend's address for the product named in this request, where its order is also posted. */
function formUrl(request: Request) {
  const slug = new URL(request.url).searchParams.get("product") ?? "";
  return isProductSlug(slug) ? `${getTicketsBackendUrl()}/merch/${slug}/order/` : null;
}

async function readOffer(url: string) {
  const upstream = await readBackend(url, { cache: "no-store", headers: { Accept: "application/json" } });
  if (upstream.status === 404) return { offer: null, csrfCookie: null };
  if (!upstream.ok) throw new Error(`Merch backend returned ${upstream.status}`);
  return { offer: parseOffer((await upstream.json()).offer), csrfCookie: extractCsrfCookie(upstream.headers) };
}

/** Nothing was ordered: the form gets fresh payment details and the buyer sends it again. */
async function renew(url: string, error: string) {
  try {
    const { offer, csrfCookie } = await readOffer(url);
    return answer({ ok: false, error, offer: offer ?? undefined }, 409, csrfCookie);
  } catch {
    return answer({ ok: false, error: "The order server could not be reached. Try again." }, 502);
  }
}

export async function GET(request: Request) {
  const url = formUrl(request);
  if (!url) return answer({ ok: false, error: "This product is not available." }, 404);
  try {
    const { offer, csrfCookie } = await readOffer(url);
    return offer ? answer({ ok: true, offer }, 200, csrfCookie) : answer({ ok: false, error: "This product is not available." }, 404);
  } catch (error) {
    return answer({ ok: false, error: "The order server could not be reached. Try again." }, timedOut(error) ? 504 : 502);
  }
}

export async function POST(request: Request) {
  const url = formUrl(request);
  if (!url) return answer({ ok: false, error: "This product is not available." }, 404);
  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return answer({ ok: false, error: "The order could not be read. Try again." }, 400);
  }
  const csrfToken = String(incoming.get("csrfmiddlewaretoken") ?? "");
  const paymentQuote = String(incoming.get("payment_quote") ?? "");
  const csrfCookie = (await cookies()).get(CSRF_COOKIE_NAME)?.value;
  if (!csrfToken || !paymentQuote || !csrfCookie) return renew(url, "This page was open too long. Check the payment details and submit again.");

  const outbound = new FormData();
  outbound.set("csrfmiddlewaretoken", csrfToken);
  outbound.set("payment_quote", paymentQuote);
  for (const field of FIELDS) outbound.set(field, String(incoming.get(field) ?? "").trim());
  // The backend checks the file itself.
  const screenshot = incoming.get("payment_screenshot");
  if (screenshot instanceof File && screenshot.size) outbound.set("payment_screenshot", screenshot, screenshot.name || "payment-proof.png");

  try {
    const upstream = await fetch(url, {
      method: "POST",
      body: outbound,
      redirect: "manual",
      headers: { Cookie: `csrftoken=${csrfCookie}`, Origin: new URL(url).origin, Referer: url },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (upstream.status === 403) return renew(url, "This page was open too long. Check the payment details and submit again.");
    const result = await upstream.json(), cookie = extractCsrfCookie(upstream.headers);
    if (upstream.ok && result.ok === true) return answer({ ok: true, number: String(result.number), amount: Number(result.amount) }, 200, cookie);
    return answer({
      ok: false,
      error: String(result.error || "Review the highlighted fields before submitting."),
      errors: result.errors ?? {},
      offer: parseOffer(result.offer) ?? undefined,
    }, upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502, cookie);
  } catch (error) {
    // The order may have been saved before the connection dropped. Sending the same UTR again cannot make a second one.
    return answer({ ok: false, error: "The order server did not answer, so your order may already be in. Submit again to check." }, timedOut(error) ? 504 : 502);
  }
}
