"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { siteCopy, tba } from "@/content/content";
import type { MerchOffer, Product } from "@/lib/merch";
import { formatPrice } from "@/lib/ticketTypes";
import { DustImage } from "./DustImage";
import { photoProps } from "./MerchCatalog";
import { ContactFields, ProofFields, UpiPayment, useFormErrors, type ContactField, type PaidField } from "./PaidForm";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useSite } from "./SiteProvider";
import { TextLink } from "./global/Links";
import { PrimaryButton } from "./global/PrimaryButton";
import { SliceReveal } from "./global/TextEffects";
import merch from "./merch.module.css";
import styles from "./tickets.module.css";

type OrderField = PaidField | "size" | "quantity";
type Errors = Partial<Record<OrderField, string[]>>;
type Result = { ok: boolean; error?: string; errors?: Errors; offer?: MerchOffer; number?: string; amount?: number };
type Phase = "loading" | "ready" | "failed" | "placed";

const nobody: Record<ContactField, string> = { full_name: "", email: "", phone: "" };

export function MerchOrder({ initial }: { initial: Product }) {
  const { event: details } = useSite();
  const [phase, setPhase] = useState<Phase>("loading");
  const [slow, setSlow] = useState(false);
  const [offer, setOffer] = useState<MerchOffer>();
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [contact, setContact] = useState(nobody);
  const [utr, setUtr] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [placed, setPlaced] = useState({ number: "", amount: 0 });

  const form = useRef<HTMLFormElement>(null);
  const banner = useRef<HTMLDivElement>(null);
  const placedHeading = useRef<HTMLHeadingElement>(null);

  // The server's own details once they arrive. Its price is the one the payment quote is signed for.
  const product = offer?.product ?? initial;
  const open = phase === "ready" && !!offer?.paymentQuote && !!offer.upiId;
  const amount = product.price * quantity;
  const email = offer?.contactEmail || details.contactEmail;
  const pickup = tba(offer?.pickup);
  const announcer = useFormErrors(form, open, errors);
  const endpoint = `/api/merch/order?product=${encodeURIComponent(initial.slug)}`;

  const load = useCallback(async () => {
    setPhase("loading");
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 5000);
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const result: Result = await response.json();
      if (!response.ok || !result.offer) throw new Error(result.error);
      setOffer(result.offer);
      setPhase("ready");
    } catch {
      setPhase("failed");
    } finally {
      clearTimeout(timer);
    }
  }, [endpoint]);
  useEffect(() => { void load(); }, [load]);

  // A size can sell out, and the most per order can drop, while the form is open.
  useEffect(() => {
    if (product.sizes.find(item => item.name === size)?.soldOut) setSize("");
    setQuantity(current => Math.min(current, product.maxQuantity));
  }, [product, size]);

  function clearError(field: OrderField) {
    setErrors(current => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }
  function changeQuantity(value: number) {
    setQuantity(Math.max(1, Math.min(product.maxQuantity, value)));
    clearError("quantity");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !offer || !form.current) return;
    setSending(true);
    setProblem("");
    setErrors({});
    const body = new FormData();
    const fields = { csrfmiddlewaretoken: offer.csrfToken, payment_quote: offer.paymentQuote, size, quantity: String(quantity), ...contact, utr };
    for (const [name, value] of Object.entries(fields)) body.set(name, value.trim());
    if (proof) body.set("payment_screenshot", proof);
    try {
      const response = await fetch(endpoint, { method: "POST", body });
      const result: Result = await response.json();
      if (response.ok && result.ok && result.number) {
        setPlaced({ number: result.number, amount: result.amount ?? amount });
        setPhase("placed");
        requestAnimationFrame(() => placedHeading.current?.focus());
        return;
      }
      if (result.offer) setOffer(result.offer);
      const found = result.errors ?? {}, first = Object.keys(found)[0];
      setProblem(result.error || "Review the highlighted fields before submitting.");
      setErrors(found);
      requestAnimationFrame(() => (first && form.current?.querySelector<HTMLElement>(`[name="${first}"]:enabled`) || banner.current)?.focus());
    } catch {
      setProblem("Your order could not be sent. Check your connection and submit again.");
      requestAnimationFrame(() => banner.current?.focus());
    } finally {
      setSending(false);
    }
  }

  const photo = product.photos[0];
  return <>
    <div className={merch.ground} aria-hidden="true" />
    <SiteHeader merch />
    <main className={merch.page}>
      <section id="merch" data-route-entry tabIndex={-1} className={styles.section} aria-labelledby="merch-title">
        <div className={merch.orderIntro}>
          <TextLink clientRoute href="/merch" arrow=""><span className="label">All merch</span></TextLink>
          <SliceReveal as="h1" text={initial.name.toUpperCase()} id="merch-title" className={merch.title} />
          <dl className={`label ${styles.metadata}`}>
            <div><dt>Price</dt><dd>{formatPrice(product.price)}</dd></div>
            <div><dt>{siteCopy.merchPickup}</dt><dd data-tba={pickup === "TBA" || undefined}>{pickup}</dd></div>
          </dl>
        </div>

        <div className={styles.layout}>
          <div className={styles.mainColumn}>
            {phase === "loading" && <section className={styles.panel} aria-live="polite">
              <p className="label">Loading payment details</p>
              {slow && <p className={styles.panelSub}>The server is waking up. This can take 45 seconds.</p>}
            </section>}

            {phase === "failed" && <section className={styles.panel} role="alert">
              <p>The order form could not be loaded.</p>
              <div className={styles.actionsRow}>
                <PrimaryButton onClick={() => void load()}>Try again</PrimaryButton>
                <TextLink href={`mailto:${email}`}>{email}</TextLink>
              </div>
            </section>}

            {phase === "placed" && <section className={styles.panel} aria-labelledby="placed-heading">
              <div className={styles.panelHeading}>
                <h2 ref={placedHeading} id="placed-heading" tabIndex={-1} className="label">Order received</h2>
                <span className={`label ${styles.statusBadge}`} data-status="submitted">Payment not checked yet</span>
              </div>
              <p className={`display ${merch.orderNumber}`} data-order-number>{placed.number}</p>
              <p className={styles.panelSub}>Save this number and show it at pickup. The team checks your payment before confirming the order.</p>
              <dl className={`label ${styles.metadata}`}>
                <div><dt>Order</dt><dd>{product.name} · {size} × {quantity}</dd></div>
                <div><dt>Paid</dt><dd>{formatPrice(placed.amount)}</dd></div>
                <div><dt>{siteCopy.merchPickup}</dt><dd data-tba={pickup === "TBA" || undefined}>{pickup}</dd></div>
              </dl>
              <div className={styles.actionsRow}>
                <PrimaryButton clientRoute href="/merch">Back to merch</PrimaryButton>
                <TextLink href={`mailto:${email}`}>{email}</TextLink>
              </div>
            </section>}

            {phase === "ready" && !open && <section className={styles.panel} role="status">
              {problem && <p>{problem}</p>}
              <p>This product cannot be ordered right now.</p>
              <div className={styles.actionsRow}>
                <PrimaryButton clientRoute href="/merch">Back to merch</PrimaryButton>
                <TextLink href={`mailto:${email}`}>{email}</TextLink>
              </div>
            </section>}

            {open && <form ref={form} className={styles.form} onSubmit={submit} aria-labelledby="merch-title">
              {problem && <div ref={banner} className={styles.errorBanner} role="alert" tabIndex={-1}><p>{problem}</p></div>}

              <section className={styles.stepGroup} aria-labelledby="order-heading">
                <div className={styles.stepHeader}><h2 id="order-heading" className="label">Order</h2></div>
                <fieldset className={merch.sizes} aria-describedby={errors.size ? "err_size" : undefined}>
                  <legend className={`label ${styles.fieldLabel}`}>Size</legend>
                  {product.sizes.map(({ name, soldOut }) => <label key={name} className={`label ${merch.size}`}>
                    <input type="radio" name="size" value={name} required disabled={soldOut} checked={size === name}
                      data-error="err_size" data-server-invalid={errors.size ? "true" : undefined}
                      onChange={() => { setSize(name); clearError("size"); }} />
                    <span>{name}{soldOut && <span className={styles.srOnly}> {siteCopy.soldOut}</span>}</span>
                  </label>)}
                  <p id="err_size" className={styles.errorMsg} data-visible={errors.size ? "true" : undefined}>
                    <span role="img" aria-label="Error">!</span> {errors.size?.[0] || "Choose a size."}
                  </p>
                </fieldset>
                <div className={styles.field}>
                  <label htmlFor="id_quantity" className={`label ${styles.fieldLabel}`}>Quantity</label>
                  <div className={merch.quantity}>
                    <button type="button" aria-label="One fewer" disabled={quantity <= 1} onClick={() => changeQuantity(quantity - 1)}>−</button>
                    <input id="id_quantity" name="quantity" type="text" inputMode="numeric" className={styles.input} value={quantity}
                      data-error="err_quantity" data-server-invalid={errors.quantity ? "true" : undefined}
                      onFocus={event => event.target.select()} onChange={event => changeQuantity(parseInt(event.target.value.replace(/\D/g, ""), 10) || 1)} />
                    <button type="button" aria-label="One more" disabled={quantity >= product.maxQuantity} onClick={() => changeQuantity(quantity + 1)}>+</button>
                  </div>
                  <p id="err_quantity" className={styles.errorMsg} data-visible={errors.quantity ? "true" : undefined}>
                    <span role="img" aria-label="Error">!</span> {errors.quantity?.[0]}
                  </p>
                </div>
              </section>

              <section className={styles.stepGroup} aria-labelledby="buyer-heading">
                <div className={styles.stepHeader}><h2 id="buyer-heading" className="label">Your details</h2></div>
                <div className={styles.fieldGrid}>
                  <ContactFields values={contact} errors={errors} clearError={clearError}
                    onChange={(field, value) => setContact(current => ({ ...current, [field]: value }))} />
                </div>
              </section>

              <section className={styles.stepGroup} aria-labelledby="payment-heading">
                <div className={styles.stepHeader}><h2 id="payment-heading" className="label">Payment</h2></div>
                <UpiPayment upiId={offer.upiId} payee={offer.eventName} amount={amount} />
                <ProofFields utr={utr} onUtr={setUtr} file={proof} onFile={setProof} errors={errors} clearError={clearError} />
              </section>

              <div className={styles.submitRow} aria-busy={sending || undefined}>
                <PrimaryButton submit disabled={sending}>{sending ? "Placing order" : `Place order · ${formatPrice(amount)}`}</PrimaryButton>
                <p className={`label ${styles.submitNote}`}>Questions: <a className={merch.orderContact} href={`mailto:${email}`}>{email}</a></p>
              </div>
            </form>}
          </div>

          {photo && <div className={merch.orderPhoto}>
            <DustImage {...photoProps(photo)} fit="contain" className={merch.image}
              imageProps={{ sizes: "(max-width: 63.99rem) 100vw, 40vw", alt: product.name, loading: "eager" }} />
          </div>}
        </div>
      </section>
      <SiteFooter />
    </main>
    <div ref={announcer} aria-live="polite" className={styles.srOnly} />
  </>;
}
