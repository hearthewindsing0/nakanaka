import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { buildingBase } from '../geometry'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { seeThroughUniforms } from '../seeThrough'
import type { Focus } from '../World'
import { band, roofGeometry } from './MoriTower'
import type { InteriorPlace } from '../interior'
import { Bin, canvas, fitRoom, inside, openWalls, ringOf, seeThrough, segDist, texture, type OpenWall, type Ring } from './common'

// 代官山 T-SITE, the Tsutaya bookstore campus on Kyu-Yamate-dori by Klein
// Dytham Architecture (2011): three low white pavilions set among old
// zelkova and camphor trees that were kept, joined by short bridges clad in
// stainless steel battens, with the "Magazine Street" running through
// them. Each pavilion is full-height glass on the ground floor, thin silver
// mullions and the warm wooden bookshelves showing through, and above it a
// deep screen of white glass-fibre-reinforced concrete blocks woven from
// interlocking T's, Tsutaya's logo turned into a basket weave. The name
// 蔦屋書店 / TSUTAYA BOOKS sits in white letters on the glass over the doors.
// Benches and tables with patio heaters stand outside by Starbucks (in
// pavilion 3), and the shop is open 7:00 to 26:00, so after dark the glass
// glows amber and the lattice is lit from inside.
//
// Modelled from photos (architects' and press photos of the facade, the
// shop's own photos of the Magazine Street and Anjin) and the map's own
// outlines of the three pavilions (OSM names 蔦屋書店1/2/3).

const NAME = /^蔦屋書店[123]$/
/** Ground floor height, then the lattice up past the roof as a parapet. */
const GLASS_TOP = 4.4
const PARAPET = 1.1
const OUT = 0.07
/** One lattice repeat, in meters. */
const WEAVE = 2.4
/** Glass bay width. */
const BAY = 1.8

type Building = MapTile['buildings'][number]

/** The woven-T screen: white T blocks, each pair interlocking, with the
 *  dark glass behind showing through the gaps (lit at night). */
function paintLattice() {
  const PX = 160
  const s = PX // one weave repeat = WEAVE m
  const [color, c] = canvas(s, s)
  const [glow, e] = canvas(s, s)
  // The glass and the room behind the screen.
  c.fillStyle = '#262c31'
  c.fillRect(0, 0, s, s)
  e.fillStyle = '#000'
  e.fillRect(0, 0, s, s)
  e.fillStyle = 'rgba(255,214,150,0.85)'
  e.fillRect(0, 0, s, s)
  // Four T's per repeat: two upright, two upside down, interlocking.
  const u = s / 4
  const t = u * 0.62 // bar thickness
  const T = (x: number, y: number, flip: boolean) => {
    // Bar: 2u wide; stem: down (or up) 1u.
    const parts: [number, number, number, number][] = flip
      ? [
          [x - u, y + u - t, 2 * u, t],
          [x - t / 2, y - u * 0.2, t, u * 1.2 - t],
        ]
      : [
          [x - u, y, 2 * u, t],
          [x - t / 2, y + t, t, u * 1.2 - t],
        ]
    for (const [px, py, w, h] of parts) {
      // Lit faces, shadow and the white face.
      c.fillStyle = 'rgba(0,0,0,0.35)'
      c.fillRect(px + 4, py + 5, w, h)
      c.fillStyle = '#f4f3ef'
      c.fillRect(px, py, w, h)
      c.fillStyle = '#ffffff'
      c.fillRect(px, py, w, 3)
      c.fillStyle = '#d6d5d0'
      c.fillRect(px, py + h - 4, w, 4)
      c.fillRect(px + w - 3, py, 3, h)
      e.fillStyle = '#000'
      e.fillRect(px - 1, py - 1, w + 2, h + 2)
    }
  }
  for (let row = 0; row < 3; row++)
    for (let col = -1; col < 3; col++) {
      const x = col * 2 * u + (row % 2 ? u : 0) + u
      const y = row * u * 1.5 - u * 0.5
      T(x, y, false)
      T(x + u, y + u * 0.75, true)
    }
  return { tc: texture(color, true), tg: texture(glow, true) }
}

