import * as T from 'three'
import {
  height,
  limit,
  riverCenter,
  streamCenter,
  valleyEdge,
  trailEnd,
  nearby,
  forest,
  west,
  south,
  streamZ,
  waterLevel,
  riverZ,
  riverLevel,
  wet,
  cornucopia,
  distance,
  starts,
  pathX,
  randomSequence,
  clamp,
} from './world.ts'
import { Parts } from './geometry.ts'

export function landscape(scene: T.Scene) {
  const roll = randomSequence(871)
  const pick = (a: number[]) => a[Math.floor(roll() * a.length)]
  scene.fog = new T.FogExp2(0xb9dfdf, 0.0078)
  const sky = new T.Mesh(
    new T.SphereGeometry(420, 36, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
      void main(){
        vec3 n=normalize(dir);
        vec3 c=mix(vec3(1.,.92,.66),vec3(.125,.61,.87),smoothstep(-.05,.34,n.y));
        c=mix(c,vec3(.035,.27,.69),smoothstep(.28,.86,n.y));
        float sun=max(0.,dot(n,normalize(vec3(.59,.38,-1.))));
        c+=vec3(1.,.74,.37)*(.45*pow(sun,18.)+.8*pow(sun,330.)+smoothstep(.9988,.999,sun));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  scene.add(sky)
  const skyParts = new Parts(),
    mountains = new Parts()
  for (let i = 0; i < 39; i++) {
    const a = roll() * Math.PI * 2,
      x = Math.sin(a) * 235,
      z = Math.cos(a) * 235,
      y = 30 + roll() * 57
    for (let j = -3; j <= 3; j++) {
      skyParts.ball(
        j === 0 ? 0xfffef4 : 0xfff6e2,
        x + j * 6,
        y + (3 - Math.abs(j)) * 2,
        z,
        9,
        2 + roll() * 5,
        6,
      )
    }
  }
  skyParts.mesh(scene, new T.MeshBasicMaterial({ vertexColors: true, fog: false }), false)
  for (let i = 0; i < 64; i++) {
    const a = i * 0.098,
      r = 200 + roll() * 35,
      x = r * Math.sin(a),
      z = r * Math.cos(a)
    const h = 32 + roll() * 56,
      w = 17 + roll() * 26
    const cap = h * (0.16 + roll() * 0.2),
      rot = roll(),
      c = pick([0x57718a, 0x587e94, 0x465f77])
    mountains.cone(c, x, h / 2 - 3, z, w, 0, h, 1, 0, rot, 0, 6)
    if (h > 35)
      mountains.cone(0xfff9ed, x, h - cap / 2 - 2.85, z, (w * cap) / h + 0.1, 0, cap, 1, 0, rot, 0, 6)
  }

  const horizon = mountains.mesh(scene, undefined, false)
  const tiles = new Map<number, T.Group>()
  const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })
  const blades = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const water = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 60,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  })
  const size = 64
  // Include one landscape tile beyond the playable edge for the chase camera.
  const extent = Math.ceil(limit / size) + 1
  let active = -1
  function tile(left: number, back: number) {
    const group = new T.Group()
    const roll = randomSequence((left + 600) * 7351 + back + 600)
    const pick = (a: number[]) => a[Math.floor(roll() * a.length)]
    const trees = new Parts(),
      river = new Parts()
    const wooded = forest(back + 32),
      stone = west(left + 32, back + 32)
    const land = new Parts()
    const point = (x: number, z: number) => [x, height(x, z), z]
    function face(a: number[], b: number[], c: number[]) {
      const x = (a[0] + b[0] + c[0]) / 3,
        z = (a[2] + b[2] + c[2]) / 3
      const wave = Math.sin(x * 0.34 + z * 0.13) * Math.cos(z * 0.29) + Math.cos(x * 0.62 - z * 0.22) * 0.35
      const trail = Math.abs(z) < trailEnd ? Math.abs(x - pathX(z)) : 20
      const grass = new T.Color(0x76ad46).lerp(new T.Color(0xb6c74f), 0.43 + wave * 0.32)
      grass.lerp(new T.Color(0x416c41), forest(z) * 0.8)
      grass.lerp(new T.Color(0xbba369), west(x, z) * 0.65)
      grass.lerp(new T.Color(0x628348), south(z) * 0.6)
      if (wet(x, z)) grass.setHex(0xb6a37f)
      grass.lerp(new T.Color(0xe9bc73), clamp((1.68 - trail + roll() * 0.35) * 1.6, 0, 1))
      land.triangle(grass.multiplyScalar(0.88 + roll() * 0.2), a, b, c)
    }

    for (let x = left; x < left + size; x += 2) {
      const row = (z: number) => [point(x, z), point(x + 2, z)]
      let [a, d] = row(back)
      for (let z = back; z < back + size; z += 2) {
        const [b, c] = row(z + 2)
        face(a, b, c)
        face(a, c, d)
        a = b
        d = c
      }
      const valley = back === Math.floor(riverCenter / size) * size
      if (valley || back === Math.floor(streamCenter / size) * size) {
        const bank = (u: number, j: number) => [
          u,
          valley ? riverLevel : waterLevel,
          (valley ? riverZ(u) : streamZ(u)) + j * (valley ? 1.5 : 1),
        ]
        for (const [j, k] of [
          [-7, -4],
          [-4, 3],
          [3, 7],
        ]) {
          const color = new T.Color(j === -4 ? 0x228eaa : 0x57c7cc).multiplyScalar(0.92 + roll() * 0.17)
          river.triangle(color, bank(x, j), bank(x, k), bank(x + 2, j))
          river.triangle(color, bank(x + 2, j), bank(x, k), bank(x + 2, k))
        }
      }
    }
    if (river.positions.length) river.mesh(group, water, false)
    land.mesh(group, material, false)
    for (const { x, z, kind, r, h } of nearby(left + 32, back + 32, 32)) {
      if (x < left || x >= left + size || z < back || z >= back + size) continue
      const y = height(x, z) - 0.15
      if (kind === 'horn') continue
      if (kind === 'rock') {
        trees.ball(
          pick([0x818b83, 0x959790, 0x777976]),
          x,
          y + h * 0.32,
          z,
          r * 1.16,
          h * 0.78,
          r * 1.1,
          roll() * 0.4,
          roll(),
          0.18,
        )
      } else {
        trees.cone(0x704126, x, y + h * 0.29, z, r, r * 0.56, h * 0.63)
        if (kind === 'pine') {
          const base = pick([0x18543b, 0x26613c, 0x17634a])
          for (let j = 0; j < 3; j++)
            trees.cone(
              [base, 0x31794b, 0x519248][j],
              x,
              y + h * (0.47 + j * 0.165),
              z,
              h * (0.294 - 0.046 * j),
              0,
              h * 0.46,
              1,
              0,
              roll(),
              0,
              7,
            )
        } else {
          const c = pick([0x8aae3a, 0x67a838, 0xa2b934, 0xe9a02e])
          for (let i = 0; i < 6; i++)
            trees.ball(
              c,
              x + Math.cos(i * 2.4) * h * 0.19,
              y + h * (0.63 + i * 0.043),
              z + Math.sin(i * 2.4) * h * 0.17,
              h * 0.27,
              h * 0.235,
              h * 0.255,
              0.1,
              i,
            )
        }
      }
    }
    if (trees.positions.length) trees.mesh(group, material)
    const tufts = new Parts()

    const center = left >= -64 && left <= 0 && back >= -64 && back <= 0
    for (let i = 0; i < (center ? 5900 : 1550 - 600 * wooded); i++) {
      const x = left + roll() * size,
        z = back + roll() * size
      if (wet(x, z)) continue
      if (distance({ x, z }, cornucopia) < 16 || (Math.abs(x - pathX(z)) < 1.5 && Math.abs(z) < trailEnd))
        continue
      const y = height(x, z) - 0.045,
        s = 0.11 + roll() * 0.23
      const c = new T.Color(pick([0x739e29, 0x93b62f, 0x629238, 0xd7d951, 0xa5c642]))
      for (let j = -1; j <= 1; j++)
        tufts.triangle(
          c,
          [x + j * 0.05 - 0.035, y, z],
          [x + j * 0.05 + 0.035, y, z],
          [x + j * 0.14, y + s * (1 - 0.32 * Math.abs(j)), z + 0.07],
        )
      if (roll() < (z >= valleyEdge ? 0.27 : 0.059)) {
        const flower =
          z >= valleyEdge
            ? pick([0xff6294, 0x8740ff, 0xffcd25, 0xff6a28, 0xffffff, 0x307bff])
            : pick([0xffdf39, 0xfffcde, 0xfffbeb, 0xdf976b, 0xaca3ff])
        tufts.stone(flower, x, y + s, z + 0.07, 0.105, 0.07, 0.105)
      }
    }
    // Seeded drifts of meadow flowers follow the southern slopes.
    if (back + size > valleyEdge && back < limit) {
      for (let patch = 0; patch < 56; patch++) {
        const px = left + roll() * size,
          pz = back + roll() * size
        const color = pick([0xff526c, 0xb080ff, 0xff9e33, 0xffed59, 0x648aff, 0xff87ce, 0xfff8ea])
        for (let j = 0; j < 24; j++) {
          const x = px + (roll() - roll()) * 6,
            z = pz + (roll() - roll()) * 5
          if (z < valleyEdge || wet(x, z)) continue
          const y = height(x, z),
            h = 0.19 + roll() * 0.34,
            r = 0.11 + roll() * 0.09
          tufts.triangle(
            new T.Color(0x32743b),
            [x - 0.038, y - 0.04, z],
            [x + 0.038, y - 0.04, z],
            [x, y + h, z],
          )
          const petals = new T.Color(color)
          for (let k = 0; k < 5; k++) {
            const a = (k * 2 * Math.PI) / 5,
              b = a + 1.1
            tufts.triangle(
              petals,
              [x, y + h, z],
              [x + r * Math.cos(a), y + h + 0.072, z + r * Math.sin(a)],
              [x + r * Math.cos(b), y + h + 0.068, z + r * Math.sin(b)],
            )
          }
          tufts.triangle(
            new T.Color(0xffdb39),
            [x - 0.054, y + h + 0.054, z - 0.041],
            [x + 0.054, y + h + 0.054, z - 0.041],
            [x, y + h + 0.06, z + 0.066],
          )
        }
      }
    }
    tufts.mesh(group, blades, false)
    const shrubs = new Parts()
    for (let i = 0; i < 35 + wooded * 36 - stone * 25; i++) {
      const x = left + roll() * size,
        z = back + roll() * size
      if (wet(x, z)) continue
      if (
        distance({ x, z }, cornucopia) < 16 ||
        starts.some((p) => distance(p, { x, z }) < 3) ||
        Math.abs(x - pathX(z)) < 2 ||
        (Math.abs(x) < 4 && z > 24 && z < 34)
      )
        continue
      for (let j = 0; j < 4; j++)
        shrubs.stone(
          pick([0x639d33, 0x387f35, 0x859f2d]),
          x + roll(),
          height(x, z) + 0.14,
          z + roll(),
          0.67,
          0.35 + roll() * 0.56,
          0.65,
        )
    }

    if (shrubs.positions.length) shrubs.mesh(group, material)
    return group
  }
  // Reuse nearby scenery and release geometry once a tile leaves the fog.
  return (camera: T.Camera) => {
    const { x, z } = camera.position
    sky.position.copy(camera.position)
    horizon.position.set(x, 0, z)
    const sector = Math.floor(x / 16) * 128 + Math.floor(z / 16)
    if (sector === active) return
    active = sector
    for (let i = -extent; i < extent; i++)
      for (let j = -extent; j < extent; j++) {
        const id = i * 32 + j
        const d = Math.hypot(i * size + 32 - x, j * size + 32 - z)
        const current = tiles.get(id)
        if (!current && d < 258) {
          const piece = tile(i * size, j * size)
          scene.add(piece)
          tiles.set(id, piece)
        } else if (current && d > 306) {
          scene.remove(current)
          for (const mesh of current.children) if (mesh instanceof T.Mesh) mesh.geometry.dispose()
          tiles.delete(id)
        }
      }
  }
}
