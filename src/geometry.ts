import * as T from 'three'

// Bake static low-poly pieces into a single vertex-coloured mesh per group.
const shapes = new Map<string, T.BufferGeometry>()
function cached(key: string, make: () => T.BufferGeometry) {
  if (!shapes.has(key)) {
    const g = make()
    shapes.set(key, g.index ? g.toNonIndexed() : g)
  }
  return shapes.get(key)!
}
const cube = cached('cube', () => new T.BoxGeometry())
const gem = cached('gem', () => new T.DodecahedronGeometry())
const ico = cached('ico', () => new T.IcosahedronGeometry())
export class Parts {
  positions: number[] = []
  colors: number[] = []
  add(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))
    m.scale(new T.Vector3(w, h, d)).setPosition(x, y, z)
    const c = new T.Color(color),
      v = new T.Vector3(),
      p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m)
      this.positions.push(v.x, v.y, v.z)
      this.colors.push(c.r, c.g, c.b)
    }
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    this.add(cube, c, x, y, z, w, h, d, rx, ry, rz)
  }
  ball(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    this.add(gem, c, x, y, z, w, h, d, rx, ry, rz)
  }
  stone(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    this.add(ico, c, x, y, z, w, h, d, rx, ry, rz)
  }
  cone(
    c: number,
    x: number,
    y: number,
    z: number,
    bottom: number,
    top: number,
    h: number,
    depth = 1,
    rx = 0,
    ry = 0,
    rz = 0,
    n = 8,
  ) {
    const shape = cached([top, bottom, n].join(':'), () => new T.CylinderGeometry(top, bottom, 1, n))
    this.add(shape, c, x, y, z, 1, h, depth, rx, ry, rz)
  }
  triangle(c: T.Color, a: number[], b: number[], d: number[]) {
    this.positions.push(...a, ...b, ...d)
    for (let i = 0; i < 3; i++) this.colors.push(c.r, c.g, c.b)
  }
  mesh(
    parent: T.Object3D,
    material: T.Material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
    cast = true,
  ) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.computeVertexNormals()
    const m = new T.Mesh(g, material)
    m.castShadow = cast
    m.receiveShadow = true
    parent.add(m)
    return m
  }
}
