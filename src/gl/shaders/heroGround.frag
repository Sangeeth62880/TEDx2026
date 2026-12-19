#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
uniform vec2 uSize, uHead;
// uBottom is where the hero ends, in px. uGlow, uEdge and uGrain come from src/config/heroColor.ts.
uniform float uRadius, uTick, uOpacity, uBottom, uGlow, uEdge, uGrain;
out vec4 fragColor;

void main() {
  vec2 pixel = vec2(vUV.x, 1. - vUV.y) * uSize;
  vec3 base = vec3(14., 13., 15.) / 255.;
  uvec2 cell = uvec2(floor(pixel)) + uint(uTick) * uvec2(19u, 47u);
  uint n = cell.x * 1597334677u ^ cell.y * 3812015801u;
  n = (n ^ (n >> 16)) * 2246822519u;
  float grain = float(n >> 8) * (1. / 16777216.);
  float vignette = smoothstep(.15, 1.5, dot(2. * vUV - 1., 2. * vUV - 1.));
  // The edges return to the page colour where the hero ends, so About starts without a seam.
  vignette *= smoothstep(0., .3 * uSize.y, uBottom - pixel.y);
  vec2 delta = pixel - uHead;
  float glow = uRadius > 0. ? 1. - smoothstep(0., 1., dot(delta, delta) / (uRadius * uRadius)) : 0.;
  glow *= glow;
  vec3 color = mix(base, vec3(74., 10., 13.) / 255., .35 * uGlow * glow);
  color = (color + (grain - .5) * .035 * uGrain) * (1. - uEdge * vignette);
  fragColor = vec4(color * uOpacity, uOpacity);
}
