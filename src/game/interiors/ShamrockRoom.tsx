import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { Bx, GOTHIC, Panel, SERIF, Wall, canvasTexture, disposeAll, noise, plaqueTex } from './kit'
import { SHAMROCK, shamrockPlan, shamrockTime, type Box } from './shamrock'

// Inside Shamrock by Abbot's Choice, as a cutaway: white walls over dark
// wood panelling with a red frieze along the top (the ceiling's red), the
// long tufted green banquette with its shelf of bottled beers and the
// etched SHAMROCK mirror, globe lamps; the dark wood bar with its turned
// posts, the whisky shelves behind, Guinness taps, the chalkboard of
// beers by the door, a TV at the back for the football.

const WALL_H = 3.0
const PANEL_H = 1.15

const boardsTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 8; i++) {
        const n = noise(i + 11)
        c.fillStyle = `rgb(${92 + n * 22},${58 + n * 14},${34 + n * 10})`
        c.fillRect(0, i * 32, 256, 32)
        c.fillStyle = 'rgba(30,15,8,0.5)'
        c.fillRect(0, i * 32, 256, 2)
        c.fillRect(((i * 71) % 200) + 20, i * 32, 2, 32)
      }
    },
    true,
  )

/** Dark panelling: raised panels in frames. */
const wainscotTex = () =>
  canvasTexture(
    256,
    128,
    (c) => {
      c.fillStyle = '#3a2216'
      c.fillRect(0, 0, 256, 128)
      for (const x of [12, 140]) {
        c.fillStyle = '#4a2c1c'
        c.fillRect(x, 16, 104, 96)
        c.strokeStyle = 'rgba(0,0,0,0.5)'
        c.lineWidth = 4
        c.strokeRect(x, 16, 104, 96)
        c.strokeStyle = 'rgba(255,210,160,0.12)'
        c.lineWidth = 2
        c.strokeRect(x + 8, 24, 88, 80)
      }
      c.fillStyle = '#24140c'
      c.fillRect(0, 0, 256, 8)
    },
    true,
  )

/** Green buttoned leather. */
const tuftTex = () =>
  canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = '#1f4a2a'
      c.fillRect(0, 0, 128, 128)
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const cx = x * 32 + (y % 2 ? 16 : 0)
          const cy = y * 32 + 16
          const g = c.createRadialGradient(cx, cy, 2, cx, cy, 18)
          g.addColorStop(0, '#0f2a16')
          g.addColorStop(0.25, '#2f6a3c')
          g.addColorStop(1, '#1f4a2a')
          c.fillStyle = g
          c.fillRect(cx - 16, cy - 16, 32, 32)
        }
    },
    true,
  )

/** Whisky and gin bottles on dark wood shelves, lit warm. */
const whiskyTex = () =>
  canvasTexture(512, 256, (c) => {
    c.fillStyle = '#1a0e08'
    c.fillRect(0, 0, 512, 256)
    for (let row = 0; row < 4; row++) {
      const y = 8 + row * 62
      const g = c.createLinearGradient(0, y, 0, y + 58)
      g.addColorStop(0, '#ffcf8a')
      g.addColorStop(1, '#3a200e')
      c.fillStyle = g
      c.fillRect(0, y, 512, 56)
      for (let x = 4; x < 508; x += 11) {
        const n = noise(x * 1.7 + row * 31)
        const h = 26 + n * 22
        c.fillStyle = ['#a0581c', '#c98a2a', '#6a2a10', '#2a5a2a', '#d8c690', '#7a3a12'][Math.floor(n * 6)]
        c.fillRect(x, y + 54 - h, 8, h)
        c.fillRect(x + 3, y + 54 - h - 7, 2, 7)
      }
      c.fillStyle = '#4a2a16'
      c.fillRect(0, y + 54, 512, 6)
    }
  })

/** The shelf of bottled beers along the banquette's back. */
const beersTex = () =>
  canvasTexture(512, 64, (c) => {
    c.fillStyle = '#2a170c'
    c.fillRect(0, 0, 512, 64)
    for (let x = 3; x < 509; x += 9) {
      const n = noise(x * 2.3)
      c.fillStyle = ['#5a3010', '#2a5a2a', '#7a5a1e', '#1e1e1e'][Math.floor(n * 4)]
      c.fillRect(x, 20, 6, 40)
      c.fillRect(x + 2, 10, 2, 10)
      c.fillStyle = ['#e8d8a0', '#c62828', '#f0f0f0', '#2a4a8a'][Math.floor(noise(x) * 4)]
      c.fillRect(x, 36, 6, 10)
    }
  })

