import { cornucopia, blocked, distance, limit, nearby, starts, type Point } from './world.ts'
import type { Fighter } from './match.ts'

export const temperaments = ['fearful', 'reluctant', 'reactive', 'aggressive'] as const
type Temperament = (typeof temperaments)[number]
export type Intent = 'seek' | 'escape' | 'hide' | 'hesitate' | 'retaliate' | 'hunt'
export const trained = (f: Fighter) => f.id !== 0 && f.district === 2
type Stalk = {
  anchor: Point
  spot: Point
  slowRange: number
  pause: number
  until: number
  watching: boolean
}
type Alliance = { target: number; until: number }
export function brain() {
  return {
    temperament: 'reluctant' as Temperament,
    intent: 'seek' as Intent,
    nerve: 0,
    survival: 0,
    attacker: -1,
    provokedUntil: 0,
    reconsider: 0,
    waypoint: undefined as Point | undefined,
    cover: null as Point | null,
    retreat: null as { turn: Point; spot: Point; leaving: boolean; deadline: number } | null,
    openingCheck: 0,
    flank: 1,
    aggression: 0,
    pursuit: 0,
    stalk: null as Stalk | null,
    nextStalk: 0,
    huntAfter: 0,
    huntDeadline: 0,
    nextAlliance: 0,
    alliance: null as Alliance | null,
  }
}
export function personalities(rivals: Fighter[], random: () => number) {
  // Shuffle the roles among fighters, guaranteeing a mix on every restart.
  const ordinary = rivals.filter((f) => !trained(f))
  const roles = ordinary.map((_, i) => temperaments[i] ?? temperaments[Math.floor(random() * 4)])
  for (const f of rivals) {
    if (trained(f)) {
      f.temperament = 'aggressive'
      f.nerve = 1
      f.openingCheck = Infinity
      continue
    }
    f.temperament = roles.splice(Math.floor(random() * roles.length), 1)[0]
    f.nerve = random()
    f.openingCheck = 1.4 + f.nerve * 2
  }
  // Survival is the weight a rival gives self-preservation, from 0 to 1.
  const base = { fearful: 0.75, reluctant: 0.64, reactive: 0.46, aggressive: 0.17 }
  for (const f of ordinary) {
    const floor = base[f.temperament]
    f.survival = floor + random() * (1 - floor)
  }
  const caution = (f: Fighter) => f.survival - f.nerve * 0.5
  ordinary.sort((a, b) => caution(b) - caution(a))
  for (const f of ordinary.slice(0, 2 + Math.floor(random() * 3))) retreat(f, 0)
}

export function hunterTactics(rivals: Fighter[], random: () => number) {
  // Split the pair across opposite approaches and swap sides between matches.
  let flank = random() < 0.5 ? -1 : 1
  for (const f of rivals.filter(trained)) {
    f.flank = flank
    // Keep the same attack tempo and chase style for the whole match.
    f.aggression = random()
    f.pursuit = random()
    f.survival = random()
    f.nextAlliance = 7 + random() * 1.5
    flank = -flank
  }
}

export function leaveApron(f: Fighter, time: number) {
  if (!f.id) return
  if (trained(f)) {
    // Set once at first pickup. Further hits and swaps cannot extend the delay.
    f.huntAfter = time + (f.survival > 0.42 ? 3 + 11 * f.survival : 0)
    f.huntDeadline = time + 12 + 6 * f.survival
    return
  }
  if (time > 45 || distance(f, cornucopia) > 16) return
  const urgency = Math.min(1, f.survival + (100 - f.hp) * 0.005)
  if (urgency < 0.5) return
  // Fan out along the approach lanes, with more cautious rivals travelling farther.
  const start = starts[f.id]
  const bearing = Math.atan2(start.x - cornucopia.x, start.z - cornucopia.z) + (f.nerve - 0.5) * 0.15
  // Scale the run to the space available in this direction from the off-centre horn.
  const dx = Math.sin(bearing),
    dz = Math.cos(bearing)
  const range = (origin: number, direction: number) =>
    (limit - 12 - Math.sign(direction) * origin) / Math.abs(direction)
  const radius = Math.min(range(cornucopia.x, dx), range(cornucopia.z, dz)) * (0.45 + 0.55 * urgency)
  f.cover = {
    x: cornucopia.x + dx * radius,
    z: cornucopia.z + dz * radius,
  }
  f.retreat = null
  f.intent = 'escape'
  f.reconsider = time + radius / 4 + 4
}

