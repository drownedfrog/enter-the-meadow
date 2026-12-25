import * as T from 'three'
import { Parts } from './geometry.ts'
import { weaponRack } from './characters.ts'
import {
  districtColors,
  district,
  cornucopia,
  starts,
  pedestalRadius,
  pedestalTop,
  footing,
  riverLevel,
  riverZ,
  streamZ,
  waterLevel,
} from './world.ts'
import type { Match } from './match.ts'

const gold = 0xeab451,
  black = 0x182f39,
  silver = 0xbdcfd6
// Swept half-ellipses form a ribbed, open shell. The mouth faces the starting arc.
function horn(parent: T.Group) {
  const metal = new Parts(),
    trim = new Parts()
  type Ring = [number, number, number, number, number]
  function point([x, y, z, w, h]: Ring, a: number) {
    return [x + w * Math.cos(a), y + h * Math.sin(a), z]
  }
  function span(parts: Parts, a: Ring, b: Ring, color: number) {
    for (let i = 0; i < 36; i++) {
      const t = (i * Math.PI) / 36,
        u = ((i + 1) * Math.PI) / 36
      const c = new T.Color(color).multiplyScalar(i % 2 ? 0.86 : 1)
      parts.triangle(c, point(a, t), point(a, u), point(b, u))
      parts.triangle(c, point(a, t), point(b, u), point(b, t))
    }
  }
  const rings: Ring[] = [
    [0, 0, 0, 9, 9],
    [0, 0, -2, 8.1, 8],
    [0, 0, -5, 6.4, 6.7],
    [0, 0, -8, 5, 5.2],
    [1, 0, -11, 4.1, 4.4],
    [4, 0.5, -14, 3.4, 3.7],
    [8, 2, -16, 2.9, 3.3],
    [12, 4, -17, 2.3, 3],
    [15, 7, -17.5, 1.5, 2.8],
    [16, 11, -18, 0.8, 2],
    [15.5, 15, -18.5, 0.02, 0.04],
  ]
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1],
      b = rings[i]
    span(metal, a, b, 0xb9c9d1)
    const [x, y, z, w, h] = a
    span(trim, [x, y, z, w - 0.08, h - 0.08], [x, y, z - 0.17, w - 0.1, h - 0.1], gold)
    if (i >= 4)
      span(metal, [a[0], a[1], a[2], a[3], -a[4] * 0.5], [b[0], b[1], b[2], b[3], -b[4] * 0.5], silver)
  }
  // Recessed back wall and stepped archivolts.
  span(trim, rings[3], [0, 0, -8.2, 0.01, 0.01], black)
  const bands: Ring[] = [
    [0, 0, 0, 9, 9],
    [0, 0, 0.42, 9.17, 9.17],
    [0, 0, 0.42, 9.4, 9.4],
    [0, 0, 0.15, 9.55, 9.55],
    [0, 0, 0.15, 9.81, 9.81],
    [0, 0, -0.12, 10, 10],
    [0, 0, -0.12, 10.46, 10.46],
    [0, 0, -1.4, 10.46, 10.46],
    [0, 0, -2, 8.1, 8],
  ]
  for (let i = 1; i < bands.length; i++) {
    const accent = i === 2 || i === 5
    span(accent ? trim : metal, bands[i - 1], bands[i], accent ? gold : i === 3 ? black : silver)
  }
  for (let i = -7; i <= 7; i++) {
    const angle = i * 0.12,
      length = 5.4 - Math.abs(i) * 0.44
    const r = 9.7 + length / 2
    metal.box(silver, Math.sin(angle) * r, Math.cos(angle) * r, -0.83, 0.96, length, 0.78, 0, 0, -angle)
    trim.box(gold, Math.sin(angle) * r, Math.cos(angle) * r, -0.398, 0.19, length - 0.16, 0.13, 0, 0, -angle)
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const h = 6.6 - j * 1.3,
        x = side * (9.9 + j * 0.68)
      metal.box(silver, x, h / 2, -0.49, 0.74, h, 1.72)
      trim.box(black, x, h / 2, 0.4, 0.44, h - 0.36, 0.07)
      trim.box(gold, x, h / 2, 0.45, 0.095, h - 0.66, 0.06)
    }
  }
  trim.box(gold, 0, 10, 0.6, 2.15, 2.15, 0.4, 0, 0, Math.PI / 4)
  trim.box(black, 0, 10, 0.84, 1.75, 1.75, 0.16, 0, 0, Math.PI / 4)
  trim.box(gold, 0, 10, 0.94, 0.89, 0.89, 0.15, 0, 0, Math.PI / 4)
  // A stylized reflected horizon gives the fluted steel a moving polish.
  metal.mesh(
    parent,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      vertexShader: `varying vec3 tint,n,v;
      void main(){vec4 p=modelMatrix*vec4(position,1.); v=p.xyz-cameraPosition;
      n=mat3(modelMatrix)*normal;tint=color;gl_Position=projectionMatrix*viewMatrix*vec4(p);}`,
      fragmentShader: `varying vec3 tint,n,v;
      void main(){vec3 r=reflect(normalize(v),normalize(n));
      float h=r.y+.25*r.x;
      float shine=.24+.65*smoothstep(-.04,.35,h)+.45*exp(-abs(h+.23)*7.)+.85*pow(abs(sin(6.*h+r.x)),14.);
      gl_FragColor=vec4(tint*shine,1.);
      #include <colorspace_fragment>
      }`,
    }),
  )
  trim.mesh(parent, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true }))
}

