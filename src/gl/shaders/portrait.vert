#version 300 es
precision highp float;
layout(location=0) in vec2 p;
layout(location=1) in vec2 t;
out vec2 vUV;
void main() {
  vUV = t;
  gl_Position = vec4(p, 0.0, 1.0);
}