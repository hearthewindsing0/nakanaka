import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Look } from './character'
import type { Interior } from './interior'
import { tsiteBucket } from './interiors/tsite'
import { castOf } from './interiors/casts'
import { Person, RoomPeople } from './interiors/RoomPeople'
import { pizzaTime } from './interiors/freys'
import { ramenTime } from './interiors/afuri'
import { cafeTime } from './interiors/hardrock'
import { walkIn } from './walkins/places'
import { WalkInRoom } from './walkins/Scenes'
import { useHome } from '../state/home'
import { pubTime } from './interiors/brewdog'
import { shopTime as petShopTime } from './interiors/wan'
import { schoolTime } from './interiors/ujs'
import { clubTime } from './interiors/kamasutra'
import { frijolesOpen, frijolesRush } from './interiors/frijoles'
import { colorCrowdStep, colorMode } from './interiors/color'
import { feriaCrowd, feriaTime } from './interiors/feria'
import { shamrockTime } from './interiors/shamrock'
import { r2Dj, r2Time } from './interiors/r2'
import { ANTNBEE, BARTENDER, CHAIRS, COUNTER, DEPTH, HALL, PLAN, ROOM, STAIR_A, STAIR_BOTTOM, STAIR_TOP, STAIR_W, STOOLS, TABLES, toLocal, toMap, type Box } from './interiors/antnbee'
import { lifeLive, streetLive, type LifePerson } from './life'
import { barPerson, hashId } from './passersby'
import type { Hold } from './people3d/hold'
import { takoPerson } from './story/people'
import { FONT } from './Stations'
import type { Focus } from './World'
import { hideBetween, wallsOf } from './seeThrough'
import { chatView } from './input'
import { sceneOf, takoTalking, useScene } from './scenes/director'
import { DINNER_TABLE, RAMEN_SEATS } from './scenes/spots'
import { SceneSet, YOU_BAR as YOU_AT_BAR } from './scenes/SceneSet'
import { lazyPart } from './lazy'

// The rooms load when you first go in (each its own chunk), and start
// loading when you come near their door (preloadNear).
const DonkiRoom = lazyPart(() => import('./interiors/DonkiRoom'), 'DonkiRoom')
const TSiteRoom = lazyPart(() => import('./interiors/TSiteRoom'), 'TSiteRoom')
const NactRoom = lazyPart(() => import('./interiors/NactRoom'), 'NactRoom')
const BrewDogRoom = lazyPart(() => import('./interiors/BrewDogRoom'), 'BrewDogRoom')
const FreysRoom = lazyPart(() => import('./interiors/FreysRoom'), 'FreysRoom')
const AfuriRoom = lazyPart(() => import('./interiors/AfuriRoom'), 'AfuriRoom')
const HardRockRoom = lazyPart(() => import('./interiors/HardRockRoom'), 'HardRockRoom')
const WanRoom = lazyPart(() => import('./interiors/WanRoom'), 'WanRoom')
const StarbucksRoom = lazyPart(() => import('./interiors/StarbucksRoom'), 'StarbucksRoom')
const KamasutraRoom = lazyPart(() => import('./interiors/KamasutraRoom'), 'KamasutraRoom')
const UjsRoom = lazyPart(() => import('./interiors/UjsRoom'), 'UjsRoom')
const FrijolesRoom = lazyPart(() => import('./interiors/FrijolesRoom'), 'FrijolesRoom')
const ColorRoom = lazyPart(() => import('./interiors/ColorRoom'), 'ColorRoom')
const FeriaRoom = lazyPart(() => import('./interiors/FeriaRoom'), 'FeriaRoom')
const ShamrockRoom = lazyPart(() => import('./interiors/ShamrockRoom'), 'ShamrockRoom')
const R2Room = lazyPart(() => import('./interiors/R2Room'), 'R2Room')

/** Each room's loader, by place id. */
const ROOM_LOADERS: Record<string, { preload: () => Promise<unknown> }> = { donki: DonkiRoom, tsite: TSiteRoom, nact: NactRoom, brewdog: BrewDogRoom, freys: FreysRoom, afuri: AfuriRoom, hardrock: HardRockRoom, wan: WanRoom, starbucks: StarbucksRoom, kamasutra: KamasutraRoom, ujs: UjsRoom, frijoles: FrijolesRoom, color: ColorRoom, feria: FeriaRoom, shamrock: ShamrockRoom, r2: R2Room }

// The walk-in places, drawn like the stations: a cutaway room with low
// walls while you're down there, and the front door (a stairwell with a
// sign) while you're on the street. So far there's one: Ant 'n Bee.

const WALL_H = 2.2

/** A glass of beer on the counter, ordered from the menu. */
export interface Glass {
  /** Along the counter (local a). */
  a: number
  color: string
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** The bar's mark: a black dot and a yellow-and-black striped one. */
function drawLogo(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = '#151515'
  ctx.beginPath()
  ctx.arc(cx - r * 1.12, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx + r * 1.12, cy, r, 0, Math.PI * 2)
  ctx.clip()
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#f2b705' : '#151515'
    ctx.fillRect(cx, cy - r + (i * 2 * r) / 5, r * 2.4, (2 * r) / 5 + 1)
  }
  ctx.restore()
}

function logoBoard(sub?: string) {
  return canvasTexture(512, 320, (ctx) => {
    ctx.fillStyle = '#f4f1ea'
    ctx.fillRect(0, 0, 512, 320)
    // Whitewashed wood grain.
    ctx.strokeStyle = 'rgba(120,100,80,0.12)'
    for (let y = 8; y < 320; y += 22) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(170, y + 6, 340, y - 6, 512, y + 3)
      ctx.stroke()
    }
    drawLogo(ctx, 256, 120, 70)
    ctx.fillStyle = '#222'
    ctx.textAlign = 'center'
    ctx.font = `500 44px ${FONT}`
    ctx.fillText("ANT 'N BEE", 256, 250)
    if (sub) {
      ctx.font = `700 34px ${FONT}`
      ctx.fillText(sub, 256, 300)
    }
  })
}

