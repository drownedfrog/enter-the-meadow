export type Point = { x: number; z: number }
export const limit = 250
export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
const terrain = (x: number, z: number) =>
  1.15 * Math.sin(x * 0.115 + z * 0.05) * Math.sin(z * 0.119) +
  0.6 * Math.cos(x * 0.17 - z * 0.066) +
  2.1 * Math.exp(-((z - 31) ** 2 + x * x) / 125) +
  5 * clamp((Math.max(Math.abs(x), Math.abs(z)) - (limit - 9)) / 12, 0, 2) ** 2
export const pathX = (z: number) => 5 * Math.sin((z - 23) * 0.139) + 1
export const trailEnd = 75
export const cornucopia = { x: 0, z: -22 }

// North is -Z. Carve a continuous shallow stream into the forest floor.
export const streamCenter = -160
export const riverCenter = 160
export const streamZ = (x: number) => streamCenter + 17.5 * Math.sin(x * 0.046) + 6.5 * Math.sin(x * 0.104)
export const riverZ = (x: number) => riverCenter + 13.5 * Math.sin(x * 0.042) + 6 * Math.cos(x * 0.106)
export const waterLevel = -2.1
export const riverLevel = -16
export const wet = (x: number, z: number) => Math.abs(z - streamZ(x)) < 7 || Math.abs(z - riverZ(x)) < 10
export const woodsEdge = -84
export const valleyEdge = 74
export function region(x: number, z: number) {
  if (z < woodsEdge) return 'North woods'
  if (z > valleyEdge) return 'South valleys'
  return x < -68 ? 'West rockfields' : 'Open meadow'
}
export const forest = (z: number) => clamp((-z - 70) / 40, 0, 1)
export const west = (x: number, z: number) => clamp((-x - 60) / 55, 0, 1) * (1 - forest(z))
export const south = (z: number) => clamp((z - 52) / 56, 0, 1)
function swell(x: number, z: number) {
  const ix = Math.floor(x / 44),
    iz = Math.floor(z / 44)
  // Seeded centers keep minor hills irregular but stable across tile boundaries.
  let value = 0
  for (let a = ix - 1; a <= ix + 1; a++)
    for (let b = iz - 1; b <= iz + 1; b++) {
      const bits = Math.imul(Math.imul(a, 73471) ^ Math.imul(b, 43853) ^ 7919, 0x9e3779b1) >>> 0
      const dx = x - a * 44 - (bits & 255) * 0.17,
        dz = z - b * 44 - ((bits >>> 8) & 255) * 0.17
      const k = Math.max(0, 1 - (dx * dx + dz * dz) / (24 + ((bits >>> 16) & 15)) ** 2)
      value += k * k * (2 + (bits >>> 24) / 45)
    }
  return value
}
export function height(x: number, z: number) {
  const d = Math.hypot(x, z - cornucopia.z)
  const valleys = Math.cos(x * 0.044 + 1.23 * Math.sin(z * 0.031) + 0.55 * Math.sin(z * 0.068))
  const ridge = 14 * valleys + 5 * Math.cos(z * 0.047 - 0.025 * x) + 3 * Math.sin(x * 0.079 + z * 0.04) - 6
  const base = terrain(x, z) + south(z) * ridge + swell(x, z) * clamp((d - 58) / 30, 0, 1)
  const river = Math.abs(z - riverZ(x))
  if (river < 52) {
    const coast = riverLevel - 0.78 + clamp((river - 8) / 5, 0, 1) * 2.1
    return coast + (base - coast) * clamp((river - 13) / 39, 0, 1)
  }
  const bank = Math.abs(z - streamZ(x))
  const channel = waterLevel - 0.55 + 0.13 * Math.cos(x * 0.32)
  const land = channel + (base - channel) * clamp((bank - 5) / 8, 0, 1)
  return land * clamp((d - 16) / 7, 0, 1)
}
// Adjacent platforms are a 10 m chord on a 50 m starting arc.
export const districtColors = [
  0x08766a, 0x2259ae, 0xc85519, 0x8238ad, 0xb42631, 0x3c4a63, 0xc08c18, 0x315627, 0xad4476, 0x3886ac,
  0x65532d, 0xebe0c2,
]
export const district = (id: number) => Math.floor(id / 2) + 1
const lanes = Array.from({ length: districtColors.length * 2 }, (_, i) => (i % 2 ? (i + 1) / 2 : -i / 2))
function arc(lane: number, angle: number, radius: number) {
  return { x: radius * Math.sin(lane * angle), z: cornucopia.z + radius * Math.cos(lane * angle) }
}
export const starts = lanes.map((lane) => arc(lane, 2 * Math.asin(10 / 100), 50))
export const stations = lanes.map((lane) => arc(lane, 2 * Math.asin(10 / 100), 13.65))
export const pedestalRadius = 1.55
export const pedestalTop = (p: Point) => height(p.x, p.z) + 0.72
export function footing(x: number, z: number) {
  const ground = height(x, z)
  for (const start of starts) {
    if (Math.abs(start.x - x) > 2 || Math.abs(start.z - z) > 2) continue
    const weight = clamp((pedestalRadius + 0.35 - distance(start, { x, z })) / 0.45, 0, 1)
    if (weight) return ground + (pedestalTop(start) - ground) * weight
  }
  return ground
}
export type Obstacle = Point & { kind: 'pine' | 'oak' | 'rock' | 'horn'; r: number; h: number }
export const obstacles: Obstacle[] = [
  { kind: 'pine', x: 10, z: 18, r: 0.52, h: 10 },
  { kind: 'rock', x: 7, z: 21, r: 1.45, h: 1.6 },
  { kind: 'rock', x: 8.7, z: 21.5, r: 0.76, h: 1 },
  { kind: 'oak', x: -10, z: 18, r: 0.7, h: 9 },
  { kind: 'rock', x: -7, z: 22, r: 1.2, h: 1.6 },
]
export function intersects(o: Point & { r: number }, a: Point, b: Point, margin: number) {
  const dx = b.x - a.x,
    dz = b.z - a.z

  const t = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return (a.x + dx * t - o.x) ** 2 + (a.z + dz * t - o.z) ** 2 < (o.r + margin) ** 2
}
// Keep a clear approach to the apron from every starting platform.
for (let i = obstacles.length - 1; i >= 0; i--) {
  const o = obstacles[i]
  if (distance(o, cornucopia) < 16 || starts.some((start, j) => intersects(o, start, stations[j], 1.15)))
    obstacles.splice(i, 1)
}
// Leave the mouth open. The side walls narrow toward the back of the horn.
for (const side of [-1, 1]) {
  for (let i = 0; i <= 6; i++) {
    obstacles.push({
      kind: 'horn',
      x: side * (10 - i * 0.74),
      z: cornucopia.z - i * 1.3,
      r: 1.14,
      h: 9 - i * 0.65,
    })
  }
}
for (let x = -4; x <= 4; x += 2) obstacles.push({ kind: 'horn', x, z: cornucopia.z - 8, r: 1.3, h: 5 })

