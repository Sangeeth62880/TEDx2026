// Image targets use centred unit coordinates, with positive y pointing down.
export type Bounds = { width: number; height: number; x?: number; y?: number };
export type Samples = { points: Float32Array; red: Float32Array; edge: Float32Array };

export function raster(image: HTMLImageElement, width = image.naturalWidth, height = image.naturalHeight, zoom = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const scale = zoom * Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return ctx.getImageData(0, 0, width, height);
}

export function sample(image: ImageData, count: number, weighted = false, depth?: ImageData, random = Math.random): Samples {
  const { width, height, data } = image;
  const size = width * height;
  const weights = new Float64Array(size);
  const distance = new Float32Array(size);
  let total = 0, maxDepth = 1;
  for (let i = 0; i < size; i++) {
    const j = 4 * i;
    const inside = depth ? depth.data[j] > 32 : data[j + 3] > 127;
    if (inside) {
      const luma = (.2126 * data[j] + .7152 * data[j + 1] + .0722 * data[j + 2]) / 255;
      total += weighted ? .035 + luma : 1;
      distance[i] = Math.min(i % width === 0 ? 0 : distance[i - 1], i < width ? 0 : distance[i - width]) + 1;
    }
    weights[i] = total;
  }
  if (!total) throw new Error("Dust target has no visible pixels");
  for (let i = size - 1; i >= 0; i--) {
    distance[i] = Math.min(distance[i], 1 + (i % width === width - 1 ? 0 : distance[i + 1]), 1 + (i + width >= size ? 0 : distance[i + width]));
    maxDepth = Math.max(maxDepth, distance[i]);
  }
  const points = new Float32Array(3 * count), red = new Float32Array(count), edge = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const pick = random() * total;
    let lo = 0, hi = size - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (weights[mid] <= pick) lo = mid + 1;
      else hi = mid;
    }
    points[3 * i] = (lo % width + random()) / width - .5;
    points[3 * i + 1] = (Math.floor(lo / width) + random()) / height - .5;
    red[i] = Number(data[4 * lo] > 1.5 * data[4 * lo + 1]);
    edge[i] = distance[lo] / maxDepth;
  }
  return { points, red, edge };
}

async function imageTarget(url: string, count: number, weighted: boolean) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return sample(raster(image), count, weighted).points;
}
export const fromSVG = (svgUrl: string, count: number) => imageTarget(svgUrl, count, false);
export const fromImageAlpha = (pngUrl: string, count: number, weightByLuminance = false) => imageTarget(pngUrl, count, weightByLuminance);

export function scatter(count = 40000, bounds: Bounds = { width: innerWidth, height: innerHeight }, random = Math.random) {
  const points = new Float32Array(3 * count);
  for (let i = 0; i < count; i++) {
    points[3 * i] = (random() - .5) * bounds.width + (bounds.x ?? 0);
    points[3 * i + 1] = (random() - .5) * bounds.height + (bounds.y ?? 0);
    points[3 * i + 2] = random();
  }
  return points;
}
export const latticeGrid = (mobile: boolean) => mobile ? { cols: 16, rows: 10 } : { cols: 32, rows: 18 };

export function lattice(cols: number, rows: number, bounds: Bounds, representation: "points" | "centers" = "points") {
  const centers = new Float32Array(cols * rows * 3);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = (y * cols + x) * 3;
    centers[i] = ((x + .5) / cols - .5) * bounds.width + (bounds.x ?? 0);
    centers[i + 1] = ((y + .5) / rows - .5) * bounds.height + (bounds.y ?? 0);
  }
  if (representation === "centers") return centers;
  const points = new Float32Array(centers.length * 14);
  for (let i = 0; i < centers.length; i += 3) {
    for (let d = -3; d <= 3; d++) {
      points.set([centers[i] + d, centers[i + 1], 0, centers[i], centers[i + 1] + d, 0], i * 14 + (d + 3) * 6);
    }
  }
  return points;
}

export function anomalyCell(cols: number, rows: number, column = .68) {
  return { col: Math.floor(cols * column), row: Math.floor(rows * .58), offset: 9 };
}

export const baselineAnomalyCell = (cols: number, rows: number) => anomalyCell(cols, rows, .93);

export function ruler(width: number, ticks: number) {
  const points = [];
  for (let x = 0; x <= width; x++) points.push(x - width / 2, 0, 0);
  for (let i = 0; i < ticks; i++) for (let y = 1; y <= 9; y++) points.push(width * (i / Math.max(1, ticks - 1) - .5), -y, 0);
  return new Float32Array(points);
}

export function rulerFromLattice(width: number, ticks: number, cols: number, rows: number) {
  const points = new Float32Array(cols * rows * 3);
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const i = (row * cols + col) * 3;
    const mark = row % 3 === 0 && col % (cols / ticks) === 0;
    if (mark) {
      const tick = Math.min(ticks - 1, Math.round(col / cols * ticks));
      points[i] = (tick / (ticks - 1) - .5) * width;
      points[i + 1] = -.10 - row / rows * .40;
    } else {
      points[i] = ((col + (row + .5) / rows) / cols - .5) * width;
    }
  }
  return points;
}
