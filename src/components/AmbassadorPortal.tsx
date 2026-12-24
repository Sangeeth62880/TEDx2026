"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { artwork, content, siteCopy } from "@/content/content";
import type { AmbassadorLeaderboard, AmbassadorSnapshot, AmbassadorTrack } from "@/lib/ambassadorBackend";
import { ambassadorTracks, otherTrack } from "@/lib/ambassadorTracks";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { TextLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { SliceReveal } from "./global/TextEffects";
import styles from "./ambassador.module.css";

type LoadPhase = "loading" | "ready" | "error";

const OAUTH_ERROR_COPY: Record<string, string> = {
  unavailable: "Google sign-in is currently unavailable on the server. Please try again later.",
  network: "Unable to reach the authentication server. Please retry.",
  callback: "Could not complete Google sign-in. Please try again.",
};

function CopyControl({
  value,
  label,
  ariaLabel,
}: {
  value: string;
  label: string;
  ariaLabel: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastMessage = useRef("");

  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleCopy() {
    if (!value) return;
    clearTimeout(timer.current);
    setState("idle");
    setAnnouncement("");

    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      ok = false;
    }

    let message = ok ? "Copied" : "Copy failed";
    if (message === lastMessage.current) message += "\u00A0";
    lastMessage.current = message;

    setState(ok ? "copied" : "failed");
    requestAnimationFrame(() => setAnnouncement(message));
    timer.current = setTimeout(() => {
      setState("idle");
      setAnnouncement("");
    }, 2000);
  }

  return (
    <span className={styles.copyWrap}>
      <button
        type="button"
        className={`label ${styles.outlineButton}`}
        onClick={() => void handleCopy()}
        data-copied={state === "copied" ? "" : undefined}
        aria-label={ariaLabel}
      >
        {label}
      </button>
      <span className={`label ${styles.copyStatus}`} role="status">
        {announcement}
      </span>
    </span>
  );
}

function Leaderboard({ board, name }: { board: AmbassadorLeaderboard | null; name: string }) {
  const rows = board ? [...board.entries, ...(board.own ? [board.own] : [])] : [];
  return (
    <section className={styles.panel} aria-labelledby="leaderboard-heading">
      <div className={styles.panelHeading}>
        <h2 id="leaderboard-heading" className="label">{name.toUpperCase()} LEADERBOARD</h2>
        <span className="label">VERIFIED REFERRALS</span>
      </div>
      {rows.length > 0 ? (
        <table className={styles.leaderboard}>
          <thead className={styles.srOnly}>
            <tr><th scope="col">Rank</th><th scope="col">Name</th><th scope="col">Verified referrals</th></tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} data-you={row.you || undefined} data-apart={row === board?.own || undefined}>
                <td className="label">{String(row.rank).padStart(2, "0")}</td>
                <td>{row.name}{row.you && <span className={`label ${styles.you}`}>YOU</span>}</td>
                <td className="display">{row.verified}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className={styles.panelSub}>{board ? "No verified referrals yet." : "The leaderboard is unavailable right now."}</p>
      )}
    </section>
  );
}