export function escapeGoal(f: Fighter, time: number, remaining: number) {
  if (!f.cover || time >= f.reconsider || remaining <= 2 || distance(f, f.cover) < 3) return
  // Once clear of the opening rush, bolder rivals can turn on a pursuer.
  if (time < f.provokedUntil && distance(f, cornucopia) > 90 && f.hp / 100 > f.survival) return
  return f.cover
}

// Approach from the side so the trunk or boulder lies between the hiding
// fighter and the cornucopia. The same clear route works in reverse.
function retreat(f: Fighter, time: number) {
  let best = Infinity
  for (const o of nearby(f.x, f.z, 38)) {
    const d = distance(o, cornucopia)
    if (d < Math.max(45, distance(f, cornucopia) + 8) || o.h < 1.5) continue
    const x = (o.x - cornucopia.x) / d,
      z = (o.z - cornucopia.z) / d
    const spot = { x: o.x + x * (o.r + 1.25), z: o.z + z * (o.r + 1.25) }
    for (const side of [-1, 1]) {
      const offset = side * (o.r + 1.4)
      const turn = { x: spot.x + z * offset, z: spot.z - x * offset }
      const cost = distance(f, turn) + Math.abs(offset)
      if (cost >= best || blocked(f, turn, 0.65) || blocked(turn, spot, 0.65)) continue
      best = cost
      f.retreat = { turn, spot, leaving: false, deadline: time + 12 + 14 * (1 - f.nerve) }
      f.intent = 'hide'
      f.openingCheck = time + cost / 6 + 3 + (1 - f.nerve) * 5
    }
  }
}

export function openingMove(f: Fighter, fighters: Fighter[], time: number, random: () => number) {
  const start = starts[f.id]
  if (time >= f.openingCheck && time < 30 && !f.retreat?.leaving) {
    const close = fighters.filter((p) => p !== f && p.hp && distance(p, f) < 9)
    const threatened = f.provokedUntil > time || close.some((p) => p.weapon !== 'fists')
    if (f.retreat) {
      // Recheck safety at intervals instead of switching directions every frame.
      f.openingCheck = time + 2
      if (!threatened && random() < 0.35 + 0.45 * f.nerve) f.retreat.leaving = true
    } else {
      const caution = f.survival * (1 - f.nerve) * 0.12
      f.openingCheck = time + 1.6
      if (time < 5 && random() < caution + (threatened ? 0.4 : 0) + Math.max(0, close.length - 3) * 0.025)
        retreat(f, time)
    }
  }
  const route = f.retreat
  if (!route) return
  if (time >= route.deadline) route.leaving = true
  if (route.leaving) {
    f.intent = 'seek'
    if (distance(f, start) < 0.6 || time > route.deadline + 10) {
      f.retreat = null
      f.openingCheck = Infinity
      return
    }
    return blocked(f, start, 0.48) ? route.turn : start
  }
  if (distance(f, route.spot) < 0.35) return null
  return blocked(f, route.spot, 0.48) ? route.turn : route.spot
}

function shelter(f: Fighter, threat: Point) {
  let best: Point | null = null,
    score = Infinity
  for (const o of nearby(f.x, f.z, 34)) {
    if (o.kind === 'horn' || o.h < 1.4) continue
    const d = distance(o, threat) || 1
    const side = (o.r + 1.1) / d
    const spot = { x: o.x + (o.x - threat.x) * side, z: o.z + (o.z - threat.z) * side }
    if (Math.max(Math.abs(spot.x), Math.abs(spot.z)) > limit - 1) continue
    const cost = distance(f, spot) - distance(spot, threat) * 0.48 + (blocked(f, spot, 0.42) ? 12 : 0)
    if (cost < score) {
      best = spot
      score = cost
    }
  }
  return best
}

