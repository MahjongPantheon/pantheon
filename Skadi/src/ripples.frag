#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec2 resolution;
uniform vec4 ripples[4];
void main() {
  vec2 vUV=vec2(uv.x,1.-uv.y);
  float wave = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 ripple = ripples[i];
    float age = ripple.z;
    float distance = length((vUV - ripple.xy) * resolution);
    float offset = distance - mix(4.0, 155.0, age);
    float packet = exp(-offset * offset / 450.0);
    float fade = smoothstep(0.0, 0.12, age) * (1.0 - age) * (1.0 - age);
    wave += sin(offset * 0.28) * packet * fade * ripple.w;
  }
  vec3 crest = vec3(0.74, 0.92, 1.0);
  vec3 trough = vec3(0.04, 0.12, 0.16);
  color = vec4(mix(trough, crest, step(0.0, wave)), min(0.12, abs(wave) * 0.13));
}
