uniform sampler2D tDiffuse;
uniform float uImpact, uCountdown;
varying vec2 vUv;
void main() {
  vec2 p = vUv - vec2(.5,.50);
  float r = length(p);
  float wave = exp(-pow((r - .72*uImpact) * 24.0, 2.0)) * exp(-uImpact*4.2) * smoothstep(0.0,.045,uImpact);
  vec2 bend = p * (.040*wave + .005*uCountdown);
  vec3 center = texture2D(tDiffuse,vUv + bend).rgb;
  vec3 fringe = texture2D(tDiffuse,vUv + bend*1.28).rgb - center;
  // Weight channel offsets toward the amber/teal split.
  gl_FragColor = vec4(max(vec3(0.0),center + fringe * vec3(.54,.18,.33)),1.0);
}
