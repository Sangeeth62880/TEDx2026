#version 300 es
precision highp float;
in vec4 vColor;
in vec2 vCross;
out vec4 fragColor;
void main(){
  vec2 p = gl_PointCoord-.5;
  float c = cos(vCross.y), s = sin(vCross.y);
  vec2 q = abs(mat2(c,-s,s,c)*p);
  float arms = 1.-smoothstep(.065,.14,min(q.x,q.y));
  float cross = arms*(1.-smoothstep(.32,.48,max(q.x,q.y)));
  float roundPoint = 1.-smoothstep(.16,.5,length(p));
  float alpha = mix(roundPoint,cross,vCross.x)*vColor.a;
  fragColor = vec4(vColor.rgb*alpha,alpha);
}
