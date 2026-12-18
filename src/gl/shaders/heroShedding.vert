#version 300 es
precision highp float;
layout(location=0) in vec2 aEdge;
uniform vec2 uSize, uOrigin, uPointer;
uniform float uAge, uDpr;
out float vOpacity;
void main() {
  float seed = fract(float(gl_VertexID) * .61803399);
  vec2 launch = aEdge + uOrigin;
  float age = uAge - seed * .35;
  float t = max(0., age);
  vec2 p = launch + vec2((seed - .5) * 16. * t, 6. * t + 13. * t * t);
  gl_Position = vec4(p / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  gl_PointSize = (1.1 + seed * 1.5) * uDpr;
  vOpacity = smoothstep(0., .14, age) * (1. - smoothstep(.35, 2.12, age))
    * smoothstep(45., 185., distance(launch, uPointer)) * (.30 + .48 * seed);
}
