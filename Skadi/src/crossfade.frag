#version 300 es
precision highp float;
uniform sampler2D previousImage;
uniform sampler2D currentImage;
uniform float progress;
uniform float opacity;
uniform bool previousFlipped;
in vec2 uv;
out vec4 color;
void main() {
  vec4 current = texture(currentImage, uv);
  if (progress >= 1.) {
    color = current;
  } else {
    vec4 previous = texture(previousImage, vec2(uv.x, previousFlipped ? 1.-uv.y : uv.y));
    float alpha = mix(previous.a, current.a, progress);
    vec3 rgb = mix(previous.rgb * previous.a, current.rgb * current.a, progress);
    color = vec4(alpha > 0.00001 ? rgb / alpha : vec3(0.), alpha);
  }
  color.a *= opacity;
}
