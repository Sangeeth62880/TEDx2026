#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
uniform sampler2D uGlyphs;
uniform vec2 uSize, uPointer, uCap, uShiftGlyph, uShiftInk;
uniform float uTick, uErode, uEntry, uEm, uScan, uDistance;
out vec4 fragColor;

float hash(vec2 p) {
  uvec2 cell = uvec2(ivec2(p));
  uint n = cell.x * 1597334677u ^ cell.y * 3812015801u;
  n = (n ^ (n >> 16)) * 2246822519u;
  return float(n >> 8) * (1. / 16777216.);
}

vec2 maskAt(vec2 pixel) {
  return texture(uGlyphs, pixel / uSize).rg;
}

void main() {
  vec2 pixel = vec2(vUV.x, 1. - vUV.y) * uSize;
  float row = (pixel.y - uCap.x) / (uCap.y - uCap.x);
  float bandOffset = 0.;
  if (uEntry < 1.) {
    float band = floor(clamp(row, 0., .999) * 4.);
    bandOffset = (mod(band, 2.) * 2. - 1.) * (1. - uEntry) * uEm * .36;
  }
  if (uErode > 0.) {
    float slide = uErode * uErode * 1.45;
    bandOffset -= slide * (row < .37 ? .58 : row < .68 ? .80 : 1.04) * uDistance;
  }
  vec2 sampleAt = pixel - vec2(bandOffset, 0.);
  vec2 mask = maskAt(sampleAt);
  if (uShiftGlyph.y > uShiftGlyph.x) {
    float line = (pixel.y - uShiftInk.x) / uShiftInk.y;
    float shift = uEm * (line < .37 ? -.05 : line < .68 ? .04 : -.022);
    float from = sampleAt.x - shift;
    if (sampleAt.x >= uShiftGlyph.x && sampleAt.x < uShiftGlyph.y) mask = vec2(0.);
    if (from >= uShiftGlyph.x && from < uShiftGlyph.y) mask = max(mask, maskAt(vec2(from, sampleAt.y)));
  }
  float alpha = mask.r;
  if (alpha < .004) discard;

  float farFromObserver = smoothstep(25., 155., length(pixel - uPointer));
  vec2 cell = floor(sampleAt);
  if (mask.g < .94 && farFromObserver > 0.) {
    float fbm = .6 * hash(cell) + .28 * hash(floor(cell * .5)) + .12 * hash(floor(cell * .25));
    float threshold = mix(.05, .85, fbm) * farFromObserver;
    alpha *= mix(1., smoothstep(threshold - .16, threshold + .12, mask.g), .88 * farFromObserver);
  }
  float lower = smoothstep(.70, .86, row);
  alpha *= 1. - .12 * lower * step(4., mod(floor(pixel.y - uCap.x), 6.));
  if (uScan >= 0.) alpha *= 1. - .22 * (1. - smoothstep(0., 1.5, abs(row - uScan) * (uCap.y - uCap.x)));
  if (uErode > 0.) {
    float threshold = uErode * 1.75 - (1. - row) * .48;
    alpha *= smoothstep(threshold - .07, threshold + .07, hash(cell));
  }
  alpha *= uEntry;
  float grain = 1. + .14 * (hash(cell + uTick * vec2(29., 53.)) - .5);
  fragColor = vec4((vec3(237., 236., 231.) / 255.) * grain * alpha, alpha);
}
