function need(id: string): HTMLElement {
  const el = document.getElementById(id)
  if (!el) throw new Error(`HUD 元素缺失: ${id}`)
  return el
}
export class Hud {
  private readonly speed = need('speed')
  private readonly altitude = need('altitude')
  private readonly heading = need('heading')
  private readonly fps = need('fps')
  private readonly throttleValue = need('throttle')
  private readonly throttleBar = need('throttle-bar')
  private readonly message = need('message')
  private lastCrashed = false
  update(speed: number, altitude: number, heading: number, throttle: number, fps: number) {
    this.speed.textContent = Math.round(speed * 3.6).toString()
    this.altitude.textContent = Math.round(altitude).toString()
    this.heading.textContent = Math.round(heading).toString().padStart(3, '0')
    this.fps.textContent = Math.round(fps).toString()
    this.throttleValue.textContent = Math.round(throttle * 100).toString()
    this.throttleBar.style.width = `${Math.round(throttle * 100)}%`
    this.throttleBar.style.background = throttle > 0.85 ? '#ffb347' : '#4fd6a0'
  }
  setCrashed(crashed: boolean) {
    if (crashed === this.lastCrashed) return
    this.lastCrashed = crashed
    this.message.classList.toggle('show', crashed)
  }
}
