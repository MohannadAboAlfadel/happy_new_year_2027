uniform float uTime, uScale, uStart;
attribute float aDelay;
varying float vColor, vLight, vAlpha;
void main() {
  float k = smoothstep(aDelay, aDelay + .6, uTime - uStart);
  float angle = aDelay * 23.0 + uTime * .79;
  vec3 p = position + (1.0 - k) * vec3(cos(angle) * 2.7, sin(angle) * 1.3, aDelay * 2.0);
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uScale * 1.55 * 9.0 / max(4.0, -view.z);
  vColor = aDelay > .74 ? .89 : .62;
  vAlpha = smoothstep(aDelay-.1,aDelay+.2,uTime-uStart) * (1.0 - smoothstep(1.01,1.55,uTime-uStart));
  vLight = 1.05;
}
