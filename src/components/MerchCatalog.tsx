"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { content, siteCopy, tba, TODO, type LocalPhoto, type MerchItem } from "@/content/content";
import { erodeCells, radialCellPath } from "@/lib/erodeCells";
import { claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { DustImage } from "./DustImage";
import { PrimaryButton } from "./global/PrimaryButton";
import { TextLink } from "./global/Links";
import styles from "./merch.module.css";

const indexLabel = (index: number) =>
  [index + 1, content.merch.length].map(value => String(value).padStart(2, "0")).join(" / ");

function unavailable(item: MerchItem) {
  return /^(?:out[\s-]+of[\s-]+stock|sold[\s-]*out|unavailable)$/i.test(item.availability.trim());
}

/** Where a product is ordered: its own page, else the shared store. The store takes the order, not this site. */
const orderUrl = (item: MerchItem) => item.url && item.url !== TODO ? item.url : content.merchUrl;

function sizeRange(sizes: string[]) {
  if (!sizes.length) return TODO;
  return sizes.length > 1 ? `${sizes[0]} — ${sizes[sizes.length - 1]}` : sizes[0];
}

function Specimen({ item, index, open }: { item: MerchItem; index: number; open: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const [alternate, setAlternate] = useState(false);
  const [primary, secondary] = item.images;
  const sizes = "(max-width: 47.99rem) 100vw, 50vw";
  const out = unavailable(item), store = orderUrl(item);

  return <li data-sold-out={out || undefined}>
    <button type="button" className={styles.specimen}
      onPointerEnter={event => { if (event.pointerType !== "touch" && secondary) setAlternate(true); }}
      onPointerLeave={() => setAlternate(false)} onClick={open}>
      <span className={styles.specimenHead}>
        <span className={styles.index}>{indexLabel(index)}</span>
      </span>
      <div className={styles.media}>
        <DustImage photo={primary} fit="contain" className={styles.image} imageProps={{ sizes, alt: "" }} />
        {secondary && <div className={styles.alternate} data-alternate={alternate}>
          <DustImage photo={secondary} active={alternate} transition="interaction" fit="contain" className={styles.image}
            imageProps={{ sizes, alt: "", loading: "eager" }} />
        </div>}
      </div>
      <span className={styles.specimenFoot}>
        <span className={styles.caption}>
          <span>{tba(item.name)}</span>
          <span className={styles.price}>{out ? <s>{tba(item.price)}</s> : tba(item.price)}</span>
        </span>
        <span className={styles.specimenMeta}>
          <span>{sizeRange(item.sizes)}</span>
          <span className={out ? styles.unavailable : undefined}>
            {out ? siteCopy.merchUnavailable : siteCopy.merchBuy}
          </span>
        </span>
      </span>
    </button>
    <div className={styles.buy}>
      {out ? <PrimaryButton disabled>{siteCopy.soldOut}</PrimaryButton>
        : store ? <PrimaryButton href={store} newTab>{siteCopy.merchBuy}</PrimaryButton>
        : <PrimaryButton href={`mailto:${content.contact.email}`}>{siteCopy.merchEnquire}</PrimaryButton>}
    </div>
  </li>;
}

function DetailImage({ photo, ready }: { photo: LocalPhoto; ready: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setActive(true);
      observer.disconnect();
    }, { threshold: .22 });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, [ready]);

  return <div className={styles.detailImage} ref={frame}>
    <DustImage photo={photo} active={active} transition="interaction" fit="contain" className={styles.image}
      imageProps={{ sizes: "(max-width: 47.99rem) 100vw, 60vw" }} />
  </div>;
}

type ProductOpening = { item: MerchItem; index: number; opener: HTMLButtonElement; x: number; y: number };

