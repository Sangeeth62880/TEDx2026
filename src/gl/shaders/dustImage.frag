#version 300 es
precision highp float;
in vec2 vUV;
out vec4 fragColor;
uniform sampler2D uTexA, uTexB;
uniform float uProgress, uDitherCell, uSpeckle, uColorMix, uTime, uSpeed, uSmear, uPlateTravel, uSlice;
uniform vec2 uSize, uFitA, uFitB, uFocalA, uFocalB;
uniform vec3 uLens, uRamp0, uRamp1, uRamp2;
/* shared speckle */
/* dust image */
