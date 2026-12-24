#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec4 grain;
layout(location=1) in float phase;
uniform float density;
uniform int kind;
uniform float time;
out float opacity;
out float rotation;
out float squeeze;
void main() {
  gl_Position=vec4(grain.xy/vec2(640.,-384.)+vec2(-1.,1.),0.,1.);
  gl_PointSize=max(2.,2.*grain.z*density*(kind==1?3.:1.));
  opacity=grain.w;
  bool resting=phase<0.;
  float seed=resting?-phase-1.:phase;
  rotation=resting?1.5708+.2*sin(seed):seed+time*.25+.45*sin(time*1.1+seed);
  squeeze=resting?.65:.55+.35*abs(sin(time*1.4+seed));
}
