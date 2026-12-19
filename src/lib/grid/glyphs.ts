import { ANOMALY_X } from "../anomalyX";

/** The baseline "+" and anomaly "×" marks shared by About, the Speakers outro, the countdown and the Team route wave. */
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** 2D value noise in [-1, 1]. */
function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

/** A "+" (or "×") mark drawn once per colour and density. */
export function glyphSprite(color: string, dpr: number, rotate: boolean, size: number, stroke: number = ANOMALY_X.glyph.stroke) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil((size + 4) * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ctx.translate((size + 4) / 2, (size + 4) / 2);
  if (rotate) ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(-size / 2, 0); ctx.lineTo(size / 2, 0);
  ctx.moveTo(0, -size / 2); ctx.lineTo(0, size / 2);
  ctx.stroke();
  return canvas;
}

/** Draws one sprite centred on (x, y) in CSS px. `half` is half the sprite's CSS size. */
export function blitGlyph(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, x: number, y: number, rotation: number, scale: number, alpha: number, half: number, dpr: number) {
  const cos = Math.cos(rotation) * scale * dpr, sin = Math.sin(rotation) * scale * dpr;
  ctx.globalAlpha = alpha;
  ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
  ctx.drawImage(image, -half, -half, half * 2, half * 2);
}

/** The "+", red "+" and red "×" sprites for one cell size. Glyphs keep ~40% of each cell clear so dense grids read as marks, not a mesh. */
export function glyphSet(ink: string, red: string, dpr: number, cell: number) {
  const glyph = Math.min(ANOMALY_X.glyph.size, cell * ANOMALY_X.glyph.maxCell);
  return {
    plus: glyphSprite(ink, dpr, false, glyph), plusRed: glyphSprite(red, dpr, false, glyph), cross: glyphSprite(red, dpr, true, glyph),
    size: glyph + 4,
  };
}

/** How far the cursor turns a cell towards the anomaly, 1 under the pointer and 0 at the observer radius. */
export function cursorPull(distance: number) {
  const t = Math.min(1, Math.max(0, 1 - distance / ANOMALY_X.cursor.radius));
  return t * t * (3 - 2 * t);
}
/** The per-frame decay that lets a cell recover over `recoverMs`. */
export const cursorDecay = (dt: number) => Math.exp(-dt / (ANOMALY_X.cursor.recoverMs / 3));

/** The idle micro rotation plus the turn to "×" near the cursor (k). Squaring the noise keeps the ±6° extremes rare. `sway` eases the idle part in. */
export function baselineRotation(col: number, row: number, t: number, k: number, motion: boolean, sway = 1) {
  const n = motion ? noise(col * .37, row * .37 + t) : 0;
  return (Math.sign(n) * n * n * ANOMALY_X.baseline.wobbleDeg * sway + 45 * k) * Math.PI / 180;
}
