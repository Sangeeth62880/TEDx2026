"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { content, siteCopy, tba } from "@/content/content";
import { erodeCells, radialCellPath } from "@/lib/erodeCells";
import type { Product, ProductStatus } from "@/lib/merch";
import { claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { lockScroll, nextFrame } from "@/lib/scroll";
import { formatPrice } from "@/lib/ticketTypes";
import { DustImage } from "./DustImage";
import { PrimaryButton } from "./global/PrimaryButton";
import { TextLink } from "./global/Links";
import styles from "./merch.module.css";

/** What a product's button says while it cannot be bought. */
const closedLabels: Record<Exclude<ProductStatus, "open">, string> = {
  sold_out: siteCopy.soldOut,
  coming_soon: siteCopy.merchSoon,
  closed: siteCopy.merchClosed,
};

function BuyButton({ item }: { item: Product }) {
  return item.status === "open"
    ? <PrimaryButton href={`/merch/${item.slug}`} clientRoute>{siteCopy.merchBuy}</PrimaryButton>
    : <PrimaryButton disabled>{closedLabels[item.status]}</PrimaryButton>;
}

function sizeRange(sizes: Product["sizes"]) {
  if (!sizes.length) return tba();
  return sizes.length > 1 ? `${sizes[0].name} — ${sizes[sizes.length - 1].name}` : sizes[0].name;
}

/** A new photo gets a new element, so nothing is left over from the one it replaces. */
const photoKey = (photo: Product["photos"][number]) => "src" in photo ? photo.src : photo.base;
/** A photo that came with the site has a file per width. An uploaded one is a single file. */
export const photoProps = (photo: Product["photos"][number]) => "src" in photo ? { fallback: photo.src, dimensions: photo } : { photo };

function Specimen({ item, open }: { item: Product; open: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const [alternate, setAlternate] = useState(false);
  const [primary, secondary] = item.photos;
  const sizes = "(max-width: 47.99rem) 100vw, 50vw";
  const out = item.status === "sold_out";

  return <li data-product={item.slug} data-sold-out={out || undefined}>
    <button type="button" className={styles.specimen}
      onPointerEnter={event => { if (event.pointerType !== "touch" && secondary) setAlternate(true); }}
      onPointerLeave={() => setAlternate(false)} onClick={open}>
      <div className={styles.media}>
        {primary && <DustImage key={photoKey(primary)} {...photoProps(primary)} fit="contain" className={styles.image} imageProps={{ sizes, alt: "" }} />}
        {secondary && <div className={styles.alternate} data-alternate={alternate}>
          <DustImage key={photoKey(secondary)} {...photoProps(secondary)} active={alternate} transition="interaction" fit="contain" className={styles.image}
            imageProps={{ sizes, alt: "", loading: "eager" }} />
        </div>}
      </div>
      <span className={styles.specimenFoot}>
        <span className={styles.caption}>
          <span>{item.name}</span>
          <span className={styles.price}>{out ? <s>{formatPrice(item.price)}</s> : formatPrice(item.price)}</span>
        </span>
        <span className={styles.specimenMeta}>{sizeRange(item.sizes)}</span>
      </span>
    </button>
    <div className={styles.buy}><BuyButton item={item} /></div>
  </li>;
}

function DetailImage({ photo, alt, ready }: { photo: Product["photos"][number]; alt: string; ready: boolean }) {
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
    <DustImage {...photoProps(photo)} active={active} transition="interaction" fit="contain" className={styles.image}
      imageProps={{ sizes: "(max-width: 47.99rem) 100vw, 60vw", alt }} />
  </div>;
}

type ProductOpening = { item: Product; opener: HTMLButtonElement; x: number; y: number };

function ProductDetail({ opening, close }: { opening: ProductOpening; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [closing, setClosing] = useState(false);
  const fraction = useRef(0);
  const { item, opener, x, y } = opening;
  const out = item.status === "sold_out";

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
        <button type="button" autoFocus className="label" onClick={() => setClosing(true)}>{siteCopy.close} <span aria-hidden="true">×</span></button>
      </div>
      <div className={styles.detailBody}>
        <div className={styles.detailInfo}>
          <div className={styles.detailTitleRow}>
            <h2 className="display" id="product-title">{item.name}</h2>
            <div className={`label ${styles.detailPrice}`}>{out ? <s>{formatPrice(item.price)}</s> : formatPrice(item.price)}</div>
          </div>
          {item.description && <p>{item.description}</p>}
          <dl className={`label ${styles.detailSpecs}`}>
            <div><dt>{siteCopy.merchSizes}</dt><dd>{item.sizes.length ? <span className="separated">{item.sizes.map(({ name, soldOut }, i) => <span key={name}>{i > 0 && <i>{" · "}</i>}{soldOut ? <s>{name}</s> : name}</span>)}</span> : tba()}</dd></div>
          </dl>
          <div className={styles.detailActions}><BuyButton item={item} /></div>
        </div>
        <div className={styles.gallery}>
          {item.photos.map((photo, i) => <DetailImage key={photoKey(photo)} photo={photo} alt={`${item.name}, photo ${i + 1}`} ready={ready} />)}
        </div>
      </div>
    </div>
  </dialog>;
}

/** Starts from what the server knew when it built the page, then asks once for anything newer. */
function useCatalogue(initial: Product[] | null) {
  const [products, setProducts] = useState(initial);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/merch", { signal: request.signal })
      .then(response => response.ok ? response.json() : Promise.reject(response.status))
      .then(({ products: latest }: { products: Product[] }) =>
        // Unchanged products keep the same objects, so nothing on the page renders again.
        setProducts(current => JSON.stringify(current) === JSON.stringify(latest) ? current : latest))
      .catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, []);
  return { products, failed };
}

export function MerchCatalog({ initial }: { initial: Product[] | null }) {
  const { products, failed } = useCatalogue(initial);
  const [opening, setOpening] = useState<ProductOpening | null>(null);
  const close = useCallback(() => setOpening(null), []);

  function open(event: MouseEvent<HTMLButtonElement>, item: Product) {
    const opener = event.currentTarget;
    const box = opener.getBoundingClientRect();
    setOpening({ item, opener,
      x: event.detail ? event.clientX : box.left + box.width / 2,
      y: event.detail ? event.clientY : Math.max(0, Math.min(innerHeight, box.top + box.height / 2)) });
  }

  return <>
    {products?.length ? <ol className={styles.specimens}>
      {products.map(item => <Specimen key={item.slug} item={item} open={event => open(event, item)} />)}
    </ol> : (products || failed) && <p className={styles.empty} role="status">
      {products ? siteCopy.merchEmpty : <>{siteCopy.merchFailed} <TextLink href={`mailto:${content.contact.email}`}>{content.contact.email}</TextLink></>}
    </p>}
    {opening && <ProductDetail opening={opening} close={close} />}
  </>;
}
