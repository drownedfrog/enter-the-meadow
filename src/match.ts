import {
  brain,
  decide,
  personalities,
  hunterTactics,
  updateAlliances,
  detour,
  openingMove,
  trained,
  leaveApron,
  escapeGoal,
} from './rivals.ts'
import { populate, squirrelPosition, type Animal } from './fauna.ts'
import { arrangeCargo, type Cargo } from './cargo.ts'
import {
  district,
  starts,
  stations,
  footing,
  cornucopia,
  height,
  nearby,
  intersects,
  randomSequence,
  limit,
  woodsEdge,
  blocked,
  clamp,
  angleDiff,
  distance,
  type Point,
} from './world.ts'

export const step = 1 / 60
export type Weapon = 'sword' | 'bow' | 'slingshot'
export const weapons: Weapon[] = ['sword', 'bow', 'slingshot']
export type Pickup = Point & { weapon: Weapon; taken: boolean }
function stock(random: () => number): Pickup[] {
  // Include each kind, then roll the remaining slots and shuffle the entire display.
  const items = [...weapons]
  while (items.length < stations.length) items.push(weapons[Math.floor(random() * weapons.length)])
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  // Spread weapons across the apron. Reserve each unplaced lane's clear
  // fallback so even an unlucky random sequence can always place every item.
  const placed: Pickup[] = []
  for (const [i, start] of starts.entries()) {
    const bearing = Math.atan2(start.x - cornucopia.x, start.z - cornucopia.z)
    let site = stations[i]
    for (let attempt = 0; attempt < 48; attempt++) {
      const angle = bearing + (random() - 0.5) * 0.72
      const radius = 3.5 + random() * 10.7
      const point = { x: cornucopia.x + Math.sin(angle) * radius, z: cornucopia.z + Math.cos(angle) * radius }
      if (blocked(start, point, 0.55) || blocked(point, point, 1.2)) continue
      if (placed.some((p) => distance(p, point) < 2.2)) continue
      if (stations.some((p, j) => j > i && distance(p, point) < 2.2)) continue
      site = point
      break
    }
    placed.push({ ...site, weapon: items[i], taken: false })
  }
  return placed
}
const heading = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z)
export const countdownTicks = 180
export type Input = {
  x: number
  z: number
  yaw: number
  sprint: boolean
  attack: boolean
  block: boolean
}
export const idle: Input = { x: 0, z: 0, yaw: 0, sprint: false, attack: false, block: false }
export function spawn(id: number) {
  return {
    ...starts[id],
    ...brain(),
    district: district(id),
    id,
    touching: null as Pickup | null,
    weapon: 'fists' as Weapon | 'fists',
    hp: 100,
    stamina: 100,
    yaw: heading(starts[id], cornucopia),
    speed: 0,
    velocityX: 0,
    velocityZ: 0,
    stride: 0,
    cooldown: 0,
    windup: 0,
    swing: 0,
    exhausted: false,
    block: false,
    flash: 0,
    dead: 0,
    target: -1,
    think: 0,
  }
}
export type Fighter = ReturnType<typeof spawn>
export type Shot = Point & {
  y: number
  vx: number
  vy: number
  vz: number
  owner: number
  arrow: boolean
  life: number
}
export class Match {
  countdown = countdownTicks
  pickups: Pickup[]
  cargo: Cargo[]
  animals: Animal[]
  snakes: Animal[]
  squirrels: Animal[]
  chatter = 0
  nextChatter = 0
  warning = false
  eliminations = 0
  private nextRally = 7
  private random: () => number
  constructor(random = Math.random) {
    this.random = random
    personalities(this.fighters.slice(1), random)
    this.pickups = stock(random)
    this.animals = populate(random)
    // Keep the number of decoration rolls independent of later AI decisions.
    this.cargo = arrangeCargo(randomSequence(random() * 2 ** 32), this.pickups)
    hunterTactics(this.fighters, random)
    this.squirrels = this.animals.filter((a) => a.kind === 'squirrel')
    this.snakes = this.animals.filter((a) => a.kind === 'rattlesnake')
  }
  obstaclesNear(x: number, z: number, radius = 6) {
    const terrain = nearby(x, z, radius)
    if (Math.abs(x - cornucopia.x) > radius + 8 || Math.abs(z - cornucopia.z) > radius + 6) return terrain
    return [...terrain, ...this.cargo]
  }
  private obstruction(a: Point, b: Point, margin = 0) {
    return blocked(a, b, margin) ?? this.cargo.find((o) => intersects(o, a, b, margin))
  }
  private equipOnContact(f: Fighter) {
    // Require leaving the spot before the dropped weapon can be picked back up.
    if (f.touching && distance(f, f.touching) < 1.1) return
    f.touching = null
    // Drops can overlap other weapons. Prefer the closest useful one.
    let item: Pickup | undefined
    let nearest = 0.94
    for (const p of this.pickups) {
      if (p.taken || p.weapon === f.weapon) continue
      const d = distance(p, f)
      if (d <= nearest) {
        item = p
        nearest = d
      }
    }
    if (!item) return
    f.touching = item
    const previous = f.weapon
    f.weapon = item.weapon
    if (previous === 'fists') {
      item.taken = true
      leaveApron(f, this.time)
    } else item.weapon = previous
    // Never release a queued attack using a different weapon.
    f.windup = f.swing = f.think = 0
  }
  private seek(f: Fighter): Input | undefined {
    let item = this.pickups[f.id]
    if (item.taken) {
      const remaining = this.pickups.filter((p) => !p.taken)
      if (!remaining.length) return
      remaining.sort((a, b) => distance(f, a) - distance(f, b))
      item = remaining.find((p) => !this.obstruction(f, p, 0.4)) ?? remaining[0]
    } else {
      // Keep opening lanes, but take a closer reachable drop along the way.
      for (let i = starts.length; i < this.pickups.length; i++) {
        const drop = this.pickups[i]
        if (!drop.taken && distance(f, drop) < distance(f, item) && !this.obstruction(f, drop, 0.39))
          item = drop
      }
    }
    const yaw = heading(f, detour(f, item) ?? item)
    return { ...idle, yaw, x: Math.sin(yaw), z: -Math.cos(yaw), sprint: true }
  }
  fighters = starts.map((_, i) => spawn(i))
  shots: Shot[] = []
  time = 0
  result: '' | 'victory' | 'defeat' = ''
  get player() {
    return this.fighters[0]
  }
  get alive() {
    return this.fighters.filter((f) => f.hp > 0)
  }
  private steer(f: Fighter, move: number) {
    const obstacle = this.obstruction(
      f,
      { x: f.x + Math.sin(move) * 2.4, z: f.z - Math.cos(move) * 2.4 },
      0.37,
    )
    if (!obstacle) return move
    const towards = heading(f, obstacle)
    return towards + (angleDiff(move, towards) > 0 ? 1 : -1) * 1.65
  }
  private ai(f: Fighter): Input {
    if (f.weapon === 'fists') {
      const goal = openingMove(f, this.fighters, this.time, this.random)
      if (goal === null) return { ...idle, yaw: heading(f, cornucopia) }
      if (goal) {
        const yaw = heading(f, goal)
        return { ...idle, yaw, x: Math.sin(yaw), z: -Math.cos(yaw), sprint: true }
      }
      const run = this.seek(f)
      if (run) return run
    }
    if (f.intent === 'escape') {
      const goal = escapeGoal(f, this.time, this.fighters.length - this.eliminations)
      if (goal) {
        const yaw = this.steer(f, heading(f, detour(f, goal) ?? goal))
        return { ...idle, yaw, x: Math.sin(yaw), z: -Math.cos(yaw), sprint: true }
      }
      f.cover = null
      f.think = f.reconsider = 0
    }
    f.think -= step
    if (f.think <= 0 || !this.fighters[f.target]?.hp) {
      const previous = f.target
      decide(f, this.alive, this.time, this.random)
      if (trained(f) && f.target !== previous) f.windup = 0
      const goal = f.stalk?.spot ?? (f.intent === 'hide' ? f.cover : this.fighters[f.target])
      f.waypoint = goal ? detour(f, goal) : undefined
    }
    const t = this.fighters[f.target]
    if (!t) return idle
    const range = distance(f, t),
      melee = f.weapon === 'sword' || f.weapon === 'fists',
      reach = f.weapon === 'fists' ? 1.36 : melee ? 2.25 : f.weapon === 'bow' ? 24 : 17
    const clear = range < reach + 2 && !this.obstruction(f, t, 0.08)
    const yaw = heading(f, t)
    let drive = range > reach * 0.82 || !clear ? 1 : !melee && range < 8 ? -0.7 : 0
    let move = yaw + (drive < 0 ? Math.PI : 0)
    if (!drive && !melee) {
      drive = f.windup ? 0 : 0.19
      move += Math.sin(this.time * 1.2 + f.id) > 0 ? Math.PI / 2 : -Math.PI / 2
    }
    let attack = clear && range < reach
    let sprint =
      (f.alliance !== null || f.temperament === 'aggressive' || f.intent === 'retaliate') && range > reach + 2
    let facing = yaw,
      block = false
    if (trained(f) && f.intent !== 'hide') {
      sprint = drive > 0 && (!clear || range > reach)
      if (f.stalk && range >= 10) {
        const remaining = distance(f, f.stalk.spot)
        move = heading(f, f.stalk.spot)
        drive = f.stalk.watching || remaining < 1 ? 0 : 1
        sprint = remaining > f.stalk.slowRange
        attack = false
      }
      if (melee && clear && range < 2.65) attack = true
      // Guard a committed strike, then resume attacking as soon as it lands.
      if (range < 2.8 && (t.weapon === 'sword' || t.weapon === 'fists') && t.windup > 0 && f.stamina >= 16) {
        block = true
        attack = false
      }
    } else if (f.intent === 'hide') {
      const arrived = f.cover && distance(f, f.cover) < 1.1
      const pressed = range < 2.7
      move = f.cover && !arrived ? heading(f, f.cover) : yaw + Math.PI
      drive = arrived && !pressed ? 0 : 1
      facing = drive ? move : yaw
      sprint = range < 14
      attack = false
      if (pressed && f.hp < 40) {
        facing = yaw
        attack = clear && range < reach
      }
    } else if (f.intent === 'hesitate') {
      drive = range < 6 ? -0.55 : range > 14 ? 0.42 : 0
      move = drive < 0 ? yaw + Math.PI : yaw
      attack = attack && (range < 2 || f.provokedUntil > this.time)
      block = !attack && range < 5
    }
    if (drive) {
      if (f.waypoint && distance(f, f.waypoint) > 1 && !attack) move = heading(f, f.waypoint)
      move = this.steer(f, move)
    }
    return {
      ...idle,
      yaw: facing,
      sprint,
      block,
      x: Math.sin(move) * Math.abs(drive),
      z: -Math.cos(move) * Math.abs(drive),
      attack,
    }
  }
  private move(f: Fighter, cmd: Input) {
    for (const key of ['swing', 'flash', 'cooldown'] as const) f[key] = Math.max(0, f[key] - step)
    if (!f.windup) f.yaw += clamp(angleDiff(cmd.yaw, f.yaw), -step * 14, step * 14)
    const len = Math.hypot(cmd.x, cmd.z)
    f.block = cmd.block && !f.windup && !f.swing && f.stamina > 0
    if (f.stamina <= 0) f.exhausted = true
    if (f.stamina >= 20) f.exhausted = false
    const sprint = cmd.sprint && !f.block && !f.exhausted && len > 0
    f.stamina = clamp(f.stamina + step * (sprint ? -18 : f.block ? 0 : 15), 0, 100)
    const speed = (f.id ? (sprint ? 6.8 : 3.35) : sprint ? 8.3 : 5.1) * (f.block || f.windup ? 0.48 : 1)
    f.speed = len * speed
    f.stride += step * f.speed * 2.55
    const oldX = f.x,
      oldZ = f.z
    f.x += step * speed * cmd.x
    f.z += step * speed * cmd.z
    for (const o of [...this.obstaclesNear(f.x, f.z), ...this.fighters]) {
      if (o === f || ('hp' in o && !o.hp)) continue
      const radius = ('r' in o ? o.r : 0.39) + 0.39
      if (Math.abs(f.x - o.x) > radius || Math.abs(f.z - o.z) > radius) continue
      const d = distance(o, f)
      if (d < radius) {
        f.x = o.x + (d ? (f.x - o.x) / d : 1) * radius
        f.z = o.z + (d ? (f.z - o.z) / d : 0) * radius
      }
    }
    f.x = clamp(f.x, -limit, limit)
    f.z = clamp(f.z, -limit, limit)
    f.velocityX = (f.x - oldX) / step
    f.velocityZ = (f.z - oldZ) / step
    this.equipOnContact(f)
    if (cmd.attack && !f.cooldown && !f.block) {
      const melee = f.weapon === 'sword' || f.weapon === 'fists'
      if (!f.id) f.yaw = cmd.yaw
      f.windup = f.weapon === 'fists' ? 0.09 : melee ? (f.id ? 0.32 : 0.13) : 0.47
      f.cooldown =
        f.weapon === 'fists' ? 0.42 : melee ? (f.id ? 1.55 : 0.59) : f.weapon === 'bow' ? 2.6 : 1.85
      if (trained(f) && f.weapon !== 'fists') {
        f.windup *= 0.7
        f.cooldown *= 0.88 - f.aggression * 0.3
      }
    }
  }
  hit(f: Fighter, source: Point, damage: number, attacker?: number) {
    if (!f.hp) return
    if (f.block && Math.abs(angleDiff(heading(f, source), f.yaw)) < 1.35) {
      damage = Math.ceil(damage * 0.15)
      f.stamina = Math.max(0, f.stamina - 16)
    }
    if (f.id && attacker !== undefined) {
      f.attacker = attacker
      f.provokedUntil = this.time + 3 + this.random() * 4
      if (f.intent !== 'escape' && f.temperament !== 'aggressive') f.reconsider = f.think = 0
    }
    f.hp = Math.max(0, f.hp - damage)
    if (!f.hp) {
      this.eliminations++
      if (f.weapon !== 'fists') {
        this.pickups.push({ x: f.x, z: f.z, weapon: f.weapon, taken: false })
        f.weapon = 'fists'
      }
    }
    f.flash = 0.18
  }
  private attack(f: Fighter) {
    if (f.windup <= 0 || (f.windup = Math.max(0, f.windup - step)) > 0) return
    f.swing = 0.32
    const punch = f.weapon === 'fists'
    if (punch || f.weapon === 'sword') {
      for (const t of this.alive) {
        if (
          f !== t &&
          distance(f, t) < (punch ? 1.55 : 2.65) &&
          Math.abs(angleDiff(heading(f, t), f.yaw)) < (punch ? 0.85 : 1.24) &&
          !this.obstruction(f, t)
        ) {
          this.hit(t, f, punch ? 9 : f.id ? 12 : 25, f.id)
          if (punch) break
        }
      }
      return
    }
    // Aim along camera yaw. Assist with elevation for a visible target close to the reticle.
    const offset = (t: Fighter) => Math.abs(angleDiff(heading(f, t), f.yaw))
    const t = f.id
      ? this.fighters[f.target]
      : this.alive
          .filter((t) => t !== f && distance(f, t) < 55 && offset(t) < 0.145 && !blocked(f, t))
          .sort((a, b) => offset(a) - offset(b))[0]
    if (f.id && !t?.hp) return
    const arrow = f.weapon === 'bow',
      speed = arrow ? 24 : 18
    let aim: Point | undefined = t
    if (t && trained(f)) {
      // Lead moving targets without steering the projectile after release.
      const lead = Math.min(distance(f, t) / speed, 0.9)
      const predicted = { x: t.x + t.velocityX * lead, z: t.z + t.velocityZ * lead }
      if (!blocked(f, predicted, 0.08)) aim = predicted
    }
    const travel = aim ? Math.max(step, distance(f, aim) / speed) : 0.4
    const yaw = aim ? heading(f, aim) : f.yaw
    const y = footing(f.x, f.z) + 1.32
    const vy = aim ? (footing(aim.x, aim.z) + 1 - y) / travel + 4.9 * travel : 1.7
    this.shots.push({
      owner: f.id,
      x: f.x,
      z: f.z,
      y,
      arrow,
      life: 3,
      vx: Math.sin(yaw) * speed,
      vz: -Math.cos(yaw) * speed,
      vy,
    })
  }
  private fly(s: Shot) {
    s.x += s.vx * step
    s.z += s.vz * step
    s.y += s.vy * step
    s.vy -= 9.8 * step
    if ((s.life -= step) <= 0 || s.y < height(s.x, s.z)) return false
    for (const o of this.obstaclesNear(s.x, s.z)) {
      if (Math.abs(o.x - s.x) < o.r && distance(o, s) < o.r && s.y < height(o.x, o.z) + o.h) return false
    }
    for (const f of this.fighters) {
      if (
        f.hp &&
        f.id !== s.owner &&
        distance(s, f) < 0.52 &&
        s.y < footing(f.x, f.z) + 2 &&
        s.y >= footing(f.x, f.z)
      ) {
        this.hit(f, { x: s.x - s.vx, z: s.z - s.vz }, s.arrow ? 11 : 8, s.owner)
        return false
      }
    }
    return true
  }
  private hazards() {
    if (this.player.z < woodsEdge + 10) {
      for (const a of this.squirrels) {
        if (Math.abs(a.x - this.player.x) > 14 || Math.abs(a.z - this.player.z) > 14) {
          a.target = -1
          continue
        }
        const range = distance(squirrelPosition(a, this.time), this.player)
        if (range > 10) a.target = -1
        if (range < 6 && a.target === -1) {
          a.target = 0
          if (this.time >= this.nextChatter) {
            this.chatter++
            this.nextChatter = this.time + 4
          }
        }
      }
    }
    this.warning = false
    for (const snake of this.snakes) {
      snake.cooldown = Math.max(0, snake.cooldown - step)
      if (snake.target >= 0) {
        const f = this.fighters[snake.target]
        snake.yaw = heading(snake, f)
        if (!f.id) this.warning = true
        if (snake.cooldown <= 2.2) {
          if (f.hp && distance(f, snake) < 2.35) this.hit(f, snake, 15)
          snake.target = -1
        }
      } else if (!snake.cooldown) {
        for (const f of this.fighters) {
          if (f.hp && Math.abs(f.x - snake.x) < 2 && distance(f, snake) < 1.9) {
            snake.target = f.id
            snake.yaw = heading(snake, f)
            snake.cooldown = 2.65
            break
          }
        }
      }
    }
  }
  tick(cmd: Input) {
    if (this.result) return
    if (this.countdown > 0) {
      this.countdown--
      return
    }
    this.time += step
    if (this.time >= this.nextRally) {
      updateAlliances(this.alive, this.time, this.random)
      this.nextRally = this.time + 0.5
    }
    for (const f of this.fighters) {
      if (!f.hp) {
        f.dead += step
        continue
      }
      this.move(f, f.id ? this.ai(f) : cmd)
    }
    for (const f of this.fighters) if (f.hp) this.attack(f)
    this.hazards()
    this.shots = this.shots.filter((s) => this.fly(s))
    if (!this.player.hp) this.result = 'defeat'
    else if (this.alive.length === 1) this.result = 'victory'
  }
}
