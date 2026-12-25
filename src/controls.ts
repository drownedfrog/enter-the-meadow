import { clamp, angleDiff } from './world.ts'
import type { Input } from './match.ts'
import { defaults } from './bindings.ts'

export function stick(x: number, y: number) {
  const length = Math.hypot(x, y)
  const scale = length <= 0.16 ? 0 : (Math.min(length, 1) - 0.16) / (0.84 * length)
  return [x * scale, y * scale]
}

export class Controls {
  bindings = { ...defaults }
  private untilRelease = new Set<number>()
  keys = new Set<string>()
  buttons: boolean[] = []
  pad: Gamepad | null = null
  yaw = 0
  pitch = 0.34
  lookDelay = 0
  sprint = false
  attack = false
  center = false
  clear() {
    this.keys.clear()
    this.sprint = this.attack = this.center = false
    // Don't carry a held menu selection into an attack or block on resume.
    this.buttons.forEach((held, index) => {
      if (held) this.untilRelease.add(index)
    })
  }
  look(dx: number, dy: number) {
    if (!dx && !dy) return
    this.lookDelay = 1.35
    this.yaw += dx
    this.pitch = clamp(this.pitch + dy, -0.24, 1.07)
  }
  poll(pad: Gamepad | null) {
    const prev = this.buttons
    this.pad = pad
    this.buttons = pad?.buttons.map((b) => b.pressed || b.value > 0.25) ?? []
    for (const index of this.untilRelease) {
      if (!this.buttons[index]) this.untilRelease.delete(index)
    }
    const pressed = (i: number) => this.buttons[i] && !prev[i]
    const b = this.bindings
    if (pressed(b.attack)) this.attack = true
    if (pressed(b.sprint)) this.sprint = !this.sprint
    if (pressed(b.center)) this.center = true
    return {
      start: pressed(b.start),
      restart: pressed(b.restart),
      pause: pressed(b.pause),
      help: pressed(b.help),
      button: this.buttons.findIndex((_, index) => pressed(index)),
    }
  }
  sample(dt: number, facing: number): Input {
    const held = (code: string) => Number(this.keys.has(code))
    const a = this.pad?.axes ?? []
    const b = this.bindings
    const move = b.swapSticks ? 2 : 0
    const look = b.swapSticks ? 0 : 2
    const [rx, ry] = stick(a[look] || 0, a[look + 1] || 0)
    this.look(rx * dt * 3.25, ry * dt * 2)
    const [lx, ly] = stick(a[move] || 0, a[move + 1] || 0)
    let side = held('KeyD') - held('KeyA') + lx,
      forward = held('KeyW') - held('KeyS') - ly
    const scale = Math.max(1, Math.hypot(side, forward))
    side /= scale
    forward /= scale
    if (!side && !forward) this.sprint = false
    if (this.center) {
      this.yaw = facing
      this.pitch = 0.34
      this.center = false
    }
    this.lookDelay -= dt
    const down = (index: number) => this.buttons[index] && !this.untilRelease.has(index)
    const attack = !!(this.attack || held('Mouse0') || down(b.attack))
    const block = !!(held('Mouse2') || down(b.block))
    const moving = !!(side || forward)
    if (this.lookDelay <= 0 && moving) {
      this.pitch += (0.34 - this.pitch) * dt * 2
      if (!side && forward > 0) this.yaw += angleDiff(facing, this.yaw) * dt * 2
    }
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    const x = c * side + s * forward,
      z = s * side - c * forward
    const yaw = attack || block ? this.yaw : moving ? Math.atan2(x, -z) : facing
    const input = {
      x,
      z,
      yaw,
      sprint: !!(this.sprint || held('ShiftLeft') || held('ShiftRight')),
      attack,
      block,
    }
    this.attack = false
    return input
  }
}
