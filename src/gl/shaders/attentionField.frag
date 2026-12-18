#version 300 es
precision highp float;
in vec2 vPoint;
flat in vec4 vMark;
flat in vec2 vArms;
uniform vec4 uPortraitRect, uWordRect;
uniform vec3 uWordShift;
uniform sampler2D uPortrait, uWord;
out vec4 fragColor;

float stroke(vec2 p, float halfLength) {
  return (1. - smoothstep(.28, .72, abs(p.y)))
    * (1. - smoothstep(halfLength - .35, halfLength + .35, abs(p.x)));
}
bool inside(vec2 uv) { return all(greaterThanEqual(uv, vec2(0.))) && all(lessThanEqual(uv, vec2(1.))); }

void main() {
  if (vMark.a < .001) discard;
  float alpha = vMark.a * max(stroke(vPoint, vArms.x), vArms.y > .01 ? stroke(vPoint.yx, vArms.y) : 0.);
  if (alpha < .001) discard;

  // Protect even the translucent pixels of the existing composite.
  vec2 portrait = (gl_FragCoord.xy - uPortraitRect.xy) / uPortraitRect.zw;
  if (inside(portrait) && texture(uPortrait, portrait).a >= .005) discard;
  vec2 word = (gl_FragCoord.xy - uWordRect.xy) / uWordRect.zw;
  if (inside(word)) {
    word.y = 1. - word.y;
    if (uWordShift.z > .5) discard;
    float mask = max(texture(uWord, word).r, texture(uWord, word + vec2(uWordShift.x, 0.)).r);
    mask = max(mask, texture(uWord, word + vec2(uWordShift.y, 0.)).r);
    mask = max(mask, texture(uWord, word + vec2(uWordShift.x * .44, 0.)).r);
    if (mask >= .004) discard;
  }

  fragColor = vec4(vMark.rgb * alpha, alpha);
}
