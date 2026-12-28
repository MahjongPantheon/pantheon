#version 300 es
precision highp float;
uniform sampler2D atlas;
uniform sampler2D tileBack;
uniform vec2 tileSize;
uniform vec2 faceSize;
in vec2 backUV;
uniform vec3 eye;
uniform float doraPhase;
uniform bool backRotation;
#include "lighting"
in vec3 local;
in float faceUp;
in vec3 normalW;
in vec3 positionW;
flat in float rear;
flat in vec4 paint;
flat in vec4 backCrop;
out vec4 color;
vec3 highlight(vec3 value,int fx){
 if((fx & 16)!=0)value*=.80;
 else if((fx & 8)!=0)value=mix(value,vec3(1.,.18,.22),.22);
 else if((fx & 2)!=0)value=mix(value,vec3(.15,.55,1.),.45);
 if((fx & 128)!=0)value=mix(value,vec3(1.,.78,.30),.35);
 return value;
}
void main(){
 int fx=int(paint.y);
 vec3 ivory=vec3(245.,239.,229.);
 vec3 dimmed=vec3(220.,214.,224.);
 vec3 base=((fx & 32)!=0 ? dimmed : ivory)/255.;
 vec4 ink=vec4(0.);

 if(rear>1.5){
  if(paint.x<0.)discard;
  float width=min(faceSize.x,faceSize.y*2./3.);
  vec2 f=local.zx/vec2(width,width*1.5)+.5;
  if(any(lessThan(f,vec2(0.)))||any(greaterThan(f,vec2(1.))))discard;
  // Prepare red variants before mipmapping so white detail survives minification.
  float tile=(fx & 1)!=0 ? 34.+floor(paint.x/9.) : paint.x;
  vec2 at=vec2(mod(tile,8.),floor(tile/8.));
  ink=texture(atlas,(at*vec2(232.,332.)+16.+f*vec2(200.,300.))/vec2(textureSize(atlas,0)));
 }else if(rear>.5){
  if((fx & 32)!=0)base=vec3(190.,156.,112.)/255.;
  else {
   base=texture(tileBack,backUV).rgb;
  }
 }
 vec3 n=normalize(normalW),view=normalize(eye-positionW);
 // Ivory plastic: soft diffuse shading and a restrained rounded-edge highlight.
 float light=.72+.28*min(1.,skadiLight(positionW,n));
 vec3 lamp=normalize(vec3(-15.,35.,0.)-positionW);
 float gloss=pow(max(0.,dot(n,normalize(lamp+view))),64.)*.10;
 base=base*light+vec3(gloss);
 // Sweep the complete front, including its bevel and the separate ink decal.
 // The authored mesh clips the rounded outline; do not crop to the artwork.
 float sheen=0.;
 if((fx & 4)!=0&&faceUp>0.&&doraPhase>=0.&&doraPhase<1.){
  float extent=dot(tileSize*.5,vec2(.5,.866));
  float center=mix(extent+.84,-extent-.84,doraPhase);
  float band=1.-smoothstep(.697,.84,abs(dot(local.zx,vec2(.5,.866))-center));
  sheen=band*smoothstep(0.,.5,faceUp)*.38;
 }
 // Ink shares the front illumination, without adding plastic gloss to its marks.
 if(rear>1.5){
  vec3 pigment=ink.rgb*light;
  if((fx & 32)!=0)pigment*=dimmed/ivory;
  color=vec4(mix(highlight(pigment,fx),vec3(1.),sheen),ink.a*paint.z);
  return;
 }
 base=highlight(base,fx);
 base=mix(base,vec3(1.),sheen);
 color=vec4(base,paint.z);
}