/** The etched mirror over the banquette. */
const mirrorTex = () =>
  canvasTexture(512, 192, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 192)
    g.addColorStop(0, '#5a6a68')
    g.addColorStop(0.5, '#9aaaa6')
    g.addColorStop(1, '#4a5856')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 192)
    c.strokeStyle = '#c9a24a'
    c.lineWidth = 10
    c.strokeRect(5, 5, 502, 182)
    c.fillStyle = 'rgba(255,255,255,0.75)'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `italic 700 64px ${SERIF}`
    c.fillText('Shamrock', 256, 80)
    c.font = `600 22px ${GOTHIC}`
    c.fillText('WORLD BEER  &  WHISKIES', 256, 140)
  })

/** The chalkboard of beers on tap. */
const chalkTex = () =>
  canvasTexture(256, 384, (c) => {
    c.fillStyle = '#5a3a1e'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#1c2220'
    c.fillRect(12, 12, 232, 360)
    c.fillStyle = '#f2efe6'
    c.textAlign = 'center'
    c.font = `700 30px ${GOTHIC}`
    c.fillText('ON TAP', 128, 52)
    c.font = `500 20px ${GOTHIC}`
    const beers = ['Guinness', 'Kilkenny', 'Hoegaarden', 'Strongbow', 'Brewdog Punk', 'Yona Yona', 'Coedo Beniaka', 'Guest IPA']
    beers.forEach((b, i) => {
      c.textAlign = 'left'
      c.fillText(b, 24, 96 + i * 32)
      c.textAlign = 'right'
      c.fillText(`¥${900 + ((i * 3) % 4) * 100}`, 232, 96 + i * 32)
    })
    c.fillStyle = '#f2c94c'
    c.textAlign = 'center'
    c.font = `700 22px ${GOTHIC}`
    c.fillText('HAPPY HOUR 15-19', 128, 360)
  })

/** A football match on the TV. */
const pitchTex = () =>
  canvasTexture(256, 144, (c) => {
    c.fillStyle = '#2f7a34'
    c.fillRect(0, 0, 256, 144)
    for (let x = 0; x < 256; x += 32) {
      c.fillStyle = 'rgba(255,255,255,0.06)'
      c.fillRect(x, 0, 16, 144)
    }
    c.strokeStyle = '#e8f2e8'
    c.lineWidth = 2
    c.strokeRect(10, 14, 236, 116)
    c.beginPath()
    c.moveTo(128, 14)
    c.lineTo(128, 130)
    c.stroke()
    c.beginPath()
    c.arc(128, 72, 18, 0, Math.PI * 2)
    c.stroke()
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? '#d32f2f' : '#1e3a8a'
      c.fillRect(30 + noise(i) * 190, 30 + noise(i + 7) * 80, 4, 6)
    }
    c.fillStyle = 'rgba(0,0,0,0.6)'
    c.fillRect(8, 4, 74, 16)
    c.fillStyle = '#fff'
    c.font = `700 11px ${GOTHIC}`
    c.fillText('ARS 1-1 CHE', 12, 16)
  })

/** The poster wall: old beer adverts in frames. */
const posterTex = (i: number) =>
  canvasTexture(128, 176, (c) => {
    c.fillStyle = '#c9a24a'
    c.fillRect(0, 0, 128, 176)
    const grounds = ['#1d1d1d', '#e9dfc4', '#b71c1c', '#1b3a6a']
    c.fillStyle = grounds[i % 4]
    c.fillRect(8, 8, 112, 160)
    c.fillStyle = i % 4 === 1 ? '#1d1d1d' : '#f4ead0'
    c.textAlign = 'center'
    c.font = `italic 700 22px ${SERIF}`
    c.fillText(['Guinness', 'Pale Ale', 'Stout', 'Whisky'][i % 4], 64, 50)
    c.font = `500 12px ${GOTHIC}`
    c.fillText(['is good for you', 'since 1759', 'brewed in Dublin', 'of Scotland'][i % 4], 64, 150)
    c.beginPath()
    c.fillStyle = i % 4 === 1 ? '#7a4a1e' : '#c9a24a'
    c.ellipse(64, 100, 18, 30, 0, 0, Math.PI * 2)
    c.fill()
  })

