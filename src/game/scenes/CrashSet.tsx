import { useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { Person3D } from '../people3d/Person3D'
import { Blk, noise, paint, useMats, useTextures } from '../walkins/Kit3D'
import { acting } from './acting'
import { sceneOf, useScene } from './director'
import { FRIEND_AVATAR } from './people'
import { SPOTS } from './spots'
import { toward, useCamera, type Shot, type V3 } from './stage'

// Sean's place: unit 212 at Residia Hinokichokoen (walkins/Residia3D.tsx
// draws the empty flat), furnished here for the story only, by lamplight,
// with the city at night outside. Local meters from the street door, heights
// from the 2F floor: [a, height, b]. The window is at b 3.4, the front door
// at b 13; the sofa stands along the wall at a 2.2.

/** On the sofa, and coming in at the door. */
const YOU: V3 = [2.86, 0, 5.85]
const SEAN: V3 = [2.86, 0, 4.95]
const YOU_DOOR: V3 = [4.95, 0, 12.3]
const SEAN_DOOR: V3 = [5.3, 0, 11.1]
const YOU_IN: V3 = [4.85, 0, 5.95]
const SEAN_IN: V3 = [3.55, 0, 4.3]
const SEAN_OFF: V3 = [4.65, 0, 7.5]
const YOU_ALONE: V3 = [2.86, 0, 5.4]
const YOU_WINDOW: V3 = [4.0, 0, 4.0]
/** The sofa's seat, under someone made to sit on a 45 cm chair. */
const SOFT = -0.02

const SHOTS: Record<string, Shot> = {
  door: { pos: [4.6, 1.5, 8.7], look: [5.1, 1.25, 12], fov: 34, wide: 26, to: { pos: [4.6, 1.5, 9], look: [5.1, 1.27, 12], over: 7 }, at: 'flat' },
  welcome: { pos: [5.3, 1.6, 12.72], look: [5.28, 1.5, 11.1], fov: 36, wide: 26, to: { pos: [5.3, 1.59, 12.6], look: [5.28, 1.5, 11.1], over: 6 }, at: 'flat' },
  room: { pos: [5.0, 1.6, 7.9], look: [3.3, 0.95, 4.7], fov: 42, wide: 38, to: { pos: [4.95, 1.52, 7.55], look: [3.3, 0.95, 4.7], over: 7 }, at: 'flat' },
  talk: { pos: [4.65, 1.22, 5.95], look: [2.92, 1.06, 4.95], fov: 34, wide: 28, to: { pos: [4.5, 1.2, 5.85], look: [2.92, 1.06, 5.0], over: 50 }, at: 'flat', face: true },
  lights: { pos: [3.6, 1.35, 4.2], look: [4.5, 1.35, 7.5], fov: 36, wide: 28, at: 'flat' },
  dark: { pos: [4.5, 1.15, 4.6], look: [2.9, 0.95, 5.35], fov: 34, wide: 30, to: { pos: [4.3, 1.12, 4.7], look: [2.9, 0.97, 5.35], over: 8 }, at: 'flat' },
  window: { pos: [4.25, 1.4, 6.4], look: [3.95, 1.4, 3.4], fov: 36, wide: 30, to: { pos: [4.35, 1.45, 7.6], look: [3.95, 1.4, 3.4], over: 10 }, at: 'flat' },
}

/** Akasaka at half past two: most windows dark, red lights on the towers. */
function cityTex() {
  return paint(2048, 1024, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#0a1024')
    sky.addColorStop(0.55, '#1c2444')
    sky.addColorStop(0.8, '#4a3b56')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    const row = (n: number, base: number, tall: number, color: string, lit: number, seed: number) => {
      for (let i = 0; i < n; i++) {
        const bw = (w / n) * (0.75 + noise(seed + i) * 0.5)
        const x = (i / n) * w
        const top = h * base - noise(seed + i * 7) * h * tall
        c.fillStyle = color
        c.fillRect(x, top, bw, h - top)
        for (let y = top + 12; y < h; y += 17)
          for (let q = x + 8; q < x + bw - 12; q += 15) {
            const r = noise(q * 3.1 + y * 7.7 + seed)
            if (r > lit) continue
            c.fillStyle = r < lit * 0.25 ? '#bfd4ff' : r < lit * 0.7 ? '#ffd79a' : '#8a6f58'
            c.fillRect(q, y, 8, 9)
          }
        if (noise(seed + i * 7) > 0.6) {
          c.fillStyle = '#ff4038'
          for (const q of [x + 4, x + bw - 8]) {
            c.beginPath()
            c.arc(q, top - 2, 4, 0, Math.PI * 2)
            c.fill()
          }
        }
      }
    }
    row(17, 0.5, 0.28, '#171d38', 0.1, 11)
    row(13, 0.68, 0.24, '#10152a', 0.14, 47)
    row(10, 0.86, 0.14, '#0a0d1c', 0.16, 93)
  })
}

/** A gig poster and a guitar: what Sean put up first. */
function posterTex() {
  return paint(256, 360, (c) => {
    c.fillStyle = '#e8dcc0'
    c.fillRect(0, 0, 256, 360)
    c.fillStyle = '#c23b2c'
    c.beginPath()
    c.arc(128, 145, 82, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#22304c'
    c.beginPath()
    c.moveTo(20, 250)
    c.lineTo(100, 130)
    c.lineTo(150, 205)
    c.lineTo(185, 165)
    c.lineTo(240, 250)
    c.fill()
    c.textAlign = 'center'
    c.font = '900 42px sans-serif'
    c.fillText('東京', 128, 304)
    c.font = '700 18px sans-serif'
    c.fillText('LIVE  LOUD  LATE', 128, 336)
  })
}

const SOCKS = { shoes: '#ece8de' }

/** What's in the flat. */
function Flat({ night }: { night: 'lamp' | 'dark' }) {
  const tex = useTextures(() => ({ city: cityTex(), poster: posterTex() }), [])
  const m = useMats(
    () => ({
      city: new THREE.MeshBasicMaterial({ map: tex.city, fog: false, toneMapped: false }),
      poster: new THREE.MeshLambertMaterial({ map: tex.poster }),
      sofa: new THREE.MeshLambertMaterial({ color: '#42566b' }),
      cushion: new THREE.MeshLambertMaterial({ color: '#4d637a' }),
      mustard: new THREE.MeshLambertMaterial({ color: '#d39a35' }),
      blanket: new THREE.MeshLambertMaterial({ color: '#b65b45' }),
      pillow: new THREE.MeshLambertMaterial({ color: '#f1ece0' }),
      wood: new THREE.MeshLambertMaterial({ color: '#9a6a43' }),
      dark: new THREE.MeshLambertMaterial({ color: '#23262d' }),
      wall: new THREE.MeshLambertMaterial({ color: '#efe9dd', side: THREE.DoubleSide }),
      curtain: new THREE.MeshLambertMaterial({ color: '#6b7d77' }),
      rug: new THREE.MeshLambertMaterial({ color: '#a9805f' }),
      shade: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
      shadeOff: new THREE.MeshLambertMaterial({ color: '#cdbfa6' }),
      green: new THREE.MeshLambertMaterial({ color: '#466f45', side: THREE.DoubleSide }),
      pot: new THREE.MeshLambertMaterial({ color: '#d9d2c5' }),
      white: new THREE.MeshLambertMaterial({ color: '#e9e9e6' }),
      guitar: new THREE.MeshLambertMaterial({ color: '#c67f38' }),
      red: new THREE.MeshLambertMaterial({ color: '#b8402f' }),
      can: new THREE.MeshLambertMaterial({ color: '#c9ced4' }),
    }),
    [tex],
  )
  const lamp = night === 'lamp'
  const books = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ w: 0.025 + noise(i) * 0.02, h: 0.19 + noise(i * 3) * 0.08, c: ['#b8402f', '#d39a35', '#42566b', '#e9e0cc', '#466f45'][i % 5] })), [])
  const shelf = useMemo(() => books.map((_, i) => books.slice(0, i).reduce((n, b) => n + b.w * 2 + 0.006, 0)), [books])
  return (
    <group>
      {/* The city outside, and what frames it. */}
      <mesh position={[4.1, 2.2, -4]} material={m.city}>
        <planeGeometry args={[18, 9]} />
      </mesh>
      <Blk a={4.1} b={3.4} ha={1.9} hb={0.06} h={0.45} y={2.25} mat={m.wall} />
      {[3.6, 4.4].map((a) => (
        <Blk key={a} a={a} b={3.4} ha={0.03} hb={0.04} h={2.25} mat={m.white} />
      ))}
      <mesh position={[4.1, 2.7, 8.2]} rotation-x={Math.PI / 2} material={m.wall}>
        <planeGeometry args={[3.8, 9.6]} />
      </mesh>
      {[2.5, 2.62, 2.74, 2.86, 5.46, 5.58, 5.7, 5.82].map((a, i) => (
        <mesh key={a} position={[a, 1.25, 3.58 + (i % 2) * 0.03]} material={m.curtain}>
          <cylinderGeometry args={[0.07, 0.08, 2.4, 10]} />
        </mesh>
      ))}
      <Blk a={4.1} b={3.58} ha={1.8} hb={0.02} h={0.03} y={2.45} mat={m.dark} />
      {/* The sofa, a cushion, and your bed for the night. */}
      <Blk a={2.78} b={5.4} ha={0.43} hb={1.12} h={0.3} y={0.08} mat={m.sofa} />
      <Blk a={2.38} b={5.4} ha={0.11} hb={1.12} h={0.72} y={0.08} mat={m.sofa} />
      {[4.27, 6.53].map((b) => (
        <Blk key={b} a={2.72} b={b} ha={0.46} hb={0.1} h={0.52} y={0.08} mat={m.sofa} />
      ))}
      {[4.9, 5.9].map((b) => (
        <Blk key={b} a={2.86} b={b} ha={0.36} hb={0.49} h={0.08} y={0.36} mat={m.cushion} />
      ))}
      <mesh position={[2.64, 0.62, 6.25]} rotation={[0.1, 0.2, 0.35]} material={m.mustard} castShadow>
        <boxGeometry args={[0.12, 0.36, 0.36]} />
      </mesh>
      {!lamp && (
        <>
          <Blk a={2.8} b={4.62} ha={0.26} hb={0.2} h={0.13} y={0.45} mat={m.pillow} />
          <Blk a={2.85} b={6.12} ha={0.32} hb={0.27} h={0.12} y={0.44} mat={m.blanket} />
        </>
      )}
      {/* The rug, the low table, tonight's water and yesterday's can. */}
      <Blk a={3.85} b={5.4} ha={0.85} hb={1.05} h={0.012} y={0.004} mat={m.rug} />
      <Blk a={3.85} b={5.4} ha={0.27} hb={0.5} h={0.035} y={0.33} mat={m.wood} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Blk key={`${x}${z}`} a={3.85 + x * 0.22} b={5.4 + z * 0.43} ha={0.02} hb={0.02} h={0.33} mat={m.wood} />))}
      {[[3.78, 5.2, 0.12, 0.033], [3.9, 5.66, 0.11, 0.03]].map(([a, b, h, r]) => (
        <mesh key={b} position={[a, 0.365 + h / 2, b]} material={m.can}>
          <cylinderGeometry args={[r, r, h, 14]} />
        </mesh>
      ))}
      <Blk a={3.95} b={5.38} ha={0.1} hb={0.14} h={0.02} y={0.365} mat={m.red} />
      {/* The TV across from it, the bookshelf, the fridge. */}
      <Blk a={5.72} b={5.4} ha={0.2} hb={0.7} h={0.4} mat={m.wood} />
      <Blk a={5.78} b={5.4} ha={0.02} hb={0.52} h={0.58} y={0.46} mat={m.dark} />
      <Blk a={5.7} b={7.05} ha={0.28} hb={0.28} h={1.5} mat={m.white} />
      <group position={[2.42, 1.62, 4.55]}>
        <Blk a={0} b={0.3} ha={0.12} hb={0.42} h={0.03} y={-0.03} mat={m.wood} />
        {books.map((b, i) => (
          <mesh key={i} position={[0, b.h / 2, shelf[i] + b.w - 0.08]}>
            <boxGeometry args={[0.15, b.h, b.w * 2]} />
            <meshLambertMaterial color={b.c} />
          </mesh>
        ))}
      </group>
      <mesh position={[2.275, 1.55, 5.85]} rotation-y={Math.PI / 2} material={m.poster}>
        <planeGeometry args={[0.5, 0.7]} />
      </mesh>
      {/* The guitar he plays badly, leaning by the window. */}
      <group position={[3.1, 0.02, 3.72]} rotation={[-0.16, 0.25, 0.04]}>
        {[[0.2, 0.2], [0.47, 0.155]].map(([y, r]) => (
          <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2} material={m.guitar} castShadow>
            <cylinderGeometry args={[r, r, 0.09, 22]} />
          </mesh>
        ))}
        <mesh position={[0, 0.4, 0.048]} material={m.dark}>
          <circleGeometry args={[0.05, 18]} />
        </mesh>
        <Blk a={0} b={0.04} ha={0.025} hb={0.012} h={0.52} y={0.52} mat={m.wood} />
        <Blk a={0} b={0.04} ha={0.04} hb={0.012} h={0.15} y={1.02} mat={m.dark} />
      </group>
      {/* A plant by the balcony door. */}
      <group position={[5.15, 0, 3.85]}>
        <mesh position-y={0.14} material={m.pot}>
          <cylinderGeometry args={[0.15, 0.11, 0.28, 18]} />
        </mesh>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[Math.sin(i * 2.4) * 0.13, 0.52 + (i % 3) * 0.14, Math.cos(i * 2.4) * 0.13]} rotation={[Math.cos(i * 2.4) * 0.6, i, -Math.sin(i * 2.4) * 0.6]} scale={[0.07, 0.27, 0.015]} material={m.green}>
            <sphereGeometry args={[1, 10, 8]} />
          </mesh>
        ))}
      </group>
      {/* The floor lamp at the sofa's end. */}
      <group position={[2.55, 0, 6.85]}>
        <Blk a={0} b={0} ha={0.012} hb={0.012} h={1.4} mat={m.dark} />
        <mesh position-y={0.01} material={m.dark}>
          <cylinderGeometry args={[0.13, 0.13, 0.02, 20]} />
        </mesh>
        <mesh position-y={1.5} material={lamp ? m.shade : m.shadeOff}>
          <cylinderGeometry args={[0.13, 0.19, 0.26, 24, 1, true]} />
        </mesh>
      </group>
      {/* Shoes off at the door. */}
      {[[4.78, 12.6], [5.05, 12.62], [5.4, 12.55]].flatMap(([a, b], i) =>
        [-1, 1].map((x) => <Blk key={`${i}${x}`} a={a + x * 0.055} b={b} ha={0.042} hb={0.13} h={0.075} y={0.006} mat={[m.dark, m.pillow, m.red][i]} />),
      )}
      {/* Lamplight; then only what comes in at the window, and the hall. */}
      <pointLight position={[3.1, 1.75, 5.9]} color="#ffbd78" intensity={lamp ? 2.6 : 0} distance={7} decay={1.3} />
      <pointLight position={[4.9, 1.9, 5.2]} color="#ffdcb0" intensity={lamp ? 2.2 : 0} distance={6} decay={1.3} />
      <pointLight position={[4.0, 2.0, 3.0]} color="#8ea8ff" intensity={lamp ? 0.8 : 3.4} distance={6} decay={1.2} />
      <pointLight position={[4.9, 2.2, 10.2]} color="#ffdcb0" intensity={lamp ? 3 : 0.5} distance={5.5} decay={1.3} />
    </group>
  )
}

export function CrashSet({ it }: { it: Interior }) {
  const avatar = useScene((s) => s.avatar)
  const at = useScene((s) => s.step)
  const s = sceneOf(useScene((x) => x.id))
  useCamera(it, SHOTS, 'door', () => SPOTS.residia.up, () => [])
  const shot = s?.steps[at]?.shot ?? 'door'
  const me = useMemo(() => avatar && { ...avatar, backpack: false, hat: 'none' as const }, [avatar])

  const door = shot === 'door' || shot === 'welcome'
  const sofa = shot === 'talk' || shot === 'lights' || shot === 'dark'
  const night = shot === 'dark' || shot === 'window' ? 'dark' : 'lamp'
  const mine = door ? YOU_DOOR : shot === 'room' ? YOU_IN : shot === 'talk' ? YOU : sofa ? YOU_ALONE : YOU_WINDOW
  const his = door ? SEAN_DOOR : shot === 'room' ? SEAN_IN : shot === 'talk' ? SEAN : SEAN_OFF
  const seated = shot === 'talk'
  const myTurn = shot === 'door' ? Math.PI : shot === 'welcome' ? toward(mine, his) : shot === 'room' ? toward(mine, his) - 0.4 : shot === 'talk' ? Math.PI / 2 + 0.55 : shot === 'lights' ? 0.9 : shot === 'dark' ? Math.PI / 2 + 0.5 : Math.PI + 0.12
  const hisTurn = shot === 'door' ? Math.PI : shot === 'talk' ? Math.PI / 2 - 0.55 : toward(his, mine)
  const myFace = () => ({ expression: shot === 'dark' ? ('sad' as const) : ('happy' as const), talking: false })
  return (
    <group position-y={SPOTS.residia.up}>
      <Flat night={night} />
      {me && (
        <group key={sofa ? 'my-seat' : `my-${shot}`} position={[mine[0], sofa ? SOFT : 0, mine[2]]} rotation-y={myTurn}>
          <Person3D avatar={me} paint={SOCKS} sit={sofa} drive={myFace} />
        </group>
      )}
      {night === 'lamp' && (
        <group key={seated ? 'f-seat' : `f-${shot}`} position={[his[0], seated ? SOFT : 0, his[2]]} rotation-y={hisTurn}>
          <Person3D avatar={FRIEND_AVATAR} paint={SOCKS} sit={seated} drive={() => acting('friend', 'happy')} />
        </group>
      )}
    </group>
  )
}
