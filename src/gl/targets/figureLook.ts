export type FigureLook = { texture: WebGLTexture; pixels: Uint8Array; width: number; height: number };

/** Extra weight for a pixel on the silhouette's edge, against at most 257 for a solid white one. */
const edgeWeight = 160;

/**
 * Picks the loader's figure targets from a render of the hero: weighted by alpha and luminance, denser on the
 * silhouette's edge. `stagger` (0..1) grows from the top of the head to the shoulders, loosened a little so rows do not move as sheets.
 */
export function sampleFigureLook(look: FigureLook, count: number, random: () => number) {
  const { width, height, pixels } = look;
  const weights = new Float64Array(width * height);
  const reach = Math.max(1, Math.round(width / 300));
  let total = 0;
  for (let i = 0; i < weights.length; i++) {
    const p = 4 * i, alpha = pixels[p + 3];
    if (alpha) {
      const x = i % width;
      const luma = .35 * pixels[p] + .52 * pixels[p + 1] + .13 * pixels[p + 2];
      const around = Math.min(
        x >= reach ? pixels[p - 4 * reach + 3] : alpha, x + reach < width ? pixels[p + 4 * reach + 3] : alpha,
        i >= reach * width ? pixels[p - 4 * reach * width + 3] : alpha,
        i + reach * width < weights.length ? pixels[p + 4 * reach * width + 3] : alpha);
      total += alpha * (2 + luma + edgeWeight * Math.max(0, alpha - around) / 255);
    }
    weights[i] = total;
  }
  if (total === 0) throw new Error("Hero render target has no figure coverage");

  const points = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const stagger = new Float32Array(count);
  let top = Infinity, bottom = -Infinity;

  for (let i = 0; i < count; i++) {
    const pick = random() * total;
    let lo = 0, hi = weights.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (weights[mid] <= pick) lo = mid + 1;
      else hi = mid;
    }
    const u = (lo % width + .5) / width;
    const v = (Math.floor(lo / width) + .5) / height;
    uv[2 * i] = u;
    uv[2 * i + 1] = v;
    points[3 * i] = u - .5 + (random() - .5) * .5 / width;
    const y = points[3 * i + 1] = .5 - v + (random() - .5) * .5 / height;
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const span = Math.max(1e-6, bottom - top);
  for (let i = 0; i < count; i++) stagger[i] = .85 * (points[3 * i + 1] - top) / span + .15 * random();
  return { points, uv, stagger };
}

/**
 * Pairs every target with a source so that paths run side by side instead of crossing: both sets are cut into the
 * same number of equal rows from top to bottom, and each row is matched from left to right.
 * `loosen` blurs both rankings, so neighbours mingle instead of moving as one sheet.
 * Returns the source index for each target index.
 */
export function pairPoints(source: Float32Array, target: Float32Array, random: () => number, loosen = .4) {
  const count = target.length / 3, rows = Math.max(1, Math.round(Math.sqrt(count)));
  const ranked = (shape: Float32Array) => {
    const points = shape.slice();
    for (let i = 0; i < count; i++) {
      points[3 * i] += (random() - .5) * loosen;
      points[3 * i + 1] += (random() - .5) * loosen;
    }
    const order = Uint32Array.from({ length: count }, (_, i) => i).sort((a, b) => points[3 * a + 1] - points[3 * b + 1]);
    for (let row = 0; row < rows; row++) {
      order.subarray(Math.floor(row * count / rows), Math.floor((row + 1) * count / rows))
        .sort((a, b) => points[3 * a] - points[3 * b]);
    }
    return order;
  };
  const from = ranked(source), to = ranked(target), pairs = new Uint32Array(count);
  for (let i = 0; i < count; i++) pairs[to[i]] = from[i];
  return pairs;
}
