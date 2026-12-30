import * as T from 'three'
import { seed, seededRandom } from '../config'
import { glowMaterial } from './particles'

const vertex = `
uniform float uTime, uScale;
attribute vec3 aDrift;
varying float vColor, vLight, vAlpha;
void main(){
  vec3 p = position + vec3(sin(uTime*.4+aDrift.x*30.)*.21, mod(uTime*.16*aDrift.x+position.y+12.,12.)-position.y-6., cos(uTime*.4+aDrift.y*30.)*.35);
  vec4 view = modelViewMatrix * vec4(p,1.);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uScale * (1.0+aDrift.y*2.7)*9./max(3.,-view.z);
  vColor = aDrift.z;
  vAlpha = .52 * smoothstep(0.,.9,uTime) * (1.0-smoothstep(4.,6.,abs(p.y)));
  vLight = .62 + .38 * sin(uTime*.88+aDrift.x*19.);
}
`

export function ambientDust() {
  const random = seededRandom(seed + 38)
  const positions: number[] = []
  const drift: number[] = []
  for (let i = 0; i < 980; i++) {
    positions.push((random() - .5) * 15, random() * 12 - 6, 2.9 - random() * 13)
    drift.push(random(), random(), random())
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aDrift', new T.Float32BufferAttribute(drift, 3))
  return new T.Points(geometry, glowMaterial(vertex))
}

export function orbitRing(radius: number, squash: number, color: string, pattern: number) {
  const positions: number[] = []
  const vertices = 240
  for (let i = 0; i < vertices; i++) {
    const group = i % (pattern === 0 ? 120 : 40)
    if (pattern === 0 ? group > 98 : group > 24) continue
    for (let j = 0; j < 2; j++) {
      const angle = (i + j) / vertices * Math.PI * 2
      positions.push(radius * Math.cos(angle), squash * radius * Math.sin(angle), 0)
    }
    if (i % 5 === 0 && pattern !== 0) {
      const angle = i / vertices * Math.PI * 2
      const tick = i % 10 === 0 ? .112 : .049
      positions.push(radius * Math.cos(angle), squash * radius * Math.sin(angle), 0)
      positions.push((radius + tick) * Math.cos(angle), squash * (radius + tick) * Math.sin(angle), 0)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const material = new T.LineBasicMaterial({
    color, transparent: true, opacity: .46, depthWrite: false, blending: T.AdditiveBlending,
  })
  return new T.LineSegments(geometry, material)
}
