import { blocked, cornucopia, distance, intersects, starts, type Point } from './world.ts'

export type Cargo = Point & {
  kind: 'crate' | 'case' | 'stack'
  yaw: number
  scale: number
  r: number
  h: number
}

const kinds = ['case', 'crate', 'stack'] as const
const heights = { case: 0.65, crate: 1.1, stack: 1.62 }

export function arrangeCargo(random: () => number, pickups: Point[]) {
  const cargo: Cargo[] = []
  // Fill the narrowing sides from the back, keeping a clear central aisle.
  for (const [depth, columns] of [
    [5.2, 2],
    [3.1, 2],
    [1, 3],
  ]) {
    for (let column = 0; column < columns; column++) {
      for (const side of [-1, 1]) {
        if (cargo.length >= 2 && random() < 0.22) continue
        const scale = 0.8 + random() * 0.32
        const site = {
          x: cornucopia.x + side * (2.65 + column * 2.05 + (random() - 0.5) * 0.36),
          z: cornucopia.z - depth + (random() - 0.5) * 0.4,
          r: 0.79 * scale,
        }
        if (blocked(site, site, site.r) || cargo.some((p) => distance(p, site) < p.r + site.r)) continue
        if (pickups.some((p, i) => distance(p, site) < site.r + 1.2 || intersects(site, starts[i], p, 0.55)))
          continue
        let kind = kinds[Math.floor(random() * kinds.length)]
        // Guarantee both wooden and metal containers even in a sparse layout.
        if (cargo.length === 1) kind = cargo[0].kind === 'case' ? 'crate' : 'case'
        cargo.push({ ...site, kind, h: heights[kind] * scale, scale, yaw: (random() - 0.5) * 0.95 })
      }
    }
  }
  return cargo
}
