import * as T from 'three'
import { brand, seed, seededRandom } from '../config'
import { textTargets } from './textTargets'
import morphVertex from '../shaders/particles.vert.glsl?raw'
import sparkVertex from '../shaders/fireworks.vert.glsl?raw'
import revealVertex from '../shaders/reveal.vert.glsl?raw'
import glow from '../shaders/glow.frag.glsl?raw'

export const bursts = [
  [12.30, -2.05, 1.87, -1.65, 2.7, 0],
  [12.82, 2.17, 1.49, -1.10, 2.35, 1],
  [13.65, .20, 2.91, -2.65, 2.95, 2],
  [14.54, -2.51, .45, -1.75, 2.35, 1],
  [15.18, 2.69, -.59, -1.20, 2.5, 2],
  [15.76, -1.24, 2.00, -3.30, 2.1, 0],
  [16.75, 2.34, 2.03, -3.65, 1.81, 1],
  [17.73, -2.50, -.60, -2.9, 1.65, 2],
] as const

export function glowMaterial(vertexShader: string, uniforms: Record<string, T.IUniform> = {}) {
  return new T.ShaderMaterial({
    vertexShader, fragmentShader: glow, blending: T.AdditiveBlending, transparent: true,
    depthWrite: false, uniforms: {
      uTime: { value: 0 }, uScale: { value: 1 },
      uAmber: { value: new T.Color(brand.amber) }, uTeal: { value: new T.Color(brand.teal) },
      uWhite: { value: new T.Color(brand.white) }, ...uniforms,
    },
  })
}

export function glyphParticles(from: number, to: number, count: number) {
  const trails = Math.floor(count * .15)
  const body = count - trails
  const old = textTargets(String(from), body, 5.80, .44)
  const next = textTargets(String(to), body, 5.80, .44)
  const data = new Float32Array(count * 4)
  const random = seededRandom(seed)
  for (let i = 0; i < body; i++) data.set([random(), random(), random(), 0], i * 4)
  const positions = new Float32Array(count * 3)
  const targets = new Float32Array(count * 3)
  positions.set(old)
  targets.set(next)
  for (let i = body; i < count; i++) {
    const source = Math.floor((i - body) / 3) * 5 % body
    positions.set(old.subarray(source * 3, source * 3 + 3), i * 3)
    targets.set(next.subarray(source * 3, source * 3 + 3), i * 3)
    data.set(data.subarray(source * 4, source * 4 + 3), i * 4)
    data[i * 4 + 3] = .045 + ((i - body) % 3) * .074
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('aTarget', new T.BufferAttribute(targets, 3))
  geo.setAttribute('aData', new T.BufferAttribute(data, 4))
  const material = glowMaterial(morphVertex, {
    uReveal: { value: 0 }, uScatter: { value: 0 }, uAssemble: { value: 0 },
    uShock: { value: 0 }, uGreeting: { value: 0 },
  })
  const mesh = new T.Points(geo, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return mesh
}

export function greetingParticles() {
  const count = 4200
  const positions = textTargets('HAPPY NEW YEAR', count, 4.18, .04)
  for (let i = 0; i < count; i++) positions[i * 3 + 1] -= 1.23
  const random = seededRandom(seed + 12)
  const delays = Float32Array.from({ length: count }, () => random())
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('aDelay', new T.BufferAttribute(delays, 1))
  const mesh = new T.Points(geometry, glowMaterial(revealVertex, { uStart: { value: 12.05 } }))
  mesh.frustumCulled = false
  return mesh
}

export function fireworks(sparkCount: number) {
  const positions: number[] = []
  const velocities: number[] = []
  const launches: number[] = []
  const styles: number[] = []
  const random = seededRandom(seed + 100)
  function burst(time: number, x: number, y: number, z: number, radius: number, pattern: number, count: number, secondary = false) {
    for (let i = 0; i < count; i++) {
      const angle = 2 * Math.PI * random()
      const axial = random() * 2 - 1
      const ring = pattern === 1 ? .90 + random() * .15 : Math.sqrt(1 - axial * axial)
      const petal = pattern === 2 ? .74 + Math.cos(angle * 5) * .24 : 1
      const speed = radius * (.57 + random() * .57) * petal
      const vx = Math.cos(angle) * ring * speed
      const vy = Math.sin(angle) * ring * speed * (pattern === 1 ? .68 : 1)
      const vz = axial * speed * (pattern === 1 ? .19 : .69) + vy * .26
      const life = (secondary ? .61 : 1.45) + random() * .76
      const drag = .78 + random() * .44
      const color = random() < .28 ? .98 : random() * .64
      const size = random()
      for (let trail = 0; trail < (secondary ? 4 : 7); trail++) {
        positions.push(x, y, z)
        velocities.push(vx, vy, vz)
        launches.push(time, life, drag, color)
        styles.push(trail * .034, .88 * Math.exp(-trail * .39), size)
      }
      if (!secondary && i % 53 === 0) {
        const age = .56 + random() * .23
        const drift = (1 - Math.exp(-drag * age)) / drag
        burst(time + age, x + vx * drift, y + vy * drift - 1.9 * (age - drift) / drag,
          z + vz * drift, radius * .44, 0, 15, true)
      }
    }
  }

  for (const [time, x, y, z, radius, pattern] of bursts) burst(time, x, y, z, radius, pattern, sparkCount)
  burst(10, 0, 0, -.5, 6.3, 0, sparkCount * 2)
  burst(10.13, 0, 0, -.6, 4.7, 1, sparkCount)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aVelocity', new T.Float32BufferAttribute(velocities, 3))
  geometry.setAttribute('aLaunch', new T.Float32BufferAttribute(launches, 4))
  geometry.setAttribute('aStyle', new T.Float32BufferAttribute(styles, 3))
  const mesh = new T.Points(geometry, glowMaterial(sparkVertex))
  mesh.frustumCulled = false
  return mesh
}
