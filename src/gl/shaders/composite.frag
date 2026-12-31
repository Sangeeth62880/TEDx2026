#undef main

uniform float uEdgeBlend;
uniform float uReveal;
uniform float uDissolve;
uniform sampler2D uArrivalMap;
uniform int uRevealMode;
// Opacity for the loader's cross dissolve, running down the plane by uSweep. uFade is 1 everywhere else.
uniform float uFade, uSweep;
// Hero contrast (src/config/heroColor.ts): black point, S curve, red saturation, and 1 when it applies.
// All zero by default, which leaves the reference output untouched.
uniform vec4 uGrade;
uniform vec3 uRed;

vec3 gradeHero(vec3 c) {
  // Levels and the S curve act on brightness alone, so crushing the shadows does not also push the reds to neon.
  float peak = max(c.r, max(c.g, c.b));
  float level = clamp((peak - uGrade.x) / (1.0 - uGrade.x), 0.0, 1.0);
  level = mix(level, level * level * (3.0 - 2.0 * level), uGrade.y);
  if (level <= 0.0) return vec3(0.0);
  // Only red pixels change hue and saturation, so the rim light stays white.
  float redness = smoothstep(0.15, 0.6, (c.r - max(c.g, c.b)) / peak);
  c *= level / peak;
  c = mix(c, min(c, uRed * (c.r / uRed.r)), 0.5 * redness);
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(luma), c, 1.0 + uGrade.z * redness), 0.0);
  // Saturating must not brighten: that would clip the highlights and flatten the face.
  return c * (level / max(c.r, max(c.g, c.b)));
}

void main() {
  referenceDither();
  vec4 layer = texture(uTexture, vUV);
  float reveal = uReveal;
  if (uRevealMode == 1) {
    float arrival = texture(uArrivalMap, vUV).r;
    reveal = smoothstep(arrival, arrival + 0.12, uReveal);
  }
  if (layer.a < 0.005 || reveal <= 0.0 || uDissolve >= 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  // Keep the original RGB energy over black, and use warped coverage for dark
  // regions of the figure when compositing over the page or headline.
  float coverage = max(layer.a, max(fragColor.r, max(fragColor.g, fragColor.b)));
  // Colours are premultiplied: grade the colour itself, not its fade into the page.
  if (uGrade.w > 0.0 && coverage > 0.0) fragColor.rgb = gradeHero(fragColor.rgb / coverage) * coverage;
  float mask = 1.0;
  if (reveal < 1.0 || uDissolve > 0.0) {
    float speckle = randFibo(vUV);
    if (reveal < 1.0) {
      mask *= step(speckle, reveal);
    }
    if (uDissolve > 0.0) {
      float front = vUV.y + (speckle - 0.5) * 0.22;
      mask *= step(mix(-0.11, 1.11, uDissolve), front);
    }
  }
  float fade = smoothstep(0.0, 1.0, clamp(uFade * (1.0 + uSweep) - (1.0 - vUV.y) * uSweep, 0.0, 1.0));
  // Feather the cropped shoulders into the ground, leaving the crown untouched.
  if (uEdgeBlend > 0.0) {
    float side = min(vUV.x, 1.0 - vUV.x);
    fade *= smoothstep(0.0, 0.11, side) * smoothstep(0.0, 0.15, vUV.y);
  }
  fragColor = vec4(fragColor.rgb, coverage) * mask * fade;
}
