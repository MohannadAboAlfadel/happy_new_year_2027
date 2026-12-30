import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { brand, frame, quality, type Quality } from '../config'
import { fireworks, glyphParticles, greetingParticles } from '../effects/particles'
import { ambientDust, orbitRing } from '../effects/orbits'
import skyVertex from '../shaders/environment.vert.glsl?raw'
import skyFragment from '../shaders/environment.frag.glsl?raw'
import shockwave from '../shaders/shockwave.frag.glsl?raw'
import type { Timeline } from './Timeline'

const aspect = frame.width / frame.visualHeight
const color = (hex: string) => new T.Color(hex)

export class Renderer {
  private readonly gl: T.WebGLRenderer
  private readonly composer: EffectComposer
  private readonly bloom: UnrealBloomPass
  private readonly distortion: ShaderPass
  private readonly output: OutputPass
  private readonly scene = new T.Scene()
  private readonly camera = new T.PerspectiveCamera(42, aspect, .1, 45)
  private readonly dust = ambientDust()
  private readonly greeting = greetingParticles()
  private readonly sparks: ReturnType<typeof fireworks>
  private glyph?: ReturnType<typeof glyphParticles>
  private recording = false
  private scale = 1
  private readonly sky = new T.ShaderMaterial({
    vertexShader: skyVertex, fragmentShader: skyFragment, depthTest: false, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uEnergy: { value: 0 }, uPulse: { value: 0 },
      uAspect: { value: aspect }, uNight: { value: color(brand.midnight) },
      uSlate: { value: color(brand.slate) }, uAmber: { value: color(brand.amber) },
      uTeal: { value: color(brand.teal) },
    },
  })
  private readonly rings = [
    orbitRing(3.35, .59, brand.amber, 1),
    orbitRing(3.54, .67, brand.teal, 0),
    orbitRing(3.84, .83, brand.mist, 1),
    orbitRing(3.13, .52, brand.amber, 0),
    orbitRing(3.63, .67, brand.teal, 1),
  ]
  private readonly shockRings = [
    orbitRing(1, .84, brand.amber, 0),
    orbitRing(1, .92, brand.teal, 0),
    orbitRing(1, .74, brand.white, 1),
  ]
  private readonly observer: ResizeObserver
  private width = 0

  constructor(surface: HTMLElement, private readonly preset: Quality, private readonly count: number, theme: 'midnight-amber') {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.dataset.theme = theme
    const context = canvas.getContext('webgl2', { powerPreference: 'high-performance', alpha: false })
    if (!context) throw Error('WebGL 2 is required. Enable hardware acceleration and reload.')
    this.gl = new T.WebGLRenderer({ canvas, context, antialias: false })
    this.gl.toneMapping = T.NoToneMapping
    surface.append(canvas)
    this.composer = new EffectComposer(this.gl)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new T.Vector2(1, 1), quality[preset].bloom, .37, .32)
    this.composer.addPass(this.bloom)
    this.distortion = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uImpact: { value: 0 }, uCountdown: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: shockwave,
    })
    this.composer.addPass(this.distortion)
    this.output = new OutputPass()
    this.composer.addPass(this.output)

    const background = new T.Mesh(new T.PlaneGeometry(2, 2), this.sky)
    background.frustumCulled = false
    this.sparks = fireworks(quality[preset].sparks)
    this.scene.add(background, this.dust, this.greeting, this.sparks, ...this.rings, ...this.shockRings)
    this.observer = new ResizeObserver(() => this.resize(surface.clientWidth))
    this.observer.observe(surface)
    this.resize(surface.clientWidth)
  }

  setTargets(previous: number, next: number) {
    if (this.glyph) {
      this.scene.remove(this.glyph)
      this.glyph.geometry.dispose()
      this.glyph.material.dispose()
    }
    this.glyph = glyphParticles(previous, next, this.count)
    this.glyph.material.uniforms.uScale.value = this.scale
    this.scene.add(this.glyph)
  }

  setRecording(value: boolean, displayWidth: number) {
    this.recording = value
    this.resize(displayWidth)
  }

  private resize(displayWidth: number) {
    const width = this.recording ? frame.width : Math.max(160, Math.min(quality[this.preset].previewWidth,
      Math.round(displayWidth * Math.min(devicePixelRatio, 1.65))))
    if (width === this.width) return
    this.width = width
    const height = this.recording ? frame.visualHeight : Math.round(width / aspect)
    this.scale = width / 470
    this.gl.setSize(width, height, false)
    this.composer.setSize(width, height)
    this.dust.material.uniforms.uScale.value = this.scale
    this.greeting.material.uniforms.uScale.value = this.scale
    this.sparks.material.uniforms.uScale.value = this.scale
    if (this.glyph) this.glyph.material.uniforms.uScale.value = this.scale
  }

  render(t: number, state: Timeline['state']) {
    const orbit = state.scatter * (1 - state.assemble)
    const impact = t >= 10 && t < 12 ? Math.exp(-(t - 10) * 4.2) : 0
    const countdown = t >= 3 && t < 6 ? Math.exp(-(t % 1) * 9.5) : 0
    const opening = Math.exp(-Math.pow((t - .53) * 7.8, 2))
    const greeting = state.celebration
    const shake = impact * .075
    this.camera.position.set(
      Math.sin(t * .84) * (.17 + orbit * .53) + shake * Math.sin(t * 95),
      Math.cos(t * .63) * .17 + orbit * .30 + shake * Math.cos(t * 82),
      9.98 - state.reveal * .30 - orbit * .38 + state.settle * .18,
    )
    this.camera.lookAt(0, 0, 0)
    this.camera.rotation.z += Math.sin(t * 1.37) * orbit * .072
    const sky = this.sky.uniforms
    sky.uTime.value = t
    sky.uEnergy.value = orbit
    sky.uPulse.value = impact + countdown * .45 + opening
    this.bloom.strength = quality[this.preset].bloom - orbit * .11 + impact * .32 + opening * .25
    this.distortion.enabled = impact > .006 || countdown > .04
    this.distortion.uniforms.uImpact.value = state.shock
    this.distortion.uniforms.uCountdown.value = countdown
    const glyph = this.glyph?.material.uniforms
    if (glyph) {
      glyph.uTime.value = t
      glyph.uReveal.value = state.reveal
      glyph.uScatter.value = state.scatter
      glyph.uAssemble.value = state.assemble
      glyph.uShock.value = state.shock
      glyph.uGreeting.value = greeting
    }
    this.dust.material.uniforms.uTime.value = t
    this.sparks.visible = (t >= 10 && t < 12.35) || state.celebration > 0
    this.sparks.material.uniforms.uTime.value = t
    this.greeting.visible = state.celebration > 0 && t < 13.60
    this.greeting.material.uniforms.uTime.value = t

    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i]
      ring.rotation.set(i * .37 - .55 + Math.sin(t * .30 + i) * .31, Math.sin(t * .23 + i * 2) * .38,
        i * .59 - .54 + t * (i % 2 ? .11 : -.09) + orbit * t * .19)
      ring.material.opacity = state.reveal * (.27 + .34 * orbit + opening * .30 + countdown * .22)
        * (1 - greeting * .45) * (i === 2 ? .50 : 1)
    }
    for (let i = 0; i < this.shockRings.length; i++) {
      const ring = this.shockRings[i]
      const age = (t - 10 - i * .115) / 1.39
      ring.visible = age > 0 && age < 1
      if (!ring.visible) continue
      ring.rotation.set(i * .48, .22 - i * .34, i * .74)
      ring.scale.setScalar(.6 + 7.2 * (1 - Math.pow(1 - age, 2.2)))
      ring.material.opacity = Math.sin(Math.PI * Math.pow(age, .52)) * .64
    }
    this.composer.render(0)
  }

  dispose() {
    this.observer.disconnect()
    this.scene.traverse(object => {
      if (!(object instanceof T.Mesh || object instanceof T.Points || object instanceof T.LineSegments)) return
      object.geometry.dispose()
      if (object.material instanceof T.Material) object.material.dispose()
    })
    this.bloom.dispose()
    this.distortion.dispose()
    this.output.dispose()
    this.composer.dispose()
    this.gl.dispose()
    this.gl.domElement.remove()
  }
}