function cargoDisplay(scene: T.Scene) {
  const group = new T.Group()
  scene.add(group)
  const crate = new Parts()
  crate.box(0x623b24, 0, 0.55, 0, 1.04, 1.08, 0.96)
  for (let i = -2; i <= 2; i++) {
    const wood = i % 2 ? 0xad6634 : 0xc98245
    crate.box(wood, i * 0.21, 0.55, 0, 0.2, 1.1, 1)
  }
  for (const side of [-1, 1]) {
    crate.box(0xe0a565, side * 0.49, 0.55, 0, 0.12, 1.1, 1.08)
    crate.box(0xe0a565, 0, 0.55 + side * 0.49, 0, 0.86, 0.12, 1.08)
    crate.box(0xe8b479, 0, 0.55, side * 0.52, 1.12, 0.12, 0.05, 0, 0, Math.PI / 4)
    for (const y of [0.12, 0.98]) crate.box(black, side * 0.52, y, 0, 0.09, 0.09, 1.1)
  }
  function equipmentCase(color: number) {
    const p = new Parts()
    p.box(color, 0, 0.325, 0, 1.32, 0.64, 0.75)
    p.box(black, 0, 0.445, 0, 1.35, 0.055, 0.78)
    for (const s of [-1, 1]) {
      p.box(black, s * 0.5, 0.325, 0, 0.1, 0.65, 0.79)
      p.box(silver, s * 0.5, 0.42, 0.4, 0.105, 0.19, 0.04)
      p.box(gold, s * 0.15, 0.32, 0.41, 0.05, 0.12, 0.09)
    }
    p.box(black, 0, 0.29, 0.46, 0.32, 0.06, 0.05)
    return p
  }
  const models = { crate: new T.Group(), case: new T.Group(), stack: new T.Group() }
  crate.mesh(models.crate)
  equipmentCase(0x26716c).mesh(models.case)
  models.stack.add(models.crate.clone())
  const lid = equipmentCase(0xb94c27).mesh(models.stack)
  lid.scale.setScalar(0.8)
  lid.position.y = 1.1
  lid.rotation.y = -0.13
  let shown: Match['cargo'] | undefined
  return (cargo: Match['cargo']) => {
    if (cargo === shown) return
    shown = cargo
    group.clear()
    for (const item of cargo) {
      const model = models[item.kind].clone()
      model.scale.setScalar(item.scale)
      model.rotation.y = item.yaw
      model.position.set(item.x, 0.026, item.z)
      group.add(model)
    }
  }
}

export function arena(scene: T.Scene) {
  const showCargo = cargoDisplay(scene)
  const base = new Parts()
  for (const [i, p] of starts.entries()) {
    const top = pedestalTop(p)
    base.cone(black, p.x, top - 0.72, p.z, 1.76, 1.45, 1.36, 1, 0, 0, 0, 20)
    base.cone(gold, p.x, top - 0.17, p.z, 1.55, 1.55, 0.09, 1, 0, 0, 0, 20)
    base.cone(silver, p.x, top - 0.07, p.z, pedestalRadius, pedestalRadius, 0.14, 1, 0, 0, 0, 20)
    base.cone(districtColors[district(i) - 1], p.x, top, p.z, 1.36, 1.36, 0.012, 1, 0, 0, 0, 20)
    base.cone(gold, p.x, top + 0.01, p.z, 0.82, 0.82, 0.012, 1, 0, 0, 0, 20)
    base.cone(black, p.x, top + 0.02, p.z, 0.77, 0.77, 0.012, 1, 0, 0, 0, 20)
  }
  const monument = new T.Group()
  scene.add(monument)
  monument.position.set(cornucopia.x, 0, cornucopia.z)
  horn(monument)
  base.cone(black, 0, -0.045, cornucopia.z, 15, 15, 0.12, 1, 0, 0, 0, 64)
  const brass = new T.MeshStandardMaterial({ color: gold })
  for (const r of [14.85, 12.4, 9.85, 5.5, 3.55]) {
    const inlay = new T.Mesh(new T.RingGeometry(r - 0.08, r, 64), brass)
    inlay.rotation.x = -Math.PI / 2
    inlay.position.y = 0.025
    monument.add(inlay)
  }
  base.mesh(scene)
  const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, emissive: 0x342611 })
  function makeDisplay() {
    const group = new T.Group()
    scene.add(group)
    const ring = new T.Mesh(
      new T.RingGeometry(0.69, 0.74, 24),
      new T.MeshBasicMaterial({ color: 0xffde79, side: T.DoubleSide }),
    )
    ring.rotation.x = -Math.PI / 2
    group.add(ring)
    const model = new T.Group()
    group.add(model)
    return { group, model, show: weaponRack(model, material) }
  }
  const displays = starts.map(makeDisplay)
  return (match: Match, time: number) => {
    showCargo(match.cargo)
    // Reuse the displays of collected weapons for new drops anywhere in the arena.
    let visible = 0
    match.pickups.forEach((item, i) => {
      if (item.taken) return
      if (visible === displays.length) displays.push(makeDisplay())
      const { group, model, show } = displays[visible++]
      group.visible = true
      const { x, z } = item
      let y = footing(x, z)
      if (Math.abs(z - riverZ(x)) < 10.5) y = Math.max(y, riverLevel)
      if (Math.abs(z - streamZ(x)) < 7) y = Math.max(y, waterLevel)
      group.position.set(x, y + 0.05, z)
      show(item.weapon)
      model.scale.setScalar(item.weapon === 'slingshot' ? 1.65 : 1)
      model.rotation.set(
        item.weapon === 'bow' ? 0 : -0.28,
        0.3 * Math.sin(time + i),
        item.weapon === 'bow' ? 1.35 : -0.83,
      )
      model.position.y = 0.38 + 0.055 * Math.sin(time * 2 + i)
    })
    for (let i = visible; i < displays.length; i++) displays[i].group.visible = false
  }
}
