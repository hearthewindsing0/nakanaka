import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { Focus } from '../World'
import { useClubBeat } from './clubBeat'
import { FERIA, FLOOR_H, HIGH, LOW, WALL_H, feriaPlan, feriaTime, levelY, type Box, type FeriaPlan } from './feria'
import { Bx, Flight, GOTHIC, Panel, SERIF, Wall, canvasTexture, disposeAll, noise, plaqueTex } from './kit'

// Inside FERIA TOKYO, as cutaways with low walls so the camera sees in,
// one floor at a time (the one you're on; between floors on the stairs,
// both): B1's red music lounge with its glowing bar and screen; the 1F
// brasserie; the 2F studio with the DJ, the little stage and the
// purple-lit bar; the 3F Crystal Lounge's gold mosaic and chandeliers; and
// the 4F roof terrace with its white statues and the black glass bar.

const GREEN = '#3f7a3a'

/** Floor tiles, dark and glossy (B1, 2F) or warm stone (1F, 4F). */
const tileTex = (base: string, line: string) =>
  canvasTexture(
    256,
    256,
    (c) => {
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const n = noise(x * 7 + y * 13)
          c.fillStyle = base
          c.fillRect(x * 64, y * 64, 64, 64)
          c.fillStyle = `rgba(255,255,255,${0.02 + n * 0.05})`
          c.fillRect(x * 64, y * 64, 64, 64)
          c.strokeStyle = line
          c.lineWidth = 2
          c.strokeRect(x * 64, y * 64, 64, 64)
        }
    },
    true,
  )

/** Oak floorboards for the brasserie. */
const oakTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 8; i++) {
        const n = noise(i + 3)
        c.fillStyle = `rgb(${150 + n * 30},${108 + n * 22},${70 + n * 14})`
        c.fillRect(0, i * 32, 256, 32)
        c.fillStyle = 'rgba(60,35,20,0.45)'
        c.fillRect(0, i * 32, 256, 2)
        c.fillRect(((i * 83) % 200) + 20, i * 32, 2, 32)
      }
    },
    true,
  )

/** B1's red wall, with the hanging string curtain lit from above. */
const redWallTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256)
      g.addColorStop(0, '#ff8a7a')
      g.addColorStop(0.35, '#c72a2a')
      g.addColorStop(1, '#6e0d12')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 256)
      for (let x = 0; x < 256; x += 3) {
        c.fillStyle = `rgba(255,${200 + noise(x) * 55},${190 + noise(x + 1) * 40},${0.12 + noise(x * 3) * 0.18})`
        c.fillRect(x, 0, 1, 256)
      }
    },
    true,
  )

/** 2F: dark walls washed in purple. */
const purpleWallTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256)
      g.addColorStop(0, '#6d2bd9')
      g.addColorStop(0.5, '#2a1240')
      g.addColorStop(1, '#120a18')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 256)
      for (let x = 0; x < 256; x += 32) {
        c.fillStyle = 'rgba(0,0,0,0.35)'
        c.fillRect(x, 0, 3, 256)
      }
    },
    true,
  )

/** 3F: little gold mosaic tiles, as on the vault in the photo. */
const mosaicTex = () =>
  canvasTexture(
    256,
    256,
    (c) => {
      c.fillStyle = '#3a2a14'
      c.fillRect(0, 0, 256, 256)
      for (let y = 0; y < 256; y += 8)
        for (let x = 0; x < 256; x += 8) {
          const n = noise(x * 3.1 + y * 7.7)
          c.fillStyle = `rgb(${170 + n * 70},${125 + n * 60},${55 + n * 40})`
          c.fillRect(x + 1, y + 1, 6, 6)
        }
    },
    true,
  )

/** The brasserie's cream plaster. */
const plasterTex = () =>
  canvasTexture(
    128,
    128,
    (c) => {
      c.fillStyle = '#e9e1d2'
      c.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 300; i++) {
        c.fillStyle = `rgba(150,130,100,${noise(i) * 0.08})`
        c.fillRect(noise(i * 3) * 128, noise(i * 5) * 128, 3, 3)
      }
    },
    true,
  )

