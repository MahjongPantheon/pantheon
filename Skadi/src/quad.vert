#version 300 es
precision highp float;
uniform vec4 rect;
out vec2 uv;
void main(){
  uv=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
  vec2 p=rect.xy+uv*rect.zw;
  gl_Position=vec4(p/vec2(640.,-384.)+vec2(-1.,1.),0.,1.);
}
