import { decodeHtmlEntities, getTicketsBackendUrl } from "./ticketsBackend";

export type AmbassadorTrack = "ca" | "fy";

export type AmbassadorPortalState = "unauthenticated" | "onboarding" | "dashboard";

export type AmbassadorNotice = {
  kind: "error" | "status" | "pending";
  text: string;
};

export type LeaderboardEntry = { rank: number; name: string; verified: number; you: boolean };

export type AmbassadorLeaderboard = {
  entries: LeaderboardEntry[];
  /** The signed-in ambassador's own place, when it is below the listed ones. */
  own: LeaderboardEntry | null;
};

export type AmbassadorProfile = {
  fullName: string;
  email: string;
  type: AmbassadorTrack;
  typeLabel: string;
  referralCode: string;
  referralLink: string | null;
  isActive: boolean;
  /** Signed up, but no organizer has approved the account yet. It is inactive until then. */
  awaitingApproval: boolean;
  stats: {
    total: number;
    verified: number;
    pending: number;
  };
  /** Null while the backend does not send one. */
  leaderboard: AmbassadorLeaderboard | null;
};

export type AmbassadorSnapshot = {
  state: AmbassadorPortalState;
  eventName: string;
  contactEmail: string | null;
  oauthConfigured: boolean;
  csrfToken: string | null;
  messages: AmbassadorNotice[];
  ambassador: AmbassadorProfile | null;
  onboarding: {
    signedInAs: string | null;
    nonFieldError: string | null;
    fieldError: string | null;
  } | null;
};

export type AmbassadorCookieJar = {
  sessionId?: string | null;
  csrfToken?: string | null;
  messages?: string | null;
};

export const AMB_SESSION_COOKIE = "tedx_amb_session";
export const AMB_CSRF_COOKIE = "tedx_amb_csrf";
export const AMB_MESSAGES_COOKIE = "tedx_amb_messages";

export function getAmbassadorBackendUrl(): string {
  const configured = process.env.AMBASSADOR_BACKEND_URL?.trim();
  return (configured || getTicketsBackendUrl()).replace(/\/+$/, "");
}

