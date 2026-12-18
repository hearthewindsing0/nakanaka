import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { presetFor, randomAvatar, type Avatar } from '../../game/avatar'
import type { FaceKey } from '../../game/people3d/expressions'
import { Person3D } from '../../game/people3d/Person3D'
import { LOW_POWER } from '../../game/quality'
import { Cabin, ROW, SEAT_X, WALL, Wing, YourTray, wallTexture } from './cabin'
import { Blocks, CityLights, cityAvenues, seeded, type Block } from './city'
import { LOOK, applyLook, damp, stepOf, turnToward, type Cue } from './cue'
import { FerrisWheel, GlowPoints, Moon, Skytree, Stars, TokyoTowerLit, beacons, cloudTexture, trafficStreams, type LightPoint } from './lights'

// Prologue A, "Window seat": the last minutes of a night flight into
// Haneda, seen from your window seat. Nodoka (c005, the Japan Foundation
// coordinator who has Tuesday lunch at Tonchan) is in the seat beside you.
// Tokyo slides by below: streets of light, traffic flowing on the
// avenues, red beacons blinking on the towers, the Skytree far off, the
// Rainbow Bridge and the Odaiba wheel across the bay. As the conversation
// ends the flaps run out, the plane banks and Tokyo Tower comes into the
// window. Drag to look around the cabin (cabin.tsx has its parts).

const EYE = new THREE.Vector3(-0.38, 1.1, 0.06)
/** Window centers along the wall (z), one per row. */
const WIN_Z = Array.from({ length: 18 }, (_, k) => EYE.z - 0.07 - (k - 3) * ROW)
const WIN_W = 0.315
const WIN_H = 0.405
const WIN_Y = 1.14

/** The city repeats every TILE metres along the flight path; the bay
 *  (dark water with ships) lies beyond SHORE, out past the left wing. */
const TILE = 6000
const SHORE = -6500
const CITY_SEED = 7

const NODOKA: Avatar = {
  ...presetFor('woman'),
  build: 'slim',
  height: 'average',
  skin: '#f2cdb4',
  eyes: 'round',
  hair: 'bob',
  hairColor: '#36211d',
  outfit: 'tee',
  top: '#c54b43',
  bottom: '#2c3550',
  accent: '#7a5c48',
  glasses: 'none',
  hat: 'none',
  backpack: false,
  name: 'Nodoka',
  kana: 'のどか',
}

/** Who else is on the flight: row, seat column, and whether they're asleep. */
const PASSENGERS: { row: number; col: number; asleep?: boolean; low?: boolean }[] = [
  { row: 0, col: 3, asleep: true, low: true },
  { row: 0, col: 4, low: true },
  { row: 1, col: 0, low: true },
  { row: 1, col: 2, low: true },
  { row: 1, col: 4 },
  { row: 2, col: 1 },
  { row: 2, col: 3, asleep: true, low: true },
  { row: 3, col: 0, asleep: true },
  { row: 3, col: 2 },
  { row: 3, col: 4, low: true },
  { row: 4, col: 1 },
  { row: 4, col: 3 },
  { row: 5, col: 0 },
  { row: 5, col: 4 },
  { row: 6, col: 2 },
]
const ASLEEP: Partial<Record<FaceKey, number>> = { blink: 1 }

function Passengers() {
  const people = useMemo(() => {
    const r = seeded(41)
    return PASSENGERS.map((p) => {
      const avatar = randomAvatar(presetFor(r() < 0.5 ? 'man' : 'woman'), r)
      // The long skirt meshes are cut for a standing pose.
      if (avatar.outfit === 'dress' || avatar.outfit === 'skirt') avatar.outfit = 'shirt'
      return { ...p, avatar: { ...avatar, name: '', kana: '', hat: 'none' as const, backpack: false } }
    }).filter((p) => !LOW_POWER || p.low)
  }, [])
  return (
    <>
      {people.map((p, i) => (
        <group key={i} position={[SEAT_X[p.col], 0.15, -p.row * ROW - 0.025]} rotation={[0, Math.PI + (p.asleep ? 0.09 : 0), 0]} scale={0.82}>
          <Person3D avatar={p.avatar} sit seatedRole="passenger" castShadow={false} face={p.asleep ? ASLEEP : undefined} timeScale={p.asleep ? 0.3 : 1} />
        </group>
      ))}
    </>
  )
}