/** The back bar: shelves of bottles, lit from behind. */
const bottlesTex = (tint: string) =>
  canvasTexture(512, 192, (c) => {
    c.fillStyle = '#0d0a0a'
    c.fillRect(0, 0, 512, 192)
    for (let row = 0; row < 3; row++) {
      const y = 12 + row * 60
      const g = c.createLinearGradient(0, y, 0, y + 56)
      g.addColorStop(0, tint)
      g.addColorStop(1, '#1a1010')
      c.fillStyle = g
      c.fillRect(0, y, 512, 56)
      for (let x = 6; x < 506; x += 13) {
        const n = noise(x + row * 50)
        const h = 26 + n * 22
        c.fillStyle = ['#2c5a2c', '#8a5a1e', '#e8e2d0', '#5a1d1d', '#203a6a', '#c9a24a'][Math.floor(n * 6)]
        c.fillRect(x, y + 54 - h, 9, h)
        c.fillRect(x + 3, y + 54 - h - 8, 3, 8)
      }
      c.fillStyle = '#d8d0c0'
      c.fillRect(0, y + 54, 512, 4)
    }
  })

/** The 2F projector screen (and B1's): a music video in pinks and blues. */
const screenTex = () =>
  canvasTexture(320, 180, (c) => {
    const g = c.createLinearGradient(0, 0, 320, 180)
    g.addColorStop(0, '#1d1446')
    g.addColorStop(0.5, '#d2386c')
    g.addColorStop(1, '#f6b24a')
    c.fillStyle = g
    c.fillRect(0, 0, 320, 180)
    c.fillStyle = 'rgba(0,0,0,0.55)'
    c.beginPath()
    c.ellipse(120, 120, 40, 70, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#ffffff'
    c.font = `italic 700 34px ${SERIF}`
    c.fillText('Feria', 190, 60)
    c.font = `600 12px ${GOTHIC}`
    c.fillText('TOKYO', 196, 78)
  })

/** The floor guide by the stairs. */
const guideTex = () =>
  canvasTexture(256, 360, (c) => {
    c.fillStyle = '#121412'
    c.fillRect(0, 0, 256, 360)
    c.fillStyle = '#ffffff'
    c.font = `italic 700 44px ${SERIF}`
    c.textAlign = 'center'
    c.fillText('Feria', 128, 56)
    c.font = `600 13px ${GOTHIC}`
    c.fillText('T O K Y O', 128, 78)
    const rows = [...FERIA.floors].reverse()
    rows.forEach((f, i) => {
      const y = 116 + i * 50
      c.fillStyle = '#7fbf6a'
      c.textAlign = 'left'
      c.font = `800 24px ${GOTHIC}`
      c.fillText(f.chip, 18, y)
      c.fillStyle = '#ffffff'
      c.font = `700 19px ${GOTHIC}`
      c.fillText(f.t, 70, y - 4)
      c.fillStyle = '#b8c0b4'
      c.font = `500 12px ${GOTHIC}`
      c.fillText(f.en.toUpperCase(), 70, y + 14)
    })
  })

/** A Feria info plaque. */
const signTex = (t: string, en: string) => plaqueTex(t, en, GREEN, '#ffffff', '#101310')

function Statue({ a, b, n, mat }: { a: number; b: number; n: number; mat: THREE.Material }) {
  // White plaster copies of the classical figures on the terrace: the
  // Winged Victory, a standing robed figure, a torso on a column.
  return (
    <group position={[a, 0, b]} rotation-y={n % 2 ? 0.3 : -0.3}>
      <mesh position={[0, 0.3, 0]} material={mat} castShadow>
        <boxGeometry args={[0.5, 0.6, 0.5]} />
      </mesh>
      <mesh position={[0, 1.15, 0]} material={mat} castShadow>
        <cylinderGeometry args={[0.13, 0.22, 1.1, 10]} />
      </mesh>
      <mesh position={[0, 1.78, 0]} material={mat} castShadow>
        <cylinderGeometry args={[0.15, 0.13, 0.25, 10]} />
      </mesh>
      {n !== 0 && (
        <mesh position={[0, 2.02, 0]} material={mat}>
          <sphereGeometry args={[0.11, 12, 10]} />
        </mesh>
      )}
      {n === 0 &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.25, 1.85, -0.12]} rotation={[0.5, 0, s * 0.7]} material={mat} castShadow>
            <boxGeometry args={[0.5, 0.7, 0.05]} />
          </mesh>
        ))}
      {n === 2 &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.17, 1.62, 0.04]} rotation-z={s * 0.4} material={mat}>
            <cylinderGeometry args={[0.04, 0.05, 0.45, 6]} />
          </mesh>
        ))}
    </group>
  )
}

