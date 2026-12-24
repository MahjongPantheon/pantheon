// Skadi's fixed Lightbox, with Babylon StandardMaterial's diffuse falloff.
uniform vec3 cameraLight;
float skadiLight(vec3 position, vec3 normal) {
 vec3 top=normalize(vec3(-15.,35.,0.)-position);
 float spot=top.y>=.4539905 ? pow(max(0.,top.y),.4)*max(0.,dot(normal,top)) : 0.;
 vec3 fill=cameraLight-position;
 float attenuation=max(0.,1.-length(fill)/140.);
 return spot+(156./255.)*2.8*attenuation*max(0.,dot(normal,normalize(fill)));
}
vec3 skadiIllustrated(vec3 base, vec3 position, vec3 normal, vec3 view) {
 float soft=1.-exp(-1.25*skadiLight(position,normal));
 vec3 tone=min(vec3(1.),mix(vec3(.36,.31,.49),vec3(1.20,1.18,1.08),soft));
 vec3 result=base*tone;
 float edge=1.-smoothstep(.025,.10,abs(dot(normal,view)));
 return mix(result,vec3(.22,.15,.29),edge*.45);
}
