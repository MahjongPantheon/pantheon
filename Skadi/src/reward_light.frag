#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform sampler2D image;
uniform vec2 artSize;
uniform float animation;
uniform float opacity;
vec2 artPixels(){return uv*artSize;}
vec4 imageColor(){return texture(image,uv);}

uniform vec3 sparks[12];
vec4 over(vec4 background, vec3 color, float alpha) {
  float result = alpha + background.a * (1.0 - alpha);
  return vec4((color * alpha + background.rgb * background.a * (1.0 - alpha)) / max(result, 0.00001), result);
}
void main() {
  vec4 color = imageColor();
  vec2 p = artPixels() / artSize * 640.0;
  for (int ring = 0; ring < 2; ring++) {
    float t = clamp((animation - float(ring) * 360.0) / 1150.0, 0.0, 1.0);
    float radius = 138.0 + 119.0 * (1.0 - pow(1.0 - t, 2.0));
    float distance = abs(length((p - vec2(320.0, 560.0)) / vec2(1.0, 0.095)) - radius);
    float coverage = (1.0 - smoothstep(0.7, 1.6, distance)) * sin(3.14159265 * t) * (1.0 - t);
    vec3 tint = mix(vec3(0.843, 0.957, 0.91), vec3(1.0, 0.894, 0.682), clamp((p.x - 320.0 + radius) / (radius * 2.0), 0.0, 1.0));
    color = over(color, tint, coverage);
  }
  for (int i = 0; i < 12; i++) {
    float index = float(i);
    float t = fract(animation / (3100.0 + index * 137.0) + index * 0.618);
    vec2 position = vec2(sparks[i].x + sparks[i].y * t + sin(t * 6.2831853) * 7.0, 560.0 - sparks[i].z * t);
    float size = 1.3 + mod(index, 3.0) * 0.5;
    vec2 delta = abs(p - position) / vec2(size, size * 2.4);
    float coverage = (1.0 - smoothstep(0.8, 1.1, delta.x + delta.y)) * pow(sin(3.14159265 * t), 2.0);
    vec3 tint = mod(index, 3.0) == 0.0 ? vec3(0.776, 0.949, 0.925) : vec3(1.0, 0.867, 0.635);
    color = over(color, tint, coverage);
  }
  result = vec4(color.rgb, color.a * opacity);
}