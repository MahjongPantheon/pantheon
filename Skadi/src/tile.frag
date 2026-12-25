#version 300 es
precision highp float;
uniform sampler2D atlas;
uniform sampler2D tileBack;
in vec2 backUV;
uniform vec3 eye;
uniform float time;
uniform bool backRotation;
#include "lighting"
in vec3 local;
in vec3 normalW;
in vec3 positionW;
flat in float rear;
flat in vec4 paint;
flat in vec4 backCrop;
out vec4 color;
void main(){
 int fx=int(paint.y);
 vec3 base=(fx & 32)!=0 ? vec3(200.,191.,206.)/255. : vec3(245.,239.,229.)/255.;
 vec4 ink=vec4(0.);
 vec2 uv=vec2(local.z/3.6+.5,local.x/4.8+.5);
 if(rear>1.5){
  if(paint.x<0.)discard;
  vec2 f=(uv-.5)/.8+.5;
  vec2 at=vec2(mod(paint.x,8.),floor(paint.x/8.));
  f=vec2(f.x+.005,f.y*.89+.055);
  ink=texture(atlas,(at*vec2(232.,332.)+16.+f*vec2(200.,300.))/2048.);
  if((fx & 1)!=0)ink.rgb=vec3(.659,.196,.196);
 }else if(rear>.5){
  if((fx & 32)!=0)base=vec3(170.,132.,91.)/255.;
  else {
   base=texture(tileBack,backUV).rgb;
  }
 }
 vec3 n=normalize(normalW),view=normalize(eye-positionW);
 base=skadiIllustrated(base,positionW,n,view);
 // The face is a plain StandardMaterial decal, separate from the illustrated body.
 if(rear>1.5){
  color=vec4(ink.rgb*min(1.,skadiLight(positionW,n)),ink.a*paint.z);
  return;
 }
 if((fx & 16)!=0)base*=.65;
 else if((fx & 8)!=0)base=mix(base,vec3(1.,.18,.22),.22);
 else if((fx & 2)!=0)base=mix(base,vec3(.15,.55,1.),.45);
 if((fx & 128)!=0)base=mix(base,vec3(1.,.78,.30),.35);
 // The original dora sheen sweeps for 400 ms in each 3-second cycle.
 float phase=mod(time,3000.);
 if((fx & 4)!=0&&local.y>1.18&&phase<400.){
  vec2 p=(uv-.5)*vec2(3.6,4.8);
  float extent=dot(vec2(1.8,2.4),vec2(.5,.866));
  float center=mix(extent+.84,-extent-.84,phase/400.);
  float band=1.-smoothstep(.697,.84,abs(dot(p,vec2(.5,.866))-center));
  vec2 corner=abs(p)-vec2(1.8,2.4)*.8+.16;
  float edge=length(max(corner,0.))+min(max(corner.x,corner.y),0.)-.16;
  base=mix(base,vec3(1.),band*(1.-smoothstep(-.025,0.,edge))*.38);
 }
 color=vec4(base,paint.z);
}