// Small spatial buckets avoid scanning the entire forest for each move or ray.
const cells = new Map<number, Obstacle[]>()
const cell = (n: number) => Math.floor(n / 16)
const key = (i: number, j: number) => i * 128 + j
function index(o: Obstacle) {
  const k = key(cell(o.x), cell(o.z))
  if (!cells.has(k)) cells.set(k, [])
  cells.get(k)!.push(o)
}
export function nearby(x: number, z: number, radius = 6) {
  const result: Obstacle[] = []
  for (let i = cell(x - radius); i <= cell(x + radius); i++)
    for (let j = cell(z - radius); j <= cell(z + radius); j++) {
      const group = cells.get(key(i, j))
      if (group) result.push(...group)
    }
  return result
}
obstacles.forEach(index)
const roll = randomSequence(715)
for (let i = 0; i < 11000; i++) {
  const x = (roll() - 0.5) * 2 * (limit - 3),
    z = (roll() - 0.5) * 2 * (limit - 3)
  const woods = forest(z),
    rocky = west(x, z)
  if (roll() > 0.21 + 0.79 * woods + 0.12 * rocky || wet(x, z)) continue
  if (Math.abs(x - pathX(z)) < 3.5 && Math.abs(z) < trailEnd + 5) continue
  const kind =
    roll() < 0.28 + 0.685 * rocky - 0.25 * woods
      ? 'rock'
      : roll() < 0.76 - woods * (0.22 + 0.23 * Math.sin(x * 0.058) * Math.cos(z * 0.064))
        ? 'pine'
        : 'oak'
  const h = kind === 'rock' ? 1 + roll() * (2 + rocky * 2) : 5 + roll() * 6 + woods * 4
  const r = kind === 'rock' ? h * 0.8 : h * 0.057
  const o = { x, z, kind, h, r } as Obstacle
  // Leave room for the chase camera between the last trees and the boundary.
  const extent = kind === 'rock' ? r : h * 0.33
  if (
    Math.max(Math.abs(x), Math.abs(z)) + extent > limit - 6 ||
    distance(o, cornucopia) < 18 ||
    starts.some((start, j) => distance(o, start) < 6 || intersects(o, start, stations[j], 1.25))
  )
    continue
  if (nearby(x, z, 11).some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + r + 3.4 - woods * 1.3) ** 2))
    continue
  obstacles.push(o)
  index(o)
}
export function blocked(a: Point, b: Point, margin = 0) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 12))
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const hit = nearby(a.x + dx * t, a.z + dz * t, 11 + margin).find((o) => intersects(o, a, b, margin))
    if (hit) return hit
  }
}