function ProductDetail({ opening, close }: { opening: ProductOpening; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [closing, setClosing] = useState(false);
  const fraction = useRef(0);
  const { item, index, opener, x, y } = opening;
  const out = unavailable(item);
  const availability = out ? siteCopy.merchUnavailable : tba(item.availability);
  const store = orderUrl(item);
  const destination = store || `mailto:${content.contact.email}`;

  useLayoutEffect(() => {
    const root = dialog.current!;
    root.showModal();
    const unlock = lockScroll();
    const leave = () => { root.close(); close(); };
    window.addEventListener("route:leaving", leave);
    return () => {
      window.removeEventListener("route:leaving", leave);
      root.close();
      unlock();
      if (opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [close, opener]);

  useLayoutEffect(() => {
    const surface = panel.current!;
    const rows = reduced ? [] : erodeCells(innerWidth, innerHeight, x, y, 11, .88, .1);
    const start = performance.now();
    const duration = reduced ? 200 : 450;
    const from = fraction.current;
    const to = closing ? 0 : 1;
    let frame: (() => void) | undefined;
    let finished = false;
    const release = claimAnomaly(motionPriority.route, settle);
    function settle() {
      if (finished) return;
      finished = true;
      clearTimeout(budget);
      frame?.();
      fraction.current = to;
      surface.style.removeProperty("clip-path");
      surface.style.removeProperty("opacity");
      release?.();
      if (closing) close();
      else setReady(true);
    }
    function paint(time: number) {
      const progress = Math.min(1, (time - start) / duration);
      if (progress === 1) { settle(); return; }
      fraction.current = from + (to - from) * progress;
      if (reduced) surface.style.opacity = String(fraction.current);
      else surface.style.clipPath = radialCellPath(rows, fraction.current);
      frame = nextFrame(paint);
    }
    const budget = window.setTimeout(settle, duration + 100);
    paint(start);
    return () => { clearTimeout(budget); frame?.(); release?.(); };
  }, [x, y, reduced, closing, close]);

  return <dialog ref={dialog} className={styles.dialog} data-merch-detail aria-labelledby="product-title" data-lenis-prevent
      onCancel={event => { event.preventDefault(); setClosing(true); }}>
    <div ref={panel} className={styles.panel} data-detail-ready={ready || undefined}>
      <div className={styles.detailHeader}>
        <span className="label">{indexLabel(index)}</span>
        <button type="button" autoFocus className="label" onClick={() => setClosing(true)}>{siteCopy.close} <span aria-hidden="true">×</span></button>
      </div>
      <div className={styles.detailBody}>
        <div className={styles.detailInfo}>
          <div className={styles.detailTitleRow}>
            <h2 className="display" id="product-title">{tba(item.name)}</h2>
            <div className={`label ${styles.detailPrice}`}>{out ? <s>{tba(item.price)}</s> : tba(item.price)}</div>
          </div>
          <p>{tba(item.description)}</p>
          <dl className={`label ${styles.detailSpecs}`}>
            <div><dt>{siteCopy.merchSizes}</dt><dd>{item.sizes.length ? <span className="separated">{item.sizes.map((size, i) => <span key={size}>{i > 0 && <i>{" · "}</i>}{size}</span>)}</span> : tba(TODO)}</dd></div>
            <div><dt>{siteCopy.merchAvailability}</dt><dd data-tba={availability === "TBA" || undefined}>{availability}</dd></div>
          </dl>
          <div className={styles.detailActions}>
            <PrimaryButton href={out ? undefined : destination} disabled={out}>
              {out ? siteCopy.merchUnavailable : store ? siteCopy.merchBuy : siteCopy.merchEnquire}
            </PrimaryButton>
          </div>
        </div>
        <div className={styles.gallery}>
          {item.images.map(photo => <DetailImage key={photo.base} photo={photo} ready={ready} />)}
        </div>
      </div>
    </div>
  </dialog>;
}

export function MerchCatalog() {
  const [opening, setOpening] = useState<ProductOpening | null>(null);
  const close = useCallback(() => setOpening(null), []);

  function open(event: MouseEvent<HTMLButtonElement>, item: MerchItem, index: number) {
    const opener = event.currentTarget;
    const box = opener.getBoundingClientRect();
    setOpening({ item, index, opener,
      x: event.detail ? event.clientX : box.left + box.width / 2,
      y: event.detail ? event.clientY : Math.max(0, Math.min(innerHeight, box.top + box.height / 2)) });
  }

  return <>
    {content.merch.length ? <ol className={styles.specimens}>
      {content.merch.map((item, index) => <Specimen key={item.name} item={item} index={index} open={event => open(event, item, index)} />)}
    </ol> : content.merchUrl && <TextLink href={content.merchUrl}>{siteCopy.navigation.merch}</TextLink>}
    {opening && <ProductDetail opening={opening} close={close} />}
  </>;
}
