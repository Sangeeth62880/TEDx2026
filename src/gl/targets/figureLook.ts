import { crown } from "../formation";

export type FigureLook = { texture: WebGLTexture; pixels: Uint8Array; width: number; height: number };

/** Extra weight for a pixel on the silhouette's edge, against at most 257 for a solid white one. */
const edgeWeight = 160;

/**
 * Picks the loader's figure targets from a render of the hero: weighted by alpha and luminance, denser on the
 * silhouette's edge. `stagger` is each target's distance below the top of the head, in plane heights.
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
    points[3 * i + 1] = .5 - v + (random() - .5) * .5 / height;
    stagger[i] = Math.max(0, 1 - v - crown);
  }
  return { points, uv, stagger };
}

/**
 * Pairs every target with a source: the logo's right end builds the top of the figure and its left end the bottom.
 * Both sets are cut into the same number of equal slices, the logo from right to left and the figure from top to
 * bottom. Within a slice, the logo's points from top to bottom go to the figure's from left to right.
 * `loosen` blurs both orders, so neighbours mingle instead of moving as one sheet.
 * Returns the source index for each target index.
 */
export function* pairPoints(source: Float32Array, target: Float32Array, random: () => number, loosen = .08): Generator<void, Uint32Array> {
  const count = target.length / 3, slices = Math.max(1, Math.round(Math.sqrt(count)));
  const ranked = (shape: Float32Array, along: 0 | 1, direction: 1 | -1) => {
    const points = shape.slice(), across = 1 - along;
    for (let i = 0; i < points.length; i++) points[i] += (random() - .5) * loosen;
    const order = Uint32Array.from({ length: count }, (_, i) => i)
      .sort((a, b) => direction * (points[3 * a + along] - points[3 * b + along]));
    for (let slice = 0; slice < slices; slice++) {
      order.subarray(Math.floor(slice * count / slices), Math.floor((slice + 1) * count / slices))
        .sort((a, b) => points[3 * a + across] - points[3 * b + across]);
    }
    return order;
  };
  const from = ranked(source, 0, -1);
  yield;
  const to = ranked(target, 1, 1), pairs = new Uint32Array(count);
  for (let i = 0; i < count; i++) pairs[to[i]] = from[i];
  return pairs;
}
