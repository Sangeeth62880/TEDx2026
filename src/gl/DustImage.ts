import { observer } from "@/lib/observer";
import { documentBox } from "@/lib/documentBox";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { claimAnomaly, motionPriority } from "@/lib/motion";
import { clampUnit } from "@/lib/baseline";
import { renderStats } from "@/lib/performance";
import { nextFrame } from "@/lib/scroll";
import { compileMaterialPass } from "./HeroMaterials";
import vertex from "./shaders/dustImage.vert";
import fragment from "./shaders/dustImage.frag";
import speckle from "./shaders/speckle.frag";
import chunk from "./chunks/dustImage.glsl";

export const dustCell = 10;
export const imageMedia = "(max-width: 47.99rem)";
export type DustSource = { base: string; focal?: readonly [number, number] } | string | undefined;
type Box = ReturnType<ReturnType<typeof documentBox>["read"]>;
type Surface = Pick<Box, "left" | "top" | "width" | "height">;
type Options = {
  srcs: readonly DustSource[];
  aspect: number;
  fit?: "cover" | "contain";
  initial?: number;
  crossfade?: boolean;
  onChange?: (from: number, to: number) => void;
  onSideChange?: (side: "a" | "b") => void;
};

type Texture = { handle: WebGLTexture; aspect: number };
type Lease = { value?: Texture; refs: number; failed?: true };
const images = new Set<DustImage>();
const visibleImages = new Set<DustImage>();
let stage: DustImagePass | undefined;
const motions = new WeakMap<Element, { x: number; y: number }>();

export function setDustImageOffset(node: Element, x: number, y: number) {
  const previous = motions.get(node);
  if (previous && previous.x === x && previous.y === y) return;
  motions.set(node, { x, y });
  stage?.wake();
}

export function pinOffset(runway: Box, height: number) {
  return Math.max(0, Math.min(-runway.top, runway.height - height));
}

// The pin and transform parents publish their offsets. Only layout changes
// remeasure the DOM. Document and dialog scroll are arithmetic on cached boxes.
export function trackDustRect(host: HTMLElement) {
  const motionParents = Array.from((function* () {
    for (let node: HTMLElement | null = host; node; node = node.parentElement) {
      if (node.hasAttribute("data-dust-offset")) yield node;
    }
  })());
  const dialog = host.closest("dialog");
  const fixed = host.closest("[data-dust-fixed]");
  const archiveFrame = host.closest<HTMLElement>("[data-frame]");
  const clip = host.closest<HTMLElement>("[data-dust-clip]");
  const pin = host.closest<HTMLElement>("[data-about-pin]");
  const runway = pin?.parentElement ? documentBox(pin.parentElement) : undefined;
  let pinHeight = 0;
  let pinned = false;
  let base: Box;
  let clipBase: Box | undefined;
  let dialogScroll = 0;
  const box = {} as Box;
  const bounds = {} as Box;

  function offset() {
    let x = 0, y = 0;
    for (const parent of motionParents) {
      const motion = motions.get(parent);
      if (!motion) continue;
      x += motion.x;
      y += motion.y;
    }
    if (pinned && runway) y += pinOffset(runway.read(), pinHeight);
    return { x, y };
  }
  function measure() {
    runway?.measure();
    pinHeight = pin?.offsetHeight ?? 0;
    pinned = Boolean(pin && getComputedStyle(pin).position === "sticky");
    dialogScroll = dialog?.scrollTop ?? 0;
    const adjustment = offset();
    const rect = host.getBoundingClientRect();
    base = { left: rect.left - adjustment.x, top: rect.top - adjustment.y + (dialog ? dialogScroll : fixed ? 0 : scrollY),
      width: rect.width, height: rect.height, right: 0, bottom: 0 };
    if (clip) {
      const r = clip.getBoundingClientRect();
      const carrier = clip.closest("[data-dust-offset]");
      clipBase = { left: r.left, top: r.top + scrollY - (carrier ? motions.get(carrier)?.y ?? 0 : 0),
        width: r.width, height: r.height, right: 0, bottom: 0 };
    }
  }
  function read() {
    const { x, y } = offset();
    box.left = base.left + x;
    box.top = base.top + y - (dialog ? dialogScroll : fixed ? 0 : scrollY);
    box.width = base.width;
    box.height = base.height;
    box.right = box.left + box.width;
    box.bottom = box.top + box.height;
    if (clipBase) {
      const carrier = clip?.closest("[data-dust-offset]");
      bounds.left = clipBase.left;
      bounds.top = clipBase.top - scrollY + (carrier ? motions.get(carrier)?.y ?? 0 : 0);
      bounds.right = bounds.left + clipBase.width;
      bounds.bottom = bounds.top + clipBase.height;
    }
    return { box, clip: clipBase ? bounds : undefined };
  }
  measure();
  return { measure, read, dialog, archiveFrame, clip, scroll: () => { dialogScroll = dialog?.scrollTop ?? 0; } };
}

