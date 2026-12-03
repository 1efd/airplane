import * as THREE from 'three'
import { CONFIG } from '../config'
import { terrainHeight } from '../world/terrain/height'

export interface FlightInput {
  pitch: number; roll: number; yaw: number; throttleUp: boolean; throttleDown: boolean;
}
const AXIS_X = new THREE.Vector3(1, 0, 0)
const AXIS_Y = new THREE.Vector3(0, 1, 0)
const AXIS_Z = new THREE.Vector3(0, 0, 1)
const WORLD_UP = new THREE.Vector3(0, 1, 0)
const tmpQuat = new THREE.Quaternion()
const tmpRight = new THREE.Vector3()
const tmpForward = new THREE.Vector3()

export class FlightModel {
  readonly position = new THREE.Vector3()
  readonly quaternion = new THREE.Quaternion()
  speed: number = CONFIG.flight.startSpeed
  throttle = 0.65
  crashed = false
  crashTimer = 0
  private pitchRate = 0
  private rollRate = 0
  private yawRate = 0
  constructor() { this.reset(0, 0) }
  reset(x: number, z: number, altitude = 420) {
    this.position.set(x, terrainHeight(x, z) + altitude, z)
    this.quaternion.identity()
    this.speed = CONFIG.flight.startSpeed
    this.throttle = 0.68
    this.crashed = false; this.crashTimer = 0
    this.pitchRate = 0; this.rollRate = 0; this.yawRate = 0
  }
  update(dt: number, input: FlightInput) {
    const F = CONFIG.flight
    if (this.crashed) { this.crashTimer -= dt; if (this.crashTimer <= 0) this.reset(this.position.x, this.position.z, 360); return }
    if (input.throttleUp) this.throttle = Math.min(1, this.throttle + dt * 0.55)
    if (input.throttleDown) this.throttle = Math.max(0, this.throttle - dt * 0.55)
    const pitch = clampAxis(input.pitch)
    const roll = clampAxis(input.roll)
    const yaw = clampAxis(input.yaw)
    const k = Math.min(1, dt * 6.5)
    this.pitchRate += (pitch * F.pitchRate - this.pitchRate) * k
    this.rollRate += (roll * F.rollRate - this.rollRate) * k
    this.yawRate += (yaw * F.yawRate - this.yawRate) * k
    tmpQuat.setFromAxisAngle(AXIS_X, this.pitchRate * dt); this.quaternion.multiply(tmpQuat)
    tmpQuat.setFromAxisAngle(AXIS_Z, -this.rollRate * dt); this.quaternion.multiply(tmpQuat)
    tmpQuat.setFromAxisAngle(AXIS_Y, -this.yawRate * dt); this.quaternion.multiply(tmpQuat)
    tmpRight.set(1, 0, 0).applyQuaternion(this.quaternion)
    const bank = -tmpRight.y
    if (Math.abs(bank) > 0.02) {
      tmpQuat.setFromAxisAngle(WORLD_UP, -bank * F.bankTurn * dt)
      this.quaternion.premultiply(tmpQuat)
    }
    this.quaternion.normalize()
    tmpForward.set(0, 0, -1).applyQuaternion(this.quaternion)
    const cruise = 95 + this.throttle * 400
    this.speed += (cruise - this.speed) * Math.min(1, dt * 0.3)
    this.speed -= tmpForward.y * F.energyGain * dt
    this.speed = Math.max(F.minSpeed, Math.min(F.maxSpeed, this.speed))
    this.position.addScaledVector(tmpForward, this.speed * dt)
    const ground = terrainHeight(this.position.x, this.position.z)
    if (this.position.y < ground + F.groundClearance) {
      this.position.y = ground + F.groundClearance
      this.crashed = true; this.crashTimer = 2.2; this.speed *= 0.25
    }
  }
}
function clampAxis(v: number): number { return v < -1 ? -1 : v > 1 ? 1 : v }
