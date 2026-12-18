// Low-poly cars, taxis, vans, trucks and buses for the traffic. Each kind
// is three geometries: the body (painted per car with instance colors),
// the trim (glass, tyres, bumpers) and the lamps, which glow.
//
// Model space: the front points to +z, the car's left is +x (where the
// passenger sits in Japan), the ground is y = 0. Sizes are in meters.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const KINDS = ['sedan', 'taxi', 'kei', 'van', 'truck', 'bus'] as const
export type VehicleKind = (typeof KINDS)[number]

interface Part {
  size: [number, number, number]
  at: [number, number, number]
  color?: string
  wheel?: boolean
  flat?: boolean
  rake?: number
}

interface Spec {
  length: number
  body: Part[]
  trim: Part[]
  lamps: Part[]
  /** Paint jobs to pick from; repeats make a color more common. */
  paints: string[]
}

// Blue-black glass, enamel and brushed metal.
const GLASS = '#476582'
const TYRE = '#191e27'
const BUMPER = '#374356'
const HEAD = '#fff4d2'
const TAIL = '#ff392c'

const wheels = (r: number, x: number, zs: number[]): Part[] =>
  zs.flatMap((z) => [-x, x].map((wx): Part => ({ size: [r, 0.24, r], at: [wx, r, z], color: TYRE, wheel: true })))

const lights = (x: number, y: number, z: number, w = 0.34): Part[] => [
  ...[-x, x].map((lx): Part => ({ size: [w, 0.14, 0.05], at: [lx, y, z], color: HEAD })),
  ...[-x, x].map((lx): Part => ({ size: [w, 0.14, 0.05], at: [lx, y + 0.02, -z], color: TAIL })),
]

