import * as THREE from 'three'
import { CONFIG } from '../config'
import { terrainHeight } from '../world/terrain/height'
const OFFSET = new THREE.Vector3(0, 5.2, 23)
const FORWARD = new THREE.Vector3(0, 0, -1)
const LOOK_UP = new THREE.Vector3(0, 1.6, 0)
export class ChaseCamera {
  private readonly current = new THREE.Vector3()
  private readonly desired = new THREE.Vector3()
  private readonly lookTarget = new THREE.Vector3()
  private readonly forward = new THREE.Vector3()
  private readonly localTarget = new THREE.Vector3()
  private snapped = false
  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly origin: THREE.Vector3) {}
  snap() { this.snapped = false }
  update(dt: number, position: THREE.Vector3, quaternion: THREE.Quaternion, speed: number) {
    this.desired.copy(OFFSET).applyQuaternion(quaternion).add(position)
    const ground = terrainHeight(this.desired.x, this.desired.z) + 4
    if (this.desired.y < ground) this.desired.y = ground
    this.forward.copy(FORWARD).applyQuaternion(quaternion)
    this.localTarget.copy(position).addScaledVector(this.forward, 18).add(LOOK_UP).sub(this.origin)
    if (!this.snapped) { this.current.copy(this.desired); this.lookTarget.copy(this.localTarget); this.snapped = true }
    else { this.current.lerp(this.desired, 1 - Math.exp(-dt * 6)); this.lookTarget.lerp(this.localTarget, 1 - Math.exp(-dt * 9)) }
    this.camera.position.copy(this.current).sub(this.origin)
    this.camera.lookAt(this.lookTarget)
    const ratio = Math.max(0, Math.min(1, (speed - CONFIG.flight.minSpeed) / 400))
    this.camera.fov = CONFIG.render.fovBase + ratio * CONFIG.render.fovSpeedGain
    this.camera.updateProjectionMatrix()
  }
}
