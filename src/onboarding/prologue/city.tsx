import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

// Night Tokyo for the prologue's backdrops: lit office blocks, the city's
// lights seen from the air, Tokyo Tower and the Rainbow Bridge. Built from
// a handful of instanced shapes so it's cheap on phones.

export function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
}

/** A facade of windows, some lit: used as both color and glow. */
function windowTexture(seed: number) {
  const r = seeded(seed)
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#0a0d12'
  g.fillRect(0, 0, 128, 256)
  for (let y = 4; y < 256; y += 12)
    for (let x = 4; x < 128; x += 10) {
      const lit = r()
      if (lit < 0.42) {
        g.globalAlpha = 1
        g.fillStyle = lit < 0.28 ? '#181e28' : '#223044'
        g.fillRect(x, y, 6, 7)
        continue
      }
      g.fillStyle = lit > 0.98 ? '#ff755c' : lit > 0.93 ? '#aed9f3' : lit > 0.7 ? '#ffdda6' : '#c48156'
      g.globalAlpha = 0.45 + r() * 0.55
      g.fillRect(x, y, 6, 7)
      g.fillStyle = '#1b2331'
      g.globalAlpha = 0.56
      if (lit < 0.65) g.fillRect(x, y, 6, 1 + Math.floor(lit * 13) % 4)
      if (x % 30 === 4) g.fillRect(x + 3, y, 1, 7)
    }
  g.globalAlpha = 1
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.NearestFilter
  return t
}

export interface Block {
  x: number
  z: number
  w: number
  d: number
  h: number
}

/** Office blocks with lit windows. */
export function Blocks({ blocks, seed = 1, base = 0 }: { blocks: Block[]; seed?: number; base?: number }) {
  const tex = useMemo(() => windowTexture(seed), [seed])
  const mat = useMemo(() => {
    const walls = new THREE.MeshStandardMaterial({ color: '#2a2f45', map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.25, roughness: 0.9 })
    // Roofs are dark: with the window texture on top too, blocks seen from
    // the plane read as flat grey boxes floating over the lights.
    const roof = new THREE.MeshStandardMaterial({ color: '#141724', roughness: 1 })
    // BoxGeometry faces: +x, -x, +y (roof), -y, +z, -z.
    return [walls, walls, roof, roof, walls, walls]
  }, [tex])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [])
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, mat, blocks.length)
    const o = new THREE.Object3D()
    blocks.forEach((b, i) => {
      o.position.set(b.x, base, b.z)
      o.scale.set(b.w, b.h, b.d)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.frustumCulled = false
    return m
  }, [geo, mat, blocks, base])
  useEffect(
    () => () => {
      tex.dispose()
      new Set(mat).forEach((m) => m.dispose())
      geo.dispose()
    },
    [tex, mat, geo],
  )
  return <primitive object={mesh} />
}

/** Random blocks filling a strip of land, leaving a road clear. */
export function blocksAlong(seed: number, z0: number, z1: number, xNear: number, xFar: number, hMin: number, hMax: number): Block[] {
  const r = seeded(seed)
  const out: Block[] = []
  for (const side of [-1, 1])
    for (let z = z0; z > z1; ) {
      const d = 14 + r() * 26
      let x = xNear
      while (x < xFar) {
        const w = 12 + r() * 24
        const h = hMin + r() ** 2 * (hMax - hMin)
        out.push({ x: side * (x + w / 2), z: z - d / 2, w, d: d - 3, h })
        x += w + 4 + r() * 10
      }
      z -= d + 3
    }
  return out
}

/** A city's lights seen from above: warm dots on a dark ground, thinning
 *  out at the edges, with a dark bay cut out of it. */
/** The big roads of a CityLights strip (same seed, same roads), so moving
 *  traffic can be laid along them. */
export function cityAvenues(seed: number, x0: number, x1: number, tile: number) {
  const r = seeded(seed * 31 + 7)
  const w = x1 - x0
  return {
    avenuesX: Array.from({ length: Math.round(w / 520) }, () => x0 + r() * w),
    avenuesZ: Array.from({ length: Math.round(tile / 520) }, () => -tile / 2 + r() * tile),
  }
}

/** Tokyo from the air at night, for a strip of land x0..x1 that repeats
 *  every `tile` metres along z (so a flight can loop it without a pop):
 *  a glowing street-grid ground texture for the far haze of light, and
 *  bright additive points on top for the sparkle up close. */
export function CityLights({ seed = 7, count = 26000, x0 = -6000, x1 = 3000, tile = 6000, dot = 7 }: { seed?: number; count?: number; x0?: number; x1?: number; tile?: number; dot?: number }) {
  const { geo, mat, ground } = useMemo(() => {
    const r = seeded(seed)
    const w = x1 - x0
    // Street grid: a few avenues (bright, orange) and many small streets.
    const { avenuesX, avenuesZ } = cityAvenues(seed, x0, x1, tile)
    const pos: number[] = []
    const col: number[] = []
    const warm = new THREE.Color('#ffc46b')
    const white = new THREE.Color('#fff4dc')
    const blue = new THREE.Color('#9fc8ff')
    const sodium = new THREE.Color('#ff9a3c')
    // A winding channel breaks up the grid, continuous across tiles.
    const river = (z: number) => x0 + w * (0.397 + 0.057 * Math.sin(z * Math.PI * 2 / tile) + 0.024 * Math.cos(z * Math.PI * 4 / tile))
    const push = (x: number, z: number, c: THREE.Color) => {
      if (c !== sodium && Math.abs(x - river(z)) < 100) return
      pos.push(x, 0, z)
      col.push(c.r, c.g, c.b)
    }
    while (pos.length / 3 < count) {
      const k = r()
      if (k < 0.3) {
        // Street lamps strung along an avenue.
        const along = r() < 0.5
        const a = along ? avenuesX[Math.floor(r() * avenuesX.length)] : avenuesZ[Math.floor(r() * avenuesZ.length)]
        if (along) push(a + (r() - 0.5) * 6, -tile / 2 + r() * tile, sodium)
        else push(x0 + r() * w, a + (r() - 0.5) * 6, sodium)
      } else {
        // Buildings and side streets on a loose 60 m grid.
        const gx = x0 + Math.round((r() * w) / 60) * 60 + (r() < 0.7 ? (r() - 0.5) * 8 : (r() - 0.5) * 60)
        const gz = -tile / 2 + Math.round((r() * tile) / 60) * 60 + (r() < 0.7 ? (r() - 0.5) * 60 : (r() - 0.5) * 8)
        push(gx, gz, r() < 0.72 ? warm : r() < 0.7 ? white : blue)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const dc = document.createElement('canvas')
    dc.width = dc.height = 32
    const g = dc.getContext('2d')!
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.25, 'rgba(255,255,255,0.75)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 32, 32)
    const mat = new THREE.PointsMaterial({ size: dot, map: new THREE.CanvasTexture(dc), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false })

    // The ground: dark blocks laced with lit streets, repeating along z.
    const gc = document.createElement('canvas')
    const m = 3 // metres per pixel
    gc.width = Math.round(w / m)
    gc.height = Math.round(tile / m)
    const gg = gc.getContext('2d')!
    gg.fillStyle = '#0a0812'
    gg.fillRect(0, 0, gc.width, gc.height)
    const px = (x: number) => (x - x0) / m
    const pz = (z: number) => (z + tile / 2) / m
    gg.globalCompositeOperation = 'lighter'
    for (let x = x0; x < x1; x += 60) {
      gg.fillStyle = `rgba(255,170,90,${0.05 + r() * 0.12})`
      gg.fillRect(px(x + (r() - 0.5) * 10), 0, 1, gc.height)
    }
    for (let z = -tile / 2; z < tile / 2; z += 60) {
      gg.fillStyle = `rgba(255,170,90,${0.05 + r() * 0.12})`
      gg.fillRect(0, pz(z + (r() - 0.5) * 10), gc.width, 1)
    }
    for (const x of avenuesX) {
      gg.fillStyle = 'rgba(255,150,60,0.32)'
      gg.fillRect(px(x) - 1, 0, 3, gc.height)
    }
    for (const z of avenuesZ) {
      gg.fillStyle = 'rgba(255,150,60,0.32)'
      gg.fillRect(0, pz(z) - 1, gc.width, 3)
    }
    // Blotches of brighter districts.
    for (let i = 0; i < 40; i++) {
      const cx = r() * gc.width
      const cy = r() * gc.height
      const rad = 60 + r() * 220
      const bl = gg.createRadialGradient(cx, cy, 0, cx, cy, rad)
      bl.addColorStop(0, 'rgba(255,190,120,0.16)')
      bl.addColorStop(1, 'rgba(255,190,120,0)')
      gg.fillStyle = bl
      gg.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
    }
    gg.globalCompositeOperation = 'source-over'
    for (let y = 0; y < gc.height; y++) {
      const x = px(river(y * m - tile / 2))
      const half = 94 / m
      gg.fillStyle = '#101832'
      gg.fillRect(x - half, y, 2 * half, 1)
      for (const sign of [-1, 1]) {
        gg.fillStyle = y % 5 === 0 ? '#ffb26d' : '#925148'
        gg.fillRect(x + half * sign, y, 2, 1)
      }
    }
    for (const z of avenuesZ) {
      gg.fillStyle = '#c27c47'
      gg.fillRect(px(river(z)) - 34, pz(z) - 1, 68, 3)
    }
    const ground = new THREE.CanvasTexture(gc)
    ground.colorSpace = THREE.SRGBColorSpace
    ground.wrapT = THREE.RepeatWrapping
    ground.repeat.set(1, 3)
    ground.anisotropy = 8
    return { geo, mat, ground }
  }, [seed, count, x0, x1, tile, dot])
  useEffect(
    () => () => {
      geo.dispose()
      mat.map?.dispose()
      mat.dispose()
      ground.dispose()
    },
    [geo, mat, ground],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, -1, 0]}>
        <planeGeometry args={[x1 - x0, tile * 3]} />
        <meshBasicMaterial map={ground} toneMapped={false} fog={false} />
      </mesh>
      {[-tile, 0, tile].map((z) => (
        <points key={z} position={[0, 0, z]} geometry={geo} material={mat} frustumCulled={false} />
      ))}
    </group>
  )
}

