import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Breed } from './wan'

// Puppies and kittens for the pet shop (Pet Super WAN): little chibi
// animals built from soft round shapes, big heads, by breed (ears, tail,
// coat, fluff, short legs, flat faces). Each is three meshes (body, head,
// tail) with the colors baked into the vertices, so a shop full of them is
// cheap to draw. They sleep, sit, play about their case and, when you walk
// up to the glass, wake up, come to the front, look at you and wag (the
// cats just turn their heads).

export interface PetSpot {
  key: string
  breed: Breed
  /** Where it is, in the frame it's drawn in (x along, z across). */
  x: number
  y: number
  z: number
  /** Which way the glass is (yaw, radians): the way it faces to look out. */
  face: number
  /** How far it can wander along the case either side, and toward the glass. */
  roam: number
  front: number
  mood: 'sleep' | 'sit' | 'play' | 'loaf'
  seed: number
}

type V3 = [number, number, number]

const tmp = new THREE.Matrix4()
const q = new THREE.Quaternion()
const e = new THREE.Euler()

/** One colored part of an animal. */
function part(g: THREE.BufferGeometry, color: string, at: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0]) {
  const geo = g.index ? g.toNonIndexed() : g.clone()
  geo.deleteAttribute('uv')
  tmp.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...rot)), new THREE.Vector3(...scale))
  geo.applyMatrix4(tmp)
  const c = new THREE.Color(color)
  const n = geo.getAttribute('position').count
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(col, i * 3)
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return geo
}

const SPHERE = new THREE.SphereGeometry(1, 12, 9)
const SMALL = new THREE.SphereGeometry(1, 8, 6)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 7)
const CONE = new THREE.ConeGeometry(1, 1, 7)

interface Parts {
  body: THREE.BufferGeometry
  head: THREE.BufferGeometry
  sleepy: THREE.BufferGeometry
  tail: THREE.BufferGeometry
  /** Head and tail pivots, in the animal's own frame. */
  headAt: V3
  tailAt: V3
}

const cache = new Map<string, Parts>()

/** The animal's three meshes, built once per breed. Facing +z, standing on
 *  y = 0, about 30 cm nose to tail at size 1 (a little big for a real
 *  puppy, as everyone is a bit chibi here). */
