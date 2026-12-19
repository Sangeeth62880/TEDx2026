#version 300 es
precision highp float;
layout(location=0) in vec3 aFrom;
layout(location=1) in vec3 aTo;
layout(location=2) in float aDelay;
layout(location=3) in float aSeed;
layout(location=4) in float aTint;
layout(location=5) in float aLogoRed;
layout(location=6) in vec2 aFigureUV;
layout(location=7) in float aStagger;
layout(location=8) in float aEnd;
uniform float uHeroAmbient;
// Loader formation: seconds since it began, then launch, land and stagger in seconds (see formation.ts).
uniform float uFlight;
uniform vec4 uFlightTime;
uniform float uHaze, uHandover, uSweep;
uniform vec4 uBorderRect;
uniform float uBorder, uBudget;
uniform vec2 uSize;
uniform vec4 uFromRect, uToRect;
uniform float uT, uTime, uAmp, uDpr, uOpacity, uLogo, uBurst, uAmbient, uThin, uDeparture;
uniform float uBaseline, uExit, uExitMode, uBend, uGravity, uMarks, uArchiveExit;
out vec4 vColor;
out vec2 vCross;
out vec2 vFigureUV;
out float vFlightMix;
float easeInOutCubic(float t) {
  return t < .5 ? 4.*t*t*t : 1.-pow(2.-2.*t,3.)*.5;
}
// Curl of a smooth periodic vector potential.
vec3 curlNoise(vec3 p) {
  return .5*vec3(cos(p.x+p.y)-cos(p.z+p.x), cos(p.y+p.z)-cos(p.x+p.y), cos(p.z+p.x)-cos(p.y+p.z));
}
void main(){
  if (uHeroAmbient > 0.) {
    float index = float(gl_VertexID);
    float layer = mod(index, 3.);
    float parallax = mix(.3, 1., layer * .5);
    vec2 anchor = fract(vec2(index * .61803399, index * .75487767));
    vec2 p = fract(anchor - vec2(0., uTime * mix(.003, .009, layer * .5))) * uSize;
    float alpha = (.12 + .11 * fract(aSeed * 1.37)) * parallax;
    gl_Position = vec4(p / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
    gl_PointSize = (1.15 + .75 * parallax + fract(aSeed) * .32) * uDpr;
    vColor = vec4(.71,.68,.65, alpha * uHeroAmbient);
    vCross = vFigureUV = vec2(0.);
    vFlightMix = 0.;
    return;
  }
  vec3 start = vec3(aFrom.xy*uFromRect.zw+uFromRect.xy,aFrom.z);
  vec3 end = vec3(aTo.xy*uToRect.zw+uToRect.xy,aTo.z);
  float t = clamp((uT-aDelay)/(1.-aDelay*.5),0.,1.);
  float e = easeInOutCubic(t);
  vec3 pos = mix(start,end,e) + curlNoise(vec3(start.xy*.002,uTime*.1+aSeed))*sin(3.14159*e)*uAmp;
  pos.xy += curlNoise(vec3(start.xy*.008,uTime*.9+aSeed)).xy*uAmbient;
  pos.y += 150. * uArchiveExit * uArchiveExit;
  pos.xy += start.z * (1.-e) * 7. * sin(vec2(aSeed, aSeed*1.7)+uTime*.55);
  pos.xy += uDeparture * step(.93,fract(aSeed)) * vec2(sin(aSeed)*22.,-31.);
  float alpha = 1.;
  float shape = 0.;
  float rotation = 0.;
  float size = mix(1.2,2.4,fract(aSeed*1.37));
  vec3 special = vec3(.88,.176,.176);
  vec3 color = mix(vec3(.93,.925,.905),special,mix(aTint,aLogoRed,uLogo));
  if(uBaseline > .5 && uBurst < 0.) {
    // About X. Build: hero dust → X cells. Exit (uExitMode): X cells → first Journey node.
    // Every particle keeps the hero's dust look (round point, size, colour, alpha); only its path changes.
    bool mark = float(gl_VertexID) < uMarks;
    bool leaving = uExitMode > .5;
    float p = leaving ? uExit : min(1., uT / 1.51);
    float tt = clamp((p - aDelay) / max(.04, aEnd - aDelay), 0., 1.);
    e = easeInOutCubic(tt);
    vec3 drift = mix(start, end, e);
    float arc = sin(3.14159265 * e);
    drift.xy += curlNoise(vec3(start.xy*.002, uTime*.1+aSeed)).xy * arc * uAmp;
    drift.y += arc * uGravity;
    pos = drift;
    vec3 dust = color;
    if (mark) {
      // Normal dust motion first, then a noise-bent cubic Bézier into the target.
      vec2 c1 = mix(start.xy, end.xy, .33) + curlNoise(vec3(start.xy*.004, aSeed)).xy * uBend;
      vec2 c2 = mix(start.xy, end.xy, .67) + curlNoise(vec3(end.xy*.004, aSeed*1.7)).xy * uBend;
      float v = 1. - e;
      vec2 curve = v*v*v*start.xy + 3.*v*v*e*c1 + 3.*v*e*e*c2 + e*e*e*end.xy;
      float lead = leaving ? .35 : .30;
      pos.xy = mix(drift.xy, curve, smoothstep(lead, lead + .3, tt));
      pos.z = mix(drift.z, end.z, smoothstep(lead, 1., tt));
      color = leaving ? mix(special, dust, smoothstep(0., .35, tt)) : mix(dust, special, smoothstep(.8, 1., tt));
      alpha = leaving ? smoothstep(0., .02, p - aDelay) * (1. - smoothstep(.96, 1., tt))
        : smoothstep(aDelay - .025, aDelay + .085, p) * (1. - smoothstep(.975, 1., tt));
    } else {
      alpha = leaving ? 0. : smoothstep(aDelay - .025, aDelay + .085, p) * (1. - smoothstep(.42, .94, e));
    }
  }
  if(uBurst >= 0.) {
    float angle = aSeed*17.;
    pos.xy = uFromRect.xy + vec2(cos(angle),sin(angle))*(8.+fract(aSeed)*37.)*(1.-pow(1.-uBurst,2.));
  }
  if (uBorder > .5) {
    vec2 sizeRect = uBorderRect.zw;
    float offset = (float(gl_VertexID) / 3000.) * 2. * (sizeRect.x + sizeRect.y);
    if (offset < sizeRect.x) pos.xy = vec2(offset,0.);
    else if ((offset -= sizeRect.x) < sizeRect.y) pos.xy = vec2(sizeRect.x,offset);
    else if ((offset -= sizeRect.y) < sizeRect.x) pos.xy = vec2(sizeRect.x-offset,sizeRect.y);
    else pos.xy = vec2(0.,sizeRect.y-(offset-sizeRect.x));
    pos.xy += uBorderRect.xy + vec2(sin(aSeed * 2.), cos(aSeed * 2.)) * (1. + fract(aSeed * 3.) * 5.);
    pos.z = 0.;
    alpha = .16 + fract(aSeed * 1.7) * .84;
    size = 1.1 + fract(aSeed) * 2.;
    shape = 0.;
  }
  // Loader formation: logo → figure. A function of elapsed time only, so it never overshoots or jitters.
  float level = mix(.38,.92,fract(aSeed*3.7));
  vFigureUV = aFigureUV;
  vFlightMix = 0.;
  if (uFlight > .5 && uBurst < 0.) {
    // A current picks the logo up, the head's dust and the right end first. It lands strictly from the head down.
    float patchy = .5 + .25 * (sin(start.x * .021 + 1.7 * sin(start.y * .05)) + sin(start.y * .06 - start.x * .013));
    float launch = uFlightTime.y * clamp(.5 * aStagger + .25 * (.5 - aFrom.x) + .1 * patchy + .15 * fract(aSeed * 5.3), 0., 1.);
    float land = uFlightTime.z + uFlightTime.w * aStagger;
    float travel = clamp((uFlightTime.x - launch) / (land - launch), 0., 1.);
    e = .5 - .5 * cos(3.14159265 * travel);
    float spin = aSeed * 17.;
    vec2 loose = vec2(cos(spin), sin(spin)) * (.25 + .75 * fract(aSeed * 7.1));
    // Leave heading right and arrive still heading right: one stream that lifts, fans out and settles.
    vec2 c1 = start.xy + vec2(1.05, -.3) * uHaze + curlNoise(vec3(start.xy * .007, 2.)).xy * uHaze * .4 + loose * uHaze * .35;
    vec2 c2 = end.xy - vec2(.6, .12) * uHaze + curlNoise(vec3(end.xy * .005, 5.)).xy * uHaze * .4 + loose.yx * uHaze * .35;
    float left = 1. - e;
    pos.xy = left*left*left * start.xy + 3.*left*left*e * c1 + 3.*left*e*e * c2 + e*e*e * end.xy;
    // A slow live drift: zero at the logo, gone before the target.
    pos.xy += curlNoise(vec3(start.xy * .01, uTime * .6 + aSeed * .05)).xy * uHaze * .3 * smoothstep(0., .4, e) * left * left;
    pos.z = 0.;
    float late = smoothstep(.4, .95, travel);
    size = mix(size, 2.3, late);
    level = mix(level, .92, late);
    vFlightMix = late;
    // Each grain hands over to the figure's own pixels at its landing point (same sweep as composite.frag).
    alpha *= 1. - smoothstep(0., 1., clamp(uHandover * (1. + uSweep) - (1. - aFigureUV.y) * uSweep, 0., 1.));
  }
  gl_Position = vec4(pos.xy/uSize*vec2(2.,-2.),0.,1.);
  gl_PointSize = size*uDpr;
  vCross = vec2(shape,rotation);
  float budget = uBorder > .5 || float(gl_VertexID) < uBudget ? 1. : 1.-uThin;
  vColor = vec4(color,budget*uOpacity*alpha*mix(level,1.,shape)*mix(1.,.48,clamp(pos.z,0.,1.)));
}