export function getPublicOrigin(request: Request): string {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    || request.headers.get("host")?.trim();
  if (host) {
    return `${proto || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https")}://${host}`;
  }
  return new URL(request.url).origin;
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function matchSingle(html: string, pattern: RegExp): string | null {
  const match = html.match(pattern);
  return match?.[1] ? decodeHtmlEntities(match[1].trim()) : null;
}

function parseIntSafe(value: string | null): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function parseSetCookieValue(header: string, name: string): { present: boolean; value: string | null } {
  const trimmed = header.trim();
  const match = trimmed.match(new RegExp(`^${name}=([^;]*)`, "i"));
  if (!match) return { present: false, value: null };
  const raw = match[1].trim();
  const unquoted = raw.replace(/^"|"$/g, "");
  const expired = /;\s*max-age=0(?:;|$)/i.test(trimmed)
    || /;\s*expires=thu,\s*01 jan 1970/i.test(trimmed);
  if (!unquoted || expired) return { present: true, value: null };
  return { present: true, value: raw };
}

export function extractAmbassadorCookies(headers: Headers): AmbassadorCookieJar {
  const setCookies = typeof headers.getSetCookie === "function"
    ? headers.getSetCookie()
    : headers.get("set-cookie")
      ? [headers.get("set-cookie")!]
      : [];

  const jar: AmbassadorCookieJar = {};
  for (const header of setCookies) {
    const session = parseSetCookieValue(header, "sessionid");
    if (session.present) jar.sessionId = session.value;
    const csrf = parseSetCookieValue(header, "csrftoken");
    if (csrf.present) jar.csrfToken = csrf.value;
    const msg = parseSetCookieValue(header, "messages");
    if (msg.present) jar.messages = msg.value;
  }
  return jar;
}

export function mergeCookieJars(base: AmbassadorCookieJar, next: AmbassadorCookieJar): AmbassadorCookieJar {
  return {
    sessionId: next.sessionId !== undefined ? next.sessionId : base.sessionId,
    csrfToken: next.csrfToken !== undefined ? next.csrfToken : base.csrfToken,
    messages: next.messages !== undefined ? next.messages : base.messages,
  };
}

export function buildBackendCookieHeader(jar: AmbassadorCookieJar): string {
  const parts: string[] = [];
  if (jar.sessionId) parts.push(`sessionid=${jar.sessionId}`);
  if (jar.csrfToken) parts.push(`csrftoken=${jar.csrfToken}`);
  if (jar.messages) parts.push(`messages=${jar.messages}`);
  return parts.join("; ");
}

function parseLeaderboard(html: string): AmbassadorLeaderboard | null {
  const json = html.match(/<script id="ambassador-leaderboard" type="application\/json">([\s\S]*?)<\/script>/i)?.[1];
  if (!json) return null;
  const isEntry = (row: unknown): row is LeaderboardEntry => {
    const entry = row as LeaderboardEntry | null;
    return typeof entry?.rank === "number" && typeof entry.name === "string"
      && typeof entry.verified === "number" && typeof entry.you === "boolean";
  };
  try {
    const board = JSON.parse(json);
    if (!Array.isArray(board?.entries) || !board.entries.every(isEntry)) return null;
    return { entries: board.entries, own: isEntry(board.own) ? board.own : null };
  } catch {
    return null;
  }
}

export function parseAmbassadorHtml(html: string): AmbassadorSnapshot {
  const eventName =
    matchSingle(html, /<footer[\s\S]*?<p>([\s\S]*?)<\/p>/i)
    || matchSingle(html, /Ambassador Program\s*·\s*([^<]+)<\/title>/i)
    || "TEDxCUSAT";
  const contactEmail = matchSingle(html, /href="mailto:([^"?]+)"/i);
  const csrfToken = matchSingle(html, /<input[^>]*name="csrfmiddlewaretoken"[^>]*value="([^"]+)"/i);
  const oauthConfigured = !/Google (?:OAuth is not configured yet|sign-in is not available right now)\./i.test(html);

  const messages: AmbassadorNotice[] = [];
  for (const match of html.matchAll(/<div class="notice (notice-(?:error|status))"[^>]*>([\s\S]*?)<\/div>/gi)) {
    const kind = match[1].toLowerCase() === "notice-error" ? "error" : "status";
    const text = stripTags(match[2]);
    if (text) messages.push({ kind, text });
  }

  if (/id="dashboard-title"/i.test(html) || /ambassador-dashboard/i.test(html)) {
    const fullName = matchSingle(html, /<h2 id="dashboard-title">([\s\S]*?)<\/h2>/i) || "Ambassador";
    const email = matchSingle(html, /<p class="ambassador-email">([\s\S]*?)<\/p>/i) || "";
    const metaBlock = html.match(/<p class="ambassador-meta">([\s\S]*?)<\/p>/i)?.[1] ?? "";
    const isActive = !/<span class="badge badge-pending">\s*Inactive\s*<\/span>/i.test(metaBlock);
    const badges = Array.from(metaBlock.matchAll(/<span class="badge[^"]*">([\s\S]*?)<\/span>/gi))
      .map((m) => stripTags(m[1]))
      .filter(Boolean);
    const typeLabel = badges.find((b) => !/^(active|inactive)$/i.test(b)) || "Campus Ambassador";
    const type: AmbassadorTrack = /first year/i.test(typeLabel) ? "fy" : "ca";

    const referralCode = matchSingle(html, /<code id="ambassador-code"[^>]*>([\s\S]*?)<\/code>/i) || "";
    const referralLink = matchSingle(html, /<code id="ambassador-link"[^>]*>([\s\S]*?)<\/code>/i);

    const total = parseIntSafe(matchSingle(html, /<strong[^>]*data-referral-total[^>]*>\s*(\d+)\s*<\/strong>/i));
    const verified = parseIntSafe(matchSingle(html, /Verified<\/span>\s*<strong>\s*(\d+)\s*<\/strong>/i));
    const pending = parseIntSafe(matchSingle(html, /Pending review<\/span>\s*<strong>\s*(\d+)\s*<\/strong>/i));

    return {
      state: "dashboard",
      eventName,
      contactEmail,
      oauthConfigured,
      csrfToken,
      messages,
      ambassador: {
        fullName,
        email,
        type,
        typeLabel,
        referralCode,
        referralLink,
        isActive,
        awaitingApproval: /\sdata-awaiting-approval[\s>]/i.test(html),
        stats: { total, verified, pending },
        leaderboard: parseLeaderboard(html),
      },
      onboarding: null,
    };
  }

  if (/id="onboarding-title"/i.test(html) || /ambassador-onboarding/i.test(html)) {
    const signedInRaw = matchSingle(html, /Signed in as\s+([^<]+?)\.\s*Select a track/i);
    const formBlock = html.match(/<form[^>]*class="ambassador-track-form"[^>]*>([\s\S]*?)<\/form>/i)?.[1] ?? "";
    const nonFieldRaw = formBlock.match(/<ul class="errorlist nonfield"[^>]*>([\s\S]*?)<\/ul>/i)?.[1];
    const nonFieldError = nonFieldRaw ? stripTags(nonFieldRaw) : null;
    const fieldRaw = formBlock.match(/<ul class="errorlist"[^>]*>([\s\S]*?)<\/ul>/i)?.[1];
    const fieldError = fieldRaw ? stripTags(fieldRaw) : null;

    return {
      state: "onboarding",
      eventName,
      contactEmail,
      oauthConfigured,
      csrfToken,
      messages,
      ambassador: null,
      onboarding: {
        signedInAs: signedInRaw,
        nonFieldError,
        fieldError,
      },
    };
  }

  return {
    state: "unauthenticated",
    eventName,
    contactEmail,
    oauthConfigured,
    csrfToken,
    messages,
    ambassador: null,
    onboarding: null,
  };
}
