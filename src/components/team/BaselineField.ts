import gsap from "gsap";
import { ANOMALY_X } from "@/lib/anomalyX";
import { clampUnit } from "@/lib/baseline";
import { observer } from "@/lib/observer";
import { baselineRotation, glyphSprite } from "@/lib/plusGrid";
import { teamPage } from "@/data/team";

const { cursor, baseline, glyph } = ANOMALY_X;
const { header } = teamPage;

/** The About grid without its X: "+" marks that wobble, and turn to a red "×" near the cursor. */
export function connectBaselineField(canvas: HTMLCanvasElement, ready: () => boolean, reduced: boolean) {
  const ctx = canvas.getContext("2d")!;
  let cols = 0, rows = 0, dpr = 1, left = 0, top = 0, last = 0, entered = -1, running = false;
  let heat = new Float32Array(0);
  let plus: HTMLCanvasElement, red: HTMLCanvasElement;
  const pointer = { x: -1e4, y: -1e4 };
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  function measure() {
    const box = canvas.getBoundingClientRect();
    left = box.left;
    top = box.top + scrollY;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    cols = Math.floor(box.width / header.cellPx);
    rows = Math.floor(box.height / header.cellPx);
    heat = new Float32Array(cols * rows);
    const styles = getComputedStyle(canvas);
    plus = glyphSprite(styles.getPropertyValue("--ink").trim(), dpr, false, glyph.size);
    red = glyphSprite(styles.getPropertyValue("--red").trim(), dpr, false, glyph.size);
    draw();
  }

  function blit(image: HTMLCanvasElement, x: number, y: number, rotation: number, alpha: number) {
    const cos = Math.cos(rotation), sin = Math.sin(rotation);
    ctx.globalAlpha = alpha;
    ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
    ctx.drawImage(image, -image.width / 2, -image.height / 2);
  }

  function draw() {
    const now = performance.now();
    const dt = Math.min(64, Math.max(0, now - last));
    last = now;
    if (entered < 0 && ready()) entered = now;
    const age = reduced ? Infinity : entered < 0 ? -1 : now - entered;
    const raw = observer.getPointer();
    const observing = !reduced && fine.matches && raw.active && raw.type !== "touch";
    if (observing) {
      pointer.x += (raw.x - left - pointer.x) * cursor.lerp;
      pointer.y += (raw.y - top + scrollY - pointer.y) * cursor.lerp;
    }
    const decay = Math.exp(-dt / (cursor.recoverMs / 3));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Whole cells sit against the right and bottom edges; the remainder falls on the copy's side.
    const padX = canvas.width / dpr - cols * header.cellPx, padY = (canvas.height / dpr - rows * header.cellPx) / 2;
    for (let i = 0; i < heat.length; i++) {
      const col = i % cols, row = (i - col) / cols;
      const x = padX + (col + .5) * header.cellPx, y = padY + (row + .5) * header.cellPx;
      const near = observing ? clampUnit(1 - Math.hypot(x - pointer.x, y - pointer.y) / cursor.radius) : 0;
      const k = heat[i] = Math.max(near * near * (3 - 2 * near), heat[i] * decay);
      const fade = clampUnit((age - row / Math.max(1, rows - 1) * (header.gridMs - header.rowMs)) / header.rowMs);
      const alpha = (header.gridOpacity + (.8 - header.gridOpacity) * k) * fade;
      if (alpha <= .002) continue;
      const rotation = baselineRotation(col, row, now * baseline.noiseStep, k, !reduced);
      if (k < .99) blit(plus, x, y, rotation, alpha * (1 - k));
      if (k > .01) blit(red, x, y, rotation, alpha * k);
    }
  }

  const resize = new ResizeObserver(measure);
  resize.observe(canvas);
  const visible = new IntersectionObserver(([entry]) => {
    if (reduced || entry.isIntersecting === running) return;
    running = entry.isIntersecting;
    if (running) gsap.ticker.add(draw);
    else gsap.ticker.remove(draw);
  });
  visible.observe(canvas);
  return () => { resize.disconnect(); visible.disconnect(); gsap.ticker.remove(draw); };
}