function useMats() {
  const mats = useMemo(() => {
    const rep = (t: THREE.Texture, x: number, y: number) => {
      t.repeat.set(x, y)
      return t
    }
    return {
      boards: new THREE.MeshLambertMaterial({ map: rep(boardsTex(), 3, 3) }),
      white: new THREE.MeshLambertMaterial({ color: '#f1ece0' }),
      wainscot: new THREE.MeshLambertMaterial({ map: rep(wainscotTex(), 4, 1) }),
      red: new THREE.MeshLambertMaterial({ color: '#8e1d1d' }),
      wood: new THREE.MeshLambertMaterial({ color: '#3c2215' }),
      woodTop: new THREE.MeshStandardMaterial({ color: '#2a170c', roughness: 0.35, metalness: 0.05 }),
      brass: new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.3, metalness: 0.8 }),
      leather: new THREE.MeshLambertMaterial({ map: rep(tuftTex(), 8, 1) }),
      green: new THREE.MeshLambertMaterial({ color: '#1f4a2a' }),
      whisky: new THREE.MeshBasicMaterial({ map: whiskyTex(), toneMapped: false }),
      beers: new THREE.MeshBasicMaterial({ map: beersTex() }),
      mirror: new THREE.MeshStandardMaterial({ map: mirrorTex(), roughness: 0.15, metalness: 0.4 }),
      chalk: new THREE.MeshLambertMaterial({ map: chalkTex() }),
      tv: new THREE.MeshBasicMaterial({ map: pitchTex(), toneMapped: false }),
      black: new THREE.MeshLambertMaterial({ color: '#141414' }),
      glass: new THREE.MeshLambertMaterial({ color: '#b8d4d8', transparent: true, opacity: 0.25, depthWrite: false }),
      globe: new THREE.MeshBasicMaterial({ color: '#ffe3a8', toneMapped: false }),
      barrel: new THREE.MeshLambertMaterial({ color: '#6a3e1e' }),
      tapBlack: new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.3 }),
      cream: new THREE.MeshBasicMaterial({ color: '#efe3c4' }),
      posters: [0, 1, 2, 3].map((i) => new THREE.MeshLambertMaterial({ map: posterTex(i) })),
      signs: (Object.keys(SHAMROCK.signs) as (keyof typeof SHAMROCK.signs)[]).reduce(
        (o, k) => ({ ...o, [k]: new THREE.MeshBasicMaterial({ map: plaqueTex(SHAMROCK.signs[k].t, SHAMROCK.signs[k].en, '#c9a24a', '#f4ead0', '#123a20'), side: THREE.DoubleSide }) }),
        {} as Record<keyof typeof SHAMROCK.signs, THREE.MeshBasicMaterial>,
      ),
    }
  }, [])
  useEffect(
    () => () => {
      const { posters, signs, ...rest } = mats
      disposeAll({ ...rest, posters, signs: Object.values(signs) })
    },
    [mats],
  )
  return mats
}

type Mats = ReturnType<typeof useMats>

