#version 300 es
precision highp float;
uniform sampler2D image;
uniform vec2 direction;
uniform float strength;
in vec2 uv;
out vec4 color;
// The same radius-12, sigma-4 Gaussian. Each linear read combines two
// adjacent texels; the half-resolution passes sample at pixel centers.
const float weights[6]=float[6](.18500331764721661,.13601226761952004,.0781768744287669,.03512782367510625,.012338326786155665,.003387210790758385);
const float offsets[6]=float[6](1.476579651063676,3.4455295350395727,5.414898845796769,7.384912144483933,9.35577489351363,11.327668300820713);
void main(){
 if(all(equal(direction,vec2(0.)))){color=texture(image,uv)*strength;return;}
 vec4 sum=texture(image,uv)*.09990835810495222;
 for(int i=0;i<6;i++){
  vec2 step=offsets[i]*direction;
  sum+=(texture(image,uv+step)+texture(image,uv-step))*weights[i];
 }
 color=sum*strength;
}
