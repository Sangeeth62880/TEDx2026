#version 300 es
out vec2 vUV;
void main() {
  vUV = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(vUV * 2. - 1., 0., 1.);
}
