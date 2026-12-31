"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ENABLE_EXTENDED_FIELDS, type TicketType } from "@/config/tickets";
import { content, siteCopy, tba } from "@/content/content";
import type { TicketFieldErrors, TicketFormField, TicketPublicSnapshot } from "@/lib/ticketsBackend";
import { eventDate } from "@/lib/site";
import { formatPrice } from "@/lib/ticketTypes";
import { useReferralQuery } from "@/lib/useReferralQuery";
import { ContactFields, ProofFields, UpiPayment, useFormErrors } from "./PaidForm";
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

  const [submitting, setSubmitting] = useState(false);
  const [nonFieldError, setNonFieldError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<TicketFieldErrors>({});
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const submittedHeadingRef = useRef<HTMLHeadingElement>(null);
  const referralQuery = useReferralQuery();
  const { event: details } = useSite();
  const upiId = snapshot?.upiId?.trim();
  // The backend's own price for this ticket, the one its payment quote is signed for. The card's shows until that arrives.
  const price = Number(snapshot?.ticketPrice ?? ticket.price);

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

  const announcerRef = useFormErrors(formRef, phase === "ready" && snapshot?.state === "open", serverErrors);

  function clearFieldServerError(field: TicketFormField) {
    setServerErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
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
                    <h2 className="label">CONNECTION INTERRUPTED</h2>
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
                      <ContactFields values={{ full_name: fullName, email, phone }} errors={serverErrors} clearError={clearFieldServerError}
                        onChange={(field, value) => ({ full_name: setFullName, email: setEmail, phone: setPhone })[field](value)} />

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

                    {upiId && <UpiPayment upiId={upiId} payee={snapshot.eventName ?? content.event.title} amount={price} />}

                    <ProofFields utr={utr} onUtr={setUtr} file={proofFile} onFile={setProofFile} errors={serverErrors} clearError={clearFieldServerError} />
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