export function petParts(b: Breed): Parts {
  const hit = cache.get(b.id)
  if (hit) return hit
  const cat = b.kind === 'cat'
  const fur = b.fur
  const fur2 = b.fur2
  const long = 'long' in b && !!b.long
  const short = ('short' in b && !!b.short) || long
  const fluffy = 'fluffy' in b && !!b.fluffy
  const flat = 'flat' in b && !!b.flat
  const curly = 'curly' in b && !!b.curly
  const leg = short ? 0.055 : 0.09
  const by = leg + 0.06
  const bl = long ? 0.2 : cat ? 0.15 : 0.13
  const body: THREE.BufferGeometry[] = [
    part(SPHERE, fur, [0, by, 0], [fluffy ? 0.12 : 0.1, fluffy ? 0.1 : 0.085, bl]),
    // A pale chest and belly.
    part(SPHERE, fur2, [0, by - 0.02, bl * 0.45], [0.07, 0.07, 0.07]),
  ]
  for (const [x, zz] of [
    [-0.055, bl * 0.6],
    [0.055, bl * 0.6],
    [-0.055, -bl * 0.6],
    [0.055, -bl * 0.6],
  ]) {
    body.push(part(CYL, fur, [x, leg / 2 + 0.01, zz], [0.026, leg + 0.02, 0.026]))
    body.push(part(SMALL, zz > 0 ? fur2 : fur, [x, 0.014, zz + 0.012], [0.028, 0.016, 0.034]))
  }
  if (curly)
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2
      body.push(part(SMALL, fur2, [Math.cos(t) * 0.07, by + 0.04 + Math.sin(t * 2) * 0.01, Math.sin(t) * bl * 0.6], [0.045, 0.045, 0.045]))
    }
  if (fluffy) body.push(part(SPHERE, fur2, [0, by + 0.04, bl * 0.55], [0.1, 0.09, 0.08]))
  // Head: big and round, on a pivot at the neck.
  const headAt: V3 = [0, by + 0.07, bl * 0.75]
  const hr = cat ? 0.085 : 0.092
  const head = (open: boolean) => {
    const h: THREE.BufferGeometry[] = [part(SPHERE, fur, [0, 0.06, 0.04], [hr * (cat ? 1.12 : 1), hr * 0.95, hr])]
    const sz = flat ? 0.025 : cat ? 0.03 : 0.05
    h.push(part(SPHERE, fur2, [0, 0.035, 0.04 + hr * 0.75 + sz * 0.4], [cat ? 0.04 : 0.045, cat ? 0.028 : 0.034, sz]))
    h.push(part(SMALL, cat ? '#d9868f' : '#1b1717', [0, 0.05, 0.04 + hr * 0.75 + sz * 1.25], [0.014, 0.011, 0.01]))
    for (const s of [-1, 1]) {
      if (open) {
        h.push(part(SMALL, '#151214', [s * hr * 0.42, 0.075, 0.04 + hr * 0.8], [0.019, 0.022, 0.012]))
        h.push(part(SMALL, '#ffffff', [s * hr * 0.42 + 0.006, 0.083, 0.04 + hr * 0.8 + 0.01], [0.006, 0.006, 0.004]))
      } else h.push(part(CYL, '#2a2224', [s * hr * 0.42, 0.072, 0.04 + hr * 0.84], [0.016, 0.004, 0.004], [0, 0, Math.PI / 2]))
    }
    // Ears.
    for (const s of [-1, 1]) {
      const ear = b.ears
      const col = b.id === 'papillon' || b.id === 'yorkie' ? fur2 : b.id === 'ragdoll' ? fur2 : fur
      if (ear === 'floppy') h.push(part(SPHERE, curly ? fur2 : col, [s * hr * 0.95, 0.03, 0.03], [0.028, 0.065, 0.045], [0, 0, s * 0.25]))
      else if (ear === 'folded') h.push(part(SPHERE, col, [s * hr * 0.55, 0.06 + hr * 0.8, 0.05], [0.035, 0.018, 0.035], [0.3, 0, s * 0.3]))
      else {
        const [r, len, tilt] = ear === 'big' ? [0.045, 0.1, 0.55] : ear === 'butterfly' ? [0.055, 0.1, 0.75] : ear === 'bat' ? [0.042, 0.085, 0.35] : ear === 'small' ? [0.025, 0.045, 0.3] : ear === 'cat' ? [0.034, 0.06, 0.28] : [0.032, 0.07, 0.25]
        h.push(part(CONE, col, [s * hr * 0.6, 0.06 + hr * 0.78 + len * 0.35, 0.03], [r, len, r * 0.6], [0, 0, -s * tilt]))
      }
    }
    if (curly) h.push(part(SPHERE, fur2, [0, 0.06 + hr * 0.85, 0.02], [0.055, 0.045, 0.055]))
    if (b.id === 'schnauzer') h.push(part(SPHERE, fur2, [0, 0.0, 0.04 + hr * 0.8], [0.04, 0.035, 0.035]))
    if (b.id === 'ragdoll' || b.id === 'shiba' || b.id === 'corgi' || b.id === 'cavalier' || b.id === 'papillon') h.push(part(SPHERE, b.id === 'ragdoll' ? fur2 : '#faf5ec', [0, 0.04, 0.04 + hr * 0.55], [hr * 0.55, hr * 0.5, hr * 0.5]))
    return mergeGeometries(h)!
  }
  // Tail: pivot at the rump.
  const tailAt: V3 = [0, by + 0.04, -bl * 0.9]
  const t: THREE.BufferGeometry[] = []
  switch (b.tail) {
    case 'pom':
      t.push(part(CYL, fur, [0, 0.03, -0.01], [0.012, 0.06, 0.012], [-0.5, 0, 0]), part(SPHERE, fur2, [0, 0.07, -0.03], [0.03, 0.03, 0.03]))
      break
    case 'up':
      t.push(part(CONE, fur, [0, 0.045, -0.02], [0.016, 0.1, 0.016], [-0.5, 0, 0]))
      break
    case 'plume':
      t.push(part(SPHERE, fur2 === '#ffffff' || b.id === 'chihuahua-choc' ? fur : fur2, [0, 0.05, -0.03], [0.03, 0.065, 0.03], [-0.6, 0, 0]))
      break
    case 'curl':
      t.push(part(new THREE.TorusGeometry(0.04, 0.02, 6, 10, Math.PI * 1.6), fluffy ? fur2 : fur, [0, 0.04, 0.0], [1, 1, 1], [0, Math.PI / 2, 0.4]))
      break
    case 'straight':
      t.push(part(CONE, fur, [0, 0.0, -0.05], [0.016, 0.1, 0.016], [-Math.PI / 2 - 0.2, 0, 0]))
      break
    case 'stub':
      t.push(part(SMALL, fur, [0, 0, -0.005], [0.02, 0.02, 0.02]))
      break
    case 'catplume':
      t.push(part(SPHERE, fur2 === '#5b4636' ? fur2 : fur, [0, 0.06, -0.08], [0.035, 0.035, 0.11], [-0.5, 0, 0]))
      break
    default:
      t.push(part(CYL, fur, [0, 0.05, -0.06], [0.014, 0.17, 0.014], [-0.9, 0, 0]), part(SMALL, fur, [0, 0.12, -0.11], [0.016, 0.016, 0.016]))
  }
  // Chibi: about a third bigger than a real two-month-old puppy.
  const s = b.size * 1.3
  const scale = (g: THREE.BufferGeometry) => g.scale(s, s, s)
  const parts: Parts = {
    body: scale(mergeGeometries(body)!),
    head: scale(head(true)),
    sleepy: scale(head(false)),
    tail: scale(mergeGeometries(t)!),
    headAt: headAt.map((v) => v * s) as V3,
    tailAt: tailAt.map((v) => v * s) as V3,
  }
  cache.set(b.id, parts)
  return parts
}