/** The ground floor: tall glass in thin silver frames, bookshelves and warm
 *  light inside. */
function paintGlass() {
  const PX = 64
  const w = 4 * BAY * PX
  const h = GLASS_TOP * PX
  const [color, c] = canvas(w, h)
  const [glow, e] = canvas(w, h)
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#4d5a63')
  g.addColorStop(1, '#6f7a80')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  e.fillStyle = '#000'
  e.fillRect(0, 0, w, h)
  const rand = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1
  // Shelves of books behind the glass: wooden uprights, rows of coloured
  // spines, a warm ceiling glow.
  for (let bay = 0; bay < 4; bay++) {
    const x0 = bay * BAY * PX
    c.fillStyle = 'rgba(122,84,52,0.85)'
    c.fillRect(x0 + 10, h * 0.2, BAY * PX - 20, h * 0.8)
    for (let r = 0; r < 5; r++) {
      const y = h * 0.24 + r * h * 0.14
      let x = x0 + 14
      while (x < x0 + BAY * PX - 16) {
        const bw = 4 + rand(x + r * 7 + bay) * 6
        const hue = Math.floor(rand(x * 3 + r) * 360)
        c.fillStyle = `hsl(${hue},${30 + rand(x) * 35}%,${40 + rand(x + 1) * 30}%)`
        c.fillRect(x, y + (h * 0.12 - h * 0.1 * (0.7 + rand(x + 2) * 0.3)), bw, h * 0.1 * (0.7 + rand(x + 2) * 0.3))
        x += bw + 1
      }
      c.fillStyle = 'rgba(90,60,36,0.95)'
      c.fillRect(x0 + 10, y + h * 0.12, BAY * PX - 20, 4)
    }
    e.fillStyle = 'rgba(255,205,140,0.55)'
    e.fillRect(x0 + 8, h * 0.08, BAY * PX - 16, h * 0.9)
  }
  // Reflections of sky and trees in the low-E glass.
  c.fillStyle = 'rgba(210,228,240,0.16)'
  c.beginPath()
  c.moveTo(0, h)
  c.lineTo(w * 0.3, 0)
  c.lineTo(w * 0.48, 0)
  c.lineTo(w * 0.18, h)
  c.fill()
  c.fillStyle = 'rgba(60,90,60,0.18)'
  c.fillRect(0, 0, w, h * 0.18)
  // Thin silver mullions and a transom.
  c.fillStyle = '#d9dcde'
  for (let x = 0; x <= w; x += BAY * PX) c.fillRect(x - 3, 0, 6, h)
  c.fillRect(0, 0, w, 6)
  c.fillRect(0, h - 5, w, 5)
  return { tc: texture(color, true), tg: texture(glow, true) }
}

/** The flat roof: pale concrete slabs, a strip of skylights over the
 *  Magazine Street and a few rooftop units. */
function paintRoof() {
  const [cv, c] = canvas(256, 256)
  c.fillStyle = '#dedcd5'
  c.fillRect(0, 0, 256, 256)
  c.strokeStyle = 'rgba(120,118,110,0.35)'
  c.lineWidth = 2
  for (let k = 0; k <= 256; k += 64) {
    c.beginPath()
    c.moveTo(k, 0)
    c.lineTo(k, 256)
    c.moveTo(0, k)
    c.lineTo(256, k)
    c.stroke()
  }
  c.fillStyle = '#7f96a6'
  c.fillRect(100, 20, 56, 216)
  c.fillStyle = 'rgba(255,255,255,0.35)'
  for (let y = 24; y < 236; y += 18) c.fillRect(102, y, 52, 3)
  return texture(cv, true)
}

/** Stainless steel battens on the bridges between the pavilions. */
function paintBattens() {
  const [color, c] = canvas(128, 128)
  for (let x = 0; x < 128; x += 8) {
    const g = c.createLinearGradient(x, 0, x + 8, 0)
    g.addColorStop(0, '#c9ccce')
    g.addColorStop(0.5, '#f1f2f3')
    g.addColorStop(1, '#9fa3a6')
    c.fillStyle = g
    c.fillRect(x, 0, 7, 128)
    c.fillStyle = '#5d6266'
    c.fillRect(x + 7, 0, 1, 128)
  }
  return texture(color, true)
}