export function createDustImage(canvasOrRect: HTMLElement | DOMRectReadOnly, options: Options) {
  if (canvasOrRect instanceof HTMLElement && !(canvasOrRect instanceof HTMLCanvasElement)) {
    return new DustImage(canvasOrRect, options);
  }
  const rect = canvasOrRect instanceof HTMLCanvasElement ? canvasOrRect.getBoundingClientRect() : canvasOrRect;
  const host = document.createElement("div");
  host.dataset.dustFixed = "";
  host.style.position = "fixed";
  host.style.pointerEvents = "none";
  Object.assign(host.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
  const img = host.appendChild(document.createElement("img"));
  Object.assign(img.style, { width: "100%", height: "100%", objectFit: options.fit ?? "cover" });
  document.body.append(host);
  const controller = new DustImage(host, { ...options, onChange(from, to) {
    const source = options.srcs[to] ?? options.srcs[from];
    if (source) img.src = sourceURL(source, "webp");
    options.onChange?.(from, to);
  } });
  const destroy = controller.destroy.bind(controller);
  controller.destroy = () => { destroy(); host.remove(); };
  return controller;
}

function sourceURL(source: Exclude<DustSource, undefined>, format: string) {
  return typeof source === "string" ? source : `${source.base}-${matchMedia(imageMedia).matches ? 640 : 1280}.${format}`;
}

class DustImage {
  readonly geometry;
  private readonly intersection: IntersectionObserver;
  private readonly resize: ResizeObserver;
  private running?: () => void;
  private release?: () => void;
  private visible = false;
  private textures = new Map<number, { url: string; lease: Lease }>();
  private renderer?: DustImagePass;
  private timeout?: ReturnType<typeof setTimeout>;
  from: number;
  to: number;
  value = 1;
  readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(readonly host: HTMLElement, readonly options: Options) {
    this.from = this.to = options.initial ?? 0;
    this.geometry = trackDustRect(host);
    this.intersection = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !this.visible) this.geometry.measure();
      this.visible = entry.isIntersecting;
      if (this.visible) visibleImages.add(this);
      else visibleImages.delete(this);
      this.sync();
    });
    this.intersection.observe(host);
    this.resize = new ResizeObserver(this.measure);
    this.resize.observe(host);
    this.geometry.dialog?.addEventListener("scroll", this.scroll, { passive: true });
    ScrollTrigger.addEventListener("refresh", this.measure);
    this.reduced.addEventListener("change", this.sync);
    images.add(this);
    options.onChange?.(this.from, this.to);
    this.progress(1);
  }

  private scroll = () => { this.geometry.scroll(); stage?.wake(); };
  private measure = () => { this.geometry.measure(); this.sync(); };
  private sync = () => {
    this.attach(stage);
    stage?.wake();
  };

  attach(renderer?: DustImagePass) {
    const enabled = this.visible && !this.reduced.matches ? renderer : undefined;
    if (this.renderer !== enabled) {
      this.drop();
      this.renderer = enabled;
    }
    this.host.toggleAttribute("data-dust-fallback", !renderer && !this.reduced.matches);
    this.host.toggleAttribute("data-dust-crossfade", Boolean(this.options.crossfade && this.reduced.matches));
    const needed = !enabled ? [] : this.value >= 1 ? [this.to] : [this.from, this.to];
    this.host.toggleAttribute("data-dust-pending", Boolean(enabled && needed.some(index => this.options.srcs[index]) && !this.host.hasAttribute("data-dust-painted")));
    for (const [key, item] of this.textures) {
      if (needed.includes(key) && item.url === this.url(key)) continue;
      this.renderer?.release(item.url, item.lease);
      this.textures.delete(key);
    }
    for (const key of needed) {
      if (this.textures.has(key)) continue;
      const source = this.options.srcs[key];
      if (source && enabled) {
        const url = this.url(key);
        this.textures.set(key, { url, lease: enabled.acquire(url, sourceURL(source, "webp")) });
      }
    }
  }

  private url(index: number) {
    const source = this.options.srcs[index];
    return source ? sourceURL(source, "avif") : "";
  }

  private drop() {
    for (const { url, lease } of this.textures.values()) this.renderer?.release(url, lease);
    this.textures.clear();
    this.host.removeAttribute("data-dust-painted");
  }

  texture(index: number) {
    if (!this.options.srcs[index]) return this.renderer?.empty;
    return this.textures.get(index)?.lease.value;
  }

  failed(index: number) { return Boolean(this.textures.get(index)?.lease.failed); }

  focal(index: number): readonly [number, number] {
    const source = this.options.srcs[index];
    return (typeof source === "object" && source.focal) || [.5, .5];
  }

  pair(from: number, to: number, value: number) {
    this.stop();
    this.select(from, to, value);
  }

  private select(from: number, to: number, value: number) {
    if (this.from !== from || this.to !== to) {
      this.from = from;
      this.to = to;
      this.options.onChange?.(from, to);
    }
    this.paintProgress(value);
  }

  progress(value: number) {
    this.stop();
    this.paintProgress(value);
  }

  private paintProgress(value: number) {
    this.value = clampUnit(value);
    this.host.dataset.resolve = this.value.toFixed(3);
    this.host.dataset.imageVisible = String(this.value >= .5 ? this.to >= 0 : this.from >= 0);
    const side = this.value >= .5 ? "b" : "a";
    if (side !== this.host.dataset.dustSide) {
      this.host.dataset.dustSide = side;
      this.options.onSideChange?.(side);
    }
    this.sync();
  }

  setImage(index: number, { instant = false, from = this.value < .5 ? this.from : this.to, priority = motionPriority.reveal, onSettle }:
    { instant?: boolean; from?: number; priority?: number; onSettle?: () => void } = {}) {
    this.stop();
    const finish = () => {
      this.stop();
      this.select(from, index, 1);
      onSettle?.();
    };
    if (instant || from === index || (this.reduced.matches && !this.options.crossfade)) { finish(); return; }
    if (!this.reduced.matches) {
      this.release = claimAnomaly(priority, finish);
      if (!this.release) { finish(); return; }
    }
    this.select(from, index, 0);
    if (!stage || this.reduced.matches) {
      this.running = nextFrame(() => this.paintProgress(1));
      this.timeout = setTimeout(finish, 440);
      return;
    }
    const requested = performance.now();
    let started: number | undefined;
    const animate = (now: number) => {
      if (!this.visible || (!this.texture(index) && now - requested < 1200)) {
        if (now - requested >= 1200) { finish(); return; }
        this.running = nextFrame(animate);
        return;
      }
      started ??= now;
      const value = (now - started) / 420;
      if (value >= 1) finish();
      else {
        this.paintProgress(value);
        this.running = nextFrame(animate);
      }
    };
    this.running = nextFrame(animate);
  }

  private stop() {
    this.running?.();
    this.release?.();
    clearTimeout(this.timeout);
    this.running = this.release = undefined;
  }

  destroy() {
    this.stop();
    images.delete(this);
    visibleImages.delete(this);
    this.drop();
    this.intersection.disconnect();
    this.resize.disconnect();
    ScrollTrigger.removeEventListener("refresh", this.measure);
    this.reduced.removeEventListener("change", this.sync);
    this.geometry.dialog?.removeEventListener("scroll", this.scroll);
    delete this.host.dataset.dustSide;
    delete this.host.dataset.dustFallback;
    delete this.host.dataset.dustCrossfade;
    stage?.wake();
  }
}

