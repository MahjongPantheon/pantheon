#version 300 es
precision highp float;
uniform sampler2D image;
uniform int layer;
uniform float opacity;
uniform float row;
uniform vec4 crop;
in vec2 uv;
out vec4 color;
void main(){
  if(layer==4){
    float r=length(uv-.5);
    float angle=atan(uv.y-.5,uv.x-.5)+opacity*.004;
    float stroke=smoothstep(.39,.42,r)*(1.-smoothstep(.46,.49,r));
    color=vec4(vec3(.945,.827,.608),stroke*(.25+.75*fract(angle/6.2831853)));
    return;
  }
  color=layer==5?texture(image,vec2(uv.x,(row+uv.y)/7.)):texture(image,crop.xy+uv*crop.zw);
  if(layer==2){
    float r=length((uv-.5)*2.)/sqrt(2.);
    float shade=r<.52?mix(0.,18./255.,clamp((r-.35)/.17,0.,1.)):
      r<.72?mix(18./255.,128./255.,(r-.52)/.2):
      mix(128./255.,235./255.,clamp((r-.72)/.28,0.,1.));
    color.rgb=mix(color.rgb,vec3(27.,30.,33.)/255.,shade);
  }
  color.a*=opacity;
}
