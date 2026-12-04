#version 300 es
precision mediump float;
in float vOpacity;
out vec4 fragColor;
void main() {
  float alpha = vOpacity * (1. - smoothstep(.18, .5, length(gl_PointCoord - .5)));
  fragColor = vec4(vec3(.929,.925,.906) * alpha, alpha);
}
