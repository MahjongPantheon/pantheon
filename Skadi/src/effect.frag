#version 300 es
precision highp float;

    precision highp float;
    uniform vec3 uEye;
    uniform vec3 uAccent;
    uniform float uLight;
    uniform float uTime;
    uniform float uBloomPass;
    in vec3 vNormal;
    in vec3 vPosition;
    in vec4 vColor;
    in float vEmission;
    in float vMaterial;
    vec3 studio(vec3 r) {
      float ceiling = smoothstep(-0.2, 0.9, r.y);
      float key = pow(max(dot(r, normalize(vec3(-0.45, 0.85, 0.35))), 0.0), 16.0);
      float strip = exp(-pow((dot(r, normalize(vec3(0.7, 0.4, -0.5))) - 0.73) * 9.0, 2.0));
      return mix(vec3(0.09, 0.075, 0.14), vec3(0.46, 0.52, 0.61), ceiling) * 0.58 + vec3(1.0, 0.94, 0.82) * key * 0.7 + vec3(0.35, 0.39, 0.48) * strip;
    }
    out vec4 result;
    void main() {
      vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 light = normalize(vec3(-0.45, 0.9, 0.45));
      vec3 viewDirection = normalize(uEye - vPosition);
      float diffuse = max(dot(n, light), 0.0);
      vec3 shade = mix(vec3(0.75, 0.73, 0.91), vec3(1.06, 1.03, 0.96), diffuse);
      vec3 halfVector = normalize(light + viewDirection);
      float shine = pow(max(dot(n, halfVector), 0.0), 42.0);
      float fresnel = pow(1.0 - max(dot(n, viewDirection), 0.0), 4.0);
      vec3 reflection = studio(reflect(-viewDirection, n));
      vec3 color = vColor.rgb * shade + shine * 0.1;
      float alpha = vColor.a;
      float glow = clamp((vEmission - 0.65) * 2.5, 0.0, 1.0);
      if (vMaterial > 0.5 && vMaterial < 1.5) {
        color = vColor.rgb * (0.6 + diffuse * 0.16) + reflection * (0.35 + fresnel * 0.3) + vec3(shine * 0.55);
        color = mix(color, vec3(0.91, 0.95, 0.96), fresnel * 0.2);
        alpha *= 0.78 + fresnel * 0.22;
        glow = shine * 0.35 + fresnel * 0.035;
      } else if (vMaterial > 2.5 && vMaterial < 3.5) {
        color = vColor.rgb * (0.45 + diffuse * 0.25 + reflection * 0.85) + vec3(1.0, 0.94, 0.8) * shine * 0.32;
        glow = shine * 0.22;
      } else if (vMaterial > 3.5 && vMaterial < 4.5) {
        float flow = sin(atan(vPosition.z, vPosition.x) * 1.8 - vPosition.y * 3.5 - uTime * 2.4) * 0.5 + 0.5;
        color = mix(vec3(0.36, 0.79, 0.64), vec3(0.67, 0.54, 0.88), flow) * (0.98 + fresnel * 0.24);
        glow = 0.78;
      } else if (vMaterial > 4.5 && vMaterial < 5.5) {
        color = vColor.rgb * (0.65 + diffuse * 0.23 + reflection * 0.65) + vec3(shine * 0.38);
        glow = shine * 0.14;
      } else if (vMaterial > 5.5) {
        float streak = sin(atan(vPosition.z, vPosition.x) * 3.0 - length(vPosition.xz) * 7.0 - uTime * uTime * 15.0) * 0.5 + 0.5;
        color = mix(vec3(0.35, 0.2, 0.66), vec3(0.35, 0.59, 0.92), streak) * (0.88 + fresnel * 0.42);
        glow = 0.83;
      } else color = mix(color, vColor.rgb, min(vEmission, 1.0));
      if (vMaterial > 1.5 && vMaterial < 2.5) {
        float distanceFade = clamp(length(vPosition.xz) / 7.0, 0.0, 1.0);
        float grain = fract(sin(dot(floor(vPosition.xz * 85.0), vec2(12.9898, 78.233))) * 43758.5453);
        color = vColor.rgb * (1.02 - 0.35 * distanceFade + (grain - 0.5) * 0.022);
        color += uAccent * uLight * exp(-dot(vPosition.xz, vPosition.xz) * 0.68) * 0.1;
        glow = 0.0;
      } else if (vMaterial < 0.5 && vEmission < 0.7) {
        color += uAccent * uLight * 0.025;
      }
      if (uBloomPass > 0.5) {
        if (glow < 0.001) discard;
        color *= glow;
      }
      if (alpha < 0.001) discard;
      result = vec4(color, alpha);
    }
