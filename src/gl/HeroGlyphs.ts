type Glyph = { left: number; right: number };
export type HeroGlyphs = {
  width: number;
  height: number;
  pad: number;
  em: number;
  capTop: number;
  capBottom: number;
  lineHeight: number;
  letters: Glyph[];
  edges: Float32Array;
};

export const sheddingCount = 192;
let canvasFont: Promise<string> | undefined;

export function loadCanvasFont(heading: HTMLElement) {
  canvasFont ??= document.fonts.ready.then(async () => {
    const style = getComputedStyle(heading);
    const family = style.fontFamily.split(",")[0].trim();
    // Canvas has no arbitrary variation-axis setter. Register the same local
    // variable font with the heading's OpenType settings as face defaults.
    for (const sheet of document.styleSheets) {
      let rules: CSSRuleList;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules) {
        if (!(rule instanceof CSSFontFaceRule)) continue;
        const sourceFamily = rule.style.getPropertyValue("font-family").replace(/["']/g, "");
        if (sourceFamily !== family.replace(/["']/g, "")) continue;
        try {
          const descriptors: FontFaceDescriptors & { variationSettings: string } = {
            weight: rule.style.getPropertyValue("font-weight"),
            variationSettings: style.fontVariationSettings,
          };
          const src = rule.style.getPropertyValue("src").replace(/url\(["']?([^"')]+)["']?\)/g,
            (_, url: string) => `url("${new URL(url, sheet.href ?? document.baseURI).href}")`);
          const face = new FontFace("AnomalyCanvas", src, descriptors);
          document.fonts.add(await face.load());
          return face.family;
        } catch { return family; }
      }
    }
    return family;
  });
  return canvasFont;
}

export function rasterizeHeroGlyphs(
  gl: WebGL2RenderingContext, texture: WebGLTexture, heading: HTMLElement, family: string,
): HeroGlyphs | undefined {
  const rect = heading.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const style = getComputedStyle(heading);
  const em = parseFloat(style.fontSize);
  const spacing = parseFloat(style.letterSpacing) || 0;
  const pad = Math.ceil(em * .42) + 2;
  const width = Math.ceil(rect.width) + pad * 2;
  const height = Math.ceil(rect.height) + 4;
  const dpr = Math.min(devicePixelRatio || 1, gl.getParameter(gl.MAX_TEXTURE_SIZE) / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${family}`;
  ctx.fillStyle = "#fff";
  const nodes = [...heading.children];
  const marker = document.createElement("i");
  marker.style.cssText = "display:inline-block;width:0;height:0;padding:0;margin:0;border:0";
  nodes[0]?.append(marker);
  const baseline = marker.getBoundingClientRect().top - rect.top + 2;
  marker.remove();
  let capTop = Infinity;
  let capBottom = -Infinity;
  const letters = nodes.map(node => {
    const glyph = node.getBoundingClientRect();
    const text = node.textContent ?? "";
    const metric = ctx.measureText(text);
    const left = glyph.left - rect.left + pad;
    const scale = (glyph.width - spacing) / Math.max(metric.width, 1);
    ctx.save();
    ctx.translate(left, baseline);
    ctx.scale(scale, 1);
    ctx.fillText(text, 0, 0);
    ctx.restore();
    capTop = Math.min(capTop, baseline - metric.actualBoundingBoxAscent);
    capBottom = Math.max(capBottom, baseline + metric.actualBoundingBoxDescent);
    return { left: left - metric.actualBoundingBoxLeft * scale, right: left + metric.actualBoundingBoxRight * scale };
  });

  // Sample the actual lower contours once. These anchors also seed the T1 lattice.
  const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const contour: number[] = [];
  const sy = canvas.height / height, sx = canvas.width / width;
  for (let x = 0; x < canvas.width; x++) {
    for (let y = Math.min(canvas.height - 1, Math.ceil(capBottom * sy)); y >= Math.floor(capTop * sy); y--) {
      if (rgba[(y * canvas.width + x) * 4 + 3] < 180) continue;
      contour.push(x / sx, y / sy);
      break;
    }
  }
  const edges = new Float32Array(contour.length ? sheddingCount * 2 : 0);
  for (let i = 0; i < edges.length / 2; i++) {
    const index = 2 * Math.floor(i * (contour.length / 2) / sheddingCount);
    edges[i * 2] = contour[index];
    edges[i * 2 + 1] = contour[index + 1];
  }
  // Pack coverage and edge depth together to keep the letter pass to one
  // texture read per pixel. A short distance transform runs only on resize.
  const stride = canvas.width;
  const pixels = stride * canvas.height;
  const depth = new Uint8Array(pixels);
  const limit = Math.max(2, Math.ceil((capBottom - capTop) * .018 * sx));
  for (let i = 0; i < pixels; i++) depth[i] = rgba[i * 4 + 3] < 128 ? 0 : limit;
  for (let y = 1; y < canvas.height - 1; y++) for (let x = 1; x < stride - 1; x++) {
    const i = y * stride + x;
    if (depth[i]) depth[i] = Math.min(depth[i], 1 + depth[i - 1], 1 + depth[i - stride]);
  }
  for (let y = canvas.height - 2; y > 0; y--) for (let x = stride - 2; x > 0; x--) {
    const i = y * stride + x;
    if (depth[i]) depth[i] = Math.min(depth[i], 1 + depth[i + 1], 1 + depth[i + stride]);
  }
  const material = new Uint8Array(pixels * 2);
  for (let i = 0; i < pixels; i++) {
    material[i * 2] = rgba[i * 4 + 3];
    material[i * 2 + 1] = Math.round(depth[i] / limit * 255);
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  const alignment = gl.getParameter(gl.UNPACK_ALIGNMENT);
  const flipped = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, stride, canvas.height, 0, gl.RG, gl.UNSIGNED_BYTE, material);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, alignment);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipped);
  return { width, height, pad, em, capTop, capBottom, lineHeight: rect.height, letters, edges };
}
