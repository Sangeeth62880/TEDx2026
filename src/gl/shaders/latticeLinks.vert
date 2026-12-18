#version 300 es
precision highp float;

layout(location=0) in vec2 aStart;   // lattice-normalized start (0..1)
layout(location=1) in vec2 aEnd;     // lattice-normalized hub (0..1)
layout(location=2) in float aPhase;  // staggered phase offset

uniform vec2 uRes;
uniform vec4 uLattice;               // left, top, width, height in surface coords
uniform vec2 uObs;                   // pointer in frame coords
uniform vec3 uRamp[2];
uniform float uTime;
uniform float uTransfer;
uniform float uOpacity;
uniform float uObsRadius;
uniform float uFollowActive;

out vec2 vUv;        // x: along segment (0..1), y: across thickness (-1..1)
out float vPulse;    // traveling signal along the link
out float vAlpha;

void main() {
  // Quad corners: x in [0,1] along link, y in [-1,1] across thickness
  float along = float(gl_VertexID & 1);
  float side = float(gl_VertexID >> 1) * 2.0 - 1.0;

  vec2 p0 = uLattice.xy + aStart * uLattice.zw;
  vec2 p1 = uLattice.xy + aEnd * uLattice.zw;
  vec2 delta = p1 - p0;
  float len = max(length(delta), 0.0001);
  vec2 dir = delta / len;
  vec2 normal = vec2(-dir.y, dir.x);

  // Fade in only once the lattice has settled into #baseline-field
  float settled = smoothstep(0.62, 0.92, uTransfer);
  if (settled <= 0.001 || uOpacity <= 0.001) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    return;
  }

  // Cycle: draw in -> hold briefly -> pulse toward hub -> fade
  float cycle = fract(uTime * 0.22 + aPhase);
  float drawT = smoothstep(0.0, 0.45, cycle);
  float fadeT = 1.0 - smoothstep(0.72, 1.0, cycle);
  float activeAlong = along * drawT;

  // Keep local observer region calmer
  vec2 mid = mix(p0, p1, 0.5);
  float obsDist = length(uObs - mid);
  float obsCalm = uFollowActive > 0.5 ? mix(0.35, 1.0, smoothstep(0.0, uObsRadius * 1.4, obsDist)) : 1.0;

  float thickness = 1.15;
  vec2 pos = p0 + dir * (activeAlong * len) + normal * (side * thickness);

  // Traveling signal dot/packet moving from outer node toward hub
  float packetPos = fract(cycle * 1.35);
  float packet = exp(-pow((along - packetPos) * 9.0, 2.0)) * step(0.15, cycle) * fadeT;

  vUv = vec2(along, side);
  vPulse = packet;
  vAlpha = settled * fadeT * obsCalm * uOpacity * 1.6;

  gl_Position = vec4(pos / uRes * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}