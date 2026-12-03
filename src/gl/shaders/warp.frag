#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uMixRadius;
uniform vec2 uMousePos;
uniform vec2 uResolution;
uniform float uIntensity;
uniform float uHover;
uniform float uFbmMouseFollow;

float ease(float t) {
  return t < 0.5
    ? (1.0 - sqrt(1.0 - 4.0 * t * t)) / 2.0
    : (sqrt(-((2.0 * t) - 3.0) * ((2.0 * t) - 1.0)) + 1.0) / 2.0;
}

/* shared streak field */
void main() {
  vec2 uv = vUV;
  float aspectRatio = uResolution.x / uResolution.y;
  float multiplier = 6.0 * (0.57 / ((aspectRatio + 1.0) / 2.0));

  // Dynamic mouse follow on hover: moves distortion center toward cursor
  vec2 mPos = vec2(0.5) + (uMousePos - 0.5) * (0.04 + uHover * uFbmMouseFollow);
  vec2 pos = mix(vec2(0.5), mPos, floor(uMixRadius));

  // Radial falloff: as cursor hovers, radius expands slightly and follows cursor
  float distFalloff = 4.0 * (1.0 - uMixRadius) * (1.0 - uHover * 0.2);
  float mDist = ease(max(0.0, 1.0 - distance(uv * vec2(aspectRatio, 1.0), mPos * vec2(aspectRatio, 1.0)) * distFalloff));

  // Skew Y to 25% to elongate noise vertically into flame tendrils
  vec2 skew = mix(vec2(1.0), vec2(1.0, 0.0), 0.75);
  vec2 st = ((uv - pos) * vec2(aspectRatio, 1.0)) * multiplier * aspectRatio;
  st = rot(0.0) * st * skew;

  // Drift upward over time
  vec2 drift = vec2(0.0, uTime * 0.005) * 1.0;
  float time = uTime * 0.025;

  // Two-pass warped FBM
  vec2 r = vec2(
    fbm(vec3(st - drift + vec2(1.7, 9.2), time)),
    fbm(vec3(st - drift + vec2(8.2, 1.3), time))
  );
  float f = fbm(vec3(st + r - drift, time)) * 0.35;

  // Active hover displacement: pulls background into face on hover
  float hoverDisplacement = 1.0 + uHover * 0.35;
  vec2 offset = (f * 2.0 + r * 0.35) * uIntensity * hoverDisplacement;
  fragColor = texture(uTexture, uv + offset * mDist);
}