#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
out vec4 fragColor;

uniform sampler2D uSourceImage;
uniform sampler2D uDepthMap;
uniform vec2 uResolution;
uniform vec2 uMousePos;
uniform float uExposure;
uniform float uOpacity;
uniform float uScale;
uniform vec2 uOffset;
uniform float uHover;
uniform float uHoverShift;
uniform float uTiltAmount;
uniform float uBackglowIntensity;
uniform float uBackglowRadius;
uniform vec2 uGlowCenter;

vec2 getCoverUV(vec2 uv, vec2 texSize, vec2 canvasSize, float scale, vec2 offset) {
  float textureAspect = texSize.x / texSize.y;
  float canvasAspect = canvasSize.x / canvasSize.y;
  vec2 c = uv;
  if (canvasAspect < textureAspect) {
    float s = canvasAspect / textureAspect;
    c.x = uv.x * s + (1.0 - s) * 0.5;
  } else {
    float s = textureAspect / canvasAspect;
    c.y = uv.y * s + (1.0 - s) * 0.5;
  }
  // Apply scale and offset around center
  c = (c - 0.5 - offset) / scale + 0.5;
  return c;
}

float getSampleDepth(vec2 uv) {
  vec2 texSize = vec2(textureSize(uDepthMap, 0));
  vec2 cUV = getCoverUV(uv, texSize, uResolution, uScale, uOffset);
  if (cUV.x < 0.0 || cUV.x > 1.0 || cUV.y < 0.0 || cUV.y > 1.0) {
    return 0.0;
  }
  vec4 dCol = texture(uDepthMap, cUV);
  return dot(dCol.rgb, vec3(0.299, 0.587, 0.114));
}

float sampleSilhouette(vec2 uv) {
  vec2 texSize = vec2(textureSize(uDepthMap, 0));
  vec2 cUV = getCoverUV(uv, texSize, uResolution, uScale, uOffset);
  if (cUV.x < 0.0 || cUV.x > 1.0 || cUV.y < 0.0 || cUV.y > 1.0) {
    return 0.0;
  }
  vec4 dCol = texture(uDepthMap, cUV);
  float d = dot(dCol.rgb, vec3(0.299, 0.587, 0.114));
  float bMask = smoothstep(0.0, 0.03, min(min(cUV.x, 1.0 - cUV.x), min(cUV.y, 1.0 - cUV.y)));
  return smoothstep(0.07, 0.18, d) * bMask;
}

void main() {
  vec2 uv = vUV;

  // 1. Unified 3D Depth Parallax & Hover Shift
  vec2 mouseDelta = (uMousePos - 0.5);
  float aspect = uResolution.x / uResolution.y;

  // Both translation and depth tilt move in the exact same direction
  float shiftAmt = uHoverShift * 0.28;
  float tiltAmt = uTiltAmount * 0.22;

  // Relaxed two-step depth sampling for artifact-free perspective
  float d0 = getSampleDepth(uv);
  vec2 probeUV = uv - mouseDelta * (shiftAmt + tiltAmt * (d0 - 0.5));
  float d1 = getSampleDepth(probeUV);
  float d = mix(d0, d1, 0.6);

  // Unified offset coordinate for this pixel
  vec2 offsetUv = uv - mouseDelta * (shiftAmt + tiltAmt * (d - 0.5));

  // 2. Sample portrait at the unified offset
  vec2 texSize = vec2(textureSize(uSourceImage, 0));
  vec2 coverUV = getCoverUV(offsetUv, texSize, uResolution, uScale, uOffset);

  vec4 color = vec4(0.0);
  if (coverUV.x >= 0.0 && coverUV.x <= 1.0 && coverUV.y >= 0.0 && coverUV.y <= 1.0) {
    color = textureLod(uSourceImage, coverUV, 0.0);
  }

  // 3. Silhouette mask evaluated at the exact same unified offset
  float sil = sampleSilhouette(offsetUv);
  if (color.a < 1.0) {
    sil = max(sil, color.a);
  }

  // 4. White spotlight spill aura dilated around the unified silhouette
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float jitter = ign * 6.2831853;

  float auraRadius = 0.021 * max(0.4, uBackglowRadius);
  float auraAccum = 0.0;
  float auraWeight = 0.0;

  for (int i = 1; i <= 24; i++) {
    float fi = float(i);
    float r = sqrt(fi / 24.0) * auraRadius;
    float theta = fi * 2.39996323 + jitter;
    vec2 dir = vec2(cos(theta) / aspect, sin(theta));
    float s = sampleSilhouette(offsetUv + dir * r);
    float w = exp(-r / (auraRadius * 0.42));
    auraAccum += s * w;
    auraWeight += w;
  }
  float dilatedSil = auraAccum / auraWeight;

  // Outer aura: decays smoothly to pure black outside the character
  float edgeDist = clamp(dilatedSil * 2.05, 0.0, 1.0);
  float outerAura = pow(edgeDist, 1.55);

  // Spotlight concentration: brightest behind upper torso & head
  vec2 glowCenter = uGlowCenter + uOffset;
  glowCenter += mouseDelta * 0.025;
  vec2 spotDelta = (uv - glowCenter) * vec2(aspect, 1.0);
  spotDelta.y *= 0.85;
  float spotDist = length(spotDelta);
  float spotFactor = exp(-spotDist * 2.2);

  // Final white aura with spotlight weighting
  float finalAura = outerAura * (0.35 + 0.65 * spotFactor) * uBackglowIntensity * 1.35;
  finalAura = clamp(finalAura, 0.0, 1.0);
  vec3 auraColor = vec3(0.98, 0.99, 1.0) * finalAura;

  // 5. White rim light on the inner edge of the silhouette
  float innerRim = pow(clamp((1.0 - dilatedSil) * 2.05, 0.0, 1.0), 1.6) * sil;
  float finalRim = innerRim * (0.35 + 0.65 * spotFactor) * uBackglowIntensity * 0.65;
  vec3 rimColor = vec3(0.98, 0.99, 1.0) * finalRim;

  // 6. Character color with exposure and inner rim light
  vec3 charColor = color.rgb;
  if (uExposure != 0.0) {
    vec3 ec = clamp(charColor + uExposure, 0.0, 1.0);
    charColor = mix(charColor, ec, color.a);
  }
  charColor = clamp(charColor, 0.0, 1.0);
  charColor += rimColor;

  // 7. Composite: Pure Black (#000000) Background + Unified Outer Aura + Character
  vec3 background = auraColor;
  vec3 composite = mix(background, charColor, sil);

  float totalAlpha = max(sil, finalAura);
  fragColor = vec4(composite * uOpacity, totalAlpha * uOpacity);
}