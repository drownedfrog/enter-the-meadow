import { wildlife } from './wildlife.ts'
import { arena } from './arena.ts'
import * as T from 'three'
import { landscape } from './landscape.ts'
import { character } from './characters.ts'
import { Parts } from './geometry.ts'
import { Match, type Shot } from './match.ts'
import { footing, starts, height, clamp } from './world.ts'

export class View {
  renderer = new T.WebGLRenderer({ antialias: true })
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(65, 1, 0.05, 680)
  sun = new T.DirectionalLight(0xffedc6, 2.1)
  updateLandscape = landscape(this.scene)
  display = arena(this.scene)
  animals = wildlife(this.scene)
  actors = Array.from({ length: starts.length }, (_, i) => character(this.scene, i))
  missiles = new Map<Shot, T.Mesh>()
  arrow: T.Mesh
  stone: T.Mesh
  endingTime = 0
  boom = 5
  constructor() {
    const { renderer, scene, sun } = this
    document.body.prepend(renderer.domElement)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.1, far: 100 })
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.normalBias = 0.023
    sun.shadow.bias = -0.00028
    scene.add(new T.HemisphereLight(0xfffaff, 0xdeebff, 1.72), sun, sun.target)
    const arrow = new Parts(),
      stone = new Parts()
    arrow.box(0x814425, 0, 0, 0, 0.037, 0.037, 0.99)
    arrow.cone(0xbad9e6, 0, 0, 0.512, 0.087, 0, 0.205, 1, Math.PI / 2)
    arrow.box(0xf9e397, 0, 0, -0.42, 0.025, 0.134, 0.22)
    stone.stone(0x4c443a, 0, 0, 0, 0.116, 0.116, 0.116)
    this.arrow = arrow.mesh(new T.Group())
    this.stone = stone.mesh(new T.Group())
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  resize() {
    this.renderer.setPixelRatio(Math.min(1.75, devicePixelRatio, 2000 / innerWidth))
    this.renderer.setSize(innerWidth, innerHeight)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
  }
  draw(match: Match, yaw: number, pitch: number, intro: boolean, dt: number, time: number) {
    const { camera, scene, renderer, sun } = this
    const p = match.player,
      x = p.x,
      z = p.z,
      y = footing(x, z)
    this.display(match, time)
    this.animals(match)
    // Finish the last fall and settle the survivor's pose without restarting combat.
    this.endingTime = match.result ? this.endingTime + dt : 0
    for (const f of match.fighters) {
      const end = this.endingTime
      const pose = end
        ? {
            ...f,
            dead: f.hp ? 0 : f.dead + end,
            speed: 0,
            windup: 0,
            swing: Math.max(0, f.swing - end),
            flash: Math.max(0, f.flash - end),
            block: false,
          }
        : f
      this.actors[f.id].animate(pose, time + end)
    }
    for (const [s, obj] of this.missiles) {
      if (!match.shots.includes(s)) {
        scene.remove(obj)
        this.missiles.delete(s)
      }
    }
    for (const s of match.shots) {
      if (!this.missiles.has(s)) {
        const mesh = (s.arrow ? this.arrow : this.stone).clone()
        this.missiles.set(s, mesh)
        scene.add(mesh)
      }
      const mesh = this.missiles.get(s)!
      mesh.position.set(s.x, s.y, s.z)
      mesh.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz)
    }
    if (intro) {
      const narrow = camera.aspect < 1.1
      camera.fov = narrow ? 56 : 42
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        narrow ? 0 : -0.194 * innerWidth,
        narrow ? 0.185 * innerHeight : 0,
        innerWidth,
        innerHeight,
      )
      camera.position.set(x + 0.4, y + 1.53, z + 3.89)
      camera.lookAt(x, y + 1.19, z)
    } else {
      camera.fov = 65
      camera.setViewOffset(innerWidth, innerHeight, 0, -0.153 * innerHeight, innerWidth, innerHeight)
      const dx = -Math.sin(yaw) * Math.cos(pitch),
        dz = Math.cos(yaw) * Math.cos(pitch),
        dy = Math.sin(pitch)
      const pivot = y + 1.44
      const close = match.obstaclesNear(x, z, 12)
      let allowed = 5.3
      for (let d = 0.35; d < 5.31; d += 0.16) {
        const a = x + dx * d,
          b = z + dz * d,
          h = pivot + dy * d
        if (
          h < height(a, b) + 0.24 ||
          close.some((o) => {
            if (Math.abs(a - o.x) > 4 || Math.abs(b - o.z) > 4) return false
            const local = h - height(o.x, o.z)
            const canopy = (o.kind === 'pine' || o.kind === 'oak') && local > o.h * 0.255
            const radius = canopy ? o.h * 0.33 : o.r
            return local < o.h + 0.35 && (a - o.x) ** 2 + (b - o.z) ** 2 < (radius + 0.24) ** 2
          })
        ) {
          allowed = Math.max(0.32, d - 0.17)
          break
        }
      }
      this.boom = clamp(this.boom + (allowed - this.boom) * (1 - Math.exp(-dt * 7)), 0.32, allowed)
      // Avoid looking through the player when a wall forces the camera close.
      this.actors[0].root.visible &&= this.boom > 1.05
      camera.position.set(x + dx * this.boom, pivot + dy * this.boom, z + dz * this.boom)
      camera.lookAt(x, pivot, z)
      if (match.countdown > 0) {
        const progress = clamp((match.countdown - 18) / 110, 0, 1)
        const wide = progress * progress * (3 - 2 * progress)
        camera.position.lerp(new T.Vector3(0, Math.max(78, 102 / camera.aspect), 48), wide)
        camera.lookAt(x + wide * 2, pivot, z - 35 * wide)
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          0,
          -0.153 * innerHeight * (1 - wide),
          innerWidth,
          innerHeight,
        )
      }
    }
    this.updateLandscape(camera)
    sun.position.set(x + 24, y + 36, z + 13)
    sun.target.position.set(x, y, z)
    renderer.render(scene, camera)
  }
}
