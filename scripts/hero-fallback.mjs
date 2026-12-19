// Exports the hero's static fallback with the same grade as src/gl/shaders/composite.frag. The originals stay.
import sharp from "sharp";
import { heroColor, hexToRgb } from "../src/config/heroColor.ts";

const { blackPoint, contrast, redSaturation, redValue } = heroColor;
const clamp = value => Math.min(1, Math.max(0, value));
const smooth = (from, to, value) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const red = hexToRgb(redValue);

function grade(pixel) {
  const peak = Math.max(...pixel), v = clamp((peak - blackPoint) / (1 - blackPoint));
  if (v <= 0) return [0, 0, 0];
  const level = mix(v, smooth(0, 1, v), 2 * (contrast - 1));
  const redness = smooth(.15, .6, (pixel[0] - Math.max(pixel[1], pixel[2])) / peak);
  let c = pixel.map(value => value * level / peak);
  const toward = c[0] / red[0];
  c = c.map((value, i) => mix(value, Math.min(value, red[i] * toward), .5 * redness));
  const luma = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  c = c.map(value => Math.max(0, mix(luma, value, 1 + (redSaturation - 1) * redness)));
  return c.map(value => clamp(value * level / Math.max(...c)));
}

for (const name of ["portrait", "portrait-mobile"]) {
  const { data, info } = await sharp(`public/hero-2026/${name}.webp`).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += info.channels) {
    const out = grade([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]);
    for (let j = 0; j < 3; j++) data[i + j] = Math.round(out[j] * 255);
  }
  await sharp(data, { raw: info }).webp({ quality: 86 }).toFile(`public/hero-2026/${name}-hero.webp`);
  console.log(name, info.width, info.height, info.channels);
}
