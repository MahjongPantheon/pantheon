#version 300 es
precision highp float;
precision highp int;
in float opacity;
in float rotation;
in float squeeze;
uniform int kind;
out vec4 color;
void main() {
  if(kind==1) {
    vec2 p=(gl_PointCoord-.5)*2.;
    float c=cos(rotation),s=sin(rotation);
    p=mat2(c,-s,s,c)*p;
    p.x/=squeeze;
    float width=.62*mix(.65,1.,smoothstep(-.8,.3,p.y));
    float body=length(vec2(p.x/width,(p.y+.02)/.9))-1.;
    // A tapered petal with the shallow cleft of a cherry blossom at its tip.
    float outline=max(body,p.y-.62-1.6*abs(p.x));
    float edge=max(fwidth(outline),.06);
    float alpha=(1.-smoothstep(-edge,edge,outline))*opacity;
    vec3 pink=mix(vec3(.94,.38,.59),vec3(1.,.80,.87),clamp((p.y+.9)/1.8,0.,1.));
    color=vec4(pink,alpha);
    return;
  }
  float radius=length(gl_PointCoord-.5)*2.;
  float edge=max(fwidth(radius),.06);
  float alpha=(1.-smoothstep(1.-edge,1.,radius))*opacity;
  color=vec4(.91,.96,1.,alpha);
}