/** The day's list, chalk on a blackboard, in two columns. */
function tapBoard() {
  return canvasTexture(1024, 640, (ctx) => {
    ctx.fillStyle = '#23272a'
    ctx.fillRect(0, 0, 1024, 640)
    ctx.strokeStyle = '#2f2219'
    ctx.lineWidth = 18
    ctx.strokeRect(9, 9, 1006, 622)
    ctx.fillStyle = '#f4f1ea'
    ctx.textAlign = 'center'
    ctx.font = `700 50px ${FONT}`
    ctx.fillText(ANTNBEE.signs.taps.t, 512, 80)
    ctx.textAlign = 'left'
    const rows = Math.ceil(ANTNBEE.beers.length / 2)
    const step = 440 / rows
    ANTNBEE.beers.forEach((b, i) => {
      const x = i < rows ? 40 : 530
      const y = 140 + (i % rows) * step
      ctx.fillStyle = b.tap
      ctx.beginPath()
      ctx.arc(x + 8, y - 10, 9, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#f4f1ea'
      ctx.font = `600 28px ${FONT}`
      ctx.fillText(b.ja, x + 28, y, 420)
      ctx.fillStyle = '#c9c4b8'
      ctx.font = `400 19px ${FONT}`
      ctx.fillText(`${b.brewery}（${b.pref}）`, x + 28, y + 25, 420)
    })
    ctx.fillStyle = '#f2b705'
    ctx.textAlign = 'center'
    ctx.font = `600 26px ${FONT}`
    ctx.fillText(ANTNBEE.sizes.map((s) => `${s.ja} ¥${s.yen}`).join('   '), 512, 606, 940)
  })
}

/** Beer labels and coasters, stuck all over the bar's posts. */
function labelsTex(cols: number, rows: number, seed: number) {
  const inks = ['#b33939', '#1e3a5f', '#f2b705', '#2f6b45', '#e9e1cd', '#7a4a22', '#d9822b', '#151515']
  return canvasTexture(cols * 64, rows * 64, (ctx) => {
    ctx.fillStyle = '#3a271b'
    ctx.fillRect(0, 0, cols * 64, rows * 64)
    let r = seed
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        if (rnd() < 0.12) continue
        const ink = Math.floor(rnd() * inks.length)
        ctx.save()
        ctx.translate(x * 64 + 32, y * 64 + 32)
        ctx.rotate((rnd() - 0.5) * 0.35)
        ctx.fillStyle = inks[ink]
        const round = rnd() < 0.5
        ctx.beginPath()
        if (round) ctx.arc(0, 0, 27, 0, Math.PI * 2)
        else ctx.rect(-26, -21, 52, 42)
        ctx.fill()
        ctx.fillStyle = inks[(ink + 3) % inks.length]
        ctx.beginPath()
        ctx.arc(0, -3, 11, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillRect(-17, 12, 34, 4)
        ctx.restore()
      }
  })
}

function posterTex(title: string, sub: string, bg: string, fg: string) {
  return canvasTexture(256, 360, (ctx) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 256, 360)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.font = `800 52px ${FONT}`
    ctx.fillText(title, 128, 120, 236)
    ctx.beginPath()
    ctx.arc(128, 220, 54, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = bg
    ctx.font = `800 40px ${FONT}`
    ctx.fillText('🍺', 128, 236)
    ctx.fillStyle = fg
    ctx.font = `600 24px ${FONT}`
    ctx.fillText(sub, 128, 320, 236)
  })
}

/** A plate on the wall: Japanese over English. */
function plateTex(ja: string, en: string, bg = '#f4f1ea', fg = '#222') {
  return canvasTexture(512, 160, (ctx) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, 160)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.font = `700 64px ${FONT}`
    ctx.fillText(ja, 256, 82, 480)
    ctx.font = `500 30px ${FONT}`
    ctx.fillText(en, 256, 136, 480)
  })
}