/** 蔦屋書店 / TSUTAYA BOOKS in white on the glass, with the pavilion number. */
function paintName(n: number) {
  const [cv, c] = canvas(1024, 256)
  c.clearRect(0, 0, 1024, 256)
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.font = '500 132px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'
  c.fillText('蔦屋書店', 512, 150)
  c.font = '600 46px "Futura", "Avenir Next", "Helvetica Neue", Arial, sans-serif'
  c.fillText('T S U T A Y A   B O O K S', 512, 222)
  c.font = '500 40px "Hiragino Sans", "Noto Sans JP", sans-serif'
  c.textAlign = 'left'
  c.fillText(`${n}号館`, 24, 60)
  return texture(cv)
}

interface Pavilion {
  tile: MapTile
  b: Building
  n: number
}

interface Built {
  group: THREE.Group
  glowMats: THREE.MeshLambertMaterial[]
  heat: THREE.MeshBasicMaterial
  dispose(): void
}

/** The pavilions by their map names, and the short bridges between them. */
function find(tiles: MapTile[]) {
  const pav: Pavilion[] = []
  const seen = new Set<string>()
  for (const tile of tiles)
    for (const poi of tile.pois) {
      if (!NAME.test(poi.name)) continue
      const b = tile.buildings.find((o) => inside(ringOf(o.p), poi.x, poi.y))
      if (!b) continue
      const key = b.p.join(',')
      if (seen.has(key)) continue
      seen.add(key)
      pav.push({ tile, b, n: Number(poi.name.slice(-1)) })
    }
  if (!pav.length) return null
  const rings = pav.map((p) => ringOf(p.b.p))
  const bridges: { tile: MapTile; b: Building }[] = []
  for (const tile of new Set(pav.map((p) => p.tile)))
    for (const b of tile.buildings) {
      const key = b.p.join(',')
      if (seen.has(key)) continue
      const r = ringOf(b.p)
      const xs = r.map((q) => q[0])
      const ys = r.map((q) => q[1])
      if (Math.max(...xs) - Math.min(...xs) > 9 || Math.max(...ys) - Math.min(...ys) > 9) continue
      const cx = xs.reduce((a, v) => a + v, 0) / xs.length
      const cy = ys.reduce((a, v) => a + v, 0) / ys.length
      const touching = rings.filter((g) => g.some((_, i) => segDist(cx, cy, ...g[i], ...g[(i + 1) % g.length]) < 6)).length
      if (touching >= 2) {
        seen.add(key)
        bridges.push({ tile, b })
      }
    }
  return { pav, bridges }
}

/** Building 2's front door (the middle of its longest open wall, under
 *  the name), for walking in (see interior.ts, interiors/tsite.ts). */
