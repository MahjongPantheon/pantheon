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

float ramp(vec2 pixel, float edge, float length) {
  vec2 direction = vec2(length * 0.14, length);
  return clamp(dot(pixel - vec2(artSize.x * 0.5, edge), direction) / dot(direction, direction), 0.0, 1.0);
}
void main() {
  vec4 color = imageColor();
  if (animation < 1.0) {
    float feather = artSize.y * 0.18;
    float margin = artSize.x * 0.08;
    float edge = artSize.y + margin - (artSize.y + feather + 2.0 * margin) * animation;
    float light = ramp(artPixels(), edge, feather * 1.8);
    vec4 tint = light < 0.5
      ? mix(vec4(1.0, 0.9412, 0.7922, 1.0), vec4(0.8, 0.9686, 0.9176, 0.88), light * 2.0)
      : mix(vec4(0.8, 0.9686, 0.9176, 0.88), vec4(0.6314, 0.8078, 0.8667, 0.0), (light - 0.5) * 2.0);
    color.rgb = mix(color.rgb, tint.rgb, tint.a);
    color.a *= ramp(artPixels(), edge, feather);
  }
  result = vec4(color.rgb, color.a * opacity);
}