function tvTex() {
  return canvasTexture(320, 180, (ctx) => {
    ctx.fillStyle = '#2f7d3b'
    ctx.fillRect(0, 0, 320, 180)
    ctx.strokeStyle = '#e8f5e9'
    ctx.lineWidth = 3
    ctx.strokeRect(14, 14, 292, 152)
    ctx.beginPath()
    ctx.moveTo(160, 14)
    ctx.lineTo(160, 166)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(160, 90, 26, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.fillRect(14, 14, 120, 26)
    ctx.fillStyle = '#fff'
    ctx.font = `700 18px ${FONT}`
    ctx.fillText('LIVE 1 - 0', 22, 33)
  })
}

/** Brick for the walls, repeated along each one. */
function brickTex() {
  const tex = canvasTexture(256, 128, (ctx) => {
    ctx.fillStyle = '#cbbf9f'
    ctx.fillRect(0, 0, 256, 128)
    // Mostly cream, with the odd brown one.
    const shades = ['#e9d9b0', '#e2cf9f', '#efe2c0', '#8a6a45', '#e6d5aa', '#dcc793', '#b8935c']
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 32 : 0
      for (let i = -1; i < 4; i++) {
        ctx.fillStyle = shades[(row * 4 + i * 3 + 7) % shades.length]
        ctx.fillRect(off + i * 64 + 2, row * 32 + 2, 60, 28)
      }
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Rough plaster over concrete, by the stairs and in the hall. */
function plasterTex() {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#d8c9a8'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 260; i++) {
      const x = (i * 83) % 256
      const y = (i * 149) % 256
      ctx.fillStyle = i % 3 ? 'rgba(160,140,105,0.16)' : 'rgba(245,235,212,0.28)'
      ctx.beginPath()
      ctx.ellipse(x, y, 6 + (i % 17), 2 + (i % 5), (i % 9) * 0.3, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

function planksTex(shades = ['#5b3b25', '#654129', '#53351f', '#6b462c'], gap = '#3c2616') {
  const tex = canvasTexture(256, 256, (ctx) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = shades[i % shades.length]
      ctx.fillRect(0, i * 32, 256, 31)
      ctx.fillStyle = gap
      ctx.fillRect(((i * 97) % 200) + 20, i * 32, 2, 31)
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

const STAFF: Look = { shirt: '#1d1d1f', pants: '#2b2b2b', skin: '#eec19a', hair: '#1a1412', bag: '#f2b705', backpack: false, longHair: true, height: 0.98 }
/** The regulars: where each is, which way they face, and who they're with
 *  (the two at the counter are out together). Smoking is allowed anywhere
 *  in the bar, so a couple of them have a cigarette going. */
const GUESTS: { look: Look; at: [number, number]; face: number; female: boolean; group?: string; hold?: Hold; sit?: 'stool' | 'chair' }[] = [
  { look: { shirt: '#227093', pants: '#2b3445', skin: '#f2c9a0', hair: '#3b2a20', bag: '#000', backpack: false, longHair: false, height: 1.04 }, at: [STOOLS[5][0], STOOLS[5][1]], face: 0, female: false, group: 'counter', hold: 'cigarette', sit: 'stool' },
  { look: { shirt: '#e9e4d8', pants: '#1b1f27', skin: '#d9a77c', hair: '#141414', bag: '#000', backpack: false, longHair: true, height: 0.95 }, at: [STOOLS[6][0], STOOLS[6][1]], face: 0, female: true, group: 'counter', sit: 'stool' },
  { look: { shirt: '#6d214f', pants: '#3a3f4b', skin: '#f6d3b3', hair: '#8a6a4a', bag: '#000', backpack: false, longHair: false, height: 1.0 }, at: [-7.05, 6.4], face: -Math.PI / 2, female: false, hold: 'beer' },
  { look: { shirt: '#cc8e35', pants: '#1e3a5f', skin: '#e8b98e', hair: '#2a211c', bag: '#000', backpack: false, longHair: false, height: 1.0 }, at: [CHAIRS[2][0], CHAIRS[2][1]], face: Math.PI / 2, female: false, hold: 'cigarette', sit: 'chair' },
]
/** A stool's seat is this much higher than a chair's. */
const STOOL_LIFT = 0.29

/** A box in local (a, b) meters, from height y0 up h. */
function B({ a, b, ha, hb, y0 = 0, h, color, mat }: { a: number; b: number; ha: number; hb: number; y0?: number; h: number; color?: string; mat?: THREE.Material }) {
  return (
    <mesh position={[a, y0 + h / 2, b]} material={mat}>
      <boxGeometry args={[ha * 2, h, hb * 2]} />
      {!mat && <meshLambertMaterial color={color} />}
    </mesh>
  )
}

/** A flat picture on a wall. `n`: the way it faces, in local (a, b). */
function Pic({ a, b, y, w, h, n, tex, glow = false }: { a: number; b: number; y: number; w: number; h: number; n: [number, number]; tex: THREE.Texture; glow?: boolean }) {
  const ry = Math.atan2(n[0], n[1])
  return (
    <mesh position={[a + n[0] * 0.02, y, b + n[1] * 0.02]} rotation-y={ry}>
      <planeGeometry args={[w, h]} />
      {glow ? <meshBasicMaterial map={tex} toneMapped={false} /> : <meshLambertMaterial map={tex} />}
    </mesh>
  )
}

/** A small glass ashtray with a stubbed-out butt or two, its base at height y. */
function Ashtray({ a, b, y, butts = 1 }: { a: number; b: number; y: number; butts?: number }) {
  return (
    <group position={[a, y, b]}>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.055, 0.05, 0.024, 16]} />
        <meshLambertMaterial color="#a9b4b8" transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.042, 0.042, 0.003, 16]} />
        <meshLambertMaterial color="#5d5a55" />
      </mesh>
      {Array.from({ length: butts }, (_, i) => (
        <mesh key={i} position={[0.012 - i * 0.02, 0.031, i * 0.012]} rotation={[0, i * 1.9, Math.PI / 2]}>
          <cylinderGeometry args={[0.0045, 0.0045, 0.03, 6]} />
          <meshLambertMaterial color={i % 2 ? '#f4f1ea' : '#c98a46'} />
        </mesh>
      ))}
    </group>
  )
}

/** The posts that stand on the counter, holding up the bottle shelf. */
const POSTS = [COUNTER.a1 - 0.1, 0.55, -1.2, -2.95, -4.7]
const POST_B = COUNTER.front + COUNTER.depth - 0.16

function AntNBeeRoom({ it, focus, glasses }: { it: Interior; focus: React.RefObject<Focus>; glasses: Glass[] }) {
  const tex = useMemo(
    () => ({
      brick: brickTex(),
      planks: planksTex(),
      pale: planksTex(['#cfc3ab', '#d8cdb6', '#c4b79d', '#d2c6ae'], '#9d8f76'),
      plaster: plasterTex(),
      labels: labelsTex(3, 14, 7),
      frieze: labelsTex(40, 2, 41),
      logo: logoBoard(),
      board: tapBoard(),
      tv: tvTex(),
      posters: [posterTex('地ビール', 'CRAFT BEER FES', '#f2b705', '#1d1d1f'), posterTex('IPA', '箕面ビール', '#1e3a5f', '#f4f1ea'), posterTex('乾杯!', 'KANPAI', '#b33939', '#f4f1ea')],
      smoking: plateTex(ANTNBEE.signs.smoking.t, 'SMOKING OK', '#1e3a5f', '#f4f1ea'),
      toilet: plateTex(ANTNBEE.signs.toilet.t, 'RESTROOM', '#2f3542', '#f4f1ea'),
      exit: plateTex(ANTNBEE.signs.exit.t, 'EXIT ↑', '#2e7d32', '#ffffff'),
    }),
    [],
  )
  useEffect(
    () => () => {
      Object.values(tex)
        .flat()
        .forEach((t) => t.dispose())
    },
    [tex],
  )
  const mats = useMemo(() => {
    const laid = (map: THREE.Texture, w: number, h: number) => {
      const t = map.clone()
      t.repeat.set(w / 2.2, h / 2.2)
      t.needsUpdate = true
      return new THREE.MeshLambertMaterial({ map: t })
    }
    return {
      floor: laid(tex.planks, ROOM.a1 - ROOM.a0, ROOM.b1 - ROOM.b0),
      hall: laid(tex.pale, HALL.a1 - HALL.a0, HALL.b1 - HALL.b0),
      wood: new THREE.MeshLambertMaterial({ color: '#3d291d' }),
      top: new THREE.MeshLambertMaterial({ color: '#4b4640' }),
      table: new THREE.MeshLambertMaterial({ color: '#35261d' }),
      brass: new THREE.MeshStandardMaterial({ color: '#b8923f', metalness: 0.6, roughness: 0.35 }),
      steel: new THREE.MeshLambertMaterial({ color: '#b9bec4' }),
      panel: new THREE.MeshLambertMaterial({ color: '#5c1f1a' }),
      dark: new THREE.MeshLambertMaterial({ color: '#1d1d1f' }),
      leather: new THREE.MeshLambertMaterial({ color: '#8f4d28' }),
      bench: new THREE.MeshLambertMaterial({ color: '#b5452a' }),
      chair: new THREE.MeshLambertMaterial({ color: '#b06f3a' }),
      cream: new THREE.MeshLambertMaterial({ color: '#efe4c6' }),
      orange: new THREE.MeshLambertMaterial({ color: '#dd7a2c' }),
      white: new THREE.MeshLambertMaterial({ color: '#efece4' }),
      paper: new THREE.MeshLambertMaterial({ color: '#f4f1ea' }),
      step: new THREE.MeshLambertMaterial({ color: '#3a3330' }),
      bulb: new THREE.MeshBasicMaterial({ color: '#ffd38a', toneMapped: false }),
      shade: new THREE.MeshLambertMaterial({ color: '#d08a2e', emissive: '#8a4a10', transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }),
      beer: new THREE.MeshLambertMaterial({ color: '#e0a031', transparent: true, opacity: 0.9 }),
      labels: new THREE.MeshLambertMaterial({ map: tex.labels }),
      frieze: new THREE.MeshLambertMaterial({ map: tex.frieze }),
    }
  }, [tex])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])

  // The walls, each with its own repeat so the bricks stay the same size:
  // brick down the bar, plaster by the stairs and in the hall.
  const walls = useMemo(() => {
    const door0 = STAIR_A - STAIR_W / 2 - 0.1
    const door1 = STAIR_A + STAIR_W / 2 + 0.1
    type Run = [number, number, number, number, 'brick' | 'plaster']
    const runs: Run[] = [
      [ROOM.a0, ROOM.b0, -2.4, ROOM.b0, 'brick'],
      [-2.4, ROOM.b0, door0, ROOM.b0, 'plaster'],
      [door1, ROOM.b0, HALL.a0, ROOM.b0, 'plaster'],
      [ROOM.a0, ROOM.b0, ROOM.a0, ROOM.b1, 'plaster'],
      [ROOM.a0, ROOM.b1, PLAN.stub.a, ROOM.b1, 'plaster'],
      // The hall: beside the stairs, the closet end, behind the bench, and
      // back round to the kitchen.
      [HALL.a0 - 0.12, HALL.b0, HALL.a0 - 0.12, ROOM.b0, 'plaster'],
      [HALL.a0, HALL.b0, HALL.a1, HALL.b0, 'plaster'],
      [HALL.a1, HALL.b0, HALL.a1, HALL.b1, 'plaster'],
      [HALL.a0, HALL.b1, HALL.a1, HALL.b1, 'plaster'],
    ]
    return runs.map(([a0, b0, a1, b1, kind]) => {
      const len = Math.hypot(a1 - a0, b1 - b0) + (kind === 'brick' ? 0 : 0.24)
      const map = tex[kind].clone()
      map.repeat.set(len / (kind === 'brick' ? 1 : 2.2), WALL_H / (kind === 'brick' ? 0.5 : 2.2))
      map.needsUpdate = true
      return { a: (a0 + a1) / 2, b: (b0 + b1) / 2, len, ry: -Math.atan2(b1 - b0, a1 - a0), mat: new THREE.MeshLambertMaterial({ map }) }
    })
  }, [tex])
  useEffect(() => () => walls.forEach((w) => (w.mat.map?.dispose(), w.mat.dispose())), [walls])

  // Steps down from the street, and the stairwell's sloped side walls.
  const stairs = useMemo(() => {
    const run = STAIR_BOTTOM - STAIR_TOP
    const n = Math.round(run / 0.26)
    return Array.from({ length: n }, (_, i) => {
      const t = (i + 0.5) / n
      const y = DEPTH * (1 - t)
      return { b: STAIR_TOP + run * t, y, d: run / n }
    })
  }, [])
  const slope = Math.atan2(DEPTH, STAIR_BOTTOM - STAIR_TOP)
  const stairLen = Math.hypot(DEPTH, STAIR_BOTTOM - STAIR_TOP)

  // Twenty taps on the kitchen's back wall, in two rows of ten, each over
  // its label.
  const taps = useMemo(() => Array.from({ length: 20 }, (_, i) => ({ a: 1.35 - (i % 10) * 0.24, y: i < 10 ? 1.55 : 1.25, color: ANTNBEE.beers[i % ANTNBEE.beers.length].tap })), [])

  // Everyone in here is someone you can walk up to and talk to, like the
  // people on the street (Approach.tsx): the bartender and the regulars.
  useEffect(() => {
    const key = `room:${it.id}`
    const who = [
      { id: `${key}:staff`, at: BARTENDER, look: STAFF, staff: true, female: true, group: undefined as string | undefined },
      ...GUESTS.map((g, i) => ({ id: `${key}:${i}`, at: g.at, look: g.look, staff: false, female: g.female, group: g.group && `${key}:${g.group}` })),
    ]
    const figures = who.map((w) => {
      const [x, y] = toMap(it.place, w.at[0], w.at[1])
      let person: LifePerson | null = null
      return { id: w.id, x, y, z: it.z, walking: false, group: w.group, person: () => (person ??= w.staff ? takoPerson(w.look) : barPerson(w.id, hashId(w.id), w.look, w.staff, w.female)) }
    })
    streetLive.set(key, () => figures)
    return () => {
      streetLive.delete(key)
    }
  }, [it])

  // A story scene has the hall to itself.
  const inScene = useScene((s) => !!s.id)
  // The bartender turns to whoever's at the bar; a regular you're talking
  // to turns to you, then back to their friends after.
  const staff = useRef<THREE.Group | null>(null)
  const guests = useRef<(THREE.Group | null)[]>([])
  const uprights = useRef<(THREE.Group | null)[]>([])
  useFrame(({ camera }) => {
    // In a story scene you're standing where it puts you.
    const [pa, pb] = inScene ? [YOU_AT_BAR[0], YOU_AT_BAR[2]] : toLocal(it.place, focus.current.x, focus.current.y)
    const turn = (g: THREE.Group, want: number, k: number) => {
      const d = want - g.rotation.y
      g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k
    }
    const g = staff.current
    if (g) {
      turn(g, Math.atan2(pa - BARTENDER[0], pb - BARTENDER[1]), 0.08)
      g.position.y = Math.sin(performance.now() / 700) * 0.01
    }
    // Talking over the counter: a post between the camera and them goes.
    const sp = chatView.on ? chatView.people[chatView.speaker] : undefined
    const [ca, cb] = toLocal(it.place, camera.position.x, camera.position.z)
    const [sa, sb] = sp ? toLocal(it.place, sp.x, sp.y) : [0, 0]
    uprights.current.forEach((g, i) => {
      if (!g) return
      const t = (POST_B - cb) / (sb - cb || 1e-6)
      g.visible = !sp || t <= 0 || t >= 1 || Math.abs(ca + (sa - ca) * t - POSTS[i]) > 0.42
    })
    GUESTS.forEach((q, i) => {
      const r = guests.current[i]
      if (r) turn(r, lifeLive.paused.has(`room:${it.id}:${i}`) ? Math.atan2(pa - q.at[0], pb - q.at[1]) : q.face, 0.06)
    })
  })

  const { counter, leg, hatch, stub, toilet, ledge, bench } = PLAN
  const posts = POSTS
  const back = POST_B
  const slab = (s: Box, mat: THREE.Material, y0 = 0, h = s.h) => <B a={s.a} b={s.b} ha={s.ha} hb={s.hb} y0={y0} h={h} mat={mat} />
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[(ROOM.a0 + ROOM.a1) / 2, 0.005, (ROOM.b0 + ROOM.b1) / 2]} material={mats.floor}>
        <planeGeometry args={[ROOM.a1 - ROOM.a0, ROOM.b1 - ROOM.b0]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[(HALL.a0 + HALL.a1) / 2, 0.006, (HALL.b0 + HALL.b1) / 2]} material={mats.hall}>
        <planeGeometry args={[HALL.a1 - HALL.a0, HALL.b1 - HALL.b0]} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.a, WALL_H / 2, w.b]} rotation-y={w.ry} material={w.mat}>
          <boxGeometry args={[w.len, WALL_H, 0.24]} />
        </mesh>
      ))}

      {/* Stairs, and the white glass-paned door at the bottom, standing open */}
      {stairs.map((s, i) => (
        <B key={i} a={STAIR_A} b={s.b} ha={STAIR_W / 2} hb={s.d / 2 + 0.01} y0={-0.2} h={s.y + 0.2} mat={mats.step} />
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[STAIR_A + side * (STAIR_W / 2 + 0.1), DEPTH / 2 + 0.55, (STAIR_TOP + STAIR_BOTTOM) / 2]} rotation-x={slope} material={walls[1].mat}>
          <boxGeometry args={[0.2, 1.3, stairLen]} />
        </mesh>
      ))}
      <group position={[STAIR_A - STAIR_W / 2 - 0.06, 0, ROOM.b0 + 0.14]} rotation-y={0.12}>
        {[0.03, 0.72].map((x) => (
          <B key={x} a={-x} b={0} ha={0.045} hb={0.02} h={1.95} mat={mats.white} />
        ))}
        {[0, 0.62, 1.05, 1.48, 1.87].map((y) => (
          <B key={y} a={-0.375} b={0} ha={0.36} hb={0.018} y0={y} h={y ? 0.06 : 0.3} mat={mats.white} />
        ))}
        <B a={-0.375} b={0} ha={0.02} hb={0.018} h={1.95} mat={mats.white} />
      </group>
      <Pic a={STAIR_A} b={ROOM.b0 + 0.13} y={2.08} w={0.8} h={0.25} n={[0, 1]} tex={tex.exit} glow />

      {/* The counter: dark wood, a smoky top with a brass edge, turning the
          corner at the far end */}
      {slab(counter, mats.wood, 0, 1.0)}
      {slab(leg, mats.wood, 0, 1.0)}
      <B a={counter.a} b={counter.b - 0.05} ha={counter.ha + 0.05} hb={counter.hb + 0.05} y0={1.0} h={0.06} mat={mats.top} />
      <B a={leg.a - 0.05} b={leg.b} ha={leg.ha + 0.05} hb={leg.hb} y0={1.0} h={0.06} mat={mats.top} />
      <B a={counter.a - 0.05} b={COUNTER.front - 0.115} ha={counter.ha + 0.1} hb={0.018} y0={0.99} h={0.075} mat={mats.brass} />
      <B a={COUNTER.a0 - 0.115} b={(COUNTER.front - 0.1 + COUNTER.b1) / 2} ha={0.018} hb={(COUNTER.b1 - COUNTER.front + 0.1) / 2} y0={0.99} h={0.075} mat={mats.brass} />
      {slab(hatch, mats.wood)}
      {slab(stub, walls[1].mat, 0, WALL_H)}

      {/* Posts plastered in beer labels, the bottle shelf between them, and
          the beam over it */}
      {posts.map((a, i) => (
        <group key={a} ref={(g) => void (uprights.current[i] = g)}>
          <B a={a} b={back} ha={0.09} hb={0.15} y0={1.06} h={1.1} mat={mats.wood} />
          <mesh position={[a, 1.6, back - 0.155]} rotation-y={Math.PI} material={mats.labels}>
            <planeGeometry args={[0.18, 0.9]} />
          </mesh>
        </group>
      ))}
      <B a={(posts[0] + posts[4]) / 2} b={back} ha={(posts[0] - posts[4]) / 2} hb={0.13} y0={1.7} h={0.035} mat={mats.brass} />
      <B a={(posts[0] + posts[4]) / 2} b={back} ha={(posts[0] - posts[4]) / 2 + 0.09} hb={0.15} y0={2.12} h={0.16} mat={mats.wood} />
      <mesh position={[(posts[0] + posts[4]) / 2, 2.2, back - 0.155]} rotation-y={Math.PI} material={mats.frieze}>
        <planeGeometry args={[posts[0] - posts[4] + 0.18, 0.16]} />
      </mesh>
      {posts.slice(1).flatMap((p, k) =>
        Array.from({ length: 11 }, (_, i) => (
          <mesh key={`${k}:${i}`} position={[p + 0.22 + i * 0.13, 1.735 + 0.13, back + ((i * 7) % 3) * 0.04 - 0.04]}>
            <cylinderGeometry args={[i % 4 === 2 ? 0.02 : 0.034, 0.04, 0.2 + ((i * 5 + k) % 4) * 0.025, 8]} />
            <meshLambertMaterial color={['#2e5e3a', '#8a4a1e', '#c9a24a', '#1f2c4a', '#7a2230', '#d8a23f'][(i * 3 + k) % 6]} />
          </mesh>
        )),
      )}

      {/* The kitchen: the tap wall by the stairs end, the stove and hood at
          the far end, a worktop between */}
      <B a={-1.3} b={ROOM.b1 - 0.4} ha={3.5} hb={0.28} h={0.9} mat={mats.steel} />
      <B a={0.27} b={ROOM.b1 - 0.16} ha={1.4} hb={0.04} y0={0.95} h={0.95} mat={mats.panel} />
      {taps.map((t, i) => (
        <group key={i} position={[t.a, t.y, ROOM.b1 - 0.2]}>
          <B a={0} b={-0.05} ha={0.02} hb={0.06} h={0.04} mat={mats.steel} />
          <B a={0} b={-0.11} ha={0.014} hb={0.014} y0={-0.06} h={0.1} mat={mats.steel} />
          <mesh position={[0, 0.11, -0.1]} rotation-x={-0.12}>
            <boxGeometry args={[0.032, 0.15, 0.032]} />
            <meshLambertMaterial color={t.color} />
          </mesh>
          <B a={0} b={-0.005} ha={0.07} hb={0.004} y0={i < 10 ? 0.2 : -0.22} h={0.09} mat={mats.paper} />
        </group>
      ))}
      <B a={-3.9} b={ROOM.b1 - 0.42} ha={0.5} hb={0.3} y0={0.9} h={0.05} mat={mats.dark} />
      <B a={-3.9} b={ROOM.b1 - 0.4} ha={0.6} hb={0.28} y0={1.75} h={0.35} mat={mats.steel} />
      <Pic a={-2.1} b={ROOM.b1 - 0.13} y={1.62} w={1.2} h={0.75} n={[0, -1]} tex={tex.logo} />

      {/* Bar chairs with curved wooden backs and tan leather seats */}
      {STOOLS.map(([a, b, face], i) => (
        <group key={i} position={[a, 0, b]} rotation-y={face}>
          {[-1, 1].flatMap((x) => [-1, 1].map((z) => <B key={`${x}${z}`} a={x * 0.16} b={z * 0.15} ha={0.018} hb={0.018} h={z < 0 ? 0.98 : 0.72} mat={mats.dark} />))}
          <B a={0} b={0.15} ha={0.16} hb={0.015} y0={0.26} h={0.03} mat={mats.dark} />
          <B a={0} b={0} ha={0.19} hb={0.19} y0={0.7} h={0.07} mat={mats.leather} />
          <B a={0} b={-0.17} ha={0.18} hb={0.018} y0={0.9} h={0.2} mat={mats.wood} />
        </group>
      ))}
      {/* Amber cut-glass lamps along the counter */}
      {[1.4, -0.3, -2.0, -3.8, -5.3].map((a) => (
        <group key={a} position={[a, 0, COUNTER.front + 0.12]}>
          <B a={0} b={0} ha={0.006} hb={0.006} y0={2.0} h={0.35} mat={mats.dark} />
          <mesh position={[0, 1.9, 0]} scale={[1, 1.5, 1]} material={mats.shade}>
            <icosahedronGeometry args={[0.1, 1]} />
          </mesh>
          <mesh position={[0, 1.88, 0]} material={mats.bulb}>
            <sphereGeometry args={[0.05, 10, 8]} />
          </mesh>
        </group>
      ))}
      {/* Menus standing on the counter, glasses, and an ashtray every few
          seats: smoking's allowed anywhere */}
      {[0.35, -1.45, -3.2].map((a) => (
        <group key={a} position={[a, 1.06, COUNTER.front + 0.3]}>
          <B a={0} b={0} ha={0.06} hb={0.01} h={0.24} mat={mats.paper} />
          <mesh position={[-0.026, 0.14, -0.012]} rotation-y={Math.PI} material={mats.dark}>
            <circleGeometry args={[0.022, 14]} />
          </mesh>
          <mesh position={[0.026, 0.14, -0.012]} rotation-y={Math.PI} material={mats.orange}>
            <circleGeometry args={[0.022, 14]} />
          </mesh>
        </group>
      ))}
      {[STOOLS[5][0] + 0.12, STOOLS[6][0] + 0.12].map((a) => (
        <mesh key={a} position={[a, 1.14, COUNTER.front + 0.12]} material={mats.beer}>
          <cylinderGeometry args={[0.045, 0.035, 0.16, 10]} />
        </mesh>
      ))}
      {[0.9, -1.8, -3.4, -4.9].map((a, i) => (
        <Ashtray key={a} a={a} b={COUNTER.front + 0.16} y={1.06} butts={1 + (i % 2)} />
      ))}
      {glasses.map((g, i) => (
        <group key={i} position={[g.a + ((i % 3) - 1) * 0.12, 1.06, COUNTER.front + 0.1]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.05, 0.04, 0.16, 12]} />
            <meshLambertMaterial color={g.color} transparent opacity={0.92} />
          </mesh>
          <mesh position={[0, 0.175, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.03, 12]} />
            <meshLambertMaterial color="#fbf6ea" />
          </mesh>
        </group>
      ))}

      {/* The far end: the toilet in its brick corner, and standing room at
          the ledge under the TV */}
      {slab(toilet, walls[0].mat, 0, WALL_H)}
      <B a={-7.2} b={toilet.b + toilet.hb + 0.02} ha={0.36} hb={0.03} h={1.85} mat={mats.wood} />
      <Pic a={-7.2} b={toilet.b + toilet.hb + 0.05} y={2.0} w={0.7} h={0.22} n={[0, 1]} tex={tex.toilet} />
      {slab(ledge, mats.table, 1.04, 0.05)}
      <Ashtray a={ledge.a} b={6.0} y={1.09} butts={2} />
      <B a={ROOM.a0 + 0.17} b={ledge.b} ha={0.05} hb={0.5} y0={1.45} h={0.62} mat={mats.dark} />
      <Pic a={ROOM.a0 + 0.22} b={ledge.b} y={1.76} w={0.92} h={0.52} n={[1, 0]} tex={tex.tv} glow />
      <Pic a={ROOM.a0 + 0.13} b={5.1} y={1.55} w={0.6} h={0.84} n={[1, 0]} tex={tex.posters[0]} />
      <Pic a={-4.8} b={ROOM.b0 + 0.13} y={1.6} w={0.7} h={0.22} n={[0, 1]} tex={tex.smoking} />
      <Pic a={-3.4} b={ROOM.b0 + 0.13} y={1.5} w={0.6} h={0.84} n={[0, 1]} tex={tex.posters[1]} />
      <Pic a={-1.0} b={ROOM.b0 + 0.13} y={1.5} w={0.6} h={0.84} n={[0, 1]} tex={tex.posters[2]} />

      {/* The hall: a long bench, dark tables in a row, ladder-back chairs
          with orange and cream seats, the blackboard, closets at the end */}
      {slab(bench, mats.bench)}
      <B a={HALL.a1 - 0.18} b={bench.b} ha={0.08} hb={bench.hb} y0={0.45} h={0.5} mat={mats.bench} />
      {TABLES.map((t, i) => (
        <group key={i}>
          <B a={t.a} b={t.b} ha={t.ha} hb={t.hb} y0={0.68} h={0.05} mat={mats.table} />
          <B a={t.a} b={t.b} ha={0.05} hb={0.05} h={0.68} mat={mats.dark} />
          <B a={t.a} b={t.b} ha={0.24} hb={0.2} h={0.03} mat={mats.dark} />
          <Ashtray a={t.a + 0.1} b={t.b - 0.2} y={0.73} butts={i % 3} />
        </group>
      ))}
      <mesh position={[4.6, 0.81, CHAIRS[2][1]]} material={mats.beer}>
        <cylinderGeometry args={[0.045, 0.035, 0.16, 10]} />
      </mesh>
      {CHAIRS.map(([a, b], i) => (
        <group key={i} position={[a, 0, b]}>
          {[-1, 1].flatMap((x) => [-1, 1].map((z) => <B key={`${x}${z}`} a={x * 0.17} b={z * 0.17} ha={0.016} hb={0.016} h={x < 0 ? 0.92 : 0.43} mat={mats.chair} />))}
          <B a={0} b={0} ha={0.19} hb={0.19} y0={0.42} h={0.05} mat={i % 2 ? mats.orange : mats.cream} />
          {[0.58, 0.7, 0.82].map((y) => (
            <B key={y} a={-0.17} b={0} ha={0.012} hb={0.17} y0={y} h={0.06} mat={mats.chair} />
          ))}
        </group>
      ))}
      <Pic a={HALL.a1 - 0.13} b={3.7} y={1.6} w={1.5} h={0.94} n={[-1, 0]} tex={tex.board} />
      {[-0.42, 0.42].map((d) => (
        <B key={d} a={(HALL.a0 + HALL.a1) / 2 + d} b={HALL.b0 + 0.14} ha={0.41} hb={0.02} h={1.75} mat={mats.cream} />
      ))}

      {/* People: the bartender and a few regulars */}
      <Person look={STAFF} position={[BARTENDER[0], 0, BARTENDER[1]]} face={Math.PI} speaking={takoTalking} refCb={(g) => void (staff.current = g)} />
      {GUESTS.map((g, i) => (inScene && g.sit === 'chair') ? null : (
        <Person key={i} look={g.look} position={[g.at[0], g.sit === 'stool' ? STOOL_LIFT : 0, g.at[1]]} face={g.face} hold={g.hold} sit={!!g.sit} refCb={(r) => void (guests.current[i] = r)} />
      ))}

      {/* Warm light: the lamps over the bar, a spot on the taps, the hall */}
      <pointLight position={[0.6, 2.0, COUNTER.front - 0.2]} color="#ffbf73" intensity={6} distance={7} decay={1.4} />
      <pointLight position={[-4.2, 2.0, COUNTER.front - 0.2]} color="#ffbf73" intensity={6} distance={7} decay={1.4} />
      <pointLight position={[-0.4, 2.1, 7.0]} color="#ffd9a8" intensity={3} distance={5} decay={1.4} />
      <pointLight position={[4.1, 2.1, 2.6]} color="#ffc98a" intensity={5} distance={7} decay={1.4} />
    </>
  )
}

