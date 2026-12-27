#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 vertexColor;
layout(location=3) in vec2 uv;
layout(location=4) in float part;
uniform mat4 model;
uniform mat4 vp;
uniform vec4 region;
out vec3 positionW;
out vec3 normalW;
out vec4 tint;
out vec2 texUV;
flat out float emissive;
void main(){
 vec4 p=model*vec4(point,1.);
 positionW=p.xyz;
 vec3 scaleSquared=vec3(dot(model[0].xyz,model[0].xyz),dot(model[1].xyz,model[1].xyz),dot(model[2].xyz,model[2].xyz));
 normalW=normalize(mat3(model)*(normal/scaleSquared));
 emissive=part<0. ? 1. : 0.;
 tint=vertexColor;
 texUV=region.xy+uv*region.zw;
 gl_Position=vp*p;
}
