"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { ENABLE_EXTENDED_FIELDS, type TicketType } from "@/config/tickets";
import { content, siteCopy, tba } from "@/content/content";
import type { TicketFieldErrors, TicketFormField, TicketPublicSnapshot } from "@/lib/ticketsBackend";
import { eventDate } from "@/lib/site";
import { formatPrice, qrPath, upiLink } from "@/lib/ticketTypes";
import { useReferralQuery } from "@/lib/useReferralQuery";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useSite } from "./SiteProvider";
import { TextLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { SliceReveal } from "./global/TextEffects";
import { TicketExtraFields } from "./TicketExtraFields";
import { TicketPass } from "./TicketPass";
import styles from "./tickets.module.css";

type LoadPhase = "loading" | "ready" | "error" | "submitted";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export function TicketsPortal({ ticket }: { ticket: TicketType }) {
  const [phase, setPhase] = useState<LoadPhase>("loading");
  const [slowWakeup, setSlowWakeup] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<TicketPublicSnapshot | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [institution, setInstitution] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [utr, setUtr] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [nonFieldError, setNonFieldError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<TicketFieldErrors>({});
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastCopyMessage = useRef("");

  const formRef = useRef<HTMLFormElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const submittedHeadingRef = useRef<HTMLHeadingElement>(null);
  const announcerRef = useRef<HTMLDivElement>(null);
  const announceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const announcedSet = useRef(new WeakSet<Element>());
  const flaggedSet = useRef(new WeakSet<Element>());
  const announcedField = useRef<Element | null>(null);

  const upiElementId = useId();
  const referralQuery = useReferralQuery();
  const { event: details } = useSite();
  const upiId = snapshot?.upiId?.trim();
  // The backend's own price for this ticket, the one its payment quote is signed for. The card's shows until that arrives.
  const price = Number(snapshot?.ticketPrice ?? ticket.price);
  const qr = useMemo(
    () => upiId ? qrPath(upiLink(upiId, snapshot?.eventName ?? content.event.title, price)) : undefined,
    [upiId, snapshot?.eventName, price],
  );

  const endpoint = `/api/tickets?ticket=${encodeURIComponent(ticket.slug)}`;
  const loadSnapshot = useCallback(async () => {
    setPhase("loading");
    setLoadError(null);
    setSlowWakeup(false);
    const slowTimer = setTimeout(() => setSlowWakeup(true), 5000);
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setLoadError(payload.error || "Unable to load registration details.");
        setPhase("error");
        return;
      }
      setSnapshot(payload.snapshot);
      setPhase("ready");
    } catch {
      setLoadError("Network error while reaching the registration server.");
      setPhase("error");
    } finally {
      clearTimeout(slowTimer);
    }
  }, [endpoint]);

  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref")?.trim();
    if (ref) setReferralCode(ref.slice(0, 40));
    void loadSnapshot();
  }, [loadSnapshot]);

  useEffect(() => {
    if (!proofFile) {
      setProofPreview(null);
      return;
    }
    const url = URL.createObjectURL(proofFile);
    setProofPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [proofFile]);

  useEffect(() => {
    return () => {
      clearTimeout(copyTimer.current);
      clearTimeout(announceTimer.current);
    };
  }, []);

  // Synchronize aria-invalid and aria-describedby with :user-invalid (Modern Web Guidance).
  useEffect(() => {
    const form = formRef.current;
    if (!form || phase !== "ready" || snapshot?.state !== "open") return;

    const linkError = (el: Element, shown: boolean) => {
      const errorId = (el as HTMLElement).dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const spokenText = (node: Element) => {
      const copy = node.cloneNode(true) as Element;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
        n.replaceWith(`${n.getAttribute("aria-label")}: `);
      });
      return (copy.textContent || "").replace(/\s+/g, " ").trim();
    };

    const announceError = (el: HTMLInputElement) => {
      const errorId = el.dataset.error;
      if (!errorId || !announcerRef.current) return;
      const errorEl = document.getElementById(errorId);
      if (!errorEl) return;
      const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
      clearTimeout(announceTimer.current);
      announcerRef.current.textContent = "";
      announcedField.current = el;
      announceTimer.current = setTimeout(() => {
        if (announcerRef.current) {
          announcerRef.current.textContent = label + spokenText(errorEl);
        }
      }, 500);
    };

    const syncAria = (el: EventTarget | null, announce = false) => {
      if (!(el instanceof HTMLInputElement)) return;
      let userInvalid = false;
      try {
        userInvalid = el.matches(":user-invalid");
      } catch {
        userInvalid = !el.validity.valid;
      }
      const serverInvalid = el.dataset.serverInvalid === "true";
      const invalid = userInvalid || serverInvalid;

      if (invalid) {
        if (announce && !announcedSet.current.has(el)) {
          announceError(el);
          announcedSet.current.add(el);
        }
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flaggedSet.current.add(el);
      } else if (flaggedSet.current.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false");
        linkError(el, false);
        flaggedSet.current.delete(el);
        announcedSet.current.delete(el);
        if (announcedField.current === el) {
          clearTimeout(announceTimer.current);
          if (announcerRef.current) announcerRef.current.textContent = "";
        }
      }
    };

    form.querySelectorAll("input").forEach((el) => syncAria(el));

    const onBlur = (e: FocusEvent) => syncAria(e.target, true);
    const onInput = (e: Event) => {
      if (e.target instanceof HTMLInputElement && e.target.hasAttribute("aria-invalid")) {
        syncAria(e.target);
      }
    };
    const onChange = (e: Event) => syncAria(e.target, true);
    const onInvalid = (e: Event) => {
      if (e.target instanceof Element) announcedSet.current.add(e.target);
      syncAria(e.target);
    };

    form.addEventListener("blur", onBlur, true);
    form.addEventListener("input", onInput);
    form.addEventListener("change", onChange, true);
    form.addEventListener("invalid", onInvalid, true);

    return () => {
      form.removeEventListener("blur", onBlur, true);
      form.removeEventListener("input", onInput);
      form.removeEventListener("change", onChange, true);
      form.removeEventListener("invalid", onInvalid, true);
    };
  }, [phase, snapshot?.state, serverErrors]);

  function clearFieldServerError(field: TicketFormField) {
    setServerErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function copyUpiId() {
    if (!upiId) return;
    clearTimeout(copyTimer.current);
    setCopyState("idle");
    setCopyAnnouncement("");

    let ok = false;
    try {
      await navigator.clipboard.writeText(upiId);
      ok = true;
    } catch {
      ok = false;
    }

    let message = ok ? "Copied" : "Copy failed";
    if (message === lastCopyMessage.current) message += "\u00A0";
    lastCopyMessage.current = message;

    setCopyState(ok ? "copied" : "failed");
    requestAnimationFrame(() => setCopyAnnouncement(message));
    copyTimer.current = setTimeout(() => {
      setCopyState("idle");
      setCopyAnnouncement("");
    }, 2000);
  }

  function handleProofChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    clearFieldServerError("payment_screenshot");
    const file = input.files?.[0] ?? null;
    if (!file) {
      input.setCustomValidity("Choose a PNG or JPEG payment screenshot.");
      setProofFile(null);
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      input.setCustomValidity("Choose an image smaller than 5 MB.");
      setProofFile(null);
      return;
    }
    const validMime = ["image/png", "image/jpeg"].includes(file.type);
    const validExt = /\.(png|jpe?g)$/i.test(file.name);
    if (file.type ? !validMime : !validExt) {
      input.setCustomValidity("Upload a PNG or JPEG image.");
      setProofFile(null);
      return;
    }
    input.setCustomValidity("");
    setProofFile(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !snapshot?.csrfToken || !snapshot?.paymentQuote) return;

    const form = event.currentTarget;
    if (!form.reportValidity()) {
      const firstInvalid = form.querySelector<HTMLElement>(":invalid");
      firstInvalid?.focus();
      return;
    }

    setSubmitting(true);
    setNonFieldError(null);
    setServerErrors({});

    const payload = new FormData();
    payload.set("csrfmiddlewaretoken", snapshot.csrfToken);
    payload.set("payment_quote", snapshot.paymentQuote);
    payload.set("full_name", fullName.trim());
    payload.set("email", email.trim());
    payload.set("phone", phone.trim());
    payload.set("institution", institution.trim());
    payload.set("referral_code", referralCode.trim());
    payload.set("utr", utr.trim());
    if (proofFile) payload.set("payment_screenshot", proofFile);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: payload,
      });
      const result = await response.json();

      if (result.snapshot) {
        setSnapshot(result.snapshot);
      }

      if (response.ok && result.ok) {
        setSubmittedMessage(result.message || "Submission received.");
        setPhase("submitted");
        requestAnimationFrame(() => submittedHeadingRef.current?.focus());
        return;
      }

      setNonFieldError(result.nonFieldError || "Review the highlighted fields before submitting.");
      setServerErrors(result.errors || {});
      requestAnimationFrame(() => {
        const firstServerField = Object.keys(result.errors || {})[0];
        if (firstServerField) {
          form.querySelector<HTMLElement>(`[name="${firstServerField}"]`)?.focus();
        } else {
          errorBannerRef.current?.focus();
        }
      });
    } catch {
      setNonFieldError("Network error while submitting registration. Please check your connection and retry.");
      requestAnimationFrame(() => errorBannerRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  async function resetForAnother() {
    setFullName("");
    setEmail("");
    setPhone("");
    setInstitution("");
    setReferralCode("");
    setUtr("");
    setProofFile(null);
    setNonFieldError(null);
    setServerErrors({});
    setSubmittedMessage(null);
    await loadSnapshot();
  }

  const effectiveState =
    phase === "loading"
      ? "loading"
      : phase === "error"
        ? "error"
        : phase === "submitted"
          ? "submitted"
          : (snapshot?.state ?? "soon");

  const statusText =
    effectiveState === "loading"
      ? "SYNCING REGISTRATION NODE"
      : effectiveState === "error"
        ? "SERVER UNREACHABLE"
        : effectiveState === "submitted"
          ? "SUBMISSION RECEIVED"
          : effectiveState === "open"
            ? "REGISTRATION OPEN"
            : effectiveState === "soon"
              ? "COMING SOON"
              : "REGISTRATION CLOSED";

  const eventName = snapshot?.eventName ?? content.event.title;
  const contactEmail = snapshot?.contactEmail || details.contactEmail;
  const displayDate = tba(eventDate(details));
  const displayVenue = tba(details.venue.name);
  const displayPrice = formatPrice(price);

  return (
    <>
      <div className={styles.ground} aria-hidden="true" />
      <SiteHeader tickets />

      <main className={styles.page}>
        <section id="tickets-page" data-route-entry tabIndex={-1} className={styles.section} aria-labelledby="tickets-title">
          <div className={`label ${styles.eyebrowRow}`}>
            <span>06</span>
            <span className={styles.statusBadge} data-status={effectiveState}>{statusText}</span>
          </div>

          <SliceReveal as="h1" text={siteCopy.navigation.tickets.toUpperCase()} id="tickets-title" className={styles.title} />

          <dl className={`label ${styles.metadata}`}>
            <div>
              <dt>{siteCopy.date}</dt>
              <dd data-tba={displayDate === "TBA" || undefined}>
                {displayDate === "TBA" ? displayDate : <time dateTime={details.start!}>{displayDate}</time>}
              </dd>
            </div>
            <div>
              <dt>{siteCopy.venue}</dt>
              <dd data-tba={displayVenue === "TBA" || undefined}>{displayVenue}</dd>
            </div>
            <div>
              <dt>ADMISSION</dt>
              <dd>{displayPrice}</dd>
            </div>
          </dl>

          <div className={styles.layout}>
            <div className={styles.mainColumn}>
              <section className={styles.summary} aria-labelledby="summary-heading">
                <h2 id="summary-heading" className={`display ${styles.summaryName}`}>{ticket.name}</h2>
                <p className={`display ${styles.summaryName}`}>{displayPrice}</p>
                {phase !== "submitted" && <TextLink clientRoute href={`/tickets${referralQuery}`} arrow=""><span className="label">Change</span></TextLink>}
              </section>

              {phase === "loading" && (
                <section className={styles.panel} aria-live="polite">
                  <div className={styles.panelHeading}>
                    <h2 className="label">01 / CONNECTING TO REGISTRATION PORTAL</h2>
                    <span className="label" data-tba>SYNCING</span>
                  </div>
                  <p className={styles.panelSub}>
                    Fetching live event settings, admission pricing, and UPI payment quote from the registration server.
                  </p>
                  {slowWakeup && (
                    <p className={`label ${styles.submitNote}`}>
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
                    <PrimaryButton onClick={() => void loadSnapshot()}>Retry sync</PrimaryButton>
                    <TextLink href={`mailto:${contactEmail}`}>{contactEmail}</TextLink>
                  </div>
                </section>
              )}

              {phase === "submitted" && (
                <section className={styles.panel} aria-labelledby="submitted-heading">
                  <div className={styles.panelHeading}>
                    <h2 ref={submittedHeadingRef} id="submitted-heading" tabIndex={-1} className="label">
                      01 / SUBMISSION RECEIVED
                    </h2>
                    <span className={styles.statusBadge} data-status="submitted">PENDING VERIFICATION</span>
                  </div>
                  <p className={styles.panelSub}>
                    {submittedMessage ||
                      `The ${eventName} team reviews registrations and payments before confirming attendance. If you have questions about a previous submission or paid twice, contact the organizers with your UPI reference.`}
                  </p>
                  <div className={styles.actionsRow}>
                    <PrimaryButton onClick={() => void resetForAnother()}>Submit another registration</PrimaryButton>
                    <TextLink clientRoute href="/">{siteCopy.returnHome}</TextLink>
                    <TextLink href={`mailto:${contactEmail}`}>Email organizers</TextLink>
                  </div>
                </section>
              )}

              {phase === "ready" && snapshot && snapshot.state !== "open" && (
                <section className={styles.panel} aria-labelledby="status-heading">
                  <div className={styles.panelHeading}>
                    <h2 id="status-heading" className="label">01 / REGISTRATION STATUS</h2>
                    <span className={styles.statusBadge} data-status={snapshot.state}>
                      {snapshot.state === "soon" ? "COMING SOON" : "CLOSED"}
                    </span>
                  </div>
                  <p className={styles.panelSub}>
                    {snapshot.statusMessage || (snapshot.state === "soon" ? "Payment details will be announced soon." : "Registration is closed.")}
                    {snapshot.statusDetail ? ` ${snapshot.statusDetail}` : ""}
                  </p>
                  <div className={styles.actionsRow}>
                    <PrimaryButton onClick={() => void loadSnapshot()}>Refresh status</PrimaryButton>
                    <TextLink href={`mailto:${contactEmail}`}>Email organizers</TextLink>
                    <TextLink clientRoute href="/">{siteCopy.returnHome}</TextLink>
                  </div>
                </section>
              )}

              {phase === "ready" && snapshot?.state === "open" && (
                <form ref={formRef} className={styles.form} onSubmit={handleSubmit} aria-labelledby="tickets-title">
                  {nonFieldError && (
                    <div ref={errorBannerRef} className={styles.errorBanner} role="alert" tabIndex={-1}>
                      <span className="label">SUBMISSION ERROR</span>
                      <p>{nonFieldError}</p>
                    </div>
                  )}

                  <section className={styles.stepGroup} aria-labelledby="attendee-step-heading">
                    <div className={styles.stepHeader}>
                      <h2 id="attendee-step-heading" className="label">01 / ATTENDEE DETAILS</h2>
                      <span className="label">REQUIRED FIELDS MARKED *</span>
                    </div>

                    <div className={styles.fieldGrid}>
                      <div className={styles.field}>
                        <label htmlFor="id_full_name" className={`label ${styles.fieldLabel}`}>
                          <span>Full name <span className={styles.requiredMark} aria-hidden="true">*</span></span>
                        </label>
                        <input
                          id="id_full_name"
                          name="full_name"
                          type="text"
                          className={styles.input}
                          placeholder="e.g. Ananya Menon"
                          autoComplete="name"
                          maxLength={120}
                          required
                          value={fullName}
                          data-error="err_full_name"
                          data-server-invalid={serverErrors.full_name ? "true" : undefined}
                          onChange={(e) => { setFullName(e.target.value); clearFieldServerError("full_name"); }}
                        />
                        <p id="err_full_name" className={styles.errorMsg} data-visible={serverErrors.full_name ? "true" : undefined}>
                          <span role="img" aria-label="Error">!</span> {serverErrors.full_name?.[0] || "Enter your full name."}
                        </p>
                      </div>

                      <div className={styles.field}>
                        <label htmlFor="id_email" className={`label ${styles.fieldLabel}`}>
                          <span>Email address <span className={styles.requiredMark} aria-hidden="true">*</span></span>
                        </label>
                        <input
                          id="id_email"
                          name="email"
                          type="email"
                          className={styles.input}
                          placeholder="you@example.com"
                          autoComplete="email"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          maxLength={254}
                          required
                          value={email}
                          data-error="err_email"
                          data-server-invalid={serverErrors.email ? "true" : undefined}
                          onChange={(e) => { setEmail(e.target.value); clearFieldServerError("email"); }}
                        />
                        <p id="err_email" className={styles.errorMsg} data-visible={serverErrors.email ? "true" : undefined}>
                          <span role="img" aria-label="Error">!</span> {serverErrors.email?.[0] || "Enter a valid email address like you@example.com."}
                        </p>
                      </div>

                      <div className={styles.field}>
                        <label htmlFor="id_phone" className={`label ${styles.fieldLabel}`}>
                          <span>Phone number <span className={styles.requiredMark} aria-hidden="true">*</span></span>
                        </label>
                        <input
                          id="id_phone"
                          name="phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          className={styles.input}
                          placeholder="10-digit mobile number"
                          pattern="[0-9]{10}"
                          maxLength={10}
                          required
                          value={phone}
                          data-error="err_phone"
                          data-server-invalid={serverErrors.phone ? "true" : undefined}
                          onChange={(e) => {
                            e.currentTarget.setCustomValidity("");
                            setPhone(e.target.value);
                            clearFieldServerError("phone");
                          }}
                          onInvalid={(e) => e.currentTarget.setCustomValidity("Enter your 10-digit mobile number.")}
                        />
                        <p id="err_phone" className={styles.errorMsg} data-visible={serverErrors.phone ? "true" : undefined}>
                          <span role="img" aria-label="Error">!</span> {serverErrors.phone?.[0] || "Enter your 10-digit mobile number."}
                        </p>
                      </div>

                      <div className={styles.field}>
                        <label htmlFor="id_institution" className={`label ${styles.fieldLabel}`}>
                          <span>Institution / organization <span className={styles.requiredMark} aria-hidden="true">*</span></span>
                        </label>
                        <input
                          id="id_institution"
                          name="institution"
                          type="text"
                          className={styles.input}
                          placeholder="Name of your institution"
                          autoComplete="organization"
                          maxLength={150}
                          required
                          value={institution}
                          data-error="err_institution"
                          data-server-invalid={serverErrors.institution ? "true" : undefined}
                          onChange={(e) => { setInstitution(e.target.value); clearFieldServerError("institution"); }}
                        />
                        <p id="err_institution" className={styles.errorMsg} data-visible={serverErrors.institution ? "true" : undefined}>
                          <span role="img" aria-label="Error">!</span> {serverErrors.institution?.[0] || "Enter your institution or organization."}
                        </p>
                      </div>

                      <div className={`${styles.field} ${styles.fieldWide}`}>
                        <label htmlFor="id_referral_code" className={`label ${styles.fieldLabel}`}>
                          <span>Referral code</span>
                          <span className={styles.optionalTag}>OPTIONAL</span>
                        </label>
                        <input
                          id="id_referral_code"
                          name="referral_code"
                          type="text"
                          className={styles.input}
                          placeholder="Enter a code if you have one"
                          autoCorrect="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          maxLength={40}
                          value={referralCode}
                          data-error="err_referral_code"
                          data-server-invalid={serverErrors.referral_code ? "true" : undefined}
                          onChange={(e) => { setReferralCode(e.target.value); clearFieldServerError("referral_code"); }}
                        />
                        <p id="err_referral_code" className={styles.errorMsg} data-visible={serverErrors.referral_code ? "true" : undefined}>
                          <span role="img" aria-label="Error">!</span> {serverErrors.referral_code?.[0] || "Enter a valid outreach referral code or leave blank."}
                        </p>
                      </div>
                    </div>

                    {ENABLE_EXTENDED_FIELDS && <TicketExtraFields ticket={ticket} />}
                  </section>

                  <section className={styles.stepGroup} aria-labelledby="payment-step-heading">
                    <div className={styles.stepHeader}>
                      <h2 id="payment-step-heading" className="label">02 / UPI PAYMENT &amp; PROOF</h2>
                      <span className="label">MANUAL STAFF VERIFICATION</span>
                    </div>

                    {upiId && (
                      <div className={styles.upiBox}>
                        <div className={styles.upiDetails}>
                          <strong className={`display ${styles.upiAmount}`}>Pay {displayPrice}</strong>
                          <p className={styles.upiCopy}>
                            Open your UPI app, choose Pay to UPI ID, verify the recipient, pay the exact amount shown, and upload your receipt below.
                          </p>
                          <div className={styles.upiIdRow}>
                            <code id={upiElementId} className={styles.upiCodeValue}>{upiId}</code>
                            <span className={styles.copyWrap}>
                              <button
                                type="button"
                                className={`label ${styles.copyButton}`}
                                onClick={() => void copyUpiId()}
                                data-copied={copyState === "copied" ? "" : undefined}
                                data-failed={copyState === "failed" ? "" : undefined}
                                aria-label="Copy UPI ID"
                              >
                                Copy UPI ID
                              </button>
                              <span className={`label ${styles.copyStatus}`} role="status">
                                {copyAnnouncement}
                              </span>
                            </span>
                          </div>
                        </div>

                        {qr && (
                          <figure className={styles.qrFigure}>
                            <div className={styles.qrFrame}>
                              {/* Drawn here, so it matches the site. It carries the same link as the backend's own. */}
                              <svg viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`} shapeRendering="crispEdges" role="img" aria-label="UPI payment QR code">
                                <path d={qr.path} />
                              </svg>
                            </div>
                            <figcaption className="label">SCAN FROM ANOTHER DEVICE</figcaption>
                          </figure>
                        )}
                      </div>
                    )}

                    <div className={styles.field}>
                      <label htmlFor="id_utr" className={`label ${styles.fieldLabel}`}>
                        <span>UTR / UPI reference number <span className={styles.requiredMark} aria-hidden="true">*</span></span>
                      </label>
                      <span id="hint_utr" className={styles.fieldHint}>
                        12-digit transaction reference from the payment details in your UPI app.
                      </span>
                      <input
                        id="id_utr"
                        name="utr"
                        type="text"
                        inputMode="numeric"
                        className={styles.input}
                        placeholder="12-digit reference"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        pattern="[0-9]{12}"
                        maxLength={12}
                        required
                        value={utr}
                        aria-describedby="hint_utr"
                        data-error="err_utr"
                        data-server-invalid={serverErrors.utr ? "true" : undefined}
                        onChange={(e) => {
                          e.currentTarget.setCustomValidity("");
                          setUtr(e.target.value);
                          clearFieldServerError("utr");
                        }}
                        onInvalid={(e) => e.currentTarget.setCustomValidity("Enter the 12-digit reference from your UPI receipt.")}
                      />
                      <p id="err_utr" className={styles.errorMsg} data-visible={serverErrors.utr ? "true" : undefined}>
                        <span role="img" aria-label="Error">!</span> {serverErrors.utr?.[0] || "Enter the 12-digit reference from your UPI receipt."}
                      </p>
                    </div>

                    <div className={styles.field}>
                      <label htmlFor="id_payment_screenshot" className={`label ${styles.fieldLabel}`}>
                        <span>Payment screenshot <span className={styles.requiredMark} aria-hidden="true">*</span></span>
                      </label>
                      <span id="hint_screenshot" className={styles.fieldHint}>PNG or JPEG, up to 5 MB</span>
                      <div className={styles.uploadWrap}>
                        <input
                          id="id_payment_screenshot"
                          name="payment_screenshot"
                          type="file"
                          accept="image/png,image/jpeg"
                          required
                          className={styles.srOnly}
                          aria-describedby="hint_screenshot"
                          data-error="err_screenshot"
                          data-server-invalid={serverErrors.payment_screenshot ? "true" : undefined}
                          onChange={handleProofChange}
                        />
                        <label htmlFor="id_payment_screenshot" className={styles.uploadSurface}>
                          <span className={styles.uploadMeta}>
                            <span className={`label ${styles.uploadName}`}>
                              {proofFile ? proofFile.name : "Choose a payment screenshot"}
                            </span>
                            <span className={`label ${styles.uploadHint}`}>
                              {proofFile ? `${(proofFile.size / 1024).toFixed(0)} KB · Click to replace` : "Click or press Space / Enter to select image"}
                            </span>
                          </span>
                          {proofPreview && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={proofPreview} alt="" className={styles.uploadThumb} />
                          )}
                        </label>
                      </div>
                      <p id="err_screenshot" className={styles.errorMsg} data-visible={serverErrors.payment_screenshot ? "true" : undefined}>
                        <span role="img" aria-label="Error">!</span> {serverErrors.payment_screenshot?.[0] || "Upload a PNG or JPEG screenshot smaller than 5 MB."}
                      </p>
                    </div>
                  </section>

                  <div className={styles.submitRow} aria-busy={submitting || undefined}>
                    <PrimaryButton submit disabled={submitting}>
                      {submitting
                        ? "Submitting registration"
                        : `Submit registration · ${displayPrice}`}
                    </PrimaryButton>
                    <p className={`label ${styles.submitNote}`}>
                      Details are shared only with the {eventName} organizing team for payment verification. Questions:{" "}
                      <a href={`mailto:${contactEmail}`} style={{ color: "var(--ink)" }}>{contactEmail}</a>
                    </p>
                  </div>
                </form>
              )}
            </div>

            <div className={styles.passColumn}>
              <TicketPass
                state={effectiveState}
                eventName={eventName}
                ticketName={ticket.name}
                ticketPrice={displayPrice}
                attendees={ticket.attendeesPerTicket}
                fullName={fullName}
                institution={institution}
                utr={utr}
              />
            </div>
          </div>
        </section>
        <SiteFooter tickets />
      </main>

      <div ref={announcerRef} aria-live="polite" className={styles.srOnly} />
    </>
  );
}
