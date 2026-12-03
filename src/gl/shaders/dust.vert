#version 300 es
precision highp float;
layout(location=0) in vec3 aFrom;
layout(location=1) in vec3 aTo;
layout(location=2) in float aDelay;
layout(location=3) in float aSeed;
layout(location=4) in float aTint;
layout(location=5) in float aLogoRed;
uniform vec2 uSize, uMouse, uMouseVel;
uniform vec4 uFromRect, uToRect;
uniform float uT, uTime, uAmp, uDpr, uOpacity, uLogo, uBurst, uResidue, uSlice, uThin, uDeparture, uObserver;
out vec4 vColor;
float easeInOutCubic(float t) {
  return t < .5 ? 4.*t*t*t : 1.-pow(2.-2.*t,3.)*.5;
}
// Curl of a smooth periodic vector potential.
vec3 curlNoise(vec3 p) {
  return .5*vec3(cos(p.x+p.y)-cos(p.z+p.x), cos(p.y+p.z)-cos(p.x+p.y), cos(p.z+p.x)-cos(p.y+p.z));
}
void main(){
  vec3 start = vec3(aFrom.xy*uFromRect.zw+uFromRect.xy,aFrom.z);
  vec3 end = vec3(aTo.xy*uToRect.zw+uToRect.xy,aTo.z);
  float t = clamp((uT-aDelay)/(1.-aDelay*.5),0.,1.);
  float e = easeInOutCubic(t);
  vec3 pos = mix(start,end,e) + curlNoise(vec3(start.xy*.002,uTime*.1+aSeed))*sin(3.14159*e)*uAmp;
  pos.xy += start.z * (1.-e) * 7. * sin(vec2(aSeed, aSeed*1.7)+uTime*.55);
  pos.xy += uDeparture * step(.93,fract(aSeed)) * vec2(sin(aSeed)*22.,-31.);
  vec2 delta = pos.xy-uMouse;
  float push = 1.-smoothstep(0.,88.,length(delta));
  pos.xy += (delta/max(length(delta),1.)*17.+clamp(uMouseVel*.012,-14.,14.))*push*uObserver*(1.-uLogo);
  if(uResidue > .5) {
    float n = fract(aSeed*3.17);
    pos.xy = vec2((n-.5)*.58, .23+.013*sin(n*8.+uTime*.22)+.011*fract(aSeed))*uSize;
    pos.x += uSlice * 8. * step(.46,n);
  }
  if(uBurst >= 0.) {
    float angle = aSeed*17.;
    pos.xy = uFromRect.xy + vec2(cos(angle),sin(angle))*(8.+fract(aSeed)*37.)*(1.-pow(1.-uBurst,2.));
  }
  gl_Position = vec4(pos.xy/uSize*vec2(2.,-2.),0.,1.);
  gl_PointSize = mix(1.2,2.4,fract(aSeed*1.37))*uDpr;
  vec3 color = mix(vec3(.93,.925,.905),vec3(.88,.176,.176),mix(aTint,aLogoRed,uLogo));
  float budget = gl_VertexID < 8000 ? 1. : 1.-uThin;
  vColor = vec4(color,budget*uOpacity*mix(.38,.92,fract(aSeed*3.7))*mix(1.,.48,clamp(pos.z,0.,1.)));
}