/** On the street: the stairwell down, with the bar's signs. */
function AntNBeeFront({ glow }: { glow: boolean }) {
  const tex = useMemo(
    () => ({
      board: logoBoard('B1 ↓'),
      small: logoBoard(),
      plate: plateTex(ANTNBEE.signs.street.t, "CRAFT BEER BAR · ANT 'N BEE B1"),
      stripes: canvasTexture(256, 64, (ctx) => {
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 ? '#f2b705' : '#151515'
          ctx.fillRect(i * 32, 0, 32, 64)
        }
      }),
    }),
    [],
  )
  // Steps from the pavement down; the building hides all but the top few.
  const steps = useMemo(() => {
    const run = STAIR_BOTTOM - STAIR_TOP
    const n = Math.round(run / 0.26)
    return Array.from({ length: n }, (_, i) => ({ b: STAIR_TOP + run * ((i + 0.5) / n), y: DEPTH * (1 - (i + 0.5) / n), d: run / n }))
  }, [])
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex])
  const top = DEPTH
  return (
    <>
      {/* The steep steps going down into the dark, with a metal railing around the top */}
      {steps.map((st, i) => (
        <B key={i} a={STAIR_A} b={st.b} ha={STAIR_W / 2} hb={st.d / 2 + 0.01} y0={st.y - 0.3} h={0.3} color={i % 2 ? '#4a423c' : '#3f3833'} />
      ))}
      <mesh position={[STAIR_A, top - 1.4, (STAIR_TOP + 0) / 2 + 1.2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[STAIR_W, 3]} />
        <meshBasicMaterial color="#0e0b09" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <B a={STAIR_A + s * (STAIR_W / 2 + 0.05)} b={STAIR_TOP / 2} ha={0.02} hb={-STAIR_TOP / 2} y0={top + 0.9} h={0.04} color="#8b8f96" />
          {[STAIR_TOP, STAIR_TOP / 2].map((b) => (
            <B key={b} a={STAIR_A + s * (STAIR_W / 2 + 0.05)} b={b} ha={0.02} hb={0.02} y0={top} h={0.92} color="#8b8f96" />
          ))}
          <B a={STAIR_A + s * (STAIR_W / 2 + 0.05)} b={STAIR_TOP / 2} ha={0.05} hb={-STAIR_TOP / 2} y0={top} h={0.1} color="#6b6f76" />
        </group>
      ))}
      <B a={STAIR_A} b={STAIR_TOP} ha={STAIR_W / 2 + 0.05} hb={0.02} y0={top + 0.9} h={0.04} color="#8b8f96" />
      {/* Doorway in the building face, and a striped canopy over it */}
      <mesh position={[STAIR_A, top + 1.1, -0.03]} rotation-y={Math.PI}>
        <planeGeometry args={[STAIR_W + 0.2, 2.2]} />
        <meshBasicMaterial color="#120f0c" />
      </mesh>
      <mesh position={[STAIR_A, top + 2.45, -0.3]} rotation-x={0.15}>
        <boxGeometry args={[STAIR_W + 0.5, 0.05, 0.6]} />
        <meshLambertMaterial map={tex.stripes} />
      </mesh>
      <Pic a={STAIR_A} b={-0.06} y={top + 2.85} w={1.6} h={0.4} n={[0, -1]} tex={tex.plate} glow={glow} />
      {/* Standing lightbox sign on the pavement */}
      <group position={[STAIR_A - STAIR_W / 2 - 0.55, top, -0.55]}>
        <mesh position={[0, 0.65, 0]}>
          <boxGeometry args={[0.56, 1.3, 0.22]} />
          <meshLambertMaterial color="#f4f1ea" emissive={glow ? '#5a5240' : '#000'} />
        </mesh>
        {[0, Math.PI].map((ry) => (
          <mesh key={ry} position={[0, 0.85, ry ? 0.115 : -0.115]} rotation-y={ry + Math.PI}>
            <planeGeometry args={[0.52, 0.33]} />
            {glow ? <meshBasicMaterial map={tex.board} toneMapped={false} /> : <meshLambertMaterial map={tex.board} />}
          </mesh>
        ))}
      </group>
      {/* Hanging sign over the door, sticking out so you see it down the street */}
      <group position={[STAIR_A + STAIR_W / 2 + 0.45, top + 3.4, -0.45]}>
        <mesh position={[0, 0.3, 0.3]}>
          <boxGeometry args={[0.04, 0.04, 0.7]} />
          <meshLambertMaterial color="#222" />
        </mesh>
        {[Math.PI / 2, -Math.PI / 2].map((ry) => (
          <mesh key={ry} rotation-y={ry} position={[ry > 0 ? 0.02 : -0.02, 0, 0]}>
            <planeGeometry args={[0.8, 0.5]} />
            {glow ? <meshBasicMaterial map={tex.small} toneMapped={false} /> : <meshLambertMaterial map={tex.small} />}
          </mesh>
        ))}
      </group>
    </>
  )
}

