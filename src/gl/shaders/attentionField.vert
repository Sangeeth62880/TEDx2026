#version 300 es
precision highp float;

layout(location=0) in vec2 aGrid;
layout(location=1) in float aSeed;
layout(location=2) in vec2 aLattice;
uniform vec4 uFrame, uLattice;
uniform vec2 uRes, uHead, uObs, uFollow, uPitch;
uniform vec3 uClear, uRamp[2];
uniform float uAspect, uObsRadius, uStepTime, uSeamX, uSeamW, uSeamT;
uniform float uBoot, uOrder, uOpacity, uLenMin, uLenMax, uTransfer;
out vec2 vPoint;
flat out vec4 vMark;
flat out vec2 vArms;

float hash(float n) {
  n = fract(n * .1031);
  n *= n + 33.33;
  return fract(n * (n + n));
}

void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  if (aSeed < 0.) {
    vec2 p = uFrame.xy + vec2(uFollow.x * uFrame.z + corner.x * .5, (corner.y * .5 + .5) * uFrame.w);
    gl_Position = uSeamT > 0. ? vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.) : vec4(2., 2., 0., 1.);
    vPoint = vec2(0.);
    vArms = vec2(1., 0.);
    vMark = vec4(uRamp[1], .4);
    return;
  }

  vec2 aspect = vec2(uAspect, 1.);
  vec2 pa = aGrid * aspect;
  vec2 headA = uHead * aspect;
  vec2 toHead = headA - pa;
  float dHead = length(toHead);
  vec2 toObs = uObs * aspect - pa;
  float wObs = uFollow.y > 0. ? 1. - smoothstep(0., uObsRadius, length(toObs)) : 0.;
  float jitter = uStepTime < 0. ? 0. : (hash(aSeed + floor(uStepTime * 8.)) - .5)
    * mix(.10, 1.1, smoothstep(.2, .9, dHead)) * (1. - wObs);
  float inSeam = (1. - step(uSeamW * .5, abs(aGrid.x - uSeamX))) * step(.001, uSeamT);
  float rotation = jitter + 1.570796 * inSeam;

  vec2 axis;
  if (wObs > 0. || uOrder > 0.) {
    float angle = atan(toHead.y, toHead.x);
    if (wObs > 0.) {
      float angObs = atan(toObs.y, toObs.x);
      // Interpolate the shortest rotation across the atan branch cut.
      angle += (mod(angObs - angle + 3.141593, 6.283185) - 3.141593) * wObs;
    }
    angle = mix(angle + rotation, 0., uOrder);
    axis = vec2(cos(angle), sin(angle));
  } else {
    // The head vector already contains the base angle at rest.
    vec2 heading = toHead / max(dHead, .00001);
    float sine = sin(rotation), cosine = cos(rotation);
    axis = mat2(cosine, sine, -sine, cosine) * heading;
  }
  vec2 perpendicular = vec2(-axis.y, axis.x);
  float size = mix(uLenMin, uLenMax, 1. - smoothstep(.1, .8, dHead)) * (1. + wObs * .6);
  // Keep parallel neighbors from joining into uninterrupted spokes.
  vec2 clearance = uPitch / max(abs(axis), vec2(.01));
  size = min(size, .89 * min(clearance.x, clearance.y));
  float isLattice = step(0., aLattice.x);
  float transfer = smoothstep(.35, .82, uTransfer);
  vec2 start = uFrame.xy + aGrid * uFrame.zw;
  vec2 target = uLattice.xy + aLattice * uLattice.zw;
  vec2 center = mix(start, target, transfer * isLattice) + perpendicular * (4. * inSeam);
  size = mix(size, 4.7, transfer * isLattice);
  float arm = size * smoothstep(.3, 1., uOrder);
  vArms = vec2(size, arm) * .5;
  vPoint = corner * (vArms + .85);
  vec2 p = center + axis * vPoint.x + perpendicular * vPoint.y;
  gl_Position = vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);

  float clear = 1. - smoothstep(uClear.z * .8, uClear.z * 1.3, length(pa - uClear.xy * aspect));
  vec2 edge = min(aGrid, 1. - aGrid);
  float edgeFade = smoothstep(0., .04, min(edge.x, edge.y));
  float bootMask = max(step(dHead * 1.2, uBoot * 1.4), step(1., uBoot));
  float crossfade = mix(1. - smoothstep(.39, .67, uTransfer), 1. - smoothstep(.64, .94, uTransfer), isLattice);
  float coverage = mix((1. - clear) * edgeFade, 1., transfer * isLattice);
  float opacity = uOpacity * coverage * bootMask * (1. + wObs * .8) * crossfade;
  vec3 color = mix(uRamp[0], uRamp[1], 1. - smoothstep(.15, .5, dHead));
  // Dim the reflected ramp before blending. The figure owns the white point.
  float reflection = mix(.16, .28, smoothstep(.27, .55, dHead));
  vMark = vec4(color * (reflection + .14 * wObs), opacity);
}