function Chandelier({ a, b, y, glass, glow }: { a: number; b: number; y: number; glass: THREE.Material; glow: THREE.Material }) {
  return (
    <group position={[a, y, b]}>
      <mesh position={[0, 0.35, 0]} material={glass}>
        <cylinderGeometry args={[0.01, 0.01, 0.7, 4]} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const t = (i / 10) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(t) * 0.32, -0.1 - (i % 2) * 0.12, Math.sin(t) * 0.32]} material={glass}>
            <octahedronGeometry args={[0.06]} />
          </mesh>
        )
      })}
      <mesh material={glow}>
        <sphereGeometry args={[0.12, 10, 8]} />
      </mesh>
    </group>
  )
}

type Mats = ReturnType<typeof useMats>

function useMats(plan: FeriaPlan) {
  const mats = useMemo(() => {
    const W = plan.room.a1 - plan.room.a0
    const D = plan.room.b1
    const rep = (t: THREE.Texture, x: number, y: number) => ((t.repeat.set(x, y), t))
    return {
      tileDark: new THREE.MeshStandardMaterial({ map: rep(tileTex('#1a1414', '#0a0808'), W / 1.4, D / 1.4), roughness: 0.25, metalness: 0.1 }),
      tilePurple: new THREE.MeshStandardMaterial({ map: rep(tileTex('#141018', '#060408'), W / 1.4, D / 1.4), roughness: 0.2, metalness: 0.2 }),
      stone: new THREE.MeshLambertMaterial({ map: rep(tileTex('#bdb4a6', '#8d8577'), W / 1.6, D / 1.6) }),
      oak: new THREE.MeshLambertMaterial({ map: rep(oakTex(), W / 2.4, D / 2.4) }),
      deck: new THREE.MeshLambertMaterial({ map: rep(oakTex(), W / 3, D / 3), color: '#8c7a6a' }),
      red: new THREE.MeshLambertMaterial({ map: rep(redWallTex(), 3, 1), emissive: '#5a0a0a', emissiveIntensity: 0.35 }),
      purple: new THREE.MeshLambertMaterial({ map: rep(purpleWallTex(), 3, 1), emissive: '#2a0a40', emissiveIntensity: 0.4 }),
      mosaic: new THREE.MeshLambertMaterial({ map: rep(mosaicTex(), 4, 2), emissive: '#5a3a10', emissiveIntensity: 0.35 }),
      plaster: new THREE.MeshLambertMaterial({ map: rep(plasterTex(), 4, 2) }),
      blackGlass: new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.05, metalness: 0.6 }),
      leather: new THREE.MeshStandardMaterial({ color: '#7d1414', roughness: 0.45 }),
      cream: new THREE.MeshLambertMaterial({ color: '#efe4cf' }),
      cushion: new THREE.MeshLambertMaterial({ color: '#d9c7a4' }),
      cube: new THREE.MeshStandardMaterial({ color: '#a3201c', roughness: 0.5 }),
      walnut: new THREE.MeshLambertMaterial({ color: '#3d2a1c' }),
      tablecloth: new THREE.MeshLambertMaterial({ color: '#f4f1ea' }),
      black: new THREE.MeshLambertMaterial({ color: '#141416' }),
      steel: new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.3, metalness: 0.8 }),
      gold: new THREE.MeshStandardMaterial({ color: '#cfa64a', roughness: 0.3, metalness: 0.9 }),
      plasterWhite: new THREE.MeshLambertMaterial({ color: '#f1efe9' }),
      green: new THREE.MeshLambertMaterial({ color: '#2f5a2a' }),
      leaf: new THREE.MeshLambertMaterial({ color: '#3f7a3a' }),
      barGlowPink: new THREE.MeshBasicMaterial({ color: '#ff5fd2', toneMapped: false }),
      barGlowWhite: new THREE.MeshBasicMaterial({ color: '#ffe6e6', toneMapped: false }),
      warm: new THREE.MeshBasicMaterial({ color: '#ffcf86', toneMapped: false }),
      candle: new THREE.MeshBasicMaterial({ color: '#fff0c8', toneMapped: false }),
      crystal: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85, emissive: '#fff4d8', emissiveIntensity: 0.6 }),
      glass: new THREE.MeshLambertMaterial({ color: '#a8c4cc', transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
      bottlesRed: new THREE.MeshBasicMaterial({ map: bottlesTex('#ffb0a0'), toneMapped: false }),
      bottlesPurple: new THREE.MeshBasicMaterial({ map: bottlesTex('#d7a0ff'), toneMapped: false }),
      bottlesGold: new THREE.MeshBasicMaterial({ map: bottlesTex('#ffd890'), toneMapped: false }),
      screen: new THREE.MeshBasicMaterial({ map: screenTex(), toneMapped: false }),
      guide: new THREE.MeshBasicMaterial({ map: guideTex() }),
      string: new THREE.MeshBasicMaterial({ color: '#ff9a9a', transparent: true, opacity: 0.35, toneMapped: false, side: THREE.DoubleSide }),
      signs: plan.signs.map((s) => new THREE.MeshBasicMaterial({ map: signTex(FERIA.signs[s.key].t, FERIA.signs[s.key].en), side: THREE.DoubleSide })),
    }
  }, [plan])
  useEffect(() => () => disposeAll(mats as unknown as Record<string, THREE.Material | THREE.Material[]>), [mats])
  return mats
}

