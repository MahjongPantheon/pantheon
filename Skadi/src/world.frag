#version 300 es
precision highp float;
uniform sampler2D image;
uniform int kind;
uniform vec4 color;
uniform vec3 eye;
uniform float time;
uniform float lightIntensity;
#include "lighting"
in vec3 positionW;
in vec3 normalW;
in vec4 tint;
in vec2 texUV;
flat in float emissive;
out vec4 result;
void main(){
 vec4 base=tint*color;
 // Babylon ground UVs and its flipped image upload, in this plane's UV convention.
 if(kind==1||kind==2)base*=texture(image,kind==2?texUV.yx*vec2(1.,-1.):texUV);
 if(kind==3){
  vec2 p=texUV-.5;float distance=length(vec2(max(0.,abs(p.x)*7.1-3.2),p.y*.65));
  base.a*=exp(-pow(max(0.,distance-.055)/.12,2.));
 }
 if(kind==4)base.a*=texture(image,texUV).a;
 if(kind==0&&emissive<.5){
  vec3 n=normalize(normalW),view=normalize(eye-positionW);
  base.rgb=skadiIllustrated(base.rgb,positionW,n,view)*lightIntensity;
 }
 if(base.a<.001)discard;
 result=base;
}
