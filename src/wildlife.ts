import * as T from 'three'
import { Parts } from './geometry.ts'
import { height, riverZ, riverLevel } from './world.ts'
import { squirrelPosition, type Animal, type Species } from './fauna.ts'
import type { Match } from './match.ts'

const cream = 0xf8e5c1,
  coal = 0x252737,
  chestnut = 0xa85b29
function model(kind: Species) {
  const body = new Parts(),
    moving = new Parts()
  if (kind === 'deer') {
    body.ball(chestnut, 0, 1, 0, 0.34, 0.39, 0.8)
    body.ball(chestnut, 0, 1.42, -0.5, 0.206, 0.54, 0.23, -0.42)
    body.ball(chestnut, 0, 1.85, -0.8, 0.2, 0.23, 0.38)
    body.ball(coal, 0, 1.79, -1.12, 0.13, 0.095, 0.092)
    body.ball(cream, 0, 1.1, 0.69, 0.17, 0.185, 0.13)
    for (const side of [-1, 1]) {
      body.ball(chestnut, side * 0.18, 2, -0.68, 0.085, 0.22, 0.09, 0, 0, -side * 0.7)
      body.box(0x633820, side * 0.18, 2.23, -0.72, 0.06, 0.65, 0.06, 0.32, 0, -side * 0.38)
      body.box(0x633820, side * 0.225, 2.3, -0.77, 0.048, 0.32, 0.042, -0.65, 0, side * 0.32)
      for (const z of [-0.49, 0.49]) moving.cone(0x754127, side * 0.18, 0.47, z, 0.055, 0.105, 1)
    }
  } else if (kind === 'squirrel') {
    body.ball(chestnut, 0, 0.23, 0, 0.132, 0.176, 0.23)
    body.ball(cream, 0, 0.22, -0.101, 0.11, 0.123, 0.14)
    body.ball(0xb55d26, 0, 0.382, -0.182, 0.14, 0.13, 0.14)
    body.ball(coal, 0, 0.36, -0.31, 0.03, 0.03, 0.035)
    for (const side of [-1, 1]) {
      body.cone(chestnut, side * 0.077, 0.5, -0.15, 0.053, 0.005, 0.14)
      body.ball(coal, side * 0.097, 0.41, -0.265, 0.026, 0.026, 0.024)
      body.ball(chestnut, side * 0.082, 0.085, 0.047, 0.075, 0.068, 0.146)
    }
    moving.ball(0xb15b26, 0, 0.32, 0.254, 0.133, 0.242, 0.12, 0.3)
    moving.ball(0xce7835, 0, 0.564, 0.26, 0.146, 0.23, 0.15, -0.27)
    moving.ball(0xefab61, 0, 0.702, 0.137, 0.114, 0.11, 0.124, -0.55)
  } else if (kind === 'rabbit' || kind === 'mouse') {
    const rabbit = kind === 'rabbit',
      fur = rabbit ? 0xc49b75 : 0x796457
    body.ball(fur, 0, 0.21, 0, 0.21, 0.2, 0.31)
    body.ball(fur, 0, 0.34, -0.23, 0.165, 0.155, 0.18)
    body.stone(coal, 0, 0.31, -0.395, 0.038, 0.03, 0.03)
    body.ball(cream, 0, 0.19, 0.29, 0.09, 0.092, 0.09)
    if (!rabbit) body.box(0x8c675b, 0, 0.095, 0.49, 0.045, 0.045, 0.58)
    for (const side of [-1, 1]) {
      body.ball(fur, side * 0.088, 0.53, -0.19, 0.077, rabbit ? 0.235 : 0.1, 0.065, 0.19, 0, -side * 0.22)
      body.ball(coal, side * 0.13, 0.37, -0.31, 0.02, 0.027, 0.02)
      body.ball(fur, side * 0.14, 0.09, 0.06, 0.103, 0.098, 0.2)
    }
  } else if (kind === 'fish') {
    body.ball(0xf8a43a, 0, 0, 0, 0.144, 0.18, 0.51)
    moving.stone(0xf17024, 0, 0, 0.55, 0.08, 0.23, 0.24)
    body.stone(0xf17024, 0, 0.15, 0, 0.05, 0.125, 0.16)
  } else if (kind === 'rattlesnake') {
    for (let i = 0; i < 26; i++) {
      const a = i * 0.53,
        r = 0.45 - i * 0.01
      body.ball(
        i % 3 === 0 ? 0x4d3022 : 0xc98c3b,
        r * Math.cos(a),
        0.13 + i * 0.009,
        r * Math.sin(a),
        0.142,
        0.12,
        0.142,
      )
    }
    for (let i = 0; i < 4; i++) body.ball(cream, 0.48 + i * 0.06, 0.18 + i * 0.06, 0, 0.055, 0.065, 0.061)
    moving.ball(0xb47c37, 0, 0.23, 0, 0.096, 0.33, 0.107, -0.38)
    moving.stone(0xf9b74a, 0, 0.52, -0.17, 0.197, 0.116, 0.23)
    moving.box(0x5e2416, 0, 0.5, -0.405, 0.025, 0.025, 0.24)
  } else {
    const jay = kind === 'mockingjay'
    body.ball(jay ? coal : cream, 0, 0, 0, 0.15, 0.16, 0.32)
    body.ball(jay ? coal : 0xb88e52, 0, 0.124, -0.225, 0.151, 0.146, 0.145)
    body.stone(0xf8ae30, 0, 0.095, -0.37, 0.072, 0.056, 0.116)
    body.stone(coal, 0, 0.025, 0.33, 0.157, 0.056, 0.253)
    moving.stone(jay ? 0x456ca1 : cream, 0.316, 0, 0, 0.45, 0.059, 0.243)
    moving.stone(jay ? cream : coal, 0.616, 0, 0.045, 0.175, 0.045, 0.128)
  }
  const root = new T.Group()
  body.mesh(root)
  if (moving.positions.length) {
    const part = moving.mesh(root)
    if (kind === 'bird' || kind === 'mockingjay') {
      const left = part.clone()
      left.scale.x = -1
      root.add(left)
    }
  }
  return root
}