/** Tall towers in clusters (a skyline every few kilometres), the red
 *  beacons on top of them, and traffic along the avenues: one tile's worth. */
function useCityLife() {
  return useMemo(() => {
    const r = seeded(19)
    const towers: Block[] = []
    for (let k = 0; k < 4; k++) {
      const cx = SHORE + 900 + r() * 7000
      const cz = -TILE / 2 + r() * TILE
      const n = 14 + Math.floor(r() * 22)
      for (let i = 0; i < n; i++) {
        const w = 25 + r() * 35
        towers.push({ x: cx + (r() - 0.5) * 700, z: cz + (r() - 0.5) * 700, w, d: w * (0.7 + r() * 0.5), h: 60 + r() ** 1.6 * 200 })
      }
    }
    // Scattered mid-rises everywhere else.
    for (let i = 0; i < 260; i++) {
      const w = 20 + r() * 25
      towers.push({ x: SHORE + 300 + r() * 8500, z: -TILE / 2 + r() * TILE, w, d: w, h: 25 + r() * 50 })
    }
    const tall = towers.filter((b) => b.h > 80)
    const blink = beacons(tall.map((b) => ({ x: b.x, z: b.z, h: b.h })))
    const { avenuesX, avenuesZ } = cityAvenues(CITY_SEED, SHORE, 2500, TILE)
    const roads = [
      ...avenuesX.map((x) => ({ a: [x, 0, -TILE / 2] as [number, number, number], b: [x, 0, TILE / 2] as [number, number, number], cars: 90 })),
      ...avenuesZ.map((z) => ({ a: [SHORE, 0, z] as [number, number, number], b: [2500, 0, z] as [number, number, number], cars: 130 })),
    ]
    const cars = trafficStreams(roads)
    return { towers, lights: [...blink, ...cars] as LightPoint[] }
  }, [])
}

/** Necklace lights along the Rainbow Bridge's main cables and deck. */
function bridgeNecklace(half: number, deck: number, width: number): LightPoint[] {
  const out: LightPoint[] = []
  const top = deck + 76
  for (const x of [-width / 2 - 1, width / 2 + 1]) {
    for (let zz = -half * 1.6; zz <= half * 1.6; zz += 14) {
      const u = zz / half
      const y = Math.abs(u) <= 1 ? deck + 8 + (top - deck - 8) * u * u : top - ((Math.abs(zz) - half) / (half * 0.6)) * (top - deck)
      out.push({ p: [x, Math.max(deck, y), zz], color: '#eaf4ff' })
      out.push({ p: [x, deck, zz], color: '#ffd7a0' })
    }
  }
  for (const zz of [-half, half]) for (const x of [-width / 2 - 2, width / 2 + 2]) out.push({ p: [x, deck + 80, zz], color: '#ff2a1a', blink: true, phase: 0.3 })
  return out
}

/** While developing: ?hide=cabin,wing,city,... leaves parts out. */
const HIDE = import.meta.env.DEV ? (new URLSearchParams(location.search).get('hide') ?? '').split(',') : []
const shown = (k: string) => !HIDE.includes(k)

