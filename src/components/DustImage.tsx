"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ImgHTMLAttributes, type RefObject } from "react";
import { type LocalPhoto } from "@/content/content";
import { createDustImage, imageMedia } from "@/gl/DustImage";
import { motionPriority, useReducedMotion } from "@/lib/motion";
import styles from "./dust-image.module.css";

type ImageProps = Pick<ImgHTMLAttributes<HTMLImageElement>, "alt" | "loading" | "onError" | "fetchPriority">;
export type DustImageControl = ReturnType<typeof createDustImage>;

export function DustImage({ photo, photos, index = 0, className, imageProps, fallback, active = true, transition = "viewport",
  fit = "cover", onExit, control, aspect, crossfade = false, mobileSource, nativeWidth, scrub, brand = false }: {
  photo?: LocalPhoto;
  photos?: readonly (LocalPhoto | undefined)[];
  index?: number;
  className?: string;
  imageProps?: ImageProps;
  fallback?: string;
  active?: boolean;
  transition?: "viewport" | "interaction" | "static" | "native";
  fit?: "cover" | "contain";
  onExit?: () => void;
  control?: RefObject<DustImageControl | null>;
  aspect?: number;
  crossfade?: boolean;
  mobileSource?: string;
  nativeWidth?: number;
  scrub?: RefObject<((value: number) => void) | null>;
  brand?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const api = useRef<DustImageControl | null>(null);
  const exit = useRef(onExit);
  const list = useMemo(() => photos ?? [photo], [photo, photos]);
  const sources = useMemo(() => list.map(item => item ?? fallback), [list, fallback]);
  const [pair, setPair] = useState([index, index]);
  const [side, setSide] = useState<"a" | "b">("b");
  const [failed, setFailed] = useState<string>();
  const reduced = useReducedMotion();
  const ratio = aspect ?? (photo ? photo.width / photo.height : .8);
  useEffect(() => { exit.current = onExit; }, [onExit]);

  useEffect(() => {
    const host = root.current!;
    if (transition === "native") return;
    const image = createDustImage(host, { srcs: sources, aspect: ratio, fit, crossfade,
      initial: transition === "interaction" && !reduced ? -1 : index,
      onSideChange: setSide,
      onChange: (a, b) => setPair(previous => previous[0] === a && previous[1] === b ? previous : [a, b]),
    });
    api.current = image;
    if (control) control.current = image;
    if (scrub) {
      scrub.current = value => image.pair(reduced ? index : -1, index, value);
      scrub.current(reduced ? 1 : 0);
    }
    let entry: IntersectionObserver | undefined;
    if (!control && !scrub && transition === "viewport" && !reduced && sources.some(Boolean)) {
      entry = new IntersectionObserver(([record]) => {
        if (!record.isIntersecting) return;
        entry?.disconnect();
        image.setImage(index, { from: -1 });
      }, { threshold: .15 });
      entry.observe(host);
    }
    return () => {
      entry?.disconnect();
      if (control) control.current = null;
      if (scrub) scrub.current = null;
      api.current = null;
      image.destroy();
    };
    // Subsequent selection changes are handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [control, crossfade, fit, scrub, ratio, reduced, sources, transition]);

  useEffect(() => {
    if (control || scrub) return;
    const priority = transition === "interaction" ? motionPriority.interaction : motionPriority.reveal;
    if (!active) api.current?.setImage(-1, { priority, onSettle: () => exit.current?.() });
    else if (transition !== "viewport" || index !== 0) api.current?.setImage(index, { priority, instant: transition === "static" });
  }, [active, control, index, reduced, scrub, sources, transition]);

  const { loading = transition === "interaction" ? "eager" : "lazy", alt, onError, fetchPriority } = imageProps ?? {};
  function picture(i: number, layer: "a" | "b") {
    const item = list[i];
    const current = item?.base === failed ? undefined : item;
    const src = current ? current.base + "-640.webp" : i >= 0 ? fallback : undefined;
    if (!src) return null;
    const focal = current?.focal?.map(value => value * 100 + "%").join(" ");
    return <picture key={layer} data-dust-dom={layer} style={{ "--dust-focal": focal } as CSSProperties}
      aria-hidden={side !== layer || undefined}>
      {mobileSource && <source media={imageMedia} srcSet={mobileSource} />}
      {current && <>
        <source type="image/avif" media={imageMedia} srcSet={current.base + "-640.avif"} />
        <source media={imageMedia} srcSet={current.base + "-640.webp"} />
        <source type="image/avif" srcSet={current.base + "-1280.avif"} />
      </>}
      <img src={src} srcSet={current && current.base + "-1280.webp"} width={current?.width ?? nativeWidth ?? 400}
        height={current?.height ?? Math.round((nativeWidth ?? 400) / ratio)} alt={alt ?? item?.alt ?? ""}
        decoding="async" loading={loading} fetchPriority={fetchPriority} onError={event => { if (item) setFailed(item.base); onError?.(event); }} />
    </picture>;
  }
  const preview = list[pair[1]] ?? list[pair[0]];
  return <div ref={root} className={`${styles.image} ${className ?? ""}`} data-dust-image data-dust-brand={brand || undefined} data-dust-fixed={brand || undefined}
    style={{ "--dust-fit": fit, "--photo-tone": preview?.dominant,
      "--photo-preview": preview ? `url(${preview.blur})` : undefined } as CSSProperties}>
    {picture(pair[1], "b")}
    {pair[0] !== pair[1] && picture(pair[0], "a")}
    {preview && <div className={styles.blur} aria-hidden="true" />}
  </div>;
}
