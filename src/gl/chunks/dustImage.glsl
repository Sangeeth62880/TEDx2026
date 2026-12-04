// Continuous ramp and discrete 4x4 Bayer stamp share CSS-pixel coordinates.
float bayer2(ivec2 p) {
  return float((p.x ^ p.y) * 2 + p.y);
}

float bayer4(vec2 cell) {
  ivec2 p = ivec2(mod(cell, 4.));
  return (4. * bayer2(p & 1) + bayer2(p >> 1) + .5) / 16.;
}

float luminance(vec3 color) {
  return dot(color, vec3(.2126, .7152, .0722));
}

vec3 ramp(vec3 color) {
  float tone = luminance(color);
  return tone < .46 ? mix(uRamp0, uRamp1, tone / .46) : mix(uRamp1, uRamp2, (tone - .46) / .54);
}

vec4 photograph(sampler2D image, vec2 uv, vec2 fit, vec2 focal) {
  vec2 sampled = (uv - .5) * fit + .5 + (1. - min(fit, vec2(1.))) * (focal - .5);
  if (any(lessThan(sampled, vec2(0.))) || any(greaterThan(sampled, vec2(1.)))) return vec4(0.);
  return texture(image, sampled);
}

vec4 exposed(vec4 color, float lens) {
  return vec4(mix(ramp(color.rgb), color.rgb, max(uColorMix, lens)), color.a);
}

void main() {
  if (uSlice > .5 && vUV.y > .43 && vUV.y < .57) discard;
  vec2 px = vUV * uSize;
  vec2 delta = px - uLens.xy * uSize;
  float distanceToLens = length(delta);
  float grain = randFibo(floor(px));
  float lens = uLens.z > 0. ? 1. - smoothstep(uLens.z * .70, uLens.z, distanceToLens + (grain - .5) * uSpeckle) : 0.;
  float p = uProgress;
  vec4 incoming;

  if (p >= 1.) {
    incoming = exposed(photograph(uTexB, vUV + vec2(0., uSmear * .07 * randFibo(vec2(floor(px.x), floor(uTime * 12.)))), uFitB, uFocalB), lens);
    fragColor = vec4(incoming.rgb * incoming.a, incoming.a);
    return;
  }
  if (p <= 0.) {
    vec4 outgoing = exposed(photograph(uTexA, vUV, uFitA, uFocalA), lens);
    fragColor = vec4(outgoing.rgb * outgoing.a, outgoing.a);
    return;
  }

  float erode = smoothstep(0., .35, p);
  float erosionNoise = mix(randFibo(floor(px / 5.)), grain, .32);
  vec4 outgoing = exposed(photograph(uTexA, vUV, uFitA, uFocalA), lens);
  outgoing.a *= smoothstep(erode, erode + .075, erosionNoise);
  // Sample upstream of the erosion front to carry the lost emulsion downward.
  vec2 fallingPx = px - vec2(0., (12. + 37. * grain) * erode);
  float debris = step(.92, randFibo(floor(fallingPx / 2.))) *
    (1. - smoothstep(erode, erode + .08, randFibo(floor(fallingPx / 5.))));
  vec4 dust = exposed(photograph(uTexA, fallingPx / uSize, uFitA, uFocalA), 0.);
  dust.a *= debris * smoothstep(0., .12, p) * (1. - smoothstep(.32, .53, p));
  outgoing = mix(dust, outgoing, outgoing.a);
  outgoing.a = max(dust.a, outgoing.a);

  vec2 samplePx = px - min(3., uSpeed * .0015) * delta / max(distanceToLens, 1.) * lens;
  vec2 cell = floor(samplePx / uDitherCell);
  vec2 stamp = (cell + .5) * uDitherCell;
  vec4 sampled = photograph(uTexB, stamp / uSize, uFitB, uFocalB);
  float ink = step(bayer4(cell), luminance(sampled.rgb));
  float margin = min(min(stamp.x, uSize.x - stamp.x), min(stamp.y, uSize.y - stamp.y));
  float path = clamp(margin / (min(uSize.x, uSize.y) * .5), 0., 1.);
  float deposit = mix(smoothstep(.30, .70, p), smoothstep(.30 + .10 * path, .64 + .06 * path, p), uPlateTravel);
  float developed = smoothstep(.65, 1., p);
  float seeded = step(randFibo(cell), deposit);
  float radius = mix(.07, .73, smoothstep(0., .94, deposit));
  float fleck = step(length(samplePx - stamp) / uDitherCell, radius + grain * .07);
  vec3 binary = mix(uRamp0, uRamp2, ink);
  float continuous = max(lens, smoothstep(randFibo(cell + 17.) * .48, .52 + randFibo(cell + 17.) * .48, developed));
  incoming = exposed(photograph(uTexB, vUV, uFitB, uFocalB), lens);
  incoming.rgb = mix(binary, incoming.rgb, continuous);
  incoming.a *= max(developed, seeded * max(fleck * mix(.38, 1., ink), deposit * .12));

  vec3 rgb = incoming.rgb * incoming.a + outgoing.rgb * outgoing.a * (1. - incoming.a);
  fragColor = vec4(rgb, incoming.a + outgoing.a * (1. - incoming.a));
}
