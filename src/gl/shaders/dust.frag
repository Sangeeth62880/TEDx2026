#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main(){
  float alpha = (1.-smoothstep(.16,.5,length(gl_PointCoord-.5)))*vColor.a;
  fragColor = vec4(vColor.rgb*alpha,alpha);
}
