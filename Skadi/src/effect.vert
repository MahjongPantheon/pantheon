#version 300 es
precision highp float;

    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 color;
    layout(location=3) in vec2 effectProperties;
    uniform mat4 worldViewProjection;
    out vec3 vNormal;
    out vec3 vPosition;
    out vec4 vColor;
    out float vEmission;
    out float vMaterial;
    void main() {
      gl_Position = worldViewProjection * vec4(position, 1.0);
      vNormal = normal; vPosition = position; vColor = color;
      vEmission = effectProperties.x; vMaterial = effectProperties.y;
    }