export class DustImagePass {
  private readonly pass;
  private readonly vao: WebGLVertexArrayObject;
  private readonly assets = new Map<string, Lease>();
  readonly empty: Texture;
  private dialog?: HTMLDialogElement;

  constructor(private readonly gl: WebGL2RenderingContext, readonly canvas: HTMLCanvasElement, readonly wake: () => void) {
    this.pass = compileMaterialPass(gl, vertex, fragment.replace("/* shared speckle */", speckle).replace("/* dust image */", chunk),
      "uTexA uTexB uProgress uDitherCell uSpeckle uLens uColorMix uRamp0 uRamp1 uRamp2 uTime uSize uSpeed uFitA uFitB uFocalA uFocalB uSmear uPlateTravel uSlice");
    this.vao = gl.createVertexArray()!;
    this.empty = this.upload();
    stage = this;
    images.forEach(image => image.attach(this));
  }

  private upload(image?: HTMLImageElement): Texture {
    const gl = this.gl;
    const handle = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, handle);
    if (image) {
      const flipped = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipped);
    }
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { handle, aspect: image ? image.naturalWidth / image.naturalHeight : 1 };
  }

  acquire(url: string, backup: string) {
    const cached = this.assets.get(url);
    if (cached) { cached.refs++; return cached; }
    const lease: Lease = { refs: 1 };
    this.assets.set(url, lease);
    const image = new Image();
    image.src = url;
    void image.decode().catch(() => {
      if (url === backup) throw new Error("Photograph unavailable");
      image.src = backup;
      return image.decode();
    }).then(() => {
      if (lease.refs && !this.gl.isContextLost()) lease.value = this.upload(image);
      this.wake();
    }).catch(() => { lease.failed = true; this.wake(); });
    return lease;
  }

  release(url: string, lease: Lease) {
    if (--lease.refs !== 0) return;
    if (lease.value) this.gl.deleteTexture(lease.value.handle);
    this.assets.delete(url);
  }

  get hasVisibleImages() { return visibleImages.size > 0; }

  draw(now: number, surface: Surface) {
    const gl = this.gl, u = this.pass.uniforms;
    const activeDialog = document.querySelector<HTMLDialogElement>("dialog:modal") ?? undefined;
    if (activeDialog !== this.dialog) {
      if (this.dialog && this.canvas.matches(":popover-open")) this.canvas.hidePopover();
      if (activeDialog && this.canvas.showPopover) this.canvas.showPopover();
      this.dialog = activeDialog;
    }
    const dx = gl.drawingBufferWidth / surface.width;
    const dy = gl.drawingBufferHeight / surface.height;
    const slicing = Boolean(document.querySelector(".calibration[data-slice]"));
    const pointer = observer.getPointer(), { vx, vy } = observer.getSnapshot();
    let calls = 0;
    for (const image of visibleImages) {
      if (image.geometry.dialog !== (activeDialog ?? null) || image.reduced.matches) continue;
      const { box, clip } = image.geometry.read();
      const left = Math.max(surface.left, box.left, clip?.left ?? -Infinity);
      const top = Math.max(surface.top, box.top, clip?.top ?? -Infinity);
      const right = Math.min(surface.left + surface.width, box.right, clip?.right ?? Infinity);
      const bottom = Math.min(surface.top + surface.height, box.bottom, clip?.bottom ?? Infinity);
      if (left >= right || top >= bottom) continue;
      const exit = Number(image.geometry.archiveFrame?.dataset.dustExit ?? 0);
      const p = exit > 0 ? exit * .54 : image.value;
      const outgoing = image.texture(exit > 0 ? image.to : image.from);
      const incoming = exit > 0 ? this.empty : image.texture(image.to);
      const a = p >= 1 ? incoming : outgoing;
      const b = p <= 0 ? outgoing : incoming;
      const available = a ?? b;
      if (!available) {
        image.host.removeAttribute("data-dust-painted");
        if (image.failed(p < .5 ? image.from : image.to)) image.host.removeAttribute("data-dust-pending");
        continue;
      }
      const from = a ?? available, to = b ?? available;
      image.host.setAttribute("data-dust-painted", "");
      if (from === this.empty && to === this.empty) continue;
      if (calls++ === 0) {
        gl.useProgram(this.pass.program);
        gl.bindVertexArray(this.vao);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.SCISSOR_TEST);
        gl.uniform1i(u.uTexA, 0);
        gl.uniform1i(u.uTexB, 1);
        gl.uniform1f(u.uDitherCell, dustCell);
        gl.uniform1f(u.uSpeckle, 24);
        gl.uniform1f(u.uTime, now / 1000);
        gl.uniform3f(u.uRamp0, 5 / 255, 2 / 255, 3 / 255);
        gl.uniform3f(u.uRamp1, 74 / 255, 10 / 255, 13 / 255);
        gl.uniform3f(u.uRamp2, 237 / 255, 236 / 255, 231 / 255);
      }
      gl.viewport(Math.round((box.left - surface.left) * dx), gl.drawingBufferHeight - Math.round((box.bottom - surface.top) * dy),
        Math.max(1, Math.round(box.width * dx)), Math.max(1, Math.round(box.height * dy)));
      gl.scissor(Math.round((left - surface.left) * dx), gl.drawingBufferHeight - Math.round((bottom - surface.top) * dy),
        Math.round((right - left) * dx), Math.round((bottom - top) * dy));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from.handle);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, to.handle);
      const lens = pointer.active && pointer.type !== "touch" && pointer.x >= left && pointer.x < right && pointer.y >= top && pointer.y < bottom;
      gl.uniform3f(u.uLens, (pointer.x - box.left) / box.width, (pointer.y - box.top) / box.height,
        lens ? Math.min(112, Math.min(box.width, box.height) * .39) : 0);
      const brand = image.host.hasAttribute("data-dust-brand");
      gl.uniform1f(u.uColorMix, Number(brand));
      gl.uniform1f(u.uSlice, Number(brand && slicing));
      gl.uniform1f(u.uSpeed, lens ? Math.hypot(vx, vy) : 0);
      gl.uniform1f(u.uProgress, a && b ? p : b ? 1 : 0);
      gl.uniform2f(u.uSize, box.width, box.height);
      const aspect = box.width / box.height || image.options.aspect;
      const fit = image.options.fit === "contain" ? Math.max : Math.min;
      const rA = aspect / from.aspect, rB = aspect / to.aspect;
      gl.uniform2f(u.uFitA, fit(1, rA), fit(1, 1 / rA));
      gl.uniform2f(u.uFitB, fit(1, rB), fit(1, 1 / rB));
      gl.uniform2fv(u.uFocalA, image.focal(p >= 1 ? image.to : image.from));
      gl.uniform2fv(u.uFocalB, image.focal(p <= 0 ? image.from : image.to));
      gl.uniform1f(u.uPlateTravel, Number(Boolean(image.host.parentElement?.hasAttribute("data-plate-travel"))));
      gl.uniform1f(u.uSmear, Number(image.geometry.clip?.dataset.dustSmear ?? 0));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    this.canvas.toggleAttribute("data-media-painted", calls > 0);
    if (calls) {
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(null);
      renderStats.calls += calls;
      renderStats.triangles += calls * 2;
      renderStats.images = calls;
    }
    return calls > 0;
  }

  destroy() {
    if (stage !== this) return;
    stage = undefined;
    if (this.canvas.matches(":popover-open")) this.canvas.hidePopover();
    images.forEach(image => image.attach());
    this.gl.deleteTexture(this.empty.handle);
    this.gl.deleteProgram(this.pass.program);
    this.gl.deleteVertexArray(this.vao);
  }
}
