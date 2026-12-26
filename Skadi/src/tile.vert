#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float part;
layout(location=3) in mat4 model;
layout(location=7) in vec4 effects;
layout(location=8) in vec4 crop;
layout(location=9) in vec2 backCoordinates;
uniform bool backRotation;
out vec2 backUV;
uniform mat4 vp;
out vec3 local;
out float faceUp;
out vec3 normalW;
out vec3 positionW;
flat out float rear;
flat out vec4 paint;
flat out vec4 backCrop;
void main(){
 backUV=backCoordinates*crop.z+crop.xy;
 if(backRotation)backUV=vec2(1.-backUV.y,backUV.x);
 backUV.y=1.-backUV.y;
 local=point;faceUp=normal.y;rear=part;paint=effects;backCrop=crop;
 vec4 p=model*vec4(point,1.);
 normalW=normalize(mat3(model)*normal);
 positionW=p.xyz;
 gl_Position=vp*p;
}
