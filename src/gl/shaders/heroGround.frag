#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
uniform vec2 uSize, uHead;
uniform float uRadius, uTick, uOpacity;
out vec4 fragColor;

void main() {
  vec2 pixel = vec2(vUV.x, 1. - vUV.y) * uSize;
  vec3 base = vec3(14., 13., 15.) / 255.;
  uvec2 cell = uvec2(floor(pixel)) + uint(uTick) * uvec2(19u, 47u);
  uint n = cell.x * 1597334677u ^ cell.y * 3812015801u;
  n = (n ^ (n >> 16)) * 2246822519u;
  float grain = float(n >> 8) * (1. / 16777216.);
  float vignette = smoothstep(.18, 2., dot(2. * vUV - 1., 2. * vUV - 1.));
  vec2 delta = pixel - uHead;
  float glow = uRadius > 0. ? 1. - smoothstep(0., 1., dot(delta, delta) / (uRadius * uRadius)) : 0.;
  glow *= glow;
  vec3 color = mix(base, vec3(74., 10., 13.) / 255., .35 * glow);
  color = (color + (grain - .5) * .035) * (1. - .25 * vignette);
  fragColor = vec4(color * uOpacity, uOpacity);
}