/** One floor's furniture (boxes of that level), in its own style. */
function Furniture({ boxes, level, mats }: { boxes: Box[]; level: number; mats: Mats }) {
  const glow = level === 1 ? mats.barGlowPink : mats.barGlowWhite
  const shelves = level === 1 ? mats.bottlesPurple : level === 2 ? mats.bottlesGold : mats.bottlesRed
  return (
    <>
      {boxes.map((s, i) => {
        const k = `${s.kind}-${i}`
        switch (s.kind) {
          case 'bar':
            if (level === 3)
              return (
                <group key={k}>
                  <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.blackGlass} />
                  {Array.from({ length: Math.max(2, Math.floor(s.ha / 0.6)) }, (_, j) => (
                    <group key={j} position={[s.a - s.ha + ((j + 0.5) * s.ha * 2) / Math.max(2, Math.floor(s.ha / 0.6)), s.h, s.b]}>
                      <mesh position={[0, 0.09, 0]} material={mats.candle}>
                        <cylinderGeometry args={[0.05, 0.05, 0.18, 10]} />
                      </mesh>
                    </group>
                  ))}
                </group>
              )
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.05} mat={level === 0 ? mats.walnut : level === 2 ? mats.gold : mats.black} />
                {/* The glowing front strip and the top. */}
                {level !== 0 && level !== 2 && <Bx a={s.a - s.ha - 0.01} b={s.b} ha={0.02} hb={s.hb} h={0.5} y0={0.3} mat={glow} cast={false} />}
                <Bx a={s.a} b={s.b} ha={s.ha + 0.06} hb={s.hb + 0.05} h={0.05} y0={s.h - 0.05} mat={level === 1 ? glow : mats.blackGlass} cast={false} />
              </group>
            )
          case 'backbar':
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.black} />
                {level !== 3 && <Panel a={s.a - s.ha + 0.02} b={s.b} y={1.75} w={s.hb * 2} h={1.2} rot={-Math.PI / 2} mat={shelves} />}
                {level === 3 && <Panel a={s.a} b={s.b + s.hb - 0.02} y={1.6} w={s.ha * 2} h={1.0} rot={Math.PI} mat={mats.bottlesGold} />}
              </group>
            )
          case 'stool':
            return (
              <group key={k} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h, 0]} material={level === 3 ? mats.plasterWhite : mats.leather} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.07, 12]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
                  <cylinderGeometry args={[0.025, 0.14, s.h, 8]} />
                </mesh>
              </group>
            )
          case 'banquette': {
            const f = s.face ?? 1
            const seat = level === 2 ? mats.cream : mats.leather
            const backA = s.side ? s.a - f * (s.ha - 0.08) : s.a
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={seat} />
                <Bx a={backA} b={s.b} ha={0.1} hb={s.hb} h={0.55} y0={s.h} mat={seat} />
                {level === 2 &&
                  Array.from({ length: Math.floor(s.hb / 0.45) }, (_, j) => (
                    <mesh key={j} position={[backA + f * 0.2, s.h + 0.25, s.b - s.hb + 0.45 + j * 0.9]} rotation-y={Math.PI / 2} material={mats.cushion}>
                      <boxGeometry args={[0.45, 0.4, 0.14]} />
                    </mesh>
                  ))}
              </group>
            )
          }
          case 'cube':
            return <Bx key={k} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.cube} />
          case 'table':
            return (
              <group key={k} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h, 0]} material={level === 0 ? mats.tablecloth : mats.cube} castShadow>
                  <boxGeometry args={[s.ha * 2, level === 0 ? 0.05 : s.h * 0.15, s.hb * 2]} />
                </mesh>
                {level === 0 ? (
                  <mesh position={[0, s.h / 2, 0]} material={mats.black}>
                    <cylinderGeometry args={[0.04, 0.2, s.h, 8]} />
                  </mesh>
                ) : (
                  <Bx a={0} b={0} ha={s.ha * 0.9} hb={s.hb * 0.9} h={s.h * 0.9} mat={mats.cube} />
                )}
                <mesh position={[0, s.h + 0.06, 0]} material={mats.candle}>
                  <cylinderGeometry args={[0.03, 0.03, 0.06, 8]} />
                </mesh>
                {level === 0 &&
                  [-1, 1].map((d) => (
                    <mesh key={d} position={[0, s.h + 0.03, d * 0.18]} material={mats.plasterWhite}>
                      <cylinderGeometry args={[0.11, 0.11, 0.015, 16]} />
                    </mesh>
                  ))}
              </group>
            )
          case 'low':
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={0.05} y0={s.h - 0.05} mat={mats.blackGlass} />
                <Bx a={s.a} b={s.b} ha={s.ha * 0.7} hb={s.hb * 0.7} h={s.h - 0.05} mat={mats.gold} />
                <mesh position={[s.a, s.h + 0.12, s.b]} material={mats.crystal}>
                  <cylinderGeometry args={[0.05, 0.08, 0.24, 8]} />
                </mesh>
              </group>
            )
          case 'chair': {
            const f = s.face ?? 1
            const back: [number, number] = s.side ? [s.a - f * (s.ha - 0.05), s.b] : [s.a, s.b - f * (s.hb - 0.05)]
            const mat = level === 2 ? mats.cream : mats.walnut
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mat} />
                <Bx a={back[0]} b={back[1]} ha={s.side ? 0.05 : s.ha} hb={s.side ? s.hb : 0.05} h={level === 2 ? 0.45 : 0.42} y0={s.h} mat={mat} />
              </group>
            )
          }
          case 'podium':
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.walnut} />
                <mesh position={[s.a, s.h + 0.12, s.b]} material={mats.warm}>
                  <sphereGeometry args={[0.07, 10, 8]} />
                </mesh>
              </group>
            )
          case 'dj':
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.black} />
                <Bx a={s.a} b={s.b + s.hb + 0.005} ha={s.ha} hb={0.005} h={0.12} y0={s.h - 0.3} mat={level === 1 ? mats.barGlowPink : mats.barGlowWhite} cast={false} />
                {[-0.3, 0.3].map((d) => (
                  <mesh key={d} position={[s.a + d * s.ha * 2, s.h + 0.04, s.b]} material={mats.steel}>
                    <cylinderGeometry args={[0.13, 0.13, 0.04, 16]} />
                  </mesh>
                ))}
              </group>
            )
          case 'stage':
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.blackGlass} />
                <mesh position={[s.a + 0.3, s.h + 0.75, s.b]} material={mats.steel}>
                  <cylinderGeometry args={[0.012, 0.012, 1.5, 6]} />
                </mesh>
                <mesh position={[s.a + 0.3, s.h + 1.5, s.b]} material={mats.black}>
                  <sphereGeometry args={[0.04, 8, 6]} />
                </mesh>
              </group>
            )
          case 'screen':
            return (
              <group key={k}>
                <Panel a={s.a} b={s.b + 0.05} y={2.0} w={s.ha * 2} h={s.ha * 1.1} mat={mats.screen} />
              </group>
            )
          case 'statue':
            return <Statue key={k} a={s.a} b={s.b} n={s.n ?? 0} mat={mats.plasterWhite} />
          case 'planter':
            return (
              <group key={k}>
                <Bx a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} mat={mats.black} />
                {Array.from({ length: Math.floor(s.ha / 0.35) }, (_, j) => (
                  <mesh key={j} position={[s.a - s.ha + 0.35 + j * 0.7, s.h + 0.15, s.b]} material={mats.leaf}>
                    <icosahedronGeometry args={[0.24, 0]} />
                  </mesh>
                ))}
              </group>
            )
          case 'high':
            return (
              <group key={k} position={[s.a, 0, s.b]}>
                <mesh position={[0, s.h, 0]} material={mats.blackGlass} castShadow>
                  <cylinderGeometry args={[s.ha, s.ha, 0.05, 16]} />
                </mesh>
                <mesh position={[0, s.h / 2, 0]} material={mats.steel}>
                  <cylinderGeometry args={[0.03, 0.18, s.h, 8]} />
                </mesh>
                <mesh position={[0, s.h + 0.1, 0]} material={mats.candle}>
                  <cylinderGeometry args={[0.04, 0.04, 0.16, 10]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
    </>
  )
}

