uniform float uTime, uScale;
attribute vec3 aVelocity;
attribute vec4 aLaunch;
attribute vec3 aStyle;
varying float vColor, vLight, vAlpha;
void main() {
  float age = uTime - aLaunch.x - aStyle.x;
  float t = max(age,0.0);
  float drag = max(aLaunch.z,.01);
  float drift = (1.0 - exp(-drag*t)) / drag;
  vec3 p = position + drift * aVelocity;
  p.y -= 1.9 * (t - drift) / drag;
  vec4 view = modelViewMatrix * vec4(p,1.0);
  gl_Position = projectionMatrix * view;
  float life = clamp(age / aLaunch.y,0.0,1.0);
  vAlpha = step(0.0,age) * step(age,aLaunch.y) * pow(1.0-life,1.35) * aStyle.y;
  vColor = mix(aLaunch.w, aLaunch.w > .73 ? .97 : .10, life);
  vLight = .83 + (1.0-life) * .57 + .21 * sin(t*26.0 + aStyle.z*6.28);
  gl_PointSize = uScale * (1.7 + 2.0*aStyle.z) * 9.0 / max(4.0,-view.z);
}