/** Tokyo Tower, lit orange at night (333 m; `scale` 1 = life size). */
export function TokyoTower({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const legs = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ff6a2a', fog: false }), [])
  const band = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff0c8', fog: false }), [])
  return (
    <group position={position} scale={scale}>
      {/* The splayed lower body, the main deck, the narrow upper body,
          the top deck and the antenna. */}
      <mesh position={[0, 75, 0]} material={legs}>
        <cylinderGeometry args={[14, 48, 150, 4, 1, true]} />
      </mesh>
      <mesh position={[0, 152, 0]} material={band}>
        <cylinderGeometry args={[16, 16, 9, 4]} />
      </mesh>
      <mesh position={[0, 200, 0]} material={legs}>
        <cylinderGeometry args={[6, 13, 96, 4, 1, true]} />
      </mesh>
      <mesh position={[0, 250, 0]} material={band}>
        <cylinderGeometry args={[7, 7, 6, 4]} />
      </mesh>
      <mesh position={[0, 290, 0]} material={legs}>
        <cylinderGeometry args={[1.2, 5, 80, 4]} />
      </mesh>
      <pointLight position={[0, 120, 0]} color="#ff7a3a" intensity={3} distance={600} decay={1} />
    </group>
  )
}

/** The Rainbow Bridge: two white towers, the deck and the lit cables
 *  between them. Runs along z, deck at `deck` m, towers at z = ±half. */
export function RainbowBridge({ z = 0, half = 290, deck = 50, width = 30 }: { z?: number; half?: number; deck?: number; width?: number }) {
  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e9eef7', emissive: '#c8d8ff', emissiveIntensity: 0.35 }), [])
  const cable = useMemo(() => new THREE.LineBasicMaterial({ color: '#d8ecff', transparent: true, opacity: 0.85, fog: false }), [])
  const lines = useMemo(() => {
    // Main cables: a catenary from tower top to tower top, then down to the
    // anchors; hangers down to the deck every 12 m.
    const top = deck + 76
    const pts: THREE.Vector3[] = []
    const seg: THREE.Vector3[] = []
    for (const x of [-width / 2 - 1, width / 2 + 1]) {
      const cy = (zz: number) => {
        const u = zz / half
        if (Math.abs(u) <= 1) return deck + 8 + (top - deck - 8) * u * u
        return top - ((Math.abs(zz) - half) / (half * 0.6)) * (top - deck)
      }
      for (let zz = -half * 1.6; zz <= half * 1.6; zz += 8) pts.push(new THREE.Vector3(x, Math.max(deck, cy(zz)), z + zz))
      for (let zz = -half * 1.6; zz <= half * 1.6; zz += 12) {
        seg.push(new THREE.Vector3(x, deck, z + zz), new THREE.Vector3(x, Math.max(deck, cy(zz)), z + zz))
      }
    }
    const main = new THREE.BufferGeometry().setFromPoints(pts)
    const hang = new THREE.BufferGeometry().setFromPoints(seg)
    return { main, hang, n: pts.length / 2 }
  }, [z, half, deck, width])
  useEffect(
    () => () => {
      white.dispose()
      cable.dispose()
      lines.main.dispose()
      lines.hang.dispose()
    },
    [white, cable, lines],
  )
  return (
    <group>
      {[-half, half].map((tz) => (
        <group key={tz} position={[0, 0, z + tz]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (width / 2 + 2), (deck + 80) / 2, 0]} material={white}>
              <boxGeometry args={[3.5, deck + 80, 5]} />
            </mesh>
          ))}
          {[deck + 20, deck + 50, deck + 78].map((y) => (
            <mesh key={y} position={[0, y, 0]} material={white}>
              <boxGeometry args={[width + 8, 4, 4]} />
            </mesh>
          ))}
        </group>
      ))}
      <lineSegments geometry={lines.hang} material={cable} />
      {/* The two main cables (each its own run of points). */}
      <MainCable geo={lines.main} n={lines.n} mat={cable} />
    </group>
  )
}

