"use client";

import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type RefObject } from "react";
import { formatPrice, qrPath, upiLink } from "@/lib/ticketTypes";
import styles from "./tickets.module.css";

/** What the ticket and merch forms share: who is paying, the UPI payment and its proof. */

const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export type ContactField = "full_name" | "email" | "phone";
export type PaidField = ContactField | "utr" | "payment_screenshot";
type Errors = Partial<Record<PaidField, string[]>>;
type ErrorProps = { errors: Errors; clearError: (field: PaidField) => void };

/** Announces each field's error once and keeps its ARIA state in step. Returns the ref for the live region that speaks. */
export function useFormErrors(formRef: RefObject<HTMLFormElement | null>, active: boolean, errors: object) {
  const announcerRef = useRef<HTMLDivElement>(null);
  const announceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const announcedSet = useRef(new WeakSet<Element>());
  const flaggedSet = useRef(new WeakSet<Element>());
  const announcedField = useRef<Element | null>(null);

  useEffect(() => () => clearTimeout(announceTimer.current), []);

  // Synchronize aria-invalid and aria-describedby with :user-invalid (Modern Web Guidance).
  useEffect(() => {
    const form = formRef.current;
    if (!form || !active) return;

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
  }, [formRef, active, errors]);

  return announcerRef;
}

export function ContactFields({ values, onChange, errors, clearError }: ErrorProps & {
  values: Record<ContactField, string>;
  onChange: (field: ContactField, value: string) => void;
}) {
  return (
    <>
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
          value={values.full_name}
          data-error="err_full_name"
          data-server-invalid={errors.full_name ? "true" : undefined}
          onChange={(e) => { onChange("full_name", e.target.value); clearError("full_name"); }}
        />
        <p id="err_full_name" className={styles.errorMsg} data-visible={errors.full_name ? "true" : undefined}>
          <span role="img" aria-label="Error">!</span> {errors.full_name?.[0] || "Enter your full name."}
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
          value={values.email}
          data-error="err_email"
          data-server-invalid={errors.email ? "true" : undefined}
          onChange={(e) => { onChange("email", e.target.value); clearError("email"); }}
        />
        <p id="err_email" className={styles.errorMsg} data-visible={errors.email ? "true" : undefined}>
          <span role="img" aria-label="Error">!</span> {errors.email?.[0] || "Enter a valid email address like you@example.com."}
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
          value={values.phone}
          data-error="err_phone"
          data-server-invalid={errors.phone ? "true" : undefined}
          onChange={(e) => {
            e.currentTarget.setCustomValidity("");
            onChange("phone", e.target.value);
            clearError("phone");
          }}
          onInvalid={(e) => e.currentTarget.setCustomValidity("Enter your 10-digit mobile number.")}
        />
        <p id="err_phone" className={styles.errorMsg} data-visible={errors.phone ? "true" : undefined}>
          <span role="img" aria-label="Error">!</span> {errors.phone?.[0] || "Enter your 10-digit mobile number."}
        </p>
      </div>
    </>
  );
}

export function UpiPayment({ upiId, payee, amount }: { upiId: string; payee: string; amount: number }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastCopyMessage = useRef("");
  const upiElementId = useId();
  const qr = useMemo(() => qrPath(upiLink(upiId, payee, amount)), [upiId, payee, amount]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  async function copyUpiId() {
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

  return (
    <div className={styles.upiBox}>
      <div className={styles.upiDetails}>
        <strong className={`display ${styles.upiAmount}`}>Pay {formatPrice(amount)}</strong>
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

      <figure className={styles.qrFigure}>
        <div className={styles.qrFrame}>
          {/* Drawn here, so it matches the site. It carries the same link as the backend's own. */}
          <svg viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`} shapeRendering="crispEdges" role="img" aria-label="UPI payment QR code">
            <path d={qr.path} />
          </svg>
        </div>
        <figcaption className="label">SCAN FROM ANOTHER DEVICE</figcaption>
      </figure>
    </div>
  );
}

export function ProofFields({ utr, onUtr, file, onFile, errors, clearError }: ErrorProps & {
  utr: string;
  onUtr: (value: string) => void;
  file: File | null;
  onFile: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handleProofChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    clearError("payment_screenshot");
    const chosen = input.files?.[0] ?? null;
    if (!chosen) {
      input.setCustomValidity("Choose a PNG or JPEG payment screenshot.");
      onFile(null);
      return;
    }
    if (chosen.size > MAX_PROOF_BYTES) {
      input.setCustomValidity("Choose an image smaller than 5 MB.");
      onFile(null);
      return;
    }
    const validMime = ["image/png", "image/jpeg"].includes(chosen.type);
    const validExt = /\.(png|jpe?g)$/i.test(chosen.name);
    if (chosen.type ? !validMime : !validExt) {
      input.setCustomValidity("Upload a PNG or JPEG image.");
      onFile(null);
      return;
    }
    input.setCustomValidity("");
    onFile(chosen);
  }

  return (
    <>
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
          data-server-invalid={errors.utr ? "true" : undefined}
          onChange={(e) => {
            e.currentTarget.setCustomValidity("");
            onUtr(e.target.value);
            clearError("utr");
          }}
          onInvalid={(e) => e.currentTarget.setCustomValidity("Enter the 12-digit reference from your UPI receipt.")}
        />
        <p id="err_utr" className={styles.errorMsg} data-visible={errors.utr ? "true" : undefined}>
          <span role="img" aria-label="Error">!</span> {errors.utr?.[0] || "Enter the 12-digit reference from your UPI receipt."}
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
            data-server-invalid={errors.payment_screenshot ? "true" : undefined}
            onChange={handleProofChange}
          />
          <label htmlFor="id_payment_screenshot" className={styles.uploadSurface}>
            <span className={styles.uploadMeta}>
              <span className={`label ${styles.uploadName}`}>
                {file ? file.name : "Choose a payment screenshot"}
              </span>
              <span className={`label ${styles.uploadHint}`}>
                {file ? `${(file.size / 1024).toFixed(0)} KB · Click to replace` : "Click or press Space / Enter to select image"}
              </span>
            </span>
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className={styles.uploadThumb} />
            )}
          </label>
        </div>
        <p id="err_screenshot" className={styles.errorMsg} data-visible={errors.payment_screenshot ? "true" : undefined}>
          <span role="img" aria-label="Error">!</span> {errors.payment_screenshot?.[0] || "Upload a PNG or JPEG screenshot smaller than 5 MB."}
        </p>
      </div>
    </>
  );
}
