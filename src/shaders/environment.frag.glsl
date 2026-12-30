uniform float uTime, uEnergy, uPulse, uAspect;
uniform vec3 uNight, uSlate, uAmber, uTeal;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453);
}
float mist(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
void main() {
  vec2 p = (vUv - vec2(.5,.53)) * vec2(uAspect,1.0);
  float r = length(p);
  float fog = mist(p * 9.0 + vec2(uTime * .065, 0.0)) * .55 + mist(p * 22.0 - uTime * .035) * .2;
  float beam = exp(-abs(p.y - p.x*.38 + fog*.12) * 18.0) * exp(-r*4.8);
  vec3 color = mix(uNight*.38,uSlate,exp(-r*r*7.0) * .57);
  color += mix(uTeal,uAmber,smoothstep(-.27,.30,p.x)) * beam * (.030 + .038*uEnergy + uPulse*.036);
  color += uTeal * fog * exp(-r*3.1) * .018;
  vec2 grid = vec2(p.x / max(.035,abs(p.y+.17)) * 1.6, .24/max(.035,abs(p.y+.17)));
  vec2 cell = abs(fract(grid-.5)-.5) / max(fwidth(grid),vec2(.0001));
  float lines = 1.0 - min(1.0, min(cell.x, cell.y));
  float floorMask = (1.0 - smoothstep(-.25,-.19,p.y)) * smoothstep(-.53,-.30,p.y);
  color += uTeal * lines * floorMask * .058 * exp(-abs(p.x)*2.8);
  vec2 fine = vUv * vec2(171.0,185.0);
  float star = step(.989,hash(floor(fine))) * (1.0 - smoothstep(.015,.16,length(fract(fine)-.5)));
  color += mix(uTeal,uAmber,hash(floor(fine)+5.0)) * star * (.13 + .15*sin(uTime*1.6+floor(fine.x)));
  color += (hash(gl_FragCoord.xy)-.5)*.002;
  gl_FragColor = vec4(max(color,vec3(0.0)),1.0);
}