function pose(m: T.Group, a: Animal, time: number) {
  const t = time + a.phase * 4,
    part = m.children[1]
  let x = a.x,
    z = a.z,
    y = 0,
    yaw = a.phase
  if (a.kind === 'bird' || a.kind === 'mockingjay') {
    const u = t * 0.49
    x += 5 * Math.sin(u)
    z += 5 * Math.cos(u)
    yaw = u + Math.PI / 2
    y = height(x, z) + (a.kind === 'bird' ? 8 : 4.1) + 0.55 * Math.sin(t * 1.9)
    part.rotation.z = Math.sin(t * 11) * 0.75
    m.children[2].rotation.z = -part.rotation.z
  } else if (a.kind === 'squirrel') {
    const pos = squirrelPosition(a, time)
    x = pos.x
    z = pos.z
    yaw = t * 0.92 + Math.PI / 2
    part.rotation.z = 0.22 * Math.sin(t * 6)
    y = height(x, z) + 0.086 * Math.max(0, Math.sin(t * 10))
  } else if (a.kind === 'fish') {
    x += Math.sin(t * 0.62) * 5
    z = riverZ(x) + Math.cos(t * 0.62) * 3.2
    y = riverLevel - 0.25 + 0.1 * Math.sin(t * 2.7)
    yaw = Math.atan2(Math.cos(t * 0.62), Math.sin(t * 0.62))
    part.rotation.y = 0.3 * Math.sin(t * 9)
  } else if (a.kind === 'rattlesnake') {
    y = height(x, z)
    const strike = Math.max(0, 1 - Math.abs(a.cooldown - 2.2) * 6)
    yaw = a.yaw
    part.position.set(0, a.target >= 0 ? 0.54 : 0.25, -strike * 0.8)
    part.rotation.x = strike * 1.2
    m.rotation.y = -yaw + (a.target >= 0 ? Math.sin(t * 32) * 0.16 : 0)
  } else {
    const u = t * 0.57,
      hop = Math.max(0, Math.sin(t * 7))
    x += Math.sin(u) * 1.15
    z += Math.cos(u) * 1.15
    yaw = u + Math.PI / 2
    y = height(x, z)
    if (a.kind === 'deer') part.rotation.x = Math.sin(t * 4) * 0.072
    if (a.kind === 'rabbit') y += hop * 0.17
    if (a.kind === 'mouse') m.scale.setScalar(0.52)
  }
  if (a.kind !== 'rattlesnake') m.rotation.y = -yaw
  m.position.set(x, y, z)
}

// Pool visible animals by species so travelling and restarting reuse GPU resources.
export function wildlife(scene: T.Scene) {
  const pool = new Map<Species, T.Group[]>()
  return (match: Match) => {
    const used = new Map<Species, number>()
    for (const a of match.animals) {
      const range = a.kind === 'fish' || a.kind === 'bird' ? 85 : 48
      if (Math.abs(a.x - match.player.x) > range || Math.abs(a.z - match.player.z) > range) continue
      if (!pool.has(a.kind)) pool.set(a.kind, [])
      const list = pool.get(a.kind)!,
        index = used.get(a.kind) ?? 0
      if (!list[index]) {
        const animal = list.length ? list[0].clone() : model(a.kind)
        scene.add(animal)
        list.push(animal)
      }
      list[index].visible = true
      pose(list[index], a, match.time)
      used.set(a.kind, index + 1)
    }
    for (const [kind, list] of pool)
      for (let i = used.get(kind) ?? 0; i < list.length; i++) list[i].visible = false
  }
}
