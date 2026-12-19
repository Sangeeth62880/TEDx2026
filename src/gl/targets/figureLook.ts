export type FigureLook = { texture: WebGLTexture; pixels: Uint8Array; width: number; height: number };

function arrivalAt(u: number, v: number, jitter = .5) {
  const radial = Math.min(1, Math.hypot(u - .5, v - .45) / .65);
  return Math.max(0, Math.min(1, .20 * radial + .80 * jitter));
}

export function sampleFigureLook(look: FigureLook, count: number, random: () => number) {
  const { width, height, pixels } = look;
  const weights = new Float64Array(width * height);
  let total = 0;
  for (let i = 0; i < weights.length; i++) {
    const p = 4 * i;
    const luma = .35 * pixels[p] + .52 * pixels[p + 1] + .13 * pixels[p + 2];
    total += pixels[p + 3] * (2 + luma);
    weights[i] = total;
  }
  if (total === 0) throw new Error("Hero render target has no figure coverage");

  const points = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const arrival = new Float32Array(count);
  const mapWidth = 256;
  const mapHeight = Math.max(1, Math.round(mapWidth * height / width));
  const splats = new Float32Array(mapWidth * mapHeight);
  const mass = new Float32Array(splats.length);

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
    uv.set([u, v], i * 2);
    const halo = pixels[lo * 4 + 3] < 104 ? 2.5 : .5;
    points[i * 3] = u - .5 + (random() - .5) * halo / width;
    points[i * 3 + 1] = .5 - v + (random() - .5) * halo / height;
    arrival[i] = arrivalAt(u, v, random());
    const cell = Math.floor(v * mapHeight) * mapWidth + Math.floor(u * mapWidth);
    splats[cell] += arrival[i];
    mass[cell]++;
  }

  const map = new Uint8Array(splats.length);
  for (let y = 0; y < mapHeight; y++) for (let x = 0; x < mapWidth; x++) {
    const base = arrivalAt((x + .5) / mapWidth, (y + .5) / mapHeight);
    let sum = base * 2, samples = 2;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const row = y + dy, column = x + dx;
      if (row < 0 || row >= mapHeight || column < 0 || column >= mapWidth) continue;
      const cell = row * mapWidth + column;
      sum += splats[cell];
      samples += mass[cell];
    }
    map[y * mapWidth + x] = Math.round(sum / samples * 255);
  }
  return { points, uv, arrival, map, mapWidth, mapHeight };
}
