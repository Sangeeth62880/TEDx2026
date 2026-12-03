#undef main

uniform float uReveal;
uniform float uDissolve;

void main() {
  referenceDither();
  vec4 layer = texture(uTexture, vUV);
  if (layer.a < 0.005 || uReveal <= 0.0 || uDissolve >= 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  // Keep the original RGB energy over black, and use warped coverage for dark
  // regions of the figure when compositing over the page or headline.
  float coverage = max(layer.a, max(fragColor.r, max(fragColor.g, fragColor.b)));
  float mask = 1.0;
  if (uReveal < 1.0 || uDissolve > 0.0) {
    float speckle = randFibo(vUV);
    if (uReveal < 1.0) {
      mask *= step(speckle, uReveal);
    }
    if (uDissolve > 0.0) {
      float front = vUV.y + (speckle - 0.5) * 0.22;
      mask *= step(mix(-0.11, 1.11, uDissolve), front);
    }
  }
  fragColor = vec4(fragColor.rgb, coverage) * mask;
}
