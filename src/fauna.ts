import {
  starts,
  distance,
  nearby,
  wet,
  cornucopia,
  riverZ,
  limit,
  woodsEdge,
  valleyEdge,
  type Point,
} from './world.ts'

export type Species =
  'squirrel' | 'rabbit' | 'mouse' | 'deer' | 'mockingjay' | 'bird' | 'fish' | 'rattlesnake'
export type Animal = Point & { kind: Species; phase: number; cooldown: number; target: number; yaw: number }

export function populate(random: () => number) {
  const animals: Animal[] = []
  const snakeSites: Point[] = []
  const edge = limit - 9
  const between = (min: number, max: number) => min + random() * (max - min)
  function scatter(kind: Species, count: number) {
    for (let i = 0; i < count; i++) {
      const x = between(-edge, edge)
      let z: number
      if (kind === 'bird') z = between(valleyEdge + 6, edge)
      else if (kind === 'fish') z = riverZ(x)
      else if (kind === 'rattlesnake') {
        z = between(woodsEdge + 16, valleyEdge - 14)
        if (snakeSites.some((p) => distance(p, { x, z }) < 200)) continue
        if (distance({ x, z }, cornucopia) < 32 || starts.some((p) => distance({ x, z }, p) < 9)) continue
      } else z = between(-edge, woodsEdge - 8)
      if (kind !== 'fish' && (wet(x, z) || nearby(x, z).some((o) => distance({ x, z }, o) < o.r + 1.6)))
        continue
      if (kind === 'rattlesnake') snakeSites.push({ x, z })
      animals.push({ x, z, kind, phase: random() * Math.PI * 2, target: -1, cooldown: 0, yaw: 0 })
    }
  }
  scatter('squirrel', 215)
  scatter('mockingjay', 100)
  scatter('deer', 65)
  scatter('rabbit', 165)
  scatter('mouse', 170)
  scatter('bird', 85)
  scatter('fish', 125)
  scatter('rattlesnake', 440)
  return animals
}

export function squirrelPosition(a: Animal, time: number) {
  const t = (time + a.phase * 4) * 0.92
  return { x: a.x + Math.sin(t) * 1.2, z: a.z + Math.cos(t) * 1.2 }
}