const SPECS: Record<VehicleKind, Spec> = {
  sedan: {
    length: 4.6,
    body: [
      { size: [1.76, 0.7, 4.6], at: [0, 0.64, 0] },
      { size: [1.41, 0.115, 2.03], at: [0, 1.46, -0.22] },
    ],
    trim: [
      { size: [1.66, 0.52, 3.21], at: [0, 1.19, -0.22], color: GLASS, rake: 0.63 },
      { size: [1.78, 0.18, 0.12], at: [0, 0.42, 2.31], color: BUMPER },
      { size: [1.78, 0.18, 0.12], at: [0, 0.42, -2.31], color: BUMPER },
      ...wheels(0.32, 0.78, [1.45, -1.45]),
    ],
    lamps: lights(0.58, 0.8, 2.31),
    paints: ['#f6f0e4', '#f6f0e4', '#f6f0e4', '#c9ccd0', '#c9ccd0', '#242d3c', '#242d3c', '#2b3a55', '#b03932', '#5a5f66'],
  },
  // A tall, boxy Tokyo taxi with its roof lamp (行灯) and the red 空車
  // (vacant) sign behind the windscreen on the passenger side.
  taxi: {
    length: 4.4,
    body: [
      { size: [1.7, 0.7, 4.4], at: [0, 0.66, 0] },
      { size: [1.49, 0.15, 2.45], at: [0, 1.665, -0.16] },
    ],
    trim: [
      { size: [1.64, 0.71, 3.21], at: [0, 1.29, -0.16], color: GLASS, rake: 0.4 },
      { size: [1.72, 0.2, 0.12], at: [0, 0.42, 2.21], color: BUMPER },
      { size: [1.72, 0.2, 0.12], at: [0, 0.42, -2.21], color: BUMPER },
      ...wheels(0.31, 0.75, [1.4, -1.4]),
    ],
    lamps: [
      { size: [0.5, 0.2, 0.24], at: [0, 1.83, 0.3], color: '#ffe7a3' },
      { size: [0.3, 0.1, 0.03], at: [0.42, 1.22, 1.296], color: '#ff3b30' },
      ...lights(0.56, 0.84, 2.21),
    ],
    paints: ['#243450', '#243450', '#243450', '#243450', '#202835', '#202835', '#f3b85c', '#297566', '#e7e3d6', '#d9622b'],
  },
  // A kei car: small, square and tall.
  kei: {
    length: 3.4,
    body: [
      { size: [1.48, 0.6, 3.4], at: [0, 0.6, 0] },
      { size: [1.32, 0.15, 2.22], at: [0, 1.665, -0.24] },
    ],
    trim: [
      { size: [1.46, 0.8, 2.66], at: [0, 1.24, -0.24], color: GLASS, rake: 0.25 },
      { size: [1.5, 0.16, 0.1], at: [0, 0.4, 1.71], color: BUMPER },
      { size: [1.5, 0.16, 0.1], at: [0, 0.4, -1.71], color: BUMPER },
      ...wheels(0.27, 0.65, [1.12, -1.12]),
    ],
    lamps: lights(0.5, 0.78, 1.71, 0.28),
    paints: ['#f4f4f0', '#f4f4f0', '#c9ccd0', '#b7d4e6', '#e8d8b0', '#e66451', '#7d8b67', '#2a2c30'],
  },
  // A delivery van.
  van: {
    length: 4.7,
    body: [{ size: [1.7, 1.62, 4.7], at: [0, 1.12, 0] }],
    trim: [
      { size: [1.735, 0.62, 1.37], at: [0, 1.5, 1.715], color: GLASS },
      { size: [1.72, 0.2, 0.12], at: [0, 0.42, 2.36], color: BUMPER },
      { size: [1.72, 0.2, 0.12], at: [0, 0.42, -2.36], color: BUMPER },
      ...wheels(0.33, 0.75, [1.55, -1.5]),
    ],
    lamps: lights(0.6, 0.85, 2.36),
    paints: ['#f4f4f0', '#f4f4f0', '#f4f4f0', '#f4f4f0', '#c9ccd0', '#1f2a38'],
  },
  // A small box truck.
  truck: {
    length: 6.2,
    body: [{ size: [2.06, 2.25, 4.3], at: [0, 1.95, -0.85] }],
    trim: [
      { size: [1.9, 1.5, 1.7], at: [0, 1.2, 2.25], color: '#ebe9e3' },
      { size: [1.96, 0.61, 1.79], at: [0, 1.58, 2.255], color: GLASS },
      { size: [1.6, 0.3, 6.1], at: [0, 0.55, 0], color: '#2c2e32' },
      { size: [1.94, 0.22, 0.12], at: [0, 0.48, 3.1], color: BUMPER },
      ...wheels(0.4, 0.84, [2.2, -1.55, -2.45]),
    ],
    lamps: [
      ...[-0.7, 0.7].map((x): Part => ({ size: [0.32, 0.16, 0.05], at: [x, 0.85, 3.12], color: HEAD })),
      ...[-0.8, 0.8].map((x): Part => ({ size: [0.3, 0.16, 0.05], at: [x, 0.9, -3.02], color: TAIL })),
    ],
    paints: ['#eeeeea', '#eeeeea', '#c8ccd0', '#c8ccd0', '#2f5f9e', '#f2f2ec'],
  },
  // A city bus, cream with a green stripe.
  bus: {
    length: 10.5,
    body: [{ size: [2.49, 2.62, 10.5], at: [0, 1.6, 0] }],
    trim: [
      { size: [2.51, 0.95, 10.1], at: [0, 2.08, -0.1], color: GLASS },
      { size: [2.2, 1.5, 0.05], at: [0, 1.75, 5.25], color: GLASS },
      { size: [2.51, 0.24, 10.52], at: [0, 1.18, 0], color: '#308375' },
      { size: [2.5, 0.2, 0.14], at: [0, 0.42, 5.26], color: BUMPER },
      ...wheels(0.5, 1.02, [3.3, -2.9]),
    ],
    lamps: [
      { size: [1.5, 0.24, 0.05], at: [0, 2.72, 5.27], color: '#ffb43a' },
      ...lights(0.95, 0.72, 5.26, 0.3),
    ],
    paints: ['#f1efe6', '#f1efe6', '#f1efe6', '#e9ece4'],
  },
}

export const vehicleLength = (k: VehicleKind) => SPECS[k].length
export const vehiclePaints = (k: VehicleKind) => SPECS[k].paints

function build(parts: Part[], white = false) {
  if (!parts.length) return new THREE.BufferGeometry()
  const c = new THREE.Color()
  const pieces = parts.map((p) => {
    const g = p.wheel
      ? new THREE.CylinderGeometry(p.size[0], p.size[0], p.size[1], 12).rotateZ(Math.PI / 2)
      : p.flat
        ? new THREE.BoxGeometry(...p.size)
        : new RoundedBoxGeometry(...p.size, 1, Math.min(0.18, Math.min(...p.size) / 2 - 0.005))
    // Rake both windscreens, pinching the glass in toward the roof.
    if (p.rake) {
      const pos = g.attributes.position
      const normal = g.attributes.normal
      const n = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        const t = 0.5 + pos.getY(i) / p.size[1]
        const end = Math.sign(pos.getZ(i))
        const side = Math.sign(pos.getX(i))
        pos.setX(i, pos.getX(i) - side * t * 0.092)
        pos.setZ(i, pos.getZ(i) - end * t * p.rake)
        n.fromBufferAttribute(normal, i)
        n.y += (side * n.x * 0.092 + end * n.z * p.rake) / p.size[1]
        n.normalize()
        normal.setXYZ(i, n.x, n.y, n.z)
      }
    }
    g.translate(...p.at)
    const geo = g.index ? g.toNonIndexed() : g
    c.set(white ? '#ffffff' : (p.color ?? '#ffffff'))
    // Colors are in linear space, like three's own material colors.
    const cols = new Float32Array(geo.attributes.position.count * 3)
    const glass = p.color === GLASS
    for (let i = 0; i < cols.length; i += 3) {
      const height = (geo.attributes.position.getY(i / 3) - p.at[1]) / p.size[1] + 0.5
      // Baked sky reflection and a little shade along the rocker panels.
      const v = glass ? 0.27 + height * 1.85 : white ? 0.6 + height * 0.49 : 1
      cols[i] = c.r * v
      cols[i + 1] = c.g * v
      cols[i + 2] = c.b * v
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3))
    return geo
  })
  const merged = mergeGeometries(pieces)!
  pieces.forEach((p) => p.dispose())
  return merged
}