export function tsiteDoor(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null {
  const found = map && find(tiles)
  const p2 = found?.pav.find((p) => p.n === 2)
  if (!map || !p2) return null
  const ring = ringOf(p2.b.p)
  const front = openWalls(map, p2.tile, p2.b, 6).sort((p, q) => q.len - p.len)[0]
  if (!front) return null
  const at: [number, number] = [(front.l[0] + front.r[0]) / 2, (front.l[1] + front.r[1]) / 2]
  const room = fitRoom(ring, front, at, 13, 20)
  const z = tileGroundAt(p2.tile, at[0] + front.n[0] * 1.2, at[1] + front.n[1] * 1.2)
  return { id: 'tsite', x: at[0], y: at[1], z, ux: room.ux, uy: room.uy, front: front.len, room: { a0: room.a0, a1: room.a1, depth: room.depth } }
}

/** A flat panel standing just outside a wall, facing out. */
function wallPanel(w: OpenWall, along: number, width: number, y0: number, y1: number, out: number) {
  const dx = (w.r[0] - w.l[0]) / w.len
  const dy = (w.r[1] - w.l[1]) / w.len
  const mx = w.l[0] + dx * along + w.n[0] * out
  const my = w.l[1] + dy * along + w.n[1] * out
  const geo = new THREE.PlaneGeometry(width, y1 - y0)
  // Plane faces +Z; turn it to face the wall's outward normal.
  geo.rotateY(Math.atan2(w.n[0], w.n[1]))
  geo.translate(mx, (y0 + y1) / 2, my)
  return geo
}

function build(map: GameMap, found: NonNullable<ReturnType<typeof find>>, uniforms: ReturnType<typeof seeThroughUniforms>): Built {
  const bin = new Bin()
  const group = new THREE.Group()
  group.name = 'tsite'
  const glowMats: THREE.MeshLambertMaterial[] = []
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
    bin.add(geo)
    const mesh = new THREE.Mesh(geo, m)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const lattice = paintLattice()
  const glass = paintGlass()
  bin.add(lattice.tc)
  bin.add(lattice.tg)
  bin.add(glass.tc)
  bin.add(glass.tg)
  const battens = bin.add(paintBattens())
  const heat = bin.add(new THREE.MeshBasicMaterial({ color: '#ff7a2a', toneMapped: false }))
  const steel = bin.add(new THREE.MeshLambertMaterial({ color: '#8c9196' }))
  const wood = bin.add(new THREE.MeshLambertMaterial({ color: '#8a6343' }))
  const white = bin.add(new THREE.MeshLambertMaterial({ color: '#efeee9' }))
  const roofTex = bin.add(paintRoof())

  for (const { tile, b, n } of found.pav) {
    const ring: Ring = ringOf(b.p)
    if (ring.length < 3) continue
    const base = buildingBase(b.p, (x, y) => tileGroundAt(tile, x, y))
    const top = base + b.h
    const lit = (t: { tc: THREE.Texture; tg: THREE.Texture }) => {
      const m = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: t.tc, emissive: '#ffffff', emissiveMap: t.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, base))
      glowMats.push(m)
      return m
    }
    add(band(ring, base, base + GLASS_TOP, OUT, 4 * BAY, GLASS_TOP), lit(glass))
    // A slim white soffit between the glass and the screen.
    add(band(ring, base + GLASS_TOP, base + GLASS_TOP + 0.3, OUT + 0.18, 4, 1), bin.add(seeThrough(white.clone(), uniforms, base)))
    add(band(ring, base + GLASS_TOP + 0.3, top + PARAPET, OUT + 0.22, WEAVE, WEAVE), lit(lattice))
    // The roof sits a little above the map's own (which would flicker
    // through it otherwise), inside the lattice parapet.
    const roof = roofGeometry(ring, top + 0.2)
    const uv = roof.attributes.position
    const uvs: number[] = []
    for (let i = 0; i < uv.count; i++) uvs.push(uv.getX(i) / 24, uv.getZ(i) / 24)
    roof.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    add(roof, bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: roofTex }), uniforms, base)), false)
    // The name on the glass over the door, on the longest open wall.
    const walls = openWalls(map, tile, b, 6).sort((p, q) => q.len - p.len)
    const front = walls[0]
    if (front) {
      const t = bin.add(paintName(n))
      const m = bin.add(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }))
      add(wallPanel(front, front.len / 2, 4.2, base + 2.95, base + 4.0, OUT + 0.03), m, false)
      // Glass doors under it: a darker pair with steel push bars.
      const doors = bin.add(new THREE.MeshLambertMaterial({ color: '#2f3a40', transparent: true, opacity: 0.75 }))
      add(wallPanel(front, front.len / 2, 2.4, base, base + 2.6, OUT + 0.02), doors, false)
      for (const s of [-0.35, 0.35]) add(wallPanel(front, front.len / 2 + s, 0.05, base + 0.9, base + 1.9, OUT + 0.06), steel, false)
    }
    // Pavilion 3 has Starbucks: tables with patio heaters on the terrace.
    if (n === 3 && walls.length) {
      const w = walls.find((x) => x !== front) ?? front
      const dx = (w.r[0] - w.l[0]) / w.len
      const dy = (w.r[1] - w.l[1]) / w.len
      const tableTop = bin.add(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16))
      const leg = bin.add(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6))
      const chair = bin.add(new THREE.BoxGeometry(0.42, 0.45, 0.42))
      const pole = bin.add(new THREE.CylinderGeometry(0.05, 0.08, 2.2, 8))
      const hood = bin.add(new THREE.ConeGeometry(0.45, 0.25, 12))
      const flame = bin.add(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8))
      const count = Math.min(5, Math.floor(w.len / 3.2))
      for (let k = 0; k < count; k++) {
        const s = (k + 0.5) * (w.len / count)
        const x = w.l[0] + dx * s + w.n[0] * 2.4
        const y = w.l[1] + dy * s + w.n[1] * 2.4
        const g = groundAt(map, x, y)
        const tbl = new THREE.Group()
        tbl.position.set(x, g, y)
        const tt = new THREE.Mesh(tableTop, steel)
        tt.position.y = 0.74
        const tl = new THREE.Mesh(leg, steel)
        tl.position.y = 0.37
        tbl.add(tt, tl)
        for (const a of [0, Math.PI]) {
          const ch = new THREE.Mesh(chair, wood)
          ch.position.set(Math.cos(a + 0.3) * 0.75, 0.23, Math.sin(a + 0.3) * 0.75)
          ch.castShadow = true
          tbl.add(ch)
        }
        tt.castShadow = true
        group.add(tbl)
        if (k % 2 === 0) {
          const hx = x + dx * 1.5
          const hy = y + dy * 1.5
          const hg = groundAt(map, hx, hy)
          const p = new THREE.Mesh(pole, steel)
          p.position.set(hx, hg + 1.1, hy)
          const hd = new THREE.Mesh(hood, steel)
          hd.position.set(hx, hg + 2.3, hy)
          const f = new THREE.Mesh(flame, heat)
          f.position.set(hx, hg + 1.75, hy)
          p.castShadow = true
          group.add(p, hd, f)
        }
      }
    }
  }
  // The bridges: stainless battens, glass at the bottom.
  for (const { tile, b } of found.bridges) {
    const ring = ringOf(b.p)
    if (ring.length < 3) continue
    const base = buildingBase(b.p, (x, y) => tileGroundAt(tile, x, y))
    const top = base + Math.max(4, b.h)
    const m = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: battens, side: THREE.DoubleSide }), uniforms, base))
    add(band(ring, base + GLASS_TOP, top + PARAPET, OUT + 0.05, 1, 1), m)
    const gm = bin.add(seeThrough(new THREE.MeshLambertMaterial({ map: glass.tc, emissive: '#ffffff', emissiveMap: glass.tg, emissiveIntensity: 0, side: THREE.DoubleSide }), uniforms, base))
    glowMats.push(gm)
    add(band(ring, base, base + GLASS_TOP, OUT, 4 * BAY, GLASS_TOP), gm)
    add(roofGeometry(ring, top + 0.2), bin.add(seeThrough(new THREE.MeshLambertMaterial({ color: '#d4d3cd' }), uniforms, base)), false)
  }
  return { group, glowMats, heat, dispose: () => bin.dispose() }
}

export function TSite({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const found = useMemo(() => find(tiles), [tiles])
  const key = found ? found.pav.map((p) => p.b.p.join(',')).join('|') + '#' + found.bridges.length : ''
  const uniforms = useMemo(() => seeThroughUniforms(), [])
  const built = useMemo(
    () => (found && typeof document !== 'undefined' ? build(map, found, uniforms) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, uniforms],
  )
  useEffect(() => () => built?.dispose(), [built])
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    const { x, y } = focus.current
    uniforms.uPlayer.value.set(x, groundAt(map, x, y) + 1.0, y)
    uniforms.uCam.value.copy(camera.position)
  })
  useEffect(() => {
    if (!built) return
    // Open 7:00 to 26:00: lit a little by day, glowing amber after dark.
    for (const m of built.glowMats) m.emissiveIntensity = 0.12 + night * 0.8
    built.heat.color.set(night > 0.3 ? '#ff7a2a' : '#c9632e')
  }, [built, night])
  return built ? <primitive object={built.group} /> : null
}