function stalkPlayer(f: Fighter, player: Fighter, time: number, random: () => number) {
  const range = distance(f, player)
  const route = f.stalk
  if (range < 10 || (f.provokedUntil > time && f.attacker === player.id)) {
    f.stalk = null
    f.nextStalk = time + 6
    return
  }
  if (route) {
    if (time >= route.until) {
      f.stalk = null
      f.nextStalk = time + 6 + f.pursuit * 9
      return
    }
    if (distance(route.anchor, player) < 8) {
      if (!route.watching && distance(f, route.spot) < 1.2) {
        route.watching = true
        route.until = time + route.pause
      }
      return
    }
    // Close the gap before trying another flank so moving targets cannot
    // keep the hunter circling without attacking.
    f.stalk = null
    f.nextStalk = time + 3 + f.pursuit * 5
    return
  }
  if (time < f.nextStalk || range < 14 + f.aggression * 7 || range > 75 - f.pursuit * 32) return
  const bearing = Math.atan2(f.x - player.x, f.z - player.z)
  const radius = Math.min(range * 0.65, 12 + random() * 10)
  const angle = bearing + f.flank * (1.2 - f.pursuit + random() * 0.45)
  const flank = {
    x: player.x + Math.sin(angle) * radius,
    z: player.z + Math.cos(angle) * radius,
  }
  const reachable = (p: Point) => Math.max(Math.abs(p.x), Math.abs(p.z)) < limit - 1 && !blocked(f, p, 0.42)
  // Approach the far side of a nearby tree or rock when there is a clear path.
  let cover: Point | undefined
  let best = 8
  for (const o of nearby(flank.x, flank.z, 10)) {
    if (o.kind === 'horn' || o.h < 1.5) continue
    const d = distance(o, player)
    if (d < 10) continue
    const offset = (o.r + 1) / d
    const spot = { x: o.x + (o.x - player.x) * offset, z: o.z + (o.z - player.z) * offset }
    const cost = distance(spot, flank)
    if (cost < best && reachable(spot)) {
      best = cost
      cover = spot
    }
  }
  if (!cover && !reachable(flank)) {
    f.nextStalk = time + 2
    return
  }
  const spot = cover ?? flank
  f.stalk = {
    anchor: { x: player.x, z: player.z },
    spot,
    slowRange: 3 + (1 - f.pursuit) * 12,
    pause: (cover ? 1.4 + random() * 3 : random() * 1.3) * (1 - f.aggression * 0.85),
    until: time + distance(f, spot) / 4 + 5,
    watching: false,
  }
}

export function updateAlliances(alive: Fighter[], time: number, random: () => number) {
  for (const f of alive) {
    const pact = f.alliance
    if (!pact) continue
    if (
      time >= pact.until ||
      !alive.some((p) => p.id === pact.target) ||
      !alive.some((p) => p !== f && p.alliance === pact)
    ) {
      f.alliance = null
      f.think = f.reconsider = 0
    }
  }
  if (alive.length < 5) return
  for (const hunter of alive) {
    if (!trained(hunter) || hunter.weapon === 'fists' || time < hunter.nextAlliance) continue
    // Give each hunter one chance to draw a coalition during the opening.
    hunter.nextAlliance = Infinity
    if (random() > 0.52) continue
    // Nearby armed rivals from distinct districts can interrupt their escape
    // for a short joint attack. No changes to damage, health or weapon rules.
    const candidates = alive.filter(
      (p) =>
        p.id &&
        !trained(p) &&
        !p.alliance &&
        p.weapon !== 'fists' &&
        p.hp > 35 &&
        distance(p, hunter) < 23 &&
        !blocked(p, hunter, 0.1),
    )
    candidates.sort((a, b) => distance(a, hunter) - distance(b, hunter))
    const members: Fighter[] = []
    const size = 2 + Math.floor(random() * 2)
    for (const p of candidates) {
      if (members.some((other) => other.district === p.district)) continue
      if (random() < p.survival * (1 - p.nerve) * 0.6) continue
      members.push(p)
      if (members.length === size) break
    }
    if (members.length < 2) continue
    const alliance = { target: hunter.id, until: time + 10 + random() * 8 }
    for (const p of members) {
      p.alliance = alliance
      p.cover = null
      p.intent = 'hunt'
      p.think = p.reconsider = p.windup = 0
    }
    hunter.think = 0
  }
}

function hunterDecision(f: Fighter, alive: Fighter[], time: number, random: () => number) {
  f.think = 0.12 + random() * 0.08
  const player = alive.find((p) => p.id === 0)
  if (!player) {
    f.target = -1
    return
  }
  const provoked = f.provokedUntil > time
  const defend = provoked && f.attacker === player.id
  if (time < f.huntDeadline && alive.length > 2 && !defend && distance(f, player) > 6) {
    const attackers = alive.filter((p) => p.alliance?.target === f.id && distance(p, f) < 28)
    const delay = time < f.huntAfter
    const enemies = attackers.length
      ? attackers
      : alive.filter(
          (p) =>
            p.id &&
            !trained(p) &&
            distance(p, f) < 20 &&
            ((delay && p.weapon !== 'fists') || (provoked && p.id === f.attacker)),
        )
    const threat = enemies.sort((a, b) => distance(a, f) - distance(b, f))[0]
    const danger = (100 - f.hp) / 100 + Math.max(0, attackers.length - 1) * 0.22
    const withdraw = !threat || danger + f.survival > 1.35
    if (threat || delay) {
      f.stalk = null
      f.target = (threat ?? player).id
      if (withdraw) {
        if (f.intent !== 'hide' || time >= f.reconsider) {
          f.cover = shelter(f, threat ?? player)
          f.reconsider = time + 3
        }
        f.intent = 'hide'
      } else f.intent = 'retaliate'
      return
    }
  }
  f.cover = null
  f.huntAfter = 0
  f.target = player.id
  f.intent = 'hunt'
  stalkPlayer(f, player, time, random)
}

