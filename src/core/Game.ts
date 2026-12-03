import * as THREE from 'three'
import { CONFIG } from '../config'
import { Input } from './Input'
import { World } from '../world/World'
import { FlightModel } from '../aircraft/FlightModel'
import { createJ20, type J20Model } from '../aircraft/J20'
import { ChaseCamera } from '../camera/ChaseCamera'
import { Hud } from '../ui/Hud'
import { terrainHeight } from '../world/terrain/height'

const SUN_OFFSET = new THREE.Vector3(220, 360, 140)
const tmpForward = new THREE.Vector3()

export class Game {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.PerspectiveCamera
  private readonly sun: THREE.DirectionalLight
  private readonly world: World
  private readonly aircraft: J20Model
  private readonly flight = new FlightModel()
  private readonly input: Input
  private readonly hud = new Hud()
  private readonly chase: ChaseCamera
  private readonly origin = new THREE.Vector3()
  private readonly clock = new THREE.Clock()

  private fpsAccum = 0
  private fpsFrames = 0
  private fps = 60
  private started = false

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly overlay: HTMLElement,
  ) {
    const width = window.innerWidth
    const height = window.innerHeight
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(CONFIG.render.pixelRatio)
    this.renderer.setSize(width, height, false)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.scene.fog = new THREE.Fog(0xcfe0e8, CONFIG.world.fogNear, CONFIG.world.fogFar)
    this.camera = new THREE.PerspectiveCamera(CONFIG.render.fovBase, width / height, 0.5, 30000)
    this.scene.add(this.camera)
    const hemi = new THREE.HemisphereLight(0xd4e8f4, 0x4a483c, 1.05)
    this.scene.add(hemi)
    this.sun = new THREE.DirectionalLight(0xfff1d8, 2.1)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 1.2
    const shadowCamera = this.sun.shadow.camera
    shadowCamera.left = -150
    shadowCamera.right = 150
    shadowCamera.top = 150
    shadowCamera.bottom = -150
    shadowCamera.near = 1
    shadowCamera.far = 1000
    this.scene.add(this.sun)
    this.scene.add(this.sun.target)
    this.world = new World(this.scene, this.camera)
    this.aircraft = createJ20()
    this.scene.add(this.aircraft.group)
    this.flight.reset(0, 0)
    this.chase = new ChaseCamera(this.camera, this.origin)
    this.input = new Input(canvas)
    window.addEventListener('resize', this.onResize)
    this.overlay.addEventListener('click', this.onOverlayClick)
    document.addEventListener('pointerlockchange', this.onPointerLockChange)
  }

  start() {
    this.renderer.setAnimationLoop(this.tick)
    if (new URLSearchParams(window.location.search).has('autostart')) {
      this.overlay.classList.add('hidden')
      this.started = true
    }
  }

  private onResize = () => {
    const width = window.innerWidth
    const height = window.innerHeight
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  private onOverlayClick = () => {
    this.overlay.classList.add('hidden')
    this.started = true
    try {
      const pending = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined
      if (pending && typeof pending.catch === 'function') pending.catch(() => undefined)
    } catch { /* ignore */ }
  }

  private onPointerLockChange = () => {
    if (!this.started) return
    if (!this.input.pointerLocked) { this.overlay.classList.remove('hidden') }
    else { this.overlay.classList.add('hidden') }
  }

  private tick = () => {
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const control = this.input.sample(dt)
    if (control.reset) this.flight.reset(this.flight.position.x, this.flight.position.z)
    this.flight.update(dt, { pitch: control.pitch, roll: control.roll, yaw: control.yaw, throttleUp: control.throttleUp, throttleDown: control.throttleDown })
    const localX = this.flight.position.x - this.origin.x
    const localZ = this.flight.position.z - this.origin.z
    if (Math.abs(localX) > CONFIG.floatingOrigin || Math.abs(localZ) > CONFIG.floatingOrigin) {
      this.origin.x += localX
      this.origin.z += localZ
      this.chase.snap()
    }
    this.aircraft.group.position.copy(this.flight.position).sub(this.origin)
    this.aircraft.group.quaternion.copy(this.flight.quaternion)
    this.aircraft.update(control.pitch, this.flight.throttle, dt)
    this.world.update(this.flight.position, this.origin)
    this.chase.update(dt, this.flight.position, this.flight.quaternion, this.flight.speed)
    this.sun.position.copy(this.aircraft.group.position).add(SUN_OFFSET)
    this.sun.target.position.copy(this.aircraft.group.position)
    const ground = terrainHeight(this.flight.position.x, this.flight.position.z)
    tmpForward.set(0, 0, -1).applyQuaternion(this.flight.quaternion)
    const heading = (Math.atan2(tmpForward.x, -tmpForward.z) * 180) / Math.PI
    this.hud.update(this.flight.speed, this.flight.position.y - ground, (heading + 360) % 360, this.flight.throttle, this.fps)
    this.hud.setCrashed(this.flight.crashed)
    this.fpsAccum += dt
    this.fpsFrames++
    if (this.fpsAccum >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAccum
      this.fpsAccum = 0
      this.fpsFrames = 0
    }
    this.renderer.render(this.scene, this.camera)
  }
}