export function AmbassadorPortal({ track }: { track: AmbassadorTrack }) {
  const portal = ambassadorTracks[track];
  const other = ambassadorTracks[otherTrack(track)];
  const [phase, setPhase] = useState<LoadPhase>("loading");
  const [slowWakeup, setSlowWakeup] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<AmbassadorSnapshot | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [siteOrigin, setSiteOrigin] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const codeId = useId();
  const linkId = useId();

  useEffect(() => {
    setSiteOrigin(window.location.origin);
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("oauth_error");
    if (oauthError) {
      setUrlError(OAUTH_ERROR_COPY[oauthError] || "Google sign-in could not be completed. Please try again.");
    }
  }, []);

  const loadPortal = useCallback(async () => {
    setPhase("loading");
    setLoadError(null);
    setSlowWakeup(false);
    const slowTimer = setTimeout(() => setSlowWakeup(true), 5000);
    try {
      const response = await fetch("/api/ambassador", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setLoadError(payload.error || "Unable to load ambassador portal.");
        setPhase("error");
        return;
      }
      setSnapshot(payload.snapshot);
      setPhase("ready");
    } catch {
      setLoadError("Network error while reaching the ambassador server.");
      setPhase("error");
    } finally {
      clearTimeout(slowTimer);
    }
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  async function handleOnboardingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !snapshot?.csrfToken) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const response = await fetch("/api/ambassador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ambassador_type: track,
          csrfmiddlewaretoken: snapshot.csrfToken,
        }),
      });
      const result = await response.json();
      if (result.snapshot) setSnapshot(result.snapshot);
      if (response.ok && result.ok) {
        setFormError(null);
        return;
      }
      setFormError(result.error || "Could not create your ambassador account.");
    } catch {
      setFormError("Network error while creating your ambassador account. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setFormError(null);
    try {
      const response = await fetch("/api/ambassador/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csrfmiddlewaretoken: snapshot?.csrfToken ?? "" }),
      });
      const result = await response.json();
      if (result.snapshot) {
        setSnapshot(result.snapshot);
      } else {
        await loadPortal();
      }
    } catch {
      setFormError("Unable to sign out right now. Please retry.");
    } finally {
      setLoggingOut(false);
    }
  }

  const eventName = snapshot?.eventName ?? content.event.title;
  const contactEmail = snapshot?.contactEmail || content.contact.email;
  const ambassador = snapshot?.ambassador ?? null;

  const badgeState =
    phase === "loading"
      ? "loading"
      : phase === "error"
        ? "error"
        : snapshot?.state === "dashboard"
          ? ambassador?.isActive ? "active" : ambassador?.awaitingApproval ? "awaiting" : "inactive"
          : snapshot?.state === "onboarding"
            ? "onboarding"
            : snapshot?.oauthConfigured === false
              ? "unconfigured"
              : "ready";

  const badgeText =
    badgeState === "loading"
      ? "SYNCING NODE"
      : badgeState === "error"
        ? "SERVER UNREACHABLE"
        : badgeState === "active"
          ? "ACTIVE"
          : badgeState === "awaiting"
            ? "AWAITING APPROVAL"
          : badgeState === "inactive"
            ? "INACTIVE"
            : badgeState === "onboarding"
              ? "ACCOUNT PENDING"
              : badgeState === "unconfigured"
                ? "OAUTH NOT CONFIGURED"
                : "SIGN IN";

  const referralPath = ambassador ? `/tickets?ref=${encodeURIComponent(ambassador.referralCode)}` : "/tickets";
  const displayReferralLink = ambassador
    ? (siteOrigin ? `${siteOrigin}${referralPath}` : ambassador.referralLink || referralPath)
    : "";

  const notices = [
    ...(urlError ? [{ kind: "error" as const, text: urlError }] : []),
    ...(snapshot?.messages ?? []),
  ];

  return (
    <>
      <div className={styles.ground} aria-hidden="true" />
      <SiteHeader ambassador />

      <main className={styles.page}>
        <section id="ambassador" data-route-entry tabIndex={-1} className={styles.section} aria-labelledby="ambassador-title">
          <div className={`label ${styles.eyebrowRow}`}>
            <span>AMBASSADOR PROGRAM</span>
            <span className={styles.statusBadge} data-status={badgeState}>{badgeText}</span>
          </div>

          <SliceReveal as="h1" text={portal.title} id="ambassador-title" className={styles.title} />

          <dl className={`label ${styles.metadata}`}>
            <div>
              <dt>PROGRAM</dt>
              <dd>{eventName} outreach</dd>
            </div>
            <div>
              <dt>TRACK</dt>
              <dd>{portal.name} ({track.toUpperCase()})</dd>
            </div>
            <div>
              <dt>STATUS</dt>
              <dd>{badgeText}</dd>
            </div>
          </dl>

          <div className={styles.contentWrap}>
            {notices.length > 0 && (
              <div className={styles.noticeStack}>
                {notices.map((notice, index) => (
                  <div
                    key={`${notice.kind}-${index}`}
                    className={styles.notice}
                    data-kind={notice.kind}
                    role={notice.kind === "error" ? "alert" : "status"}
                  >
                    <p>{notice.text}</p>
                  </div>
                ))}
              </div>
            )}

            {phase === "loading" && (
              <section className={styles.panel} aria-live="polite">
                <div className={styles.panelHeading}>
                  <h2 className="label">01 / CONNECTING TO AMBASSADOR PORTAL</h2>
                  <span className="label" data-tba>SYNCING</span>
                </div>
                <p className={styles.panelSub}>
                  Checking authentication status, ambassador account, and referral statistics.
                </p>
                {slowWakeup && (
                  <p className={`label ${styles.shareHelp}`}>
                    Waking registration server (Render free instances can take ~30–45 seconds on cold start)…
                  </p>
                )}
              </section>
            )}

            {phase === "error" && (
              <section className={styles.panel} role="alert">
                <div className={styles.panelHeading}>
                  <h2 className="label">01 / CONNECTION INTERRUPTED</h2>
                </div>
                <p className={styles.panelSub}>{loadError}</p>
                <div className={styles.actionsRow}>
                  <PrimaryButton onClick={() => void loadPortal()}>Retry sync</PrimaryButton>
                  <TextLink href={`mailto:${contactEmail}`}>{contactEmail}</TextLink>
                </div>
              </section>
            )}

            {phase === "ready" && snapshot?.state === "unauthenticated" && (
              <section className={styles.panel} aria-labelledby="tracks-heading">
                <div className={styles.panelHeading}>
                  <h2 id="tracks-heading" className="label">01 / {portal.name.toUpperCase()}</h2>
                  <span className="label">GOOGLE SIGN-IN</span>
                </div>
                <p className={styles.panelSub}>
                  {portal.description} Sign in to apply. You get a personal referral code once an organizer approves you.
                </p>

                {!snapshot.oauthConfigured && (
                  <div className={styles.notice} data-kind="pending" role="status">
                    <span className="label">CONFIGURATION REQUIRED</span>
                    <p>
                      Google OAuth is not configured yet on the server. Set <code>GOOGLE_OAUTH_CLIENT_ID</code> and{" "}
                      <code>GOOGLE_OAUTH_CLIENT_SECRET</code> to enable student sign-in.
                    </p>
                  </div>
                )}

                <div className={styles.actionsRow}>
                  <PrimaryButton href={`/api/ambassador/oauth/login?type=${track}`} disabled={!snapshot.oauthConfigured}>
                    Continue with Google
                  </PrimaryButton>
                  <TextLink clientRoute href={other.path}>{other.short} portal</TextLink>
                </div>

                <div className={styles.existingRow}>
                  <span>Already registered as an ambassador?</span>
                  <TextLink href={snapshot.oauthConfigured ? `/api/ambassador/oauth/login?from=${track}` : "#tracks-heading"}>
                    Sign in with Google
                  </TextLink>
                </div>
              </section>
            )}

            {phase === "ready" && snapshot?.state === "onboarding" && (
              <section className={styles.panel} aria-labelledby="onboarding-heading">
                <div className={styles.panelHeading}>
                  <h2 id="onboarding-heading" className="label">01 / CREATE YOUR ACCOUNT</h2>
                  <button
                    type="button"
                    className={`label ${styles.outlineButton}`}
                    disabled={loggingOut}
                    onClick={() => void handleLogout()}
                  >
                    {loggingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
                <p className={styles.panelSub}>
                  Signed in as <code>{snapshot.onboarding?.signedInAs || "your Google account"}</code>. Create your {portal.name} account. An organizer approves it before you get your referral code.
                </p>

                {(formError || snapshot.onboarding?.nonFieldError || snapshot.onboarding?.fieldError) && (
                  <div className={styles.notice} data-kind="error" role="alert">
                    <span className="label">ERROR</span>
                    <p>{formError || snapshot.onboarding?.fieldError || snapshot.onboarding?.nonFieldError}</p>
                  </div>
                )}

                <form className={styles.onboardingForm} onSubmit={handleOnboardingSubmit}>
                  <div className={styles.actionsRow}>
                    <PrimaryButton submit disabled={submitting}>
                      {submitting ? "Creating account" : `Create ${portal.short} account`}
                    </PrimaryButton>
                    <TextLink clientRoute href={other.path}>{other.short} portal</TextLink>
                  </div>
                </form>
              </section>
            )}

            {phase === "ready" && snapshot?.state === "dashboard" && ambassador && ambassador.type !== track && (
              <section className={styles.panel} aria-labelledby="other-heading">
                <div className={styles.panelHeading}>
                  <h2 id="other-heading" className="label">01 / {other.name.toUpperCase()} ACCOUNT</h2>
                  <button
                    type="button"
                    className={`label ${styles.outlineButton}`}
                    disabled={loggingOut}
                    onClick={() => void handleLogout()}
                  >
                    {loggingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
                <p className={styles.panelSub}>
                  <code>{ambassador.email || ambassador.fullName}</code> is registered as a {other.name}. Your dashboard and leaderboard are in that portal.
                </p>
                {formError && (
                  <div className={styles.notice} data-kind="error" role="alert">
                    <p>{formError}</p>
                  </div>
                )}
                <div className={styles.actionsRow}>
                  <PrimaryButton href={other.path} clientRoute>{`Open ${other.short} portal`}</PrimaryButton>
                </div>
              </section>
            )}

            {phase === "ready" && snapshot?.state === "dashboard" && ambassador && ambassador.type === track && (
              <div className={styles.dashboardLayout}>
                <div className={styles.mainColumn}>
                  <section className={styles.panel} aria-labelledby="dashboard-heading">
                    <div className={styles.profileHeader}>
                      <div className={styles.profileIdentity}>
                        <div className={`label ${styles.badgeRow}`}>
                          <span className={styles.statusBadge} data-status={ambassador.isActive ? "active" : "inactive"}>
                            {badgeText}
                          </span>
                          <span className={styles.trackPrefix}>{ambassador.typeLabel.toUpperCase()}</span>
                        </div>
                        <h2 id="dashboard-heading" className={`display ${styles.profileName}`}>
                          {ambassador.fullName}
                        </h2>
                        {ambassador.email && <p className={`label ${styles.profileEmail}`}>{ambassador.email}</p>}
                      </div>
                      <button
                        type="button"
                        className={`label ${styles.outlineButton}`}
                        disabled={loggingOut}
                        onClick={() => void handleLogout()}
                      >
                        {loggingOut ? "Signing out…" : "Sign out"}
                      </button>
                    </div>

                    {formError && (
                      <div className={styles.notice} data-kind="error" role="alert">
                        <p>{formError}</p>
                      </div>
                    )}

                    <div className={styles.statsGrid}>
                      <div className={styles.statCell}>
                        <span className={`label ${styles.statLabel}`}>
                          <span className={styles.statDot} aria-hidden="true" />
                          TOTAL REFERRALS
                        </span>
                        <strong className={`display ${styles.statValue}`} data-referral-total>
                          {ambassador.stats.total}
                        </strong>
                      </div>
                      <div className={styles.statCell}>
                        <span className={`label ${styles.statLabel}`}>
                          <span className={styles.statDot} data-tone="verified" aria-hidden="true" />
                          VERIFIED
                        </span>
                        <strong className={`display ${styles.statValue}`}>
                          {ambassador.stats.verified}
                        </strong>
                      </div>
                      <div className={styles.statCell}>
                        <span className={`label ${styles.statLabel}`}>
                          <span className={styles.statDot} data-tone="pending" aria-hidden="true" />
                          PENDING REVIEW
                        </span>
                        <strong className={`display ${styles.statValue}`}>
                          {ambassador.stats.pending}
                        </strong>
                      </div>
                    </div>

                    {!ambassador.isActive && (
                      <div className={styles.notice} data-kind="pending" role="status">
                        <p>{ambassador.awaitingApproval
                          ? "Waiting for approval. You get your referral code and the leaderboard once an organizer approves your account."
                          : "This account is inactive, so its referral code does not work. Contact the organizers if this is a mistake."}</p>
                      </div>
                    )}

                    {ambassador.isActive && <div className={styles.shareGrid}>
                      <div className={styles.shareBox}>
                        <span className={`label ${styles.shareLabel}`}>YOUR REFERRAL CODE</span>
                        <div className={styles.codeRow}>
                          <code id={codeId} className={styles.codeValue}>{ambassador.referralCode}</code>
                          <CopyControl value={ambassador.referralCode} label="Copy code" ariaLabel="Copy referral code" />
                        </div>
                      </div>

                      <div className={styles.shareBox}>
                        <span className={`label ${styles.shareLabel}`}>YOUR TICKET REFERRAL LINK</span>
                        <div className={styles.codeRow}>
                          <code id={linkId} className={styles.codeValue}>{displayReferralLink}</code>
                          <CopyControl value={displayReferralLink} label="Copy link" ariaLabel="Copy ticket referral link" />
                        </div>
                        <p className={styles.shareHelp}>
                          Anyone who opens this link goes directly to the tickets page with your referral code pre-filled.
                        </p>
                        <div className={styles.actionsRow}>
                          <TextLink clientRoute href={referralPath}>Open tickets page</TextLink>
                          <button
                            type="button"
                            className={`label ${styles.outlineButton}`}
                            onClick={() => void loadPortal()}
                          >
                            Refresh stats
                          </button>
                        </div>
                      </div>
                    </div>}
                  </section>
                  {ambassador.isActive && <Leaderboard board={ambassador.leaderboard} name={portal.short} />}
                </div>

                <aside className={styles.cardColumn} aria-label="Ambassador credential preview">
                  <div className={styles.credential}>
                    <div className={styles.scanline} aria-hidden="true" />
                    <div className={`label ${styles.credentialHeader}`}>
                      <Image {...artwork.logo} className={styles.credentialLogo} unoptimized />
                      <span>AMBASSADOR</span>
                    </div>

                    <div className={styles.credentialBanner}>
                      <span className={`display ${styles.credentialCodeMark}`} aria-hidden="true">
                        {ambassador.type.toUpperCase()}
                      </span>
                      <span className={`label ${styles.credentialStatus}`} data-status={ambassador.isActive ? "active" : "inactive"}>
                        {badgeText}
                      </span>
                    </div>

                    <dl className={`label ${styles.credentialFields}`}>
                      <div>
                        <dt>HOLDER</dt>
                        <dd>{ambassador.fullName.toUpperCase()}</dd>
                      </div>
                      <div className={styles.credentialRowTwo}>
                        <div>
                          <dt>TRACK</dt>
                          <dd>{ambassador.type === "ca" ? "CAMPUS" : "FIRST YEAR"}</dd>
                        </div>
                        <div>
                          <dt>REFERRALS</dt>
                          <dd>{ambassador.stats.total}</dd>
                        </div>
                      </div>
                      <div>
                        <dt>REFERRAL CODE</dt>
                        <dd>{ambassador.isActive ? ambassador.referralCode : "—"}</dd>
                      </div>
                    </dl>

                    <div className={`label ${styles.credentialFooter}`}>
                      <span className={styles.barcode} aria-hidden="true" />
                      <span>{ambassador.type.toUpperCase()}</span>
                    </div>
                  </div>
                </aside>
              </div>
            )}
          </div>
        </section>
        <SiteFooter ambassador />
      </main>
    </>
  );
}
