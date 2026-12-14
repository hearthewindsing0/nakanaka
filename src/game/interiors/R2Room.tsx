import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { Bx, GOTHIC, Panel, Wall, canvasTexture, disposeAll, noise, plaqueTex } from './kit'
import { R2, r2Dj, r2Plan, r2Time, type Box } from './r2'

// Inside R2 Supperclub (mid-2010s), as a cutaway: a big dim room on a
// polished concrete floor, glass along the street and round the corner,
// cream walls over dark panelling on the solid sides; the big square bar
// in the middle under a dark wood canopy of little spotlights, bottles
// stacked on the lit island inside it; brown leather banquettes under a
// huge red painting; dining tables by the glass; a baby grand and the
// DJ's table in the back corner.

const WALL_H = 3.2
const PANEL_H = 1.1

const concreteTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#6d6a66'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 900; i++) {
        const n = noise(i)
        c.fillStyle = `rgba(${n > 0.5 ? 255 : 0},${n > 0.5 ? 255 : 0},${n > 0.5 ? 255 : 0},${0.03 + noise(i * 7) * 0.05})`
        c.fillRect(noise(i * 3) * 256, noise(i * 5) * 256, 2 + n * 6, 2 + n * 6)
      }
      c.strokeStyle = 'rgba(30,30,30,0.35)'
      c.lineWidth = 2
      c.strokeRect(0, 0, 256, 256)
    },
    true,
  )

const panelTex = () =>
  canvasTexture(
    256,
    128,
    (c) => {
      c.fillStyle = '#2a1a12'
      c.fillRect(0, 0, 256, 128)
      for (let x = 0; x < 256; x += 32) {
        c.fillStyle = `rgba(255,220,180,${0.03 + noise(x) * 0.05})`
        c.fillRect(x + 2, 6, 28, 116)
        c.fillStyle = 'rgba(0,0,0,0.5)'
        c.fillRect(x, 0, 2, 128)
      }
    },
    true,
  )