export function FeriaRoom({ it, now, focus }: { it: Interior; now: Date; focus: React.RefObject<Focus> }) {
  const plan = useMemo(() => feriaPlan(it.place), [it.place])
  const mats = useMats(plan)
  const { room, stairs } = plan
  const { a0: A0, a1: A1, b1: D } = room
  const W = A1 - A0
  const mode = feriaTime(now)
  const levels = useRef<(THREE.Group | null)[]>([])
  const heads = useRef<(THREE.Group | null)[]>([])
  const ball = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const rel = (focus.current.z ?? it.z) - it.z
    for (let L = LOW; L <= HIGH; L++) {
      const g = levels.current[L - LOW]
      if (g) g.visible = rel > levelY(L) - 2.6 && rel < levelY(L) + 3.2
    }
    const t = clock.elapsedTime
    heads.current.forEach((h, i) => {
      if (!h) return
      h.rotation.x = -0.6 + Math.sin(t * 1.3 + i) * 0.5
      h.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.7
    })
    if (ball.current) ball.current.rotation.y = t * 0.6
  })
  useClubBeat(mode === 'club', it.place)
  const byLevel = (L: number) => plan.boxes.filter((b) => b.level === L)
  /** The floor slab of a level, leaving the stairwell where the flight
   *  from below comes up. */
  const slab = ({ L, mat }: { L: number; mat: THREE.Material }) => {
    const hole = L > LOW ? stairs.lanes[stairs.flights.find((f) => f.from === L - 1)!.lane] : null
    const parts: [number, number, number, number][] = hole
      ? [
          [A0, 0, A1, hole[0]],
          [A0, hole[1], A1, D],
          [A0, hole[0], stairs.fa0, hole[1]],
          [stairs.fa1, hole[0], A1, hole[1]],
        ]
      : [[A0, 0, A1, D]]
    return (
      <>
        {parts.map(([a0, b0, a1, b1], i) =>
          a1 - a0 > 0.02 && b1 - b0 > 0.02 ? (
            <mesh key={i} rotation-x={-Math.PI / 2} position={[(a0 + a1) / 2, 0.01, (b0 + b1) / 2]} material={mat} receiveShadow>
              <planeGeometry args={[a1 - a0, b1 - b0]} />
            </mesh>
          ) : null,
        )}
        {/* The slab's edge, seen from the floor below's stairs. */}
        <Bx a={(A0 + A1) / 2} b={D / 2} ha={W / 2} hb={D / 2} h={0.25} y0={-0.27} mat={mats.black} cast={false} />
      </>
    )
  }
  const walls = ({ mat, front = true, h = WALL_H, from = 0 }: { mat: THREE.Material; front?: boolean; h?: number; from?: number }) => (
    <>
      {front && <Wall a0={A0} b0={0} a1={A1} b1={0} h={h} mat={mat} />}
      <Wall a0={A0} b0={from} a1={A0} b1={D} h={h} mat={mat} />
      <Wall a0={A1} b0={from} a1={A1} b1={D} h={h} mat={mat} />
      <Wall a0={A0} b0={D} a1={A1} b1={D} h={h} mat={mat} />
    </>
  )
  /** The flights you see from a level: the one up, the one down. */
  const stairsAt = ({ L }: { L: number }) => (
    <>
      {stairs.flights
        .filter((f) => f.from === L || f.from === L - 1)
        .map((f) => {
          const [b0, b1] = stairs.lanes[f.lane]
          const y0 = levelY(f.from) - levelY(L)
          return <Flight key={f.from} a0={f.foot} a1={f.head} b={(b0 + b1) / 2} w={b1 - b0} y0={y0} y1={y0 + FLOOR_H} mat={mats.black} rail={mats.steel} open={b0 - 0.02} />
        })}
    </>
  )
  const signs = (L: number) =>
    plan.signs.map((s, i) =>
      s.level !== L || s.b < 0 ? null : (
        <mesh key={i} position={[s.a, WALL_H - 0.35, s.b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
          <planeGeometry args={[1.1, 0.34]} />
        </mesh>
      ),
    )
  const mid = (A0 + A1) / 2
  const set = (L: number) => (g: THREE.Group | null) => void (levels.current[L - LOW] = g)
  const club = mode === 'club'
  return (
    <group>
      {/* B1: the music lounge. */}
      <group position-y={levelY(-1)} ref={set(-1)}>
        {slab({ L: -1, mat: mats.tileDark })}
        {walls({ mat: mats.red })}
        <Furniture boxes={byLevel(-1)} level={-1} mats={mats} />
        {stairsAt({ L: -1 })}
        {/* The string curtain along the banquette wall, pendant lamps. */}
        <Panel a={A0 + 0.09} b={D / 2 - 1} y={2.0} w={D - 3} h={2.6} rot={Math.PI / 2} mat={mats.string} />
        {Array.from({ length: 4 }, (_, i) => (
          <group key={i} position={[A0 + 1.1, 2.25, 1.1 + i * 1.55]}>
            <mesh position={[0, 0.6, 0]} material={mats.black}>
              <cylinderGeometry args={[0.006, 0.006, 1.2, 4]} />
            </mesh>
            <mesh material={mats.warm}>
              <cylinderGeometry args={[0.16, 0.16, 0.2, 14]} />
            </mesh>
          </group>
        ))}
        {signs(-1)}
        <pointLight position={[mid, 2.8, D * 0.35]} intensity={8} distance={12} decay={1.3} color="#ff6a5a" />
        <pointLight position={[A1 - 1.2, 2.4, D * 0.5]} intensity={5} distance={8} decay={1.3} color="#ffe0e0" />
      </group>

      {/* 1F: the brasserie. */}
      <group ref={set(0)}>
        {slab({ L: 0, mat: mats.oak })}
        {/* Glass across the front (the door at a = 0), plaster elsewhere. */}
        <Wall a0={A0} b0={0} a1={plan.door.a0} b1={0} h={WALL_H} mat={mats.glass} thick={0.06} />
        <Wall a0={plan.door.a1} b0={0} a1={A1} b1={0} h={WALL_H} mat={mats.glass} thick={0.06} />
        {walls({ mat: mats.plaster, front: false })}
        <Furniture boxes={byLevel(0)} level={0} mats={mats} />
        {stairsAt({ L: 0 })}
        <Panel a={stairs.fa1 - 0.9} b={stairs.lanes[0][0] - 0.02} y={1.5} w={0.6} h={0.84} rot={Math.PI} mat={mats.guide} />
        {[A0 + 1.6, A0 + 3.4].map((a) =>
          [1.2, 3.2].map((b) => (
            <mesh key={`${a}-${b}`} position={[a, 2.4, b]} material={mats.warm}>
              <sphereGeometry args={[0.14, 12, 10]} />
            </mesh>
          )),
        )}
        {signs(0)}
        <pointLight position={[mid, 2.9, D * 0.3]} intensity={7} distance={12} decay={1.3} color="#ffd9a8" />
        <pointLight position={[mid, 2.9, D * 0.7]} intensity={5} distance={10} decay={1.3} color="#ffd2a0" />
      </group>

      {/* 2F: Feria Studio. */}
      <group position-y={levelY(1)} ref={set(1)}>
        {slab({ L: 1, mat: mats.tilePurple })}
        {walls({ mat: mats.purple })}
        <Furniture boxes={byLevel(1)} level={1} mats={mats} />
        {stairsAt({ L: 1 })}
        <Panel a={mid - 0.4} b={0.1} y={2.55} w={2.4} h={1.3} mat={mats.screen} />
        {/* Moving heads over the floor, a mirror ball. */}
        {[0, 1, 2].map((i) => (
          <group key={i} position={[plan.dance.a0 + ((i + 0.5) * (plan.dance.a1 - plan.dance.a0)) / 3, WALL_H + 0.2, 2.2]} ref={(g) => void (heads.current[i] = g)}>
            <mesh material={mats.black}>
              <boxGeometry args={[0.22, 0.25, 0.22]} />
            </mesh>
            <mesh position={[0, -1.4, 0]}>
              <coneGeometry args={[0.35, 2.6, 12, 1, true]} />
              <meshBasicMaterial color={i % 2 ? '#ff4fd8' : '#7fb0ff'} transparent opacity={club ? 0.07 : 0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
        <mesh ref={ball} position={[(plan.dance.a0 + plan.dance.a1) / 2, WALL_H - 0.1, (plan.dance.b0 + plan.dance.b1) / 2]} material={mats.steel}>
          <icosahedronGeometry args={[0.2, 1]} />
        </mesh>
        {signs(1)}
        <pointLight position={[mid, 2.8, D * 0.35]} intensity={club ? 9 : 5} distance={12} decay={1.3} color="#c46bff" />
        <pointLight position={[A1 - 1.2, 2.4, D * 0.5]} intensity={6} distance={8} decay={1.3} color="#ff6ad5" />
      </group>

      {/* 3F: the Crystal Lounge. */}
      <group position-y={levelY(2)} ref={set(2)}>
        {slab({ L: 2, mat: mats.tileDark })}
        {walls({ mat: mats.mosaic })}
        <Furniture boxes={byLevel(2)} level={2} mats={mats} />
        {stairsAt({ L: 2 })}
        {[0.28, 0.6].map((k) => (
          <Chandelier key={k} a={A0 + W * 0.35} b={D * k} y={WALL_H - 0.5} glass={mats.crystal} glow={mats.candle} />
        ))}
        {signs(2)}
        <pointLight position={[A0 + 1.2, 2.7, D * 0.35]} intensity={7} distance={10} decay={1.3} color="#ffcf7a" />
        <pointLight position={[A1 - 1.2, 2.6, D * 0.55]} intensity={5} distance={8} decay={1.3} color="#ffd890" />
      </group>

      {/* 4F: the terrace and bar. */}
      <group position-y={levelY(3)} ref={set(3)}>
        {slab({ L: 3, mat: mats.deck })}
        {/* The parapet in front; walls round the bar behind. */}
        <Wall a0={A0} b0={0} a1={A1} b1={0} h={1.05} mat={mats.black} />
        {walls({ mat: mats.blackGlass, front: false, from: plan.terrace })}
        <Wall a0={A0} b0={0} a1={A0} b1={plan.terrace} h={1.05} mat={mats.black} />
        <Wall a0={A1} b0={0} a1={A1} b1={plan.terrace} h={1.05} mat={mats.black} />
        <Furniture boxes={byLevel(3)} level={3} mats={mats} />
        {stairsAt({ L: 3 })}
        {/* Where the stairs from below would go on: shut off with a cabinet. */}
        <Bx a={(stairs.fa0 + stairs.fa1) / 2} b={(stairs.lanes[1][0] + stairs.lanes[1][1]) / 2} ha={(stairs.fa1 - stairs.fa0) / 2} hb={(stairs.lanes[1][1] - stairs.lanes[1][0]) / 2} h={1.0} mat={mats.black} />
        {/* Strings of lights over the terrace. */}
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[A0 + 0.4 + (i * (W - 0.8)) / 8, 2.6 - Math.sin((i / 8) * Math.PI) * 0.35, plan.terrace * 0.55]} material={mats.candle}>
            <sphereGeometry args={[0.05, 8, 6]} />
          </mesh>
        ))}
        {signs(3)}
        <pointLight position={[mid, 2.6, plan.terrace + 0.6]} intensity={5} distance={9} decay={1.3} color="#ffd9a0" />
        <pointLight position={[mid, 2.2, plan.terrace * 0.5]} intensity={3} distance={8} decay={1.4} color="#ffe6c0" />
      </group>
      <ambientLight intensity={0.2} />
    </group>
  )
}
