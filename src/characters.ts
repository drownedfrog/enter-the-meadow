import * as T from 'three'
import { Parts } from './geometry.ts'
import { weapons, type Weapon, type Fighter } from './match.ts'
import { footing, clamp, districtColors, district } from './world.ts'

const leather = 0x573126,
  dark = 0x342329,
  gold = 0xffb62e,
  scarf = 0xf59b21
export function character(scene: T.Scene, id: number) {
  const root = new T.Group(),
    body = new T.Group()
  scene.add(root)
  root.add(body)
  const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })
  const tint = districtColors[district(id) - 1]
  const hair = [0x51241a, 0x281c1a, 0xb96622, 0x32202a, 0x4b2517][id % 5]
  const skin = [0xe99b65, 0xb87046, 0xf5b77c, 0x945333, 0xd78a51][id % 5]
  const girl = id % 2 === 0
  const torso = new Parts()
  torso.cone(tint, 0, 1.17, 0, 0.236, 0.322, 0.55, 0.65)
  torso.cone(tint, 0, 0.861, 0, 0.34, 0.238, 0.31, 0.72)
  torso.cone(0x164340, 0, 0.72, 0, 0.343, 0.34, 0.055, 0.73)
  torso.cone(leather, 0, 0.99, 0, 0.277, 0.27, 0.128, 0.77)
  torso.box(gold, 0, 0.99, -0.209, 0.14, 0.096, 0.03)
  torso.box(0x955131, -0.244, 0.942, 0.139, 0.18, 0.18, 0.116, 0, -0.55)
  torso.box(leather, -0.255, 0.99, 0.153, 0.19, 0.09, 0.137, 0, -0.55)
  torso.box(gold, -0.288, 0.972, 0.213, 0.037, 0.04, 0.014, 0, -0.55)
  for (const side of [-1, 1]) {
    torso.box(leather, 0, 1.225, side * 0.186, 0.105, 0.68, 0.044, 0, 0, -0.8)
    torso.box(0xc27a3e, 0, 1.225, side * 0.211, 0.065, 0.65, 0.012, 0, 0, -0.8)
  }
  torso.cone(skin, 0, 1.51, 0, 0.131, 0.13, 0.24)
  torso.cone(id ? dark : scarf, 0, 1.45, 0, 0.314, 0.231, 0.14, 0.83, 0, 0.2, 0.06)
  torso.cone(id ? leather : gold, 0, 1.52, 0, 0.26, 0.215, 0.071, 0.88, 0, 0.4, -0.09)
  torso.mesh(body, material)
  const head = new Parts()
  // One uninterrupted face surface. Hair is confined to the crown, sides and back.
  head.ball(skin, 0, 0.203, -0.03, 0.275, 0.31, 0.27)
  head.ball(hair, 0, 0.355, 0.03, 0.316, 0.261, 0.304, 0.25, 0.08)
  head.ball(hair, 0, 0.24, 0.147, 0.304, 0.29, 0.211, -0.15)
  for (const side of [-1, 1]) {
    head.ball(hair, 0.233 * side, 0.253, 0, 0.084, girl ? 0.245 : 0.148, 0.17, -0.21, 0.15, side * 0.13)
    if (girl) head.ball(hair, side * 0.235, 0.152, 0.12, 0.084, 0.222, 0.127, -0.21, 0.15, -side * 0.15)
  }
  if (!girl)
    for (let j = -1; j <= 1; j++) head.stone(hair, j * 0.13, 0.54, -0.04, 0.14, 0.152, 0.16, 0.54, 0, -0.45)
  const skull = head.mesh(body, material)
  skull.position.y = 1.49
  const pony = new Parts()
  if (girl) {
    pony.cone(id ? dark : gold, 0, 0, 0, 0.112, 0.125, 0.119, 1, 1.22)
    pony.ball(hair, 0, 0.012, 0.14, 0.174, 0.165, 0.174)
    pony.ball(hair, 0.01, -0.144, 0.257, 0.171, 0.272, 0.15, -0.39)
    pony.cone(hair, 0.018, -0.375, 0.334, 0.05, 0.153, 0.283, 0.91, -0.3, 0, 0.09)
    pony.stone(hair, 0.035, -0.464, 0.392, 0.092, 0.145, 0.081, -0.67)
  }
  const tail = pony.mesh(skull, material)
  tail.position.set(0, 0.376, 0.313)
  const ribbon = new Parts()
  if (!id) {
    ribbon.box(scarf, -0.17, -0.149, 0.065, 0.166, 0.46, 0.05, -0.36, 0, -0.53)
    ribbon.box(gold, -0.34, -0.438, 0.167, 0.16, 0.256, 0.046, -0.28, 0.1, -0.62)
    ribbon.box(0xd46b16, -0.088, -0.222, 0.029, 0.14, 0.49, 0.036, -0.2, 0, -0.08)
  }
  const cloth = ribbon.mesh(body, material)
  cloth.position.set(-0.09, 1.48, 0.212)
  const legs: T.Mesh[] = [],
    arms: T.Mesh[] = []
  for (const side of [-1, 1]) {
    const leg = new Parts()
    leg.cone(0x30323a, 0, -0.233, 0, 0.102, 0.134, 0.48)
    leg.cone(leather, 0, -0.578, 0, 0.089, 0.13, 0.38)
    leg.cone(0x844727, 0, -0.42, 0, 0.136, 0.14, 0.108)
    leg.box(dark, 0, -0.758, -0.04, 0.21, 0.151, 0.315)
    leg.box(0x201e24, 0, -0.818, -0.044, 0.226, 0.052, 0.338)
    leg.cone(0xa96334, 0, -0.667, 0, 0.11, 0.113, 0.06)
    const foot = leg.mesh(root, material)
    foot.position.set(0.147 * side, 0.84, 0)
    legs.push(foot)
    const arm = new Parts()
    arm.ball(tint, 0, -0.071, 0, 0.163, 0.19, 0.181)
    arm.cone(skin, 0, -0.261, 0, 0.084, 0.105, 0.254)
    arm.cone(leather, 0, -0.42, -0.034, 0.088, 0.113, 0.227, 1, 0.28)
    arm.cone(0xb9713a, 0, -0.348, -0.014, 0.119, 0.12, 0.049, 1, 0.28)
    arm.cone(gold, 0, -0.516, -0.061, 0.092, 0.099, 0.037, 1, 0.28)
    arm.ball(leather, 0, -0.593, -0.098, 0.106, 0.125, 0.116)
    const joint = arm.mesh(body, material)
    joint.position.set(0.328 * side, 1.366, 0)
    arms.push(joint)
  }
  const held = new T.Group()
  arms[1].add(held)
  held.position.set(0, -0.59, -0.103)
  const gear = weaponRack(held, material)
  const animate = (f: Fighter, time: number) => {
    root.visible = f.dead < 1.1
    if (!root.visible) return
    const walk = clamp(f.speed / 4, 0, 1),
      swing = Math.sin(f.stride) * walk
    const fall = clamp(f.dead * 2.4, 0, 1)
    root.position.set(f.x, footing(f.x, f.z) + 0.016 - fall * 0.08 - Math.max(0, f.dead - 0.6), f.z)
    root.rotation.set(-fall * 1.52, -f.yaw, 0, 'YXZ')
    body.position.y = 0.014 * Math.sin(time * 2.4 + id) + 0.041 * Math.abs(swing)
    body.rotation.x = -0.11 * walk + f.flash * 1.2
    body.rotation.y = f.swing ? -0.48 * Math.sin(f.swing * 9) : f.windup ? 0.23 : 0
    skull.rotation.y = Math.sin(time * 0.78 + id) * 0.121
    tail.rotation.x = -0.09 + 0.08 * Math.sin(time * 2) + 0.27 * swing - 0.35 * walk
    tail.rotation.y = 0.2 + 0.18 * Math.sin(time * 2.3)
    cloth.rotation.x = -0.13 - 0.58 * walk + 0.13 * Math.sin(time * 3)
    cloth.rotation.z = -0.29 + 0.08 * Math.sin(time * 2)
    legs[0].rotation.x = swing * 0.72
    legs[1].rotation.x = -swing * 0.72
    arms[0].rotation.set(-swing * 0.58, 0, -0.155)
    const right = arms[1]
    gear(f.weapon)
    if (f.weapon === 'fists') {
      const jab = f.swing / 0.32
      right.rotation.set(
        f.block ? 1.85 : f.windup ? 0.62 : 0.45 + swing * 0.39 + jab * 1.1,
        0,
        f.block ? -0.38 : 0.14 - jab * 0.4,
      )
      if (f.block || jab) arms[0].rotation.set(f.block ? 1.85 : 0.87, 0, 0.28)
      body.rotation.y = -jab * 0.68
    } else if (f.weapon === 'sword') {
      const arc = f.swing ? f.swing / 0.32 : 0
      right.rotation.set(
        f.block ? 1.24 : f.windup ? 2.21 : arc ? 1.09 + arc : 0.21 + swing * 0.32,
        0,
        f.block ? -0.34 : arc ? arc * 1.75 - 0.92 : 0.24,
      )
      held.rotation.set(
        f.block ? -0.52 : f.windup ? -0.81 : arc ? -3.01 : -2.87,
        0,
        f.block ? 0.59 : arc ? -0.19 : -0.91,
        'XZY',
      )
    } else {
      right.rotation.x = f.windup ? 1.47 : 0.4 + swing * 0.25
      arms[0].rotation.x = f.windup ? 1.12 : arms[0].rotation.x
      held.rotation.x = -right.rotation.x
    }
    material.emissive.setHex(f.hp && f.flash > 0.085 ? 0xffcf88 : 0)
  }
  return { root, animate }
}

