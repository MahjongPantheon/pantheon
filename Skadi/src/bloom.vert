#version 300 es
precision highp float;
out vec2 uv;
void main(){
 uv=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
 gl_Position=vec4(uv*2.-1.,0.,1.);
}
