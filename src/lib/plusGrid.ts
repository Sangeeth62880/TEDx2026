import { ANOMALY_X } from "./anomalyX";

/** The baseline "+" marks shared by About, the Team header and the grid wipes. */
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
export function glyphSprite(color: string, dpr: number, rotate: boolean, size: number) {
  const { stroke } = ANOMALY_X.glyph;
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

/** The idle micro rotation plus the turn to "×" near the cursor (k). Squaring the noise keeps the ±6° extremes rare. */
export function baselineRotation(col: number, row: number, t: number, k: number, motion: boolean) {
  const n = motion ? noise(col * .37, row * .37 + t) : 0;
  return (Math.sign(n) * n * n * ANOMALY_X.baseline.wobbleDeg + 45 * k) * Math.PI / 180;
}