export function vehicleGeometries(kind: VehicleKind) {
  const s = SPECS[kind]
  const trim = [...s.trim]
  const windows = s.trim.find((p) => p.color === GLASS)!
  const [width, height, depth] = windows.size
  const half = s.length / 2
  const sideEdge = s.body[0].size[0] / 2
  const metal = '#adbcc5'
  const plate = kind === 'kei' ? '#ffc256' : kind === 'taxi' || kind === 'bus' ? '#216556' : '#f7f3ec'
  const nose = half + 0.035
  trim.push(
    { flat: true, size: [width * 0.45, 0.18, 0.05], at: [0, 0.745, nose], color: TYRE },
    { flat: true, size: [width * 0.47, 0.032, 0.06], at: [0, 0.83, nose], color: metal },
    { flat: true, size: [0.34, 0.17, 0.04], at: [0, 0.54, nose + 0.045], color: plate },
    { flat: true, size: [0.34, 0.17, 0.04], at: [0, kind === 'truck' ? 0.95 : 0.66, -nose - 0.005], color: plate },
  )
  const [, cy, cz] = windows.at
  for (const part of s.trim) {
    if (!part.wheel) continue
    const [x, y, z] = part.at
    const side = Math.sign(x)
    const edge = Math.max(Math.abs(x) + 0.12, width / 2 + 0.012)
    trim.push({ wheel: true, at: [side * edge, y, z], size: [y * 0.56, 0.034, y * 0.56], color: metal })
    trim.push({ wheel: true, at: [side * (edge + 0.021), y, z], size: [y * 0.27, 0.018, y * 0.27], color: BUMPER })
  }
  // Pillars split the glass band into individual windows. All the small
  // trim shares the existing instanced draw.
  const bays = kind === 'bus' ? 8 : depth > 2 ? 2 : 1
  for (const side of [-1, 1]) {
    if (kind === 'taxi' || kind === 'van') {
      const stripe = kind === 'taxi' ? '#ebbd78' : '#4b8992'
      trim.push({ flat: true, at: [side * sideEdge, 0.83, 0], size: [0.022, 0.084, s.length - 0.44], color: stripe })
    }
    if (kind === 'bus' || kind === 'van') {
      const roof = s.body[0].at[1] + s.body[0].size[1] / 2
      trim.push({ flat: true, at: [side * width * 0.3, roof, 0], size: [0.048, 0.06, s.length - 0.75], color: metal })
    }
    if (windows.rake) {
      trim.push({ flat: true, at: [side * sideEdge, cy - height / 2 - 0.04, cz], size: [0.022, 0.028, depth], color: metal })
      for (const dz of [-0.33, 0.075])
        trim.push({ flat: true, at: [side * sideEdge, cy - height / 2 - 0.13, cz + dz * depth], size: [0.05, 0.042, 0.145], color: metal })
    }
    for (let i = 1; i < bays; i++)
      trim.push({ flat: true, at: [side * (width / 2 - (windows.rake ? 0.045 : 0)), cy, cz + depth * (i / bays - 0.5)], size: [windows.rake ? 0.105 : 0.024, height, 0.084], color: '#293445' })
    trim.push({ flat: true, at: [side * (width / 2 + 0.012), cy - height * 0.37, cz + depth * 0.36], size: [0.18, 0.105, 0.16], color: '#364352' })
  }
  if (kind === 'bus') trim.push({ size: [1.56, 0.19, 2.1], at: [0, 2.99, -1], color: '#ccd3d2' })
  return { body: build(s.body, true), trim: build(trim), lamps: build(s.lamps) }
}