function MainCable({ geo, n, mat }: { geo: THREE.BufferGeometry; n: number; mat: THREE.LineBasicMaterial }) {
  const [a, b] = useMemo(() => {
    const p = geo.getAttribute('position') as THREE.BufferAttribute
    const half = (from: number) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(p.array as Float32Array).slice(from * 3, (from + n) * 3), 3))
      return g
    }
    return [half(0), half(n)]
  }, [geo, n])
  const [la, lb] = useMemo(() => [new THREE.Line(a, mat), new THREE.Line(b, mat)], [a, b, mat])
  return (
    <>
      <primitive object={la} />
      <primitive object={lb} />
    </>
  )
}

/** Street lamps in two rows along a road: small glowing heads on poles. */
export function Lamps({ z0, z1, x, every = 36, y = 9 }: { z0: number; z1: number; x: number; every?: number; y?: number }) {
  const mesh = useMemo(() => {
    const n = Math.floor((z0 - z1) / every) * 2
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb760' }), n)
    const o = new THREE.Object3D()
    let i = 0
    for (let z = z0; z > z1 && i < n; z -= every)
      for (const s of [-1, 1]) {
        o.position.set(s * x, y, z)
        o.updateMatrix()
        m.setMatrixAt(i++, o.matrix)
      }
    m.count = i
    m.frustumCulled = false
    return m
  }, [z0, z1, x, every, y])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    },
    [mesh],
  )
  return <primitive object={mesh} />
}
