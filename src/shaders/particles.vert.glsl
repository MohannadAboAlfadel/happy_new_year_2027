uniform float uTime, uReveal, uScatter, uAssemble, uScale, uShock, uGreeting;
attribute vec3 aTarget;
attribute vec4 aData;
varying float vColor, vLight, vAlpha;
const float TAU = 6.2831853;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y), f.z);
}
void main() {
  float t = uTime - aData.w;
  float n = noise(position * 1.8 + vec3(0.0, t * 0.6, aData.z * 3.2));
  float flight = smoothstep(0.0, 0.98, uScatter - aData.z * 0.09 + 0.09 * n);
  float arrive = smoothstep(0.0, 0.51, uAssemble * 1.26 - aData.z * 0.72);
  float orbit = flight * (1.0 - arrive);
  float branch = floor(aData.y * 5.0);
  float radius = 0.76 + pow(aData.x, 0.78) * 2.93;
  float angle = branch * TAU / 5.0 + radius * 1.71 + t * (1.3 + uAssemble * 2.3) + n * 0.54;
  vec3 vortex = vec3(cos(angle) * radius, sin(angle) * radius * 0.67, cos(angle) * radius * 0.50 + 0.64 * (aData.z - 0.5));
  vortex.xy += vec2(n - 0.5, 0.5 - n) * (0.32 + radius * 0.12);
  float breach = uTime >= 10.0 ? sin(uShock * 21.0) * exp(-uShock * 12.0) : 0.0;
  vec3 glyph = aTarget * (1.0 + breach * 0.026);
  glyph.y += uGreeting * 0.32;
  vec3 p = mix(mix(position, vortex, flight), glyph, arrive);
  p.z += 0.06 * sin(t * 1.8 + aData.x * TAU) + orbit * n * 0.2;
  vec4 view = modelViewMatrix * vec4(p,1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uScale * (1.1 + aData.z * 2.0 - orbit * 0.55) * 9.0 / max(4.0, -view.z);
  vColor = mix(aData.x * 0.34 + aData.y * 0.36, (branch == 1.0 || branch == 3.0) ? 0.98 : aData.x * 0.48, smoothstep(0.09,0.65,orbit));
  vLight = 0.66 + 0.34 * n + breach * 0.25 + orbit * 0.16 + 0.21 * smoothstep(0.72,1.0,aData.y);
  float trace = 1.0 - smoothstep(0.075,0.27,aData.w);
  vAlpha = (aData.w > 0.001 ? orbit * 0.44 * trace : 0.88 - orbit * 0.47) * smoothstep(aData.y * 0.43, aData.y * 0.43 + 0.24, uReveal);
}