/** The staff and customers in a place (casts.ts), all talkable. Who's
 *  there can depend on the time (the school's classes), so the cast is
 *  redone when that changes. */
function PlacePeople({ it, focus, now }: { it: Interior; focus: React.RefObject<Focus>; now: Date }) {
  const w = walkIn(it.id)
  // Residia's agent goes up to the flat when a viewing starts.
  const home = useHome((s) => (it.id === 'residia' ? `${s.viewing}${!!s.rented}` : ''))
  const bucket = w ? w.bucket(now) + home : it.id === 'ujs' ? schoolTime(now) : it.id === 'kamasutra' ? clubTime(now) : it.id === 'brewdog' ? pubTime(now) : it.id === 'afuri' ? ramenTime(now) : it.id === 'wan' ? petShopTime(now) : it.id === 'freys' ? pizzaTime(now) : it.id === 'color' ? `${colorMode(now)}${colorCrowdStep(now)}` : it.id === 'tsite' ? tsiteBucket(now) : it.id === 'feria' ? `${feriaTime(now)}${feriaCrowd(now)}` : it.id === 'shamrock' ? shamrockTime(now) : it.id === 'r2' ? `${r2Time(now)}${r2Dj(now)}` : it.id === 'hardrock' ? cafeTime(now) : it.id === 'frijoles' ? `${frijolesOpen(now)}${frijolesRush(now)}` : ''
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cast = useMemo(() => (w ? w.cast(it, now) : castOf(it, now)), [it, bucket])
  // Feria's floors (and El Café Latino's, and Residia's) are drawn one at a time; so are
  // the people on them.
  const show = useMemo(() => (it.id === 'feria' || it.id === 'latino' || it.id === 'residia' ? (z: number, you: number) => Math.abs(z - you) < 2.6 : undefined), [it.id])
  // The scene has its own Camila and man in black (scenes/KamasutraSet.tsx).
  // And at AFURI it has the counter staff, and your two seats.
  const out = STAGED_OUT[it.id]
  const inScene = useScene((s) => !!out && sceneOf(s.id)?.place === it.id)
  const figures = useMemo(() => (inScene ? cast.filter((f) => !out.includes(f.key)) : cast), [cast, inScene, out])
  return <RoomPeople src={`room:${it.id}`} figures={figures} focus={focus} show={show} />
}

