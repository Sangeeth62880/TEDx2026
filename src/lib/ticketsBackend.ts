export type BackendRegistrationState = "open" | "soon" | "closed";

export type TicketFormField =
  | "full_name"
  | "email"
  | "phone"
  | "institution"
  | "referral_code"
  | "utr"
  | "payment_screenshot";

export type TicketFieldErrors = Partial<Record<TicketFormField, string[]>>;

export type TicketPublicSnapshot = {
  state: BackendRegistrationState;
  eventName: string;
  dateTime: string | null;
  dateTimeIso: string | null;
  venue: string | null;
  admissionText: string | null;
  ticketPrice: string | null;
  upiId: string | null;
  qrDataUrl: string | null;
  contactEmail: string | null;
  statusMessage: string | null;
  statusDetail: string | null;
  csrfToken: string | null;
  paymentQuote: string | null;
};

const DEFAULT_BACKEND_URL = "https://tedxcusat-registration-i9bn.onrender.com";

const FIELD_NAMES: TicketFormField[] = [
  "full_name",
  "email",
  "phone",
  "institution",
  "referral_code",
  "utr",
  "payment_screenshot",
];

/** What Render answers while the sleeping backend starts, which takes about half a minute. */
const WAKING = [429, 502, 503, 504];

/** Reads from the backend, asking again every few seconds while it wakes up. For GET requests only. */
export async function readBackend(url: string, init: RequestInit = {}, waitMs = 55_000, pauseMs = 4_000): Promise<Response> {
  const deadline = Date.now() + waitMs;
  const signal = AbortSignal.timeout(waitMs);
  while (true) {
    const response = await fetch(url, { ...init, signal });
    if (!WAKING.includes(response.status) || Date.now() + pauseMs >= deadline) return response;
    await response.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, pauseMs));
  }
}

export function getTicketsBackendUrl(): string {
  const configured = process.env.TICKETS_BACKEND_URL?.trim();
  return (configured || DEFAULT_BACKEND_URL).replace(/\/+$/, "");
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function matchSingle(html: string, pattern: RegExp): string | null {
  const match = html.match(pattern);
  return match?.[1] ? decodeHtmlEntities(match[1].trim()) : null;
}

function extractDtValue(html: string, term: string): string | null {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp(`<dt>\\s*${escaped}\\s*</dt>\\s*<dd>([\\s\\S]*?)</dd>`, "i"));
  if (!match) return null;
  const value = stripTags(match[1]);
  if (!value || /^to be announced$/i.test(value)) return null;
  return value;
}

export function extractCsrfCookie(headers: Headers): string | null {
  const setCookies = typeof headers.getSetCookie === "function"
    ? headers.getSetCookie()
    : headers.get("set-cookie")
      ? [headers.get("set-cookie")!]
      : [];
  for (const header of setCookies) {
    const match = header.match(/(?:^|,\s*)csrftoken=([^;]+)/i);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function parseRegistrationHtml(html: string): TicketPublicSnapshot {
  let state: BackendRegistrationState = "closed";
  if (/<span class="badge badge-open">\s*Open\s*<\/span>/i.test(html)) {
    state = "open";
  } else if (/<span class="badge badge-pending">\s*Coming soon\s*<\/span>/i.test(html)) {
    state = "soon";
  }

  const eventName = matchSingle(html, /<p class="event-name">([\s\S]*?)<\/p>/i) || "TEDxCUSAT";
  const dateRow = html.match(/<dt>\s*Date\s*(?:&amp;|&)\s*time\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)?.[1] ?? "";
  const dateTimeIso = matchSingle(dateRow, /<time[^>]*datetime="([^"]+)"/i);
  const dateTimeRaw = stripTags(dateRow);
  const dateTime = dateTimeRaw && !/^to be announced$/i.test(dateTimeRaw) ? dateTimeRaw : null;

  const venue = extractDtValue(html, "Venue");
  const admissionText = extractDtValue(html, "Admission");

  const payPrice = matchSingle(html, /<strong>\s*Pay\s*₹([0-9]+(?:\.[0-9]{1,2})?)\s*<\/strong>/i);
  const admissionPrice = admissionText?.match(/₹([0-9]+(?:\.[0-9]{1,2})?)/)?.[1] ?? null;
  const ticketPrice = payPrice || admissionPrice;

  const upiId = matchSingle(html, /<code[^>]*id="upi-id"[^>]*>([\s\S]*?)<\/code>/i);
  const qrDataUrl = matchSingle(html, /<img[^>]*class="upi-qr"[^>]*src="(data:image\/[^"]+)"/i);
  const contactEmail = matchSingle(html, /href="mailto:([^"?]+)"/i);
  const csrfToken = matchSingle(html, /<input[^>]*name="csrfmiddlewaretoken"[^>]*value="([^"]+)"/i);
  const paymentQuote = matchSingle(html, /<input[^>]*name="payment_quote"[^>]*value="([^"]+)"/i);

  const noticeBlock = html.match(/<div class="notice">\s*<strong>([\s\S]*?)<\/strong>(?:\s*<p>([\s\S]*?)<\/p>)?/i);
  const statusMessage = noticeBlock?.[1] ? stripTags(noticeBlock[1]) : null;
  const statusDetail = noticeBlock?.[2] ? stripTags(noticeBlock[2]) : null;

  return {
    state,
    eventName,
    dateTime,
    dateTimeIso,
    venue,
    admissionText,
    ticketPrice,
    upiId,
    qrDataUrl,
    contactEmail,
    statusMessage,
    statusDetail,
    csrfToken,
    paymentQuote,
  };
}

export function parseRegistrationErrors(html: string): {
  nonFieldError: string | null;
  errors: TicketFieldErrors;
} {
  const nonFieldMatch = html.match(/<div[^>]*data-form-errors[^>]*>([\s\S]*?)<\/div>/i);
  const nonFieldError = nonFieldMatch?.[1] ? stripTags(nonFieldMatch[1]) : null;

  const errors: TicketFieldErrors = {};
  const chunks = html.split(/<div class="field(?:\s+[^"]*)?">/i).slice(1);
  for (const chunk of chunks) {
    const scope = chunk.split(/<\/section>|<div class="form-footer">/i)[0];
    const fieldName = FIELD_NAMES.find((name) => new RegExp(`name="${name}"`, "i").test(scope));
    if (!fieldName) continue;
    const errorList = scope.match(/<ul class="errorlist"[^>]*>([\s\S]*?)<\/ul>/i)?.[1];
    if (!errorList) continue;
    const messages = Array.from(errorList.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi))
      .map((item) => stripTags(item[1]))
      .filter(Boolean);
    if (messages.length > 0) errors[fieldName] = messages;
  }

  return { nonFieldError, errors };
}
