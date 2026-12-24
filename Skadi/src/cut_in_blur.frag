#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform sampler2D image;
uniform vec2 corners[4];
uniform float opacity;
uniform vec4 rect;
float edge(vec2 a,vec2 b,vec2 p){vec2 d=b-a;return (d.x*(p.y-a.y)-d.y*(p.x-a.x))/length(d);}
float weight(int tap){if(tap==0)return 6.;if(tap==-1||tap==1)return 4.;return 1.;}
void main(){
 vec2 p=rect.xy+uv*rect.zw;
 vec2 sampleUV=p/vec2(1280.,768.);
 float distance=min(min(edge(corners[0],corners[1],p),edge(corners[1],corners[2],p)),min(edge(corners[2],corners[3],p),edge(corners[3],corners[0],p)));
 float coverage=smoothstep(-.5,.5,distance);if(coverage<=0.)discard;
 vec3 blurred=vec3(0.);
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
  vec2 offset=vec2(float(x),float(y))*3./vec2(1280.,768.);
  blurred+=texture(image,vec2(sampleUV.x,1.-sampleUV.y)+offset).rgb*weight(x)*weight(y);
 }
 result=vec4(blurred/256.,coverage*opacity);
}
