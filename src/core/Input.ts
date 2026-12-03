export interface ControlState {
  pitch: number; roll: number; yaw: number; throttleUp: boolean; throttleDown: boolean; reset: boolean;
}
const MOUSE_GAIN = 0.0024
const MOUSE_DECAY = 3.2
export class Input {
  private keys = new Set<string>()
  private mousePitch = 0
  private mouseRoll = 0
  private resetRequested = false
  constructor(private readonly target: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    document.addEventListener('mousemove', this.onMouseMove)
    this.target.addEventListener('click', this.requestLock)
  }
  get pointerLocked(): boolean { return document.pointerLockElement === this.target }
  private requestLock = () => {
    if (this.pointerLocked) return
    try { const p = this.target.requestPointerLock() as unknown as Promise<void> | undefined; if (p) p.catch(() => undefined) } catch {}
  }
  private onKeyDown = (e: KeyboardEvent) => { this.keys.add(e.code); if (e.code === 'KeyR') this.resetRequested = true }
  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.code) }
  private onBlur = () => { this.keys.clear() }
  private onMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked) return
    this.mousePitch = clamp(this.mousePitch - e.movementY * MOUSE_GAIN, -1, 1)
    this.mouseRoll = clamp(this.mouseRoll + e.movementX * MOUSE_GAIN, -1, 1)
  }
  sample(dt: number): ControlState {
    const ax = (p: string, n: string) => (this.keys.has(p) ? 1 : 0) - (this.keys.has(n) ? 1 : 0)
    const state: ControlState = {
      pitch: clamp(ax('KeyS', 'KeyW') + this.mousePitch, -1, 1),
      roll: clamp(ax('KeyD', 'KeyA') + this.mouseRoll, -1, 1),
      yaw: clamp(ax('KeyE', 'KeyQ'), -1, 1),
      throttleUp: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      throttleDown: this.keys.has('ControlLeft') || this.keys.has('ControlRight'),
      reset: this.resetRequested,
    }
    const decay = Math.exp(-dt * MOUSE_DECAY)
    this.mousePitch *= decay; this.mouseRoll *= decay; this.resetRequested = false
    return state
  }
  dispose() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    document.removeEventListener('mousemove', this.onMouseMove)
    this.target.removeEventListener('click', this.requestLock)
  }
}
function clamp(v: number, min: number, max: number): number { return v < min ? min : v > max ? max : v }