function weaponParts(kind: Weapon) {
  const weapon = new Parts()
  if (kind === 'bow') {
    for (const side of [-1, 1]) {
      weapon.box(0x874721, 0, 0.333 * side, 0, 0.066, 0.7, 0.055, 0.35 * side)
      weapon.box(gold, 0, 0.766 * side, 0.212, 0.044, 0.33, 0.055, 0.69 * side)
    }
    weapon.box(0xffedcc, 0, 0, 0.31, 0.012, 1.78, 0.012)
  } else if (kind === 'slingshot') {
    weapon.box(0x8a4b22, 0, 0.064, 0, 0.063, 0.38, 0.06)
    for (const side of [-1, 1]) {
      weapon.box(leather, 0.077 * side, 0.316, 0, 0.048, 0.25, 0.05, 0, 0, -0.69 * side)
      weapon.box(gold, 0.076 * side, 0.409, 0.093, 0.026, 0.034, 0.266, 0, -0.69 * side)
    }
  } else {
    weapon.cone(dark, 0, 0, 0, 0.049, 0.049, 0.43)
    weapon.ball(gold, 0, -0.223, 0, 0.073, 0.081, 0.073)
    weapon.box(gold, 0, 0.209, 0, 0.465, 0.067, 0.086)
    weapon.box(0x885326, 0, 0.178, 0, 0.192, 0.067, 0.106)
    weapon.ball(0x21abb2, 0, 0.217, 0.052, 0.05, 0.053, 0.03)
    weapon.cone(0xd8f1ff, 0, 0.694, 0, 0.125, 0.086, 0.904, 0.42, 0, 0, 0, 4)
    weapon.cone(0xf1fbff, 0, 1.249, 0, 0.086, 0, 0.206, 0.42, 0, 0, 0, 4)
  }

  return weapon
}
export function weaponRack(parent: T.Object3D, material: T.Material) {
  const models = weapons.map((kind) => weaponParts(kind).mesh(parent, material))
  return (selected: Fighter['weapon']) =>
    models.forEach((mesh, i) => (mesh.visible = weapons[i] === selected))
}