function Piece({ s, m }: { s: Box; m: Mats }) {
  switch (s.kind) {
    case 'bar':
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha - 0.04} hb={s.hb} h={s.h - 0.06} mat={m.wainscot} />
          <Bx a={s.a} b={s.b} ha={s.ha + 0.04} hb={s.hb + 0.04} h={0.06} y0={s.h - 0.06} mat={m.woodTop} />
          {/* The brass foot rail. */}
          <mesh position={[s.a + s.ha + 0.12, 0.22, s.b]} rotation-x={Math.PI / 2} material={m.brass}>
            <cylinderGeometry args={[0.025, 0.025, s.hb * 2, 8]} />
          </mesh>
          {/* Turned posts up to the shelf over the bar, glasses hanging. */}
          {[-1, -0.33, 0.33, 1].map((k) => (
            <mesh key={k} position={[s.a - 0.15, s.h + 0.7, s.b + k * (s.hb - 0.1)]} material={m.wood}>
              <cylinderGeometry args={[0.05, 0.06, 1.4, 10]} />
            </mesh>
          ))}
          <Bx a={s.a - 0.15} b={s.b} ha={0.14} hb={s.hb} h={0.08} y0={s.h + 1.4} mat={m.wood} />
          {/* The taps near the door end. */}
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i} position={[s.a - 0.05, s.h, s.b - s.hb + 0.9 + i * 0.16]}>
              <mesh position={[0, 0.2, 0]} material={m.brass}>
                <cylinderGeometry args={[0.02, 0.02, 0.4, 6]} />
              </mesh>
              <mesh position={[0.06, 0.42, 0]} material={i === 0 || i === 3 ? m.tapBlack : m.cream}>
                <boxGeometry args={[0.03, 0.16, 0.05]} />
              </mesh>
            </group>
          ))}
        </group>
      )
    case 'backbar':
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={m.wood} />
          <Bx a={s.a} b={s.b} ha={s.ha + 0.02} hb={s.hb + 0.02} h={0.04} y0={s.h} mat={m.woodTop} />
          <Panel a={s.a - s.ha + 0.04} b={s.b} y={s.h + 1.05} w={s.hb * 2} h={1.9} rot={Math.PI / 2} mat={m.whisky} />
        </group>
      )
    case 'stool':
      return (
        <group position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h - 0.04, 0]} material={s.h > 0.6 ? m.green : m.wood}>
            <cylinderGeometry args={[0.19, 0.19, 0.08, 14]} />
          </mesh>
          <mesh position={[0, (s.h - 0.08) / 2, 0]} material={m.wood}>
            <cylinderGeometry args={[0.04, 0.12, s.h - 0.08, 8]} />
          </mesh>
        </group>
      )
    case 'banquette': {
      const f = s.face ?? 1
      const back = s.a - f * (s.ha - 0.08)
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.24} mat={m.wood} />
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.2} y0={0.24} mat={m.green} />
          <Bx a={back} b={s.b} ha={0.08} hb={s.hb} h={0.8} y0={0.4} mat={m.leather} />
          {/* The shelf of bottled beers along the back, the mirror over. */}
          <Bx a={back - f * 0.02} b={s.b} ha={0.12} hb={s.hb} h={0.04} y0={1.25} mat={m.wood} />
          <Panel a={back + f * 0.08} b={s.b} y={1.45} w={s.hb * 2} h={0.36} rot={-f * Math.PI / 2} mat={m.beers} />
          <Panel a={back + f * 0.07} b={s.b} y={2.15} w={Math.min(4, s.hb * 2 - 0.4)} h={1.0} rot={-f * Math.PI / 2} mat={m.mirror} />
        </group>
      )
    }
    case 'table':
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.04} y0={s.h - 0.04} mat={m.woodTop} />
          <mesh position={[s.a, (s.h - 0.04) / 2, s.b]} material={m.black}>
            <cylinderGeometry args={[0.04, 0.2, s.h - 0.04, 8]} />
          </mesh>
        </group>
      )
    case 'high':
      return (
        <group>
          <mesh position={[s.a, s.h - 0.03, s.b]} material={m.woodTop}>
            <cylinderGeometry args={[s.ha + 0.1, s.ha + 0.1, 0.05, 18]} />
          </mesh>
          <mesh position={[s.a, s.h / 2, s.b]} material={m.black}>
            <cylinderGeometry args={[0.05, 0.25, s.h, 8]} />
          </mesh>
        </group>
      )
    case 'barrel':
      return (
        <group position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h / 2, 0]} material={m.barrel}>
            <cylinderGeometry args={[s.ha, s.ha + 0.04, s.h, 16]} />
          </mesh>
          {[0.15, s.h - 0.15].map((y) => (
            <mesh key={y} position={[0, y, 0]} material={m.black}>
              <torusGeometry args={[s.ha + 0.03, 0.015, 4, 18]} />
            </mesh>
          ))}
          <mesh position={[0, s.h + 0.02, 0]} rotation-x={-Math.PI / 2} material={m.woodTop}>
            <circleGeometry args={[s.ha + 0.12, 18]} />
          </mesh>
        </group>
      )
    case 'tv':
      return (
        <group position={[s.a, 2.1, s.b]}>
          <mesh material={m.black}>
            <boxGeometry args={[s.ha * 2 + 0.06, s.h + 0.06, 0.06]} />
          </mesh>
          <Panel a={0} b={-0.035} y={0} w={s.ha * 2} h={s.h} rot={Math.PI} mat={m.tv} />
        </group>
      )
    case 'board':
      return <Panel a={s.a + 0.03} b={s.b} y={1.0 + s.h / 2} w={s.hb * 2} h={s.h} rot={Math.PI / 2} mat={m.chalk} />
  }
}

