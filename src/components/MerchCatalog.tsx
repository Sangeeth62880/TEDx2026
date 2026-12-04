"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type AnimationEvent, type MouseEvent, type PointerEvent } from "react";
import { content, siteCopy, tba, TODO, type LocalPhoto, type MerchItem } from "@/content/content";
import { erodeCells, radialCellPath } from "@/lib/erodeCells";
import { canHoverWithMotion, claimAnomaly, motionPriority, useReducedMotion } from "@/lib/motion";
import { lockScroll } from "@/lib/scroll";
import { DustImage } from "./DustImage";
import { PrimaryButton } from "./global/PrimaryButton";
import { TextLink } from "./global/Links";
import styles from "./merch.module.css";

const indexLabel = (index: number) =>
  [index + 1, content.merch.length].map(value => String(value).padStart(2, "0")).join(" / ");

function unavailable(item: MerchItem) {
  return /^(?:out[\s-]+of[\s-]+stock|sold[\s-]*out|unavailable)$/i.test(item.availability.trim());
}

function Specimen({ item, index, open }: { item: MerchItem; index: number; open: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const [alternate, setAlternate] = useState(false);
  const [slicing, setSlicing] = useState(false);
  const release = useRef<() => void>(undefined);
  const alternateLayer = useRef<HTMLDivElement>(null);
  const [primary, secondary] = item.images;
  const sizes = "(max-width: 47.99rem) 100vw, 50vw";
  const out = unavailable(item);

  function stopSlice() {
    release.current?.();
    release.current = undefined;
    setSlicing(false);
  }

  function enter(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "touch" || !secondary) return;
    setAlternate(true);
    const layer = alternateLayer.current;
    const image = layer?.querySelector("img");
    if (layer && image?.complete && image.naturalWidth && canHoverWithMotion()) {
      layer.style.setProperty("--alternate-image", `url("${image.currentSrc}")`);
      release.current = claimAnomaly(motionPriority.interaction, stopSlice);
      setSlicing(Boolean(release.current));
    }
  }

  function sliceEnd(event: AnimationEvent) {
    if (event.target === event.currentTarget.lastElementChild) stopSlice();
  }

  useEffect(() => () => release.current?.(), []);

  return <li>
    <button type="button" className={styles.specimen} data-cursor="media" data-cursor-label={siteCopy.view}
      onPointerEnter={enter} onPointerLeave={() => { setAlternate(false); stopSlice(); }} onClick={open}>
      <span className={styles.index}>{indexLabel(index)}</span>
      <div className={styles.media}>
        <DustImage photo={primary} fit="contain" className={styles.image} imageProps={{ sizes, alt: "" }} />
        {secondary && <div ref={alternateLayer} className={styles.alternate} data-alternate={alternate} data-slicing={slicing || undefined}>
          <DustImage photo={secondary} fit="contain" className={styles.image} imageProps={{ sizes, alt: "", loading: "eager" }} />
          {slicing && <div className={styles.bands} aria-hidden="true" onAnimationEnd={sliceEnd}>
            {Array.from({ length: 5 }, (_, band) => <div key={band} className={styles.band} />)}
          </div>}
        </div>}
      </div>
      <span className={styles.caption}>
        <span>{tba(item.name)}</span>
        <span className={styles.price}>{out ? <s>{tba(item.price)}</s> : tba(item.price)}</span>
        {out && <span className={styles.unavailable}>{siteCopy.merchUnavailable}</span>}
      </span>
    </button>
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
  const { item, index, opener, x, y } = opening;
  const out = unavailable(item);
  const availability = out ? siteCopy.merchUnavailable : tba(item.availability);
  const store = item.url && item.url !== TODO ? item.url : content.merchUrl;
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
    let frame = 0;
    const release = claimAnomaly(motionPriority.route, settle);
    function settle() {
      cancelAnimationFrame(frame);
      surface.style.removeProperty("clip-path");
      surface.style.removeProperty("opacity");
      release?.();
      setReady(true);
    }
    function paint(time: number) {
      const progress = Math.min(1, (time - start) / duration);
      if (progress === 1) { settle(); return; }
      if (reduced) surface.style.opacity = String(progress);
      else surface.style.clipPath = radialCellPath(rows, progress);
      frame = requestAnimationFrame(paint);
    }
    paint(start);
    return () => { cancelAnimationFrame(frame); release?.(); };
  }, [x, y, reduced]);

  return <dialog ref={dialog} className={styles.dialog} data-merch-detail aria-labelledby="product-title" data-lenis-prevent
      onCancel={event => { event.preventDefault(); close(); }}>
    <div ref={panel} className={styles.panel} data-detail-ready={ready || undefined}>
      <div className={styles.detailHeader}>
        <span className="label">{indexLabel(index)}</span>
        <button type="button" autoFocus className="label" onClick={close}>{siteCopy.close} <span aria-hidden="true">×</span></button>
      </div>
      <div className={styles.detailBody}>
        <div className={styles.detailInfo}>
          <h2 className="display" id="product-title">{tba(item.name)}</h2>
          <p>{tba(item.description)}</p>
          <dl className="label">
            <div><dt>{siteCopy.merchSizes}</dt><dd>{tba(item.sizes.join(" · ") || TODO)}</dd></div>
            <div><dt>{siteCopy.merchAvailability}</dt><dd data-tba={availability === "TBA" || undefined}>{availability}</dd></div>
          </dl>
          <div className={`label ${styles.detailPrice}`}>{out ? <s>{tba(item.price)}</s> : tba(item.price)}</div>
          <PrimaryButton href={out ? undefined : destination} disabled={out}>
            {out ? siteCopy.merchUnavailable : store ? siteCopy.merchBuy : siteCopy.merchEnquire}
          </PrimaryButton>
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