export function decide(f: Fighter, alive: Fighter[], time: number, random: () => number) {
  if (trained(f)) {
    hunterDecision(f, alive, time, random)
    return
  }
  if (f.alliance && time < f.alliance.until && alive.some((p) => p.id === f.alliance?.target)) {
    f.target = f.alliance.target
    f.intent = 'hunt'
    f.think = 0.25
    return
  }
  const threat = alive.find((p) => p.id === f.attacker && f.provokedUntil > time)
  const angry = f.temperament === 'reactive' && threat
  const score = (p: Fighter) => {
    const d = distance(f, p)
    const vulnerable = f.temperament === 'aggressive' ? (100 - p.hp) * 0.105 : 0
    return d + (d < 30 && blocked(f, p) ? 12 : 0) - vulnerable
  }
  const candidates = alive
    .filter((p) => p !== f)
    .map((p) => ({ p, score: score(p) }))
    .sort((a, b) => a.score - b.score)
  const target = angry || candidates[0]?.p
  if (!target) return
  f.target = target.id
  f.think = 0.32 + random() * 0.44
  if (angry) {
    f.intent = 'retaliate'
    f.reconsider = f.provokedUntil
    return
  }
  if (alive.length <= 2 || (alive.length <= 4 && time > 95) || time > 165) {
    f.intent = 'hunt'
    return
  }
  if (time < f.reconsider) return
  const nearbyEnemies = candidates.filter(({ p }) => distance(f, p) < 12).length
  const danger = (100 - f.hp) * 0.006 + Math.min(0.32, Math.max(0, nearbyEnemies - 1) * 0.08)
  const risk = random() + f.nerve * 0.19 - danger * f.survival
  const fear = f.temperament === 'fearful'
  const wary = f.temperament === 'reluctant'
  if ((fear && risk < 0.95) || (wary && risk < 0.25) || (danger > 0.25 && risk < 0.08)) {
    f.cover = shelter(f, target)
    f.intent = 'hide'
    f.reconsider = time + 4 + random() * 7
  } else if ((wary && risk < 0.9) || (f.temperament === 'reactive' && risk < 0.42)) {
    f.intent = 'hesitate'
    f.reconsider = time + 1.5 + random() * 2.5
  } else {
    f.intent = 'hunt'
    f.reconsider = time + 2 + random() * 3
  }
}

// A short visibility graph guides rivals around the shell and out of its mouth.
const paths = [
  [0, 4],
  [-12, 4],
  [12, 4],
  [-14, -4],
  [14, -4],
  [-10, -12],
  [10, -12],
  [0, -14],
].map(([x, z]) => ({ x, z: z + cornucopia.z }))
const links = paths.map((a) => paths.map((b) => (blocked(a, b, 0.43) ? Infinity : distance(a, b))))
for (let k = 0; k < paths.length; k++)
  for (const row of links)
    for (let j = 0; j < paths.length; j++) row[j] = Math.min(row[j], row[k] + links[k][j])

export function detour(f: Fighter, destination: Point) {
  if (distance(f, cornucopia) > 26) return
  // Route around the shell locally. Distant trees can block every direct
  // line to the player even when the exits themselves are clear.
  const range = distance(cornucopia, destination)
  if (range > 22) {
    destination = {
      x: cornucopia.x + ((destination.x - cornucopia.x) * 22) / range,
      z: cornucopia.z + ((destination.z - cornucopia.z) * 22) / range,
    }
  }
  if (blocked(f, destination, 0.34)?.kind !== 'horn') return
  const exits = paths.map((p) => (blocked(p, destination, 0.34) ? Infinity : distance(p, destination)))
  let waypoint: Point | undefined,
    cost = Infinity
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i],
      d = distance(f, p)
    if (d < 1 || blocked(f, p, 0.34)) continue
    const total = d + Math.min(...links[i].map((leg, j) => leg + exits[j]))
    if (total < cost) {
      waypoint = p
      cost = total
    }
  }
  return waypoint
}
