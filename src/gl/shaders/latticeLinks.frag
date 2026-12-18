#version 300 es
precision highp float;

in vec2 vUv;
in float vPulse;
in float vAlpha;

uniform vec3 uRamp[2];
uniform vec4 uPortraitRect, uWordRect;
uniform vec3 uWordShift;
uniform sampler2D uPortrait, uWord;

out vec4 fragColor;

bool inside(vec2 uv) {
  return all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)));
}

void main() {
  if (vAlpha <= 0.001) discard;

  vec2 portrait = (gl_FragCoord.xy - uPortraitRect.xy) / uPortraitRect.zw;
  if (inside(portrait) && texture(uPortrait, portrait).a >= 0.005) discard;

  vec2 word = (gl_FragCoord.xy - uWordRect.xy) / uWordRect.zw;
  if (inside(word)) {
    word.y = 1.0 - word.y;
    if (uWordShift.z > 0.5) discard;
    float mask = max(texture(uWord, word).r, texture(uWord, word + vec2(uWordShift.x, 0.0)).r);
    if (mask >= 0.004) discard;
  }

  float edge = 1.0 - smoothstep(0.25, 1.0, abs(vUv.y));
  float threadAlpha = vAlpha * edge * 0.45;
  float pulseAlpha = vAlpha * edge * vPulse * 0.95;

  vec3 baseCol = uRamp[0] * 0.35;
  vec3 pulseCol = uRamp[1] * 0.95;
  vec3 rgb = baseCol * threadAlpha + pulseCol * pulseAlpha;
  float a = clamp(threadAlpha + pulseAlpha, 0.0, 1.0);

  fragColor = vec4(rgb, a);
}