export function ShamrockRoom({ it, now }: { it: Interior; now: Date }) {
  const plan = useMemo(() => shamrockPlan(it.place), [it.place])
  const m = useMats()
  const { a0: A0, a1: A1, b1: D } = plan.room
  const W = A1 - A0
  const open = shamrockTime(now) !== 'closed'
  const sconces = [2.2, 4.4, 6.6].filter((b) => b < D - 0.5)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(A0 + A1) / 2, 0.01, D / 2]} material={m.boards} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* The front: red frame, glass, the door in the middle. */}
      <Wall a0={A0} b0={0} a1={plan.door.a0} b1={0} h={0.7} mat={m.red} />
      <Wall a0={plan.door.a1} b0={0} a1={A1} b1={0} h={0.7} mat={m.red} />
      <Wall a0={A0} b0={0} a1={plan.door.a0} b1={0} h={1.9} y0={0.7} mat={m.glass} thick={0.05} />
      <Wall a0={plan.door.a1} b0={0} a1={A1} b1={0} h={1.9} y0={0.7} mat={m.glass} thick={0.05} />
      <Wall a0={A0} b0={0} a1={A1} b1={0} h={WALL_H - 2.6} y0={2.6} mat={m.red} />
      {/* Side and back walls: panelling, white over it, a red frieze. */}
      {(
        [
          [A0, 0, A0, D],
          [A1, 0, A1, D],
          [A0, D, A1, D],
        ] as const
      ).map(([a0, b0, a1, b1], i) => (
        <group key={i}>
          <Wall a0={a0} b0={b0} a1={a1} b1={b1} h={PANEL_H} mat={m.wainscot} />
          <Wall a0={a0} b0={b0} a1={a1} b1={b1} h={WALL_H - PANEL_H - 0.35} y0={PANEL_H} mat={m.white} />
          <Wall a0={a0} b0={b0} a1={a1} b1={b1} h={0.35} y0={WALL_H - 0.35} mat={m.red} />
        </group>
      ))}
      {plan.boxes.map((s, i) => (
        <Piece key={i} s={s} m={m} />
      ))}
      {/* Beer posters on the back wall, either side of the TV. */}
      {[A0 + 0.7, A0 + 1.4, A1 - 1.4, A1 - 0.7].map((a, i) =>
        Math.abs(a - (A0 + A1) / 2) > 0.9 ? <Panel key={i} a={a} b={D - 0.08} y={1.95} w={0.5} h={0.7} rot={Math.PI} mat={m.posters[i]} /> : null,
      )}
      {/* Globe lamps on brass arms along the banquette wall. */}
      {sconces.map((b) => (
        <group key={b} position={[A1 - 0.2, 2.55, b]}>
          <mesh position={[0.08, 0, 0]} rotation-z={Math.PI / 2} material={m.brass}>
            <cylinderGeometry args={[0.015, 0.015, 0.18, 6]} />
          </mesh>
          <mesh material={m.globe}>
            <sphereGeometry args={[0.1, 12, 10]} />
          </mesh>
        </group>
      ))}
      {/* Pendant lamps over the bar. */}
      {[0.3, 0.55, 0.8].map((k) => (
        <group key={k} position={[plan.bar.a - 0.3, 2.45, plan.bar.b0 + (plan.bar.b1 - plan.bar.b0) * k]}>
          <mesh position={[0, 0.3, 0]} material={m.black}>
            <cylinderGeometry args={[0.006, 0.006, 0.6, 4]} />
          </mesh>
          <mesh material={m.brass}>
            <coneGeometry args={[0.16, 0.16, 14, 1, true]} />
          </mesh>
          <mesh position={[0, -0.06, 0]} material={m.globe}>
            <sphereGeometry args={[0.06, 10, 8]} />
          </mesh>
        </group>
      ))}
      {plan.signs.map(([k, a, b], i) =>
        k === 'exit' ? null : (
          <mesh key={i} position={[a, WALL_H - 0.4, b]} rotation={[1.05, Math.PI, 0]} material={m.signs[k]}>
            <planeGeometry args={[1.0, 0.31]} />
          </mesh>
        ),
      )}
      <pointLight position={[(A0 + A1) / 2, 2.7, D * 0.3]} intensity={open ? 6 : 1.5} distance={10} decay={1.3} color="#ffd29a" />
      <pointLight position={[(A0 + A1) / 2, 2.7, D * 0.75]} intensity={open ? 5 : 1.2} distance={9} decay={1.3} color="#ffc98a" />
      <ambientLight intensity={0.22} />
    </group>
  )
}
