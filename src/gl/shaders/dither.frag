#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uDitherAmount;

/* shared speckle */
vec3 dither(vec3 color, vec2 st) {
  float delta = floor(uTime);
  vec2 offset = vec2(randFibo(vec2(123.0, 16.0) + delta), randFibo(vec2(56.0, 96.0) + delta));
  float noise = randFibo(st + offset) - 0.005;
  float dither_threshold = max(0.0001, 0.08);
  float num_levels = 1.0 / dither_threshold;
  return floor(color * num_levels + noise) / num_levels;
}

void main() {
  vec4 color = texture(uTexture, vUV);
  // Pure black void: leave background perfectly solid black (#000000)
  if (color.a < 0.005 || dot(color.rgb, vec3(1.0)) < 0.005) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  vec3 dithered = dither(color.rgb, vUV);
  color.rgb = mix(color.rgb, dithered, uDitherAmount);
  fragColor = vec4(color.rgb, 1.0);
}