/** The big red painting: loose, layered reds with a dark seam. */
const paintingTex = () =>
  canvasTexture(512, 288, (c) => {
    c.fillStyle = '#b3141b'
    c.fillRect(0, 0, 512, 288)
    for (let i = 0; i < 70; i++) {
      const n = noise(i * 2.3)
      c.fillStyle = ['#d81e24', '#8a0c12', '#e8452c', '#5c070b', '#f06a3a'][Math.floor(n * 5)]
      c.globalAlpha = 0.25 + noise(i) * 0.4
      c.beginPath()
      c.ellipse(noise(i * 3) * 512, noise(i * 5) * 288, 30 + n * 90, 12 + noise(i * 7) * 50, noise(i * 11) * Math.PI, 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 0.8
    c.fillStyle = '#2a0406'
    c.fillRect(300, 0, 10, 288)
    c.globalAlpha = 1
    c.strokeStyle = '#141010'
    c.lineWidth = 10
    c.strokeRect(5, 5, 502, 278)
  })

/** The island's bottle shelves, lit from below. */
const islandTex = () =>
  canvasTexture(256, 384, (c) => {
    c.fillStyle = '#120b07'
    c.fillRect(0, 0, 256, 384)
    for (let row = 0; row < 5; row++) {
      const y = 10 + row * 74
      const g = c.createLinearGradient(0, y + 70, 0, y)
      g.addColorStop(0, '#ffd28a')
      g.addColorStop(1, '#2a160a')
      c.fillStyle = g
      c.fillRect(0, y, 256, 68)
      for (let x = 4; x < 252; x += 12) {
        const n = noise(x + row * 40)
        const h = 30 + n * 26
        c.fillStyle = ['#7a3a12', '#d8c690', '#2a5a2a', '#a0581c', '#e8e8f0', '#4a2a6a'][Math.floor(n * 6)]
        c.fillRect(x, y + 66 - h, 8, h)
        c.fillRect(x + 3, y + 66 - h - 8, 2, 8)
      }
      c.fillStyle = '#6a4a2a'
      c.fillRect(0, y + 66, 256, 5)
    }
  })

/** The R2 logo for the back wall. */
const logoTex = () =>
  canvasTexture(256, 128, (c) => {
    c.clearRect(0, 0, 256, 128)
    c.fillStyle = '#d9b45a'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 84px ${GOTHIC}`
    c.fillText('R2', 128, 56)
    c.font = `600 18px ${GOTHIC}`
    c.fillText('S U P P E R C L U B', 128, 110)
  })

function useMats() {
  const mats = useMemo(() => {
    const concrete = concreteTex()
    concrete.repeat.set(4, 4)
    const panel = panelTex()
    panel.repeat.set(6, 1)
    return {
      concrete: new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.35, metalness: 0.05 }),
      cream: new THREE.MeshLambertMaterial({ color: '#d9cdb4' }),
      panel: new THREE.MeshLambertMaterial({ map: panel }),
      wood: new THREE.MeshLambertMaterial({ color: '#2e1c12' }),
      woodTop: new THREE.MeshStandardMaterial({ color: '#1e120b', roughness: 0.3 }),
      brass: new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.3, metalness: 0.8 }),
      leather: new THREE.MeshLambertMaterial({ color: '#4a2a1a' }),
      leatherDark: new THREE.MeshLambertMaterial({ color: '#2e1810' }),
      black: new THREE.MeshLambertMaterial({ color: '#121212' }),
      piano: new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.15, metalness: 0.2 }),
      glass: new THREE.MeshLambertMaterial({ color: '#a9c2c8', transparent: true, opacity: 0.22, depthWrite: false }),
      frame: new THREE.MeshLambertMaterial({ color: '#1a1a1a' }),
      painting: new THREE.MeshLambertMaterial({ map: paintingTex() }),
      island: new THREE.MeshBasicMaterial({ map: islandTex(), toneMapped: false }),
      logo: new THREE.MeshBasicMaterial({ map: logoTex(), transparent: true, toneMapped: false }),
      spot: new THREE.MeshBasicMaterial({ color: '#ffe2a8', toneMapped: false }),
      candle: new THREE.MeshBasicMaterial({ color: '#ffb85a', toneMapped: false }),
      linen: new THREE.MeshLambertMaterial({ color: '#efe9dc' }),
      green: new THREE.MeshLambertMaterial({ color: '#2f5a2c' }),
      glow: new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, opacity: 0.55, toneMapped: false }),
      signs: (Object.keys(R2.signs) as (keyof typeof R2.signs)[]).reduce(
        (o, k) => ({ ...o, [k]: new THREE.MeshBasicMaterial({ map: plaqueTex(R2.signs[k].t, R2.signs[k].en, '#c9a24a', '#e9d9a8', '#151210'), side: THREE.DoubleSide }) }),
        {} as Record<keyof typeof R2.signs, THREE.MeshBasicMaterial>,
      ),
    }
  }, [])
  useEffect(
    () => () => {
      const { signs, ...rest } = mats
      disposeAll({ ...rest, signs: Object.values(signs) })
    },
    [mats],
  )
  return mats
}

type Mats = ReturnType<typeof useMats>

function Piece({ s, m }: { s: Box; m: Mats }) {
  switch (s.kind) {
    case 'counter':
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha - 0.05} hb={s.hb - 0.05} h={s.h - 0.06} mat={m.wood} />
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.06} y0={s.h - 0.06} mat={m.woodTop} />
          {/* A strip of warm light along the foot. */}
          <Bx a={s.a} b={s.b} ha={s.ha - 0.02} hb={s.hb - 0.02} h={0.04} y0={0.1} mat={m.glow} cast={false} />
        </group>
      )
    case 'backbar':
      return <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={m.wood} />
    case 'island':
      return (
        <group position={[s.a, 0, s.b]}>
          <Bx a={0} b={0} ha={s.ha} hb={s.hb} h={0.9} mat={m.wood} />
          {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((r) => (
            <group key={r} rotation-y={r}>
              <Panel a={0} b={s.hb + 0.005} y={0.9 + (s.h - 0.9) / 2} w={s.ha * 2} h={s.h - 0.9} mat={m.island} />
            </group>
          ))}
          <Bx a={0} b={0} ha={s.ha + 0.05} hb={s.hb + 0.05} h={0.08} y0={s.h} mat={m.woodTop} />
        </group>
      )
    case 'stool':
      return (
        <group position={[s.a, 0, s.b]}>
          <mesh position={[0, s.h - 0.05, 0]} material={m.leatherDark}>
            <cylinderGeometry args={[0.2, 0.18, 0.1, 14]} />
          </mesh>
          <mesh position={[0, (s.h - 0.1) / 2, 0]} material={m.brass}>
            <cylinderGeometry args={[0.03, 0.03, s.h - 0.1, 6]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} material={m.brass}>
            <cylinderGeometry args={[0.18, 0.18, 0.03, 12]} />
          </mesh>
        </group>
      )
    case 'banquette': {
      const alongB = Math.abs(s.face ?? 1) === 2
      const f = Math.sign(s.face ?? 1)
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.25} mat={m.wood} />
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.2} y0={0.25} mat={m.leather} />
          {alongB ? (
            <Bx a={s.a} b={s.b - f * (s.hb - 0.09)} ha={s.ha} hb={0.09} h={0.75} y0={0.45} mat={m.leather} />
          ) : (
            <Bx a={s.a - f * (s.ha - 0.09)} b={s.b} ha={0.09} hb={s.hb} h={0.75} y0={0.45} mat={m.leather} />
          )}
        </group>
      )
    }
    case 'table':
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.04} y0={s.h - 0.04} mat={s.h > 0.7 ? m.linen : m.woodTop} />
          <mesh position={[s.a, (s.h - 0.04) / 2, s.b]} material={m.black}>
            <cylinderGeometry args={[0.04, 0.2, s.h - 0.04, 8]} />
          </mesh>
          <mesh position={[s.a, s.h + 0.04, s.b]} material={m.candle}>
            <cylinderGeometry args={[0.03, 0.03, 0.07, 8]} />
          </mesh>
        </group>
      )
    case 'chair': {
      const alongB = Math.abs(s.face ?? 1) === 2
      const f = Math.sign(s.face ?? 1)
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.06} y0={s.h - 0.06} mat={m.leather} />
          {[-1, 1].map((i) => [-1, 1].map((j) => <Bx key={`${i}${j}`} a={s.a + i * (s.ha - 0.03)} b={s.b + j * (s.hb - 0.03)} ha={0.02} hb={0.02} h={s.h - 0.06} mat={m.black} />))}
          {alongB ? (
            <Bx a={s.a} b={s.b - f * (s.hb - 0.03)} ha={s.ha} hb={0.03} h={0.45} y0={s.h} mat={m.leather} />
          ) : (
            <Bx a={s.a - f * (s.ha - 0.03)} b={s.b} ha={0.03} hb={s.hb} h={0.45} y0={s.h} mat={m.leather} />
          )}
        </group>
      )
    }
    case 'high':
      return (
        <group>
          <mesh position={[s.a, s.h - 0.03, s.b]} material={m.woodTop}>
            <cylinderGeometry args={[s.ha + 0.12, s.ha + 0.12, 0.05, 18]} />
          </mesh>
          <mesh position={[s.a, s.h / 2, s.b]} material={m.brass}>
            <cylinderGeometry args={[0.04, 0.22, s.h, 8]} />
          </mesh>
        </group>
      )
    case 'piano':
      return (
        <group position={[s.a, 0, s.b]}>
          <mesh position={[0, 0.8, 0]} material={m.piano} castShadow>
            <cylinderGeometry args={[s.ha, s.ha, 0.3, 20, 1, false, 0, Math.PI]} />
          </mesh>
          <Bx a={0} b={-0.15} ha={s.ha} hb={0.3} h={0.3} y0={0.65} mat={m.piano} />
          <Bx a={0} b={-0.48} ha={s.ha - 0.05} hb={0.08} h={0.04} y0={0.7} mat={m.linen} />
          {[-0.6, 0.6].map((x) => (
            <Bx key={x} a={x} b={-0.2} ha={0.04} hb={0.04} h={0.65} mat={m.piano} />
          ))}
          <Bx a={0} b={-0.9} ha={0.35} hb={0.17} h={0.48} mat={m.piano} />
        </group>
      )
    case 'dj':
      return (
        <group>
          <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={m.black} />
          <Bx a={s.a} b={s.b} ha={s.ha - 0.1} hb={s.hb - 0.08} h={0.05} y0={s.h} mat={m.glow} cast={false} />
        </group>
      )
    case 'plant':
      return (
        <group position={[s.a, 0, s.b]}>
          <mesh position={[0, 0.25, 0]} material={m.black}>
            <cylinderGeometry args={[0.25, 0.2, 0.5, 12]} />
          </mesh>
          <mesh position={[0, 1.1, 0]} material={m.green}>
            <icosahedronGeometry args={[0.45, 1]} />
          </mesh>
        </group>
      )
  }
}

export function R2Room({ it, now }: { it: Interior; now: Date }) {
  const plan = useMemo(() => r2Plan(it.place), [it.place])
  const m = useMats()
  const { a0: A0, a1: A1, b1: D } = plan.room
  const W = A1 - A0
  const when = r2Time(now)
  const open = when !== 'closed'
  const dj = r2Dj(now)
  const { bar, win, solid } = plan
  const inSolid = -Math.sign(solid - (A0 + A1) / 2)
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(A0 + A1) / 2, 0.01, D / 2]} material={m.concrete} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* Glass along the street, the door in it, and round the corner. */}
      <Wall a0={A0} b0={0} a1={plan.door.a0} b1={0} h={WALL_H} mat={m.glass} thick={0.05} />
      <Wall a0={plan.door.a1} b0={0} a1={A1} b1={0} h={WALL_H} mat={m.glass} thick={0.05} />
      <Wall a0={win} b0={0} a1={win} b1={D} h={WALL_H} mat={m.glass} thick={0.05} />
      {[...Array(Math.max(2, Math.round(W / 2.2)) + 1).keys()].map((i, _, arr) => (
        <Bx key={`f${i}`} a={A0 + (i * W) / (arr.length - 1)} b={0} ha={0.04} hb={0.04} h={WALL_H} mat={m.frame} />
      ))}
      {[...Array(Math.max(2, Math.round(D / 2.2)) + 1).keys()].map((i, _, arr) => (
        <Bx key={`g${i}`} a={win} b={(i * D) / (arr.length - 1)} ha={0.04} hb={0.04} h={WALL_H} mat={m.frame} />
      ))}
      {/* The solid wall and the back: panelling, cream over it. */}
      {(
        [
          [solid, 0, solid, D],
          [A0, D, A1, D],
        ] as const
      ).map(([a0, b0, a1, b1], i) => (
        <group key={i}>
          <Wall a0={a0} b0={b0} a1={a1} b1={b1} h={PANEL_H} mat={m.panel} />
          <Wall a0={a0} b0={b0} a1={a1} b1={b1} h={WALL_H - PANEL_H} y0={PANEL_H} mat={m.cream} />
        </group>
      ))}
      {/* The red painting over the banquettes, the logo on the back wall. */}
      <Panel a={solid + inSolid * 0.08} b={D * 0.55} y={2.05} w={Math.min(4.2, D - 3)} h={1.6} rot={(inSolid * Math.PI) / 2} mat={m.painting} />
      <Panel a={(A0 + A1) / 2} b={D - 0.08} y={2.3} w={1.4} h={0.7} rot={Math.PI} mat={m.logo} />
      {plan.boxes.map((s, i) => (
        <Piece key={i} s={s} m={m} />
      ))}
      {/* The dark wood canopy over the bar, little spotlights in it. */}
      <group position={[bar.a, WALL_H - 0.35, bar.b]}>
        {(
          [
            [0, -bar.h + 0.15, bar.h, 0.15],
            [0, bar.h - 0.15, bar.h, 0.15],
            [-bar.h + 0.15, 0, 0.15, bar.h],
            [bar.h - 0.15, 0, 0.15, bar.h],
          ] as const
        ).map(([a, b, ha, hb], i) => (
          <Bx key={i} a={a} b={b} ha={ha} hb={hb} h={0.3} mat={m.wood} cast={false} />
        ))}
        {[-1, -0.33, 0.33, 1].flatMap((k) =>
          [-1, 1].map((e) => (
            <mesh key={`${k}${e}`} position={[k * (bar.h - 0.4), -0.02, e * (bar.h - 0.15)]} material={m.spot}>
              <cylinderGeometry args={[0.05, 0.05, 0.03, 10]} />
            </mesh>
          )),
        )}
      </group>
      {plan.signs.map(([k, a, b], i) =>
        k === 'exit' ? null : (
          <mesh key={i} position={[a, WALL_H - 0.45, b]} rotation={[1.05, Math.PI, 0]} material={m.signs[k]}>
            <planeGeometry args={[1.0, 0.31]} />
          </mesh>
        ),
      )}
      <pointLight position={[bar.a, 2.6, bar.b]} intensity={open ? 7 : 1.5} distance={9} decay={1.3} color="#ffcf8a" />
      <pointLight position={[(solid + bar.a) / 2, 2.6, D * 0.55]} intensity={open ? 4 : 1} distance={8} decay={1.4} color="#ffb070" />
      <pointLight position={[plan.dj[0], 2.4, plan.dj[1] - 0.8]} intensity={open ? (dj ? 5 : 3) : 0.6} distance={6} decay={1.4} color={dj ? '#b06aff' : '#ffc890'} />
      <ambientLight intensity={0.18} />
    </group>
  )
}
