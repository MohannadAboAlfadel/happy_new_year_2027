uniform vec3 uAmber, uTeal, uWhite;
varying float vColor, vLight, vAlpha;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r = length(p) * 2.0;
  float core = exp(-r * r * 3.2) * (1.0 - smoothstep(0.63, 1.0, r));
  vec3 gold = mix(uAmber, uWhite, smoothstep(0.42, 0.75, vColor) * .68);
  vec3 color = mix(gold, uTeal, smoothstep(0.68, 0.94, vColor));
  gl_FragColor = vec4(color * vLight * 1.28, core * vAlpha);
}