const MAT = new THREE.MeshLambertMaterial({ vertexColors: true })

const hash = (n: number) => Math.abs(Math.sin(n * 12.9898 + 78.233) * 43758.5453) % 1

/** Draws `pets` and animates them. `player` gives where you are in the same
 *  frame (or null), `asleep` puts everyone to bed (the shop's shut). */
export function Pets({ pets, player, asleep, glow = 0 }: { pets: PetSpot[]; player: () => [number, number] | null; asleep: () => boolean; glow?: number }) {
  // Lit from inside the shop at night, seen from the street.
  const mat = useMemo(() => (glow > 0 ? new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#a08c78').multiplyScalar(glow) }) : MAT), [glow])
  useEffect(() => () => void (mat !== MAT && mat.dispose()), [mat])
  type Refs = { root: THREE.Group | null; body: THREE.Group | null; head: THREE.Mesh | null; sleepy: THREE.Mesh | null; tail: THREE.Group | null }
  const refs = useMemo<Refs[]>(() => pets.map(() => ({ root: null, body: null, head: null, sleepy: null, tail: null })), [pets])
  const state = useMemo(() => pets.map((p) => ({ x: 0, z: 0, yaw: 0, up: 0, wake: p.mood === 'sleep' ? 0 : 1, excite: 0 })), [pets])
  const parts = useMemo(() => pets.map((p) => petParts(p.breed)), [pets])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const me = player()
    const night = asleep()
    const k = Math.min(1, dt * 3)
    pets.forEach((p, i) => {
      const r = refs[i]
      const s = state[i]
      if (!r?.root || !r.body || !r.head || !r.sleepy || !r.tail) return
      const cat = p.breed.kind === 'cat'
      const h = hash(p.seed)
      // You, close to the glass, in the case's own frame (fx across, fz out).
      let near = 0
      let look = 0
      if (me) {
        const dx = me[0] - p.x
        const dz = me[1] - p.z
        const d = Math.hypot(dx, dz)
        // Only from the glass side.
        const out = dx * Math.sin(p.face) + dz * Math.cos(p.face)
        if (d < 2.6 && out > -0.1) {
          near = 1 - d / 2.6
          look = Math.atan2(dx, dz) - p.face
          look = Math.atan2(Math.sin(look), Math.cos(look))
        }
      }
      // Asleep: in the slow part of their own cycle, or the shop's shut.
      // Coming to see you wakes the puppies (not every cat).
      const cycle = (t / 40 + h) % 1
      const dozing = night || (p.mood === 'sleep' ? cycle < 0.8 : cycle < 0.15)
      const woken = near > 0.15 && (!cat || h > 0.5) && !night
      s.wake += ((dozing && !woken ? 0 : 1) - s.wake) * Math.min(1, dt * 1.5)
      s.excite += ((woken && !cat ? near : 0) - s.excite) * k
      const awake = s.wake > 0.5
      // Where in the case: playing ones trot about; excited ones come to
      // the glass and stand up against it.
      let tx = 0
      let tz = 0
      let tyaw = 0
      if (awake && p.mood === 'play' && s.excite < 0.2) {
        const w = Math.sin(t * 0.45 + h * 20)
        tx = Math.sign(w) * Math.min(1, Math.abs(w) * 1.6) * p.roam
        tyaw = Math.cos(t * 0.45 + h * 20) > 0 ? Math.PI / 2 : -Math.PI / 2
      }
      if (s.excite > 0.05) {
        tz = p.front * s.excite
        tx = Math.max(-p.roam, Math.min(p.roam, Math.sin(look) * 0.3))
        tyaw = look * 0.6
      } else if (awake && p.mood !== 'play') tyaw = Math.sin(t * 0.13 + h * 9) * 0.5
      s.x += (tx - s.x) * Math.min(1, dt * 2)
      s.z += (tz - s.z) * Math.min(1, dt * 2)
      s.yaw += (tyaw - s.yaw) * Math.min(1, dt * 3)
      const moving = Math.abs(tx - s.x) > 0.02
      r.root.position.set(p.x + Math.cos(p.face) * s.x + Math.sin(p.face) * s.z, p.y, p.z - Math.sin(p.face) * s.x + Math.cos(p.face) * s.z)
      r.root.rotation.y = p.face + s.yaw
      // Pose: lying (sleeping, cats' loaf), sitting, standing, up on the
      // glass. Body pitch tips the rump down to sit.
      const lie = 1 - s.wake + (awake && p.mood === 'loaf' ? 1 : 0)
      const sit = awake && (p.mood === 'sit' || cat) && !moving && s.excite < 0.3 ? 1 : 0
      const upT = s.excite > 0.5 && !cat ? 1 : 0
      s.up += (upT - s.up) * k
      const breathe = 1 + Math.sin(t * (awake ? 2.4 : 1.1) + h * 6) * (awake ? 0.015 : 0.03)
      const sink = Math.min(1, lie) * 0.07 * p.breed.size
      const hop = moving ? Math.abs(Math.sin(t * 9 + h)) * 0.015 : 0
      r.body.position.y = -sink + hop + s.up * 0.05
      r.body.rotation.x = -sit * 0.35 - s.up * 0.75
      r.body.scale.set(1, breathe, 1)
      // Head: up and about, tilted at you; down on the paws asleep.
      r.head.visible = s.wake > 0.5
      r.sleepy.visible = !r.head.visible
      const hx = s.excite > 0.05 ? Math.sin(t * 2.2 + h) * 0.25 : Math.sin(t * 0.7 + h * 4) * 0.08
      for (const m of [r.head, r.sleepy]) {
        m.rotation.set(lie * 0.45 + sit * 0.3 + s.up * 0.6 - (s.excite > 0.05 ? 0.15 : 0), s.excite > 0.05 ? Math.max(-0.6, Math.min(0.6, look - s.yaw)) * 0.5 : Math.sin(t * 0.3 + h * 7) * 0.3 * s.wake, hx * s.wake)
        m.position.y = -lie * 0.03
      }
      // Tail: wags with how pleased it is; cats swish slowly.
      const wag = cat ? Math.sin(t * 1.3 + h * 5) * 0.4 * s.wake : Math.sin(t * (6 + s.excite * 14)) * (0.15 + s.excite * 0.7) * s.wake
      r.tail.rotation.set(-lie * 0.5, wag, 0)
    })
  })
  return (
    <group>
      {pets.map((p, i) => {
        const g = parts[i]
        return (
          <group key={p.key} ref={(el) => void (refs[i].root = el)}>
            <group ref={(el) => void (refs[i].body = el)}>
              <mesh geometry={g.body} material={mat} castShadow />
              <group position={g.headAt}>
                <mesh ref={(el) => void (refs[i].head = el)} geometry={g.head} material={mat} castShadow />
                <mesh ref={(el) => void (refs[i].sleepy = el)} geometry={g.sleepy} material={mat} visible={false} />
              </group>
              <group position={g.tailAt} ref={(el) => void (refs[i].tail = el)}>
                <mesh geometry={g.tail} material={mat} />
              </group>
            </group>
          </group>
        )
      })}
    </group>
  )
}