export function PlaneScene({ cue }: { cue: React.RefObject<Cue> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const outside = useRef<THREE.Group>(null)
  const landmarks = useRef<THREE.Group>(null)
  const clouds = useRef<THREE.Group>(null)
  const tower = useRef<THREE.Group>(null)
  const glance = useRef(0)
  const lean = useRef(1)
  const target = useMemo(() => new THREE.Vector3(), [])
  const flaps = useRef(0)
  const look = useRef(new THREE.Vector3(-1, -0.3, -0.25).normalize())
  const st = useRef({ alt: 1150, z: 0, bank: 0, end: 0 })
  const wall = useMemo(() => wallTexture(WIN_Z, WIN_Y, WIN_W, WIN_H), [])
  useEffect(() => () => wall.dispose(), [wall])
  const life = useCityLife()
  const necklace = useMemo(() => bridgeNecklace(290, 50, 30), [])
  const cloud = useMemo(() => {
    const map = cloudTexture()
    return new THREE.MeshBasicMaterial({ map, color: new THREE.Color('#ffb98a').multiplyScalar(0.095), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })
  }, [])
  useEffect(() => () => (cloud.map?.dispose(), cloud.dispose()), [cloud])
  const cloudSpots = useMemo(() => {
    const r = seeded(23)
    return Array.from({ length: 12 }, () => ({ x: -200 - r() * 2600, y: -140 - r() * 160, z: r() * 4000, s: 300 + r() * 500, a: r() * 6 }))
  }, [])
  const sky = useMemo(() => {
    // Deep blue overhead, the city's orange glow along the horizon.
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 256
    const g = c.getContext('2d')!
    const grd = g.createLinearGradient(0, 0, 0, 256)
    grd.addColorStop(0, '#02041a')
    grd.addColorStop(0.36, '#0c1440')
    grd.addColorStop(0.46, '#292956')
    grd.addColorStop(0.49, '#695076')
    grd.addColorStop(0.502, '#af6261')
    grd.addColorStop(0.525, '#241e3c')
    grd.addColorStop(1, '#020208')
    g.fillStyle = grd
    g.fillRect(0, 0, 4, 256)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    return new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false })
  }, [])
  useEffect(() => () => { sky.map?.dispose(); sky.dispose() }, [sky])
  // Ships in the bay, each a white masthead light and a red or green side.
  const ships = useMemo(() => {
    const r = seeded(4)
    return Array.from({ length: 30 }, () => [SHORE - 400 - r() * 5000, 0, (r() - 0.5) * TILE] as [number, number, number]).flatMap(
      (p, i): LightPoint[] => [
        { p: [p[0], 14, p[2]], color: '#fff6dc' },
        { p: [p[0] + 6, 6, p[2]], color: i % 2 ? '#ff3a2a' : '#3aff7a' },
      ],
    )
  }, [])

  useLayoutEffect(() => {
    camera.fov = 58
    camera.near = 0.05
    camera.far = 20000
    camera.updateProjectionMatrix()
  }, [camera])

  useFrame((_, dtRaw) => {
    const dt = stepOf(dtRaw)
    const c = cue.current
    c.t += dt
    const s = st.current
    // Descending toward the bay; when the talk ends, the flaps run out,
    // the plane banks left over the water and Tokyo Tower slides into view.
    if (c.ending) s.end += dt
    s.alt = Math.max(c.ending ? 380 : 620, s.alt - dt * (c.ending ? 22 : 4.5))
    s.z += dt * 75
    s.bank = damp(s.bank, c.ending ? -0.2 : -0.07, 0.6, dt)
    flaps.current = damp(flaps.current, c.ending ? 1 : 0.25, 0.4, dt)
    if (outside.current) {
      outside.current.position.set(0, -s.alt, (s.z + TILE / 2) % TILE - TILE / 2)
      outside.current.rotation.z = s.bank
    }
    if (landmarks.current) {
      landmarks.current.position.set(0, -s.alt, s.z)
      landmarks.current.rotation.z = s.bank
    }
    if (clouds.current) {
      clouds.current.rotation.z = s.bank
      clouds.current.children.forEach((m, i) => {
        const p = cloudSpots[i]
        m.position.set(p.x, p.y + (1150 - s.alt) * 0.15, ((p.z + s.z * 1.0) % 4000) - 3200)
      })
    }
    if (tower.current) {
      tower.current.visible = c.ending
      if (c.ending) tower.current.position.set(-1510, -s.alt - Math.sin(s.bank) * 1510, -1180 + s.end * 68)
    }
    // Where you look: out of the window, or at Nodoka. A little turbulence.
    const out = c.look === 'out'
    lean.current = damp(lean.current, out ? 1 : 0, 2.1, dt)
    glance.current = damp(glance.current, out ? 0 : 1, 3.4, dt)
    const leanIn = lean.current
    const bump = Math.sin(c.t * 7.3) * 0.0012 + Math.sin(c.t * 2.1) * 0.0025
    // Move closer to the pane during the establishing shot, then ease
    // back to give Nodoka some space. Keep headroom above the captions.
    camera.position.set(EYE.x - leanIn * (camera.aspect < 1 ? 0.067 : 0.085), EYE.y + bump + 0.064 - leanIn * 0.018, EYE.z)
    if (out) target.set(-1, c.ending ? -0.39 : -0.248, c.ending ? -0.49 : -0.32 + Math.sin(c.t * 0.24) * 0.05).add(camera.position)
    else if (camera.aspect < 1.15) target.set(0.3, .99, -.012)
    else target.set(0.3, 1.078, -.188)
    turnToward(look.current, camera.position, target, 1 - Math.exp(-2.65 * dt))
    camera.lookAt(target.copy(camera.position).add(look.current))
    // A phone held upright sees a narrow slice of a 58° (vertical) view:
    // Nodoka's face filled the screen. Open it up so she sits in her seat.
    const fov = camera.aspect < 1 ? 74 : 58
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    applyLook(camera, c, dt, LOOK.plane)
    camera.rotateZ(s.bank * 0.17)
  })

  return (
    <>
      <fog attach="fog" args={['#302444', 440, 8250]} />
      <ambientLight color="#554879" intensity={0.46} />
      <directionalLight position={[-2, 1.8, -1.2]} color="#ffe4c0" intensity={1.54} />
      <directionalLight position={[1.8, 1, 1.6]} color="#809dff" intensity={0.68} />
      <hemisphereLight args={['#a0b6ff', '#b77968', 0.91]} />
      {/* Nodoka's reading light, and the cool light from the windows. */}
      <spotLight position={[0.3, 2.05, 0.1]} angle={0.6} penumbra={0.7} intensity={6.4} distance={2.3} decay={1.4} color="#ffcf8a" castShadow shadow-mapSize={[1024, 1024]} target-position={[0.3, 0.6, 0.05]} />
      <pointLight position={[-0.5, 1.2, 0]} color="#9ab7ff" intensity={0.12} distance={2} />
      {/* City glow coming up through the windows onto the cabin wall side. */}
      <pointLight position={[WALL - 0.4, 0.6, -2]} color="#ffb27a" intensity={0.5} distance={4} />

      {shown('cabin') && <Cabin winZ={WIN_Z} winY={WIN_Y} winW={WIN_W} winH={WIN_H} wall={wall} />}
      {shown('tray') && <YourTray />}
      {shown('wing') && <Wing flaps={flaps} />}

      <group position={[0.3, 0.12, 0.01]} rotation={[0, Math.PI + 0.04, 0]} scale={0.82}>
        <Person3D avatar={NODOKA} sit seatedRole="seatmate" castShadow drive={() => ({ talking: cue.current.talking, expression: cue.current.expression, glance: glance.current })} />
      </group>
      {shown('people') && <Passengers />}

      {/* Outside: the night sky, the moon and stars. */}
      <mesh material={sky}>
        <sphereGeometry args={[15000, 64, 48]} />
      </mesh>
      {shown('stars') && <Stars radius={12000} count={LOW_POWER ? 900 : 2200} />}
      {shown('moon') && <Moon position={[-7000, 2600, -6500]} size={700} />}
      {/* The city (one tile, three times along the flight), its towers,
          traffic and beacons, and the bay with its ships. */}
      <group ref={outside}>
        {/* Keep the far edge soft against the sky gradient. */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[SHORE - 3200, -30, 0]}>
          <planeGeometry args={[6400, 17000]} />
          <meshBasicMaterial color="#191831" transparent opacity={0.38} depthWrite={false} />
        </mesh>
        <CityLights seed={CITY_SEED} x0={SHORE} x1={2500} tile={TILE} count={LOW_POWER ? 58000 : 110000} dot={24} />
        {[-TILE, 0, TILE].map((z) => (
          <group key={z} position={[0, 0, z]}>
            {shown('towers') && <Blocks blocks={life.towers} seed={3} />}
            {shown('cars') && <GlowPoints points={life.lights} size={9} intensity={1.4} />}
          </group>
        ))}
        <GlowPoints points={ships} size={14} />
      </group>
      {/* Landmarks, passed once: the Skytree far ahead, the Rainbow Bridge
          and the Odaiba wheel across the bay. */}
      <group ref={landmarks}>
        <Skytree position={[-4370, 0, -1690]} />
        <group position={[SHORE - 700, 0, -8200]} rotation={[0, Math.PI / 2, 0]}>
          <GlowPoints points={necklace} size={7} intensity={1.6} />
        </group>
        <FerrisWheel position={[SHORE - 1500, 0, -9300]} rotation={0.4} />
      </group>
      {/* Thin cloud below, lit orange by the city. */}
      <group ref={clouds}>
        {cloudSpots.map((p, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, p.a]} scale={[p.s, p.s * 0.6, 1]} material={cloud}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        ))}
      </group>
      <group ref={tower} visible={false}>
        <TokyoTowerLit position={[0, 0, 0]} />
      </group>
    </>
  )
}