/** Who steps out of the room's cast for a story scene there. */
const STAGED_OUT: Record<string, string[]> = { kamasutra: ['camila', 'kurofuku'], afuri: ['counter', ...RAMEN_SEATS], gonpachi: DINNER_TABLE }

/** Half past midnight in Tokyo: the club in full swing, AFURI full, and
 *  everyone at Residia in bed. Story scenes keep their own time. */
const STORY_NIGHT = new Date('2027-04-02T15:30:00Z')

/** Dinner at Gonpachi is earlier: twenty to eight, full house. */
const STORY_DINNER = new Date('2027-04-02T10:40:00Z')
const storyTime = (place: string) => (place === 'gonpachi' ? STORY_DINNER : STORY_NIGHT)

/** Game time (Tokyo), to the half minute. */
function useNow(offset: number) {
  const [now, setNow] = useState(() => new Date(Date.now() + offset))
  useEffect(() => {
    setNow(new Date(Date.now() + offset))
    const t = setInterval(() => setNow(new Date(Date.now() + offset)), 30000)
    return () => clearInterval(t)
  }, [offset])
  return now
}

/** While you're talking, hides the room's walls that stand between the
 *  camera and you (hideBetween); the list of walls is found again now and
 *  then, as the room is built. */
function CutWalls({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const next = useRef(0)
  const walls = useRef<THREE.Mesh[]>([])
  useFrame(({ clock }) => {
    if (!ref.current) return
    if (clock.elapsedTime >= next.current) {
      next.current = clock.elapsedTime + 1
      walls.current = wallsOf(ref.current)
    }
    hideBetween(walls.current)
  })
  return (
    <group ref={ref}>
      <Suspense fallback={null}>{children}</Suspense>
    </group>
  )
}

/** Starts loading a room once you're within 80 m of its door, so it's
 *  ready when you walk in. */
function usePreloadNear(interiors: Interior[], focus: React.RefObject<Focus>) {
  useEffect(() => {
    const check = () => {
      const f = focus.current
      if (!f) return
      for (const it of interiors) if (Math.hypot(it.place.x - f.x, it.place.y - f.y) < 80) void ROOM_LOADERS[it.id]?.preload().catch(() => {})
    }
    check()
    const t = setInterval(check, 1000)
    return () => clearInterval(t)
  }, [interiors, focus])
}

/** The walk-in places. `under`: the player is below the street. */
export function Interiors({ interiors, focus, under, night, glasses, clock = 0 }: { interiors: Interior[]; focus: React.RefObject<Focus>; under: boolean; night: boolean; glasses: Glass[]; clock?: number }) {
  const now = useNow(clock)
  // The place a story scene is playing in.
  const staged = useScene((s) => sceneOf(s.id)?.place)
  usePreloadNear(interiors, focus)
  return (
    <>
      {interiors.map((it) => {
        const len = Math.hypot(it.place.ux, it.place.uy) || 1
        const ry = Math.atan2(-it.place.uy / len, it.place.ux / len)
        if (it.id === 'nact')
          return under ? (
            <group key={it.id}>
              <CutWalls><NactRoom it={it} /></CutWalls>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'starbucks')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><StarbucksRoom it={it} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (walkIn(it.id))
          return under || staged === it.id ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                {under && <CutWalls><WalkInRoom it={it} focus={focus} night={night} now={now} /></CutWalls>}
                <SceneSet it={it} />
              </group>
              {under && <PlacePeople it={it} focus={focus} now={staged === it.id ? storyTime(it.id) : now} />}
            </group>
          ) : null
        if (it.id === 'brewdog')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><BrewDogRoom it={it} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'freys')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><FreysRoom it={it} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'hardrock')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><HardRockRoom it={it} focus={focus} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'afuri')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><AfuriRoom it={it} clear={staged === it.id} /></CutWalls>
                <SceneSet it={it} />
              </group>
              <PlacePeople it={it} focus={focus} now={staged === it.id ? STORY_NIGHT : now} />
            </group>
          ) : null
        if (it.id === 'wan')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><WanRoom it={it} now={now} focus={focus} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'ujs')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><UjsRoom it={it} now={now} focus={focus} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'frijoles')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><FrijolesRoom it={it} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'kamasutra') {
          // In a story scene it's always the night the story says.
          const at = under && staged === it.id ? STORY_NIGHT : now
          return under || staged === it.id ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                {under && <CutWalls><KamasutraRoom it={it} now={at} focus={focus} /></CutWalls>}
                <SceneSet it={it} />
              </group>
              {under && <PlacePeople it={it} focus={focus} now={at} />}
            </group>
          ) : null
        }
        if (it.id === 'color')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><ColorRoom it={it} now={now} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'feria')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><FeriaRoom it={it} now={now} focus={focus} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'shamrock')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><ShamrockRoom it={it} now={now} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'r2')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><R2Room it={it} now={now} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'tsite')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><TSiteRoom it={it} focus={focus} night={night} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id === 'donki')
          return under ? (
            <group key={it.id}>
              <group position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
                <CutWalls><DonkiRoom it={it} /></CutWalls>
              </group>
              <PlacePeople it={it} focus={focus} now={now} />
            </group>
          ) : null
        if (it.id !== 'antnbee') return null
        return (
          <group key={it.id} position={[it.place.x, it.z, it.place.y]} rotation-y={ry}>
            {under ? <CutWalls><AntNBeeRoom it={it} focus={focus} glasses={glasses} /></CutWalls> : <AntNBeeFront glow={night} />}
            <SceneSet it={it} />
          </group>
        )
      })}
    </>
  )
}
