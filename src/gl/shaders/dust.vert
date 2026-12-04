#version 300 es
precision highp float;
layout(location=0) in vec3 aFrom;
layout(location=1) in vec3 aTo;
layout(location=2) in float aDelay;
layout(location=3) in float aSeed;
layout(location=4) in float aTint;
layout(location=5) in float aLogoRed;
layout(location=6) in vec3 aFigure;
layout(location=7) in vec2 aFigureUV;
layout(location=8) in float aArrival;
uniform float uHeroAmbient;
uniform float uFlight, uFlightProgress, uFlightTravel;
uniform vec4 uBorderRect, uSkipRect, uPlate;
uniform vec4 uPlateGrid;
uniform float uPlateProgress, uPlateCell;
uniform float uSkip;
uniform float uRestore, uBorder, uRise, uBudget;
uniform vec2 uSize, uMouse, uMouseVel;
uniform vec4 uFromRect, uToRect;
uniform float uT, uTime, uAmp, uDpr, uOpacity, uLogo, uBurst, uAmbient, uThin, uDeparture, uObserver;
uniform float uBaseline, uCollapse, uGravity, uDrift, uMarks, uAnomaly, uFound, uArchiveExit;
out vec4 vColor;
out vec2 vCross;
out vec2 vFigureUV;
out float vFlightMix, vTail;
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
    vec2 shift = (uMouse / uSize) * .055 * parallax;
    vec2 p = fract(anchor - shift - vec2(0., uTime * mix(.003, .009, layer * .5))) * uSize;
    float lens = uObserver * (1. - smoothstep(0., 150., length(p - uMouse - uSize * .5)));
    float alpha = (.12 + .11 * fract(aSeed * 1.37)) * parallax * (1. + .08 * lens);
    gl_Position = vec4(p / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
    gl_PointSize = (1.15 + .75 * parallax + fract(aSeed) * .32) * uDpr;
    vColor = vec4(.71,.68,.65, alpha * uHeroAmbient);
    vCross = vFigureUV = vec2(0.);
    vFlightMix = vTail = 0.;
    return;
  }
  vec3 start = vec3(aFrom.xy*uFromRect.zw+uFromRect.xy,aFrom.z);
  vec3 end = vec3(aTo.xy*uToRect.zw+uToRect.xy,aTo.z);
  float t = clamp((uT-aDelay)/(1.-aDelay*.5),0.,1.);
  if (uFlightTravel > .5 && uBurst < 0.) {
    float launch = aArrival * .08;
    float arrival = .35 + .65 * aArrival;
    t = clamp((uFlightProgress - launch) / (arrival - launch), 0., 1.);
  }
  float e = easeInOutCubic(t);
  vec3 pos = mix(start,end,e) + curlNoise(vec3(start.xy*.002,uTime*.1+aSeed))*sin(3.14159*e)*uAmp;
  pos.xy += curlNoise(vec3(start.xy*.008,uTime*.9+aSeed)).xy*uAmbient;
  pos.y += 150. * uArchiveExit * uArchiveExit;
  pos.xy += start.z * (1.-e) * 7. * sin(vec2(aSeed, aSeed*1.7)+uTime*.55);
  pos.xy += uDeparture * step(.93,fract(aSeed)) * vec2(sin(aSeed)*22.,-31.);
  vec2 delta = pos.xy-uMouse;
  float push = 1.-smoothstep(0.,88.,length(delta));
  pos.xy += (delta/max(length(delta),1.)*17.+clamp(uMouseVel*.012,-14.,14.))*push*uObserver*(1.-uLogo);
  float alpha = 1.;
  float shape = 0.;
  float rotation = 0.;
  float size = mix(1.2,2.4,fract(aSeed*1.37));
  vec3 special = vec3(.88,.176,.176);
  vec3 color = mix(vec3(.93,.925,.905),special,mix(aTint,aLogoRed,uLogo));
  if(uBaseline > .5 && uBurst < 0.) {
    bool odd = float(gl_VertexID) == uAnomaly;
    bool mark = float(gl_VertexID) < uMarks;
    float scroll = min(1., uT / 1.51);
    // In About's exit, collapse rows first and spread the columns into the dock.
    if(uCollapse > 0.) {
      start.xy += odd ? vec2(9.) : vec2(0.);
      float vertical = smoothstep(0.,.78,uCollapse);
      float horizontal = smoothstep(.16,1.,uCollapse);
      vec2 baseline = vec2(end.x,uToRect.y);
      pos.xy = vec2(mix(start.x,baseline.x,horizontal),mix(start.y,baseline.y,vertical));
      pos.y += (end.y-uToRect.y)*smoothstep(.52,1.,uCollapse);
      shape = 1.-smoothstep(.10,.82,uCollapse);
      alpha = 1.;
    } else {
      t = clamp((scroll-aDelay)/max(.05,.76*(1.-aDelay)),0.,1.);
      e = easeInOutCubic(t);
      end.xy += odd ? vec2(9.) : vec2(0.);
      pos = mix(start,end,e);
      float arc = sin(3.14159265*e);
      pos.xy += curlNoise(vec3(start.xy*.002,uTime*.1+aSeed)).xy*arc*uAmp;
      pos.y += arc*uGravity;
      alpha = smoothstep(aDelay-.025,aDelay+.085,scroll);
      if(!mark) alpha *= 1.-smoothstep(.42,.94,e);
      shape = smoothstep(.63,.98,e);
    }
    float fringe = mix(1., smoothstep(88.,220.,length(pos.xy-uMouse)), uObserver);
    float phase = uTime * .62 + aSeed;
    float noise = sin(phase) * (.68 + .32 * sin(phase*.83+aSeed));
    float drift = odd ? 0. : noise * uDrift * fringe * shape;
    pos.xy += vec2(cos(aSeed),sin(aSeed))*drift;
    rotation = sin(aSeed)*drift*.075;
    color = mix(vec3(.93,.925,.905),odd ? special : vec3(.69,.67,.64),shape);
    float point = mix(3.8,4.5,fract(aSeed));
    size = mix(size, mix(point,7.25*(odd ? 1.6 : 1.),shape),smoothstep(.08,.75,shape+uCollapse));
    alpha *= mix(.78,odd ? mix(.82,1.,uFound) : .72,shape);
  }
  if (uPlate.z > 0. && uBurst < 0. && uCollapse == 0. && uBaseline > .5 && uT >= 1.51) {
    bool odd = float(gl_VertexID) == uAnomaly;
    bool mark = float(gl_VertexID) < uMarks;
    vec2 edge = abs(end.xy - uPlate.xy) - uPlate.zw * .5;
    float p = uPlateProgress;
    float rank = fract(aSeed * .381966);
    float startFlight = .055 + rank * .15;
    float arrival = .34 + rank * .28;
    float flight = smoothstep(startFlight, arrival, p);
    float returned = smoothstep(.63 + rank * .12, .95, p);
    float travel = flight * (1. - returned);
    if (!odd && mark && length(max(edge, 0.)) < 31. && max(edge.x, edge.y) > -30. && travel > 0.) {
      vec2 normal = clamp((end.xy - uPlate.xy) / uPlate.zw + .5, .04, .96);
      vec2 stamp = (floor(normal * uPlateGrid.xy) + .5) * uPlateCell + uPlate.xy - uPlate.zw * .5;
      pos.xy = mix(pos.xy, stamp, travel);
      pos.xy += vec2(sin(aSeed) * 36., -28. - rank * 32.) * sin(3.14159 * travel);
      size = mix(size, uPlateCell * .64, travel);
      shape *= 1. - travel;
      alpha *= 1. - smoothstep(.77, 1., travel);
    } else if (mark && !odd && max(edge.x, edge.y) < 0.) {
      alpha = 0.;
    }
    if (!mark) {
      // The closest border marks split into one seed for each stamp cell.
      float index = float(gl_VertexID) - uMarks;
      vec2 cell = vec2(mod(index, uPlateGrid.x), floor(index / uPlateGrid.x));
      vec2 stamp = uPlate.xy - uPlate.zw * .5 + (cell + .5) * uPlateCell;
      vec2 source = clamp((stamp - uToRect.xy) / uToRect.zw + .5, 0., .999);
      vec2 relative = (stamp - uPlate.xy) / uPlate.zw;
      if (abs(relative.x) > abs(relative.y)) source.x = (uPlate.x + sign(relative.x) * uPlate.z * .5 - uToRect.x) / uToRect.z + .5;
      else source.y = (uPlate.y + sign(relative.y) * uPlate.w * .5 - uToRect.y) / uToRect.w + .5;
      vec2 grid = uPlateGrid.zw;
      vec2 cross = ((floor(clamp(source, 0., .999) * grid) + .5) / grid - .5) * uToRect.zw + uToRect.xy;
      pos.xy = mix(cross, stamp, travel);
      pos.xy += vec2(sin(aSeed * 21.) * 42., -18. - rank * 40.) * sin(3.14159 * travel);
      size = mix(1.1, uPlateCell * .46, flight);
      shape = (1. - flight) * .55;
      alpha = (1. - smoothstep(.83, 1., travel)) * smoothstep(.04, .30, travel) * .43;
      color = vec3(.82, .77, .72);
    }
  }
  if(uBurst >= 0.) {
    float angle = aSeed*17.;
    pos.xy = uFromRect.xy + vec2(cos(angle),sin(angle))*(8.+fract(aSeed)*37.)*(1.-pow(1.-uBurst,2.));
  }
  if (uRestore > .5 && uBurst < 0.) {
    float scroll = min(1., uT / 1.51);
    bool mark = gl_VertexID < 120;
    bool odd = gl_VertexID == 64;
    if (odd) pos.xy += vec2(9.) * e;
    pos.y -= sin(3.14159265 * e) * (100. + fract(aSeed) * 120.);
    shape = mark ? smoothstep(.45, .97, e) : 0.;
    color = mix(color, odd ? special : vec3(.61,.59,.57), shape);
    size = mix(size, odd ? 13. : 9., shape);
    alpha *= mark ? 1. : 1. - smoothstep(.48, .98, scroll);
  }
  if (uRise > 0. && uBurst < 0.) {
    pos.y -= uRise * uRise * uSize.y * (.56 + fract(aSeed) * .35);
    pos.x += sin(aSeed * .5) * uRise * 52.;
    shape *= 1. - smoothstep(0., .24, uRise);
    alpha *= 1. - uRise;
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
  if (uSkip > 0. && uBurst < 0.) {
    vec2 figure = aFigure.xy * uSkipRect.zw + uSkipRect.xy;
    pos = mix(pos, vec3(figure, aFigure.z), uSkip);
    color = mix(color, mix(vec3(.93,.925,.905), special, aTint), uSkip);
  }
  bool flight = uFlight > .5 && uBurst < 0.;
  if (flight) size = mix(size, 3.4, smoothstep(.55, .98, max(e, uSkip)));
  if (flight) color = mix(color, vec3(.93,.925,.905), smoothstep(0., .16, max(uFlightProgress, uSkip)));
  vFigureUV = aFigureUV;
  vTail = step(.987,fract(aSeed));
  float colorProgress = uFlightTravel > .5 ? max(e, uSkip) : uSkip;
  vFlightMix = flight ? smoothstep(.45, .95, colorProgress) : 0.;
  gl_Position = vec4(pos.xy/uSize*vec2(2.,-2.),0.,1.);
  gl_PointSize = size*uDpr;
  vCross = vec2(shape,rotation);
  float budget = uBorder > .5 || float(gl_VertexID) < uBudget ? 1. : 1.-uThin;
  vColor = vec4(color,budget*uOpacity*alpha*mix(mix(.38,.92,fract(aSeed*3.7)),1.,max(shape,smoothstep(.45,1.,uCollapse)))*mix(1.,.48,clamp(pos.z,0.,1.)));
}
