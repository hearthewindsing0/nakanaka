import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useChat } from '../../state/chat'
import type { Interior } from '../interior'
import { BARTENDER, CHAIRS, DEPTH, TABLES, toMap } from '../interiors/antnbee'
import { chatView, sceneView } from '../input'
import type { Expression } from '../people3d/expressions'
import { chatFace } from '../people3d/mode'
import { Person3D } from '../people3d/Person3D'
import { isSpeaking } from '../speech'
import { CHIEMI_AVATAR, CHIEMI_ID, CHIEMI_PAINT } from './chiemi-person'
import { OUTSIDE } from './spots'
import { sceneOf, sceneReady, stepNow, useScene } from './director'

// Chiemi's scene, staged in Ant 'n Bee's room (Interiors.tsx draws the room
// round it): the two of you at the bar, then at the quiet table in the
// hall, her phone, the glasses, and the camera for each shot. Everything is
// in the room's local meters (interiors/antnbee.ts): [a, height, b].

type V3 = [number, number, number]

/** The quiet table, and where you two sit at it: you on a chair, her on
 *  the bench. */
const T = TABLES[1]
const SEAT_B = CHAIRS[3][1]
const YOU: V3 = [CHAIRS[3][0] + 0.02, 0, SEAT_B]
const HER: V3 = [5.6, 0, SEAT_B]
/** Standing at the counter, just in from the stairs. */
export const YOU_BAR: V3 = [0.35, 0, 4.2]
const HER_BAR: V3 = [-0.35, 0, 4.28]
/** On the pavement, by the top of the stairs. */
const YOU_OUT: V3 = [OUTSIDE[0], 0, OUTSIDE[1]]
const HER_OUT: V3 = [-0.35, 0, -1.85]
const PHONE: V3 = [5.02, T.h + 0.012, SEAT_B - 0.26]

interface Shot {
  pos: V3
  look: V3
  /** Up and down, degrees; `wide` is the least it takes in side to side,
   *  for tall phone screens. */
  fov: number
  wide: number
  /** Where the camera has got to after `over` seconds. */
  to?: { pos: V3; look: V3; over: number }
  /** 'street': up on the pavement, heights from there. */
  at: 'bar' | 'table' | 'street'
  /** Keep her face clear of the chat boxes below. */
  face?: boolean
}

const SHOTS: Record<string, Shot> = {
  // Over Tako-san's shoulder, from the kitchen: the two of you come in.
  bar: { pos: [-1.55, 1.52, 7.55], look: [0.05, 1.22, 4.3], fov: 34, wide: 34, to: { pos: [-1.35, 1.5, 7.3], look: [0.05, 1.24, 4.3], over: 7 }, at: 'bar' },
  // Closer on you two at the counter.
  pair: { pos: [-1.3, 1.5, 5.75], look: [0.05, 1.33, 4.25], fov: 38, wide: 36, to: { pos: [-1.2, 1.49, 5.6], look: [0.05, 1.34, 4.25], over: 6 }, at: 'bar' },
  // Over your shoulder, on Tako-san at the counter.
  till: { pos: [0.95, 1.6, 3.35], look: [-0.25, 1.3, 6.3], fov: 34, wide: 28, to: { pos: [0.85, 1.58, 3.6], look: [-0.25, 1.31, 6.3], over: 12 }, at: 'bar' },
  // Over your shoulder, on her, the bar running away behind.
  ask: { pos: [0.72, 1.47, 3.5], look: [-0.46, 1.4, 4.2], fov: 38, wide: 30, to: { pos: [0.66, 1.45, 3.52], look: [-0.46, 1.4, 4.2], over: 50 }, at: 'bar', face: true },
  // The table at the end of the night.
  late: { pos: [4.05, 1.35, 3.95], look: [4.95, 0.95, SEAT_B], fov: 38, wide: 38, to: { pos: [4.15, 1.28, 3.7], look: [4.95, 0.97, SEAT_B], over: 7 }, at: 'table' },
  thanks: { pos: [4.45, 1.15, SEAT_B + 0.34], look: [HER[0], 1.05, SEAT_B], fov: 34, wide: 27, to: { pos: [4.55, 1.14, SEAT_B + 0.32], look: [HER[0], 1.05, SEAT_B], over: 8 }, at: 'table' },
  // Up the stairs, on the pavement.
  outside: { pos: [-0.5, 1.45, -5.0], look: [0.05, 1.25, -1.8], fov: 32, wide: 30, to: { pos: [-0.35, 1.4, -4.7], look: [0.05, 1.23, -1.8], over: 7 }, at: 'street' },
  goodnight: { pos: [0.95, 1.46, -2.7], look: [-0.45, 1.24, -1.8], fov: 34, wide: 28, at: 'street' },
  // Her back, going; yours, watching.
  away: { pos: [1.75, 1.6, -2.5], look: [-3.2, 1.05, -1.9], fov: 38, wide: 32, to: { pos: [1.6, 1.62, -2.45], look: [-4, 1.05, -1.9], over: 6 }, at: 'street' },
  // Just you, and the street.
  alone: { pos: [-1.35, 1.4, -2.7], look: [YOU_OUT[0], 1.25, YOU_OUT[2]], fov: 34, wide: 28, to: { pos: [-3.3, 2.5, -4.1], look: [YOU_OUT[0], 1.2, YOU_OUT[2]], over: 9 }, at: 'street' },
  // Side on, across the table.
  table: { pos: [4.72, 1.18, 4.35], look: [4.86, 0.98, SEAT_B], fov: 40, wide: 40, to: { pos: [4.76, 1.14, 3.95], look: [4.88, 0.98, SEAT_B], over: 7 }, at: 'table' },
  // Over your shoulder, on her.
  over: { pos: [3.38, 1.3, SEAT_B + 0.46], look: [HER[0], 1.02, SEAT_B - 0.02], fov: 32, wide: 27, to: { pos: [3.62, 1.26, SEAT_B + 0.47], look: [HER[0], 1.02, SEAT_B - 0.02], over: 70 }, at: 'table', face: true },
  // Straight down on her phone.
  phone: { pos: [PHONE[0] - 0.16, 1.22, PHONE[2] + 0.05], look: [PHONE[0] + 0.01, PHONE[1], PHONE[2] + 0.04], fov: 36, wide: 26, to: { pos: [PHONE[0] - 0.15, 1.13, PHONE[2] + 0.03], look: [PHONE[0] + 0.01, PHONE[1], PHONE[2] + 0.02], over: 5 }, at: 'table' },
  // The same way as before, nearer: just her.
  close: { pos: [4.45, 1.15, SEAT_B + 0.34], look: [HER[0], 1.07, SEAT_B], fov: 36, wide: 27, to: { pos: [4.6, 1.13, SEAT_B + 0.32], look: [HER[0], 1.07, SEAT_B], over: 40 }, at: 'table', face: true },
  // Pulling back down the hall, leaving you to it.
  wide: { pos: [3.75, 1.45, 4.3], look: [4.9, 0.9, SEAT_B], fov: 42, wide: 42, to: { pos: [3.45, 1.62, 5.05], look: [4.8, 0.88, SEAT_B], over: 9 }, at: 'table' },
}

/** When the call comes and she turns the phone over, seconds into the shot. */
const RING = 0.5
const REACH = 2.1
const FLIP = 2.7
const AWAY = 3.4

const ease = (x: number) => {
  const k = Math.min(1, Math.max(0, x))
  return k * k * (3 - 2 * k)
}

/** Lukas is calling. */
function callScreen() {
  const c = document.createElement('canvas')
  c.width = 270
  c.height = 560
  const x = c.getContext('2d')!
  const bg = x.createLinearGradient(0, 0, 0, 560)
  bg.addColorStop(0, '#24456b')
  bg.addColorStop(1, '#0d1626')
  x.fillStyle = bg
  x.fillRect(0, 0, 270, 560)
  x.textAlign = 'center'
  x.fillStyle = '#cfe0f2'
  x.font = '500 22px "M PLUS 1", sans-serif'
  x.fillText('着信中', 135, 74)
  x.fillStyle = '#e8b98e'
  x.beginPath()
  x.arc(135, 180, 62, 0, 7)
  x.fill()
  x.fillStyle = '#7b5a36'
  x.beginPath()
  x.arc(135, 164, 56, Math.PI, 0)
  x.fill()
  x.fillStyle = '#ffffff'
  x.font = '700 50px "M PLUS 1", sans-serif'
  x.fillText('Lukas', 135, 318)
  for (const [px, col] of [[72, '#e5484d'], [198, '#43b56a']] as const) {
    x.fillStyle = col
    x.beginPath()
    x.arc(px, 462, 36, 0, 7)
    x.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const damp = THREE.MathUtils.damp
const toward = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2])
const NOBODY: ReadonlySet<string> = new Set()
/** How fast she walks off, m/s. */
const WALK = 1.25

/** Her phone: rings, buzzes round a little, and is turned over by her hand. */
function Phone() {
  const screen = useMemo(() => callScreen(), [])
  useEffect(() => () => screen.dispose(), [screen])
  const body = useRef<THREE.Group>(null)
  const lit = useRef<THREE.MeshBasicMaterial>(null)
  const glow = useRef<THREE.PointLight>(null)
  const hand = useRef<THREE.Group>(null)
  useFrame(() => {
    const st = useScene.getState()
    const s = sceneOf(st.id)
    const callAt = s?.steps.findIndex((x) => x.live === undefined && x.call) ?? -1
    const t = st.step < callAt ? -1 : st.step > callAt ? 99 : (performance.now() - st.since) / 1000
    if (!body.current || !lit.current || !glow.current || !hand.current) return
    const flip = ease((t - FLIP) / 0.42)
    const on = t > RING && flip < 0.6
    lit.current.color.set(on ? '#ffffff' : '#090b10')
    glow.current.intensity = on ? 0.05 : 0
    const buzzing = on && t < REACH + 0.3 && (t - RING) % 1 < 0.62
    body.current.position.set((buzzing ? Math.sin(t * 190) * 0.0012 : 0) + Math.min(1, Math.max(0, t)) * 0.004, Math.sin(flip * Math.PI) * 0.055, 0)
    body.current.rotation.set(0, buzzing ? Math.sin(t * 150) * 0.012 : 0, flip * Math.PI)
    // Her hand comes in from her side of the table, and goes back.
    const come = ease((t - REACH) / 0.5) * (1 - ease((t - AWAY - 0.35) / 0.7))
    hand.current.visible = come > 0.01 && t < 90
    hand.current.position.set(0.42 * (1 - come), 0.03 + Math.sin(flip * Math.PI) * 0.045 + 0.05 * (1 - come), -0.012)
    hand.current.rotation.z = -0.25 * Math.sin(flip * Math.PI)
  })
  // Under the table lamp plain skin washes out.
  const skin = useMemo(() => new THREE.Color(CHIEMI_AVATAR.skin).multiplyScalar(0.62), [])
  return (
    <group position={PHONE}>
      {/* Turned a little toward you, so you can't help seeing it. */}
      <group rotation-y={-Math.PI / 2 + 0.28}>
        <group ref={body}>
          <mesh>
            <boxGeometry args={[0.076, 0.009, 0.156]} />
            <meshLambertMaterial color="#c9a6a0" />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.0052, 0]}>
            <planeGeometry args={[0.07, 0.149]} />
            <meshBasicMaterial ref={lit} map={screen} toneMapped={false} color="#090b10" />
          </mesh>
          {/* The camera bump on its back. */}
          <mesh position={[0.02, -0.0055, -0.055]}>
            <boxGeometry args={[0.022, 0.004, 0.03]} />
            <meshLambertMaterial color="#3a2c2c" />
          </mesh>
        </group>
      </group>
      <pointLight ref={glow} position={[-0.12, 0.3, 0]} color="#9cc4ff" distance={1.1} decay={1.6} intensity={0} />
      <group ref={hand} visible={false}>
        <mesh position={[0.075, 0, 0]} scale={[1, 0.42, 0.95]}>
          <sphereGeometry args={[0.04, 16, 12]} />
          <meshLambertMaterial color={skin} />
        </mesh>
        <mesh position={[0.2, 0.012, 0.012]} rotation={[0, -0.08, Math.PI / 2 - 0.06]}>
          <capsuleGeometry args={[0.021, 0.2, 6, 12]} />
          <meshLambertMaterial color={skin} />
        </mesh>
        {[-0.027, -0.009, 0.009, 0.027].map((z, i) => (
          <group key={z}>
            <mesh position={[0.018 + Math.abs(i - 1.4) * 0.005, -0.003, z]} rotation-z={Math.PI / 2 + 0.12}>
              <capsuleGeometry args={[0.0078, 0.058, 4, 8]} />
              <meshLambertMaterial color={skin} />
            </mesh>
            <mesh position={[-0.017 + Math.abs(i - 1.4) * 0.005, 0.001, z]} scale={[1.3, 0.5, 0.85]}>
              <sphereGeometry args={[0.0068, 8, 6]} />
              <meshLambertMaterial color="#c77f86" />
            </mesh>
          </group>
        ))}
        <mesh position={[0.05, -0.004, 0.048]} rotation={[0, 0.7, Math.PI / 2]}>
          <capsuleGeometry args={[0.009, 0.04, 4, 8]} />
          <meshLambertMaterial color={skin} />
        </mesh>
      </group>
    </group>
  )
}

/** A tall wheat beer glass, or an ordinary half-drunk one. */
function Beer({ at, tall, full }: { at: V3; tall?: boolean; full: number }) {
  const h = tall ? 0.23 : 0.15
  const r = tall ? 0.036 : 0.038
  return (
    <group position={at}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[r * 1.12, r * 0.8, h, 16, 1, true]} />
        <meshStandardMaterial color="#eef6f6" transparent opacity={0.28} roughness={0.05} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, (h * full) / 2 + 0.006, 0]}>
        <cylinderGeometry args={[r * (0.8 + 0.28 * full), r * 0.77, h * full, 16]} />
        <meshLambertMaterial color={tall ? '#e2a040' : '#d98a24'} emissive={tall ? '#5a3000' : '#4a2200'} />
      </mesh>
      <mesh position={[0, h * full + 0.012, 0]}>
        <cylinderGeometry args={[r * (0.8 + 0.3 * full), r * (0.8 + 0.28 * full), tall ? 0.028 : 0.012, 16]} />
        <meshLambertMaterial color="#fff7e4" />
      </mesh>
    </group>
  )
}

function Staged({ it }: { it: Interior }) {
  const avatar = useScene((s) => s.avatar)
  const at = useScene((s) => s.step)
  const s = sceneOf(useScene((x) => x.id))
  const shotOf = (i: number) => SHOTS[s?.steps[i]?.shot ?? 'wide'] ?? SHOTS.wide
  const place = shotOf(at).at
  const seated = place === 'table'
  const late = s?.id === 'chiemi-goodbye'
  // Her second beer comes once she's ordered it.
  const ordered = useChat((c) => !!c.chat?.scene?.done.includes('genau')) || at > 3 || late
  const camera = useThree((x) => x.camera) as THREE.PerspectiveCamera
  const v = useRef({ frames: 0, face: 0, on: '' })
  const her = useRef<THREE.Group>(null)

  useFrame((_, dt) => {
    const st = useScene.getState()
    const shot = shotOf(st.step)
    const t = (performance.now() - st.since) / 1000
    const k = shot.to ? (shot.to.over > 20 ? 1 - Math.exp((-3 * t) / shot.to.over) : ease(t / shot.to.over)) : 0
    const mix = (from: V3, to: V3 | undefined, i: number) => from[i] + ((to ?? from)[i] - from[i]) * k
    // A held camera, breathing a little.
    const sway = (f: number, p: number) => Math.sin(t * f + p) * 0.004
    const pos = [0, 1, 2].map((i) => mix(shot.pos, shot.to?.pos, i) + sway(0.5 + i * 0.13, i)) as V3
    const look = [0, 1, 2].map((i) => mix(shot.look, shot.to?.look, i)) as V3
    const tan = Math.tan
    const rad = Math.PI / 180
    const wide = (2 * Math.atan(tan((shot.wide * rad) / 2) / Math.max(0.3, camera.aspect))) / rad
    const fov = Math.min(78, Math.max(shot.fov, wide))
    // In a live part the chat boxes take the bottom of the screen: her face
    // goes to the middle of what's left above them.
    const top = shot.face && chatView.on ? Math.min(1, Math.max(0.35, chatView.uiTop)) : 1
    v.current.face = shot.face ? damp(v.current.face, 1 - top, 3, dt) : 0
    if (v.current.face > 0.001) {
      const d = Math.hypot(look[0] - pos[0], look[2] - pos[2])
      look[1] -= v.current.face * 0.85 * d * tan((fov * rad) / 2)
    }
    const up = shot.at === 'street' ? DEPTH : 0
    const [x, y] = toMap(it.place, pos[0], pos[2])
    const [lx, ly] = toMap(it.place, look[0], look[2])
    Object.assign(sceneView, { x, y, z: it.z + up + pos[1], lookX: lx, lookY: ly, lookZ: it.z + up + look[1], fov })
    // Out on the street, passers-by keep out of the shot.
    if (shot.at === 'street') {
      const walked = st.step > leaveAt ? null : her.current?.position
      const group = [YOU_OUT, ...(walked ? [[walked.x, 0, walked.z] as V3] : [])].map((p) => {
        const [gx, gy] = toMap(it.place, p[0], p[2])
        return { x: gx, y: gy }
      })
      sceneView.street = { group, ids: NOBODY, camera: { x, z: y } }
    } else sceneView.street = null
    // Drawn a few times with everyone in place: lift the black.
    const on = `${st.id}:${st.step}`
    if (v.current.on !== on) Object.assign(v.current, { on, frames: 0 })
    if (st.waiting && ++v.current.frames >= 12 && t > 0.6) sceneReady()
    // Off to the station, down the street: a look back's worth of standing
    // first, then she turns and goes.
    if (her.current && shot.at === 'street') {
      const step = stepNow()
      const gone = st.step > leaveAt && leaveAt >= 0
      const go = step?.live === undefined && step?.leave ? Math.max(0, t - 0.5) : 0
      her.current.visible = !gone
      her.current.position.x = HER_OUT[0] - Math.max(0, go - 0.3) * WALK
      her.current.position.z = HER_OUT[2] - Math.min(0.25, go * 0.1)
      her.current.rotation.y = damp(her.current.rotation.y, go ? -Math.PI / 2 : toward(HER_OUT, YOU_OUT), 6, dt)
    }
  })

  const leaveAt = s?.steps.findIndex((x) => x.live === undefined && x.leave) ?? -1

  /** Who's talking, and with what face. */
  const herState = () => {
    const step = stepNow()
    const chat = useChat.getState().chat
    const st = useScene.getState()
    let expression: Expression = 'happy'
    let talking = false
    if (step?.live !== undefined) {
      expression = chatFace.id === CHIEMI_ID && chatFace.expression !== 'neutral' ? chatFace.expression : 'happy'
      talking = !!chat && !chat.thinking && isSpeaking()
      // Still thinking about the call, for a moment.
      if (step.live === 'after' && chat?.scene?.n === 0) expression = 'sad'
    } else if (step) {
      expression = step.call ? 'surprised' : (step.who === 'chiemi' && step.face) || 'happy'
      talking = step.who === 'chiemi' && isSpeaking() && performance.now() - st.since > step.wait * 1000
    }
    const walking = step?.live === undefined && step?.leave && performance.now() - st.since > 700
    return { speed: walking ? WALK : 0, expression, talking, stance: 'Idle' as const, sit: seated }
  }
  // Once she's off, the smile goes.
  const youState = () => ({ speed: 0, expression: leaveAt >= 0 && useScene.getState().step >= leaveAt ? ('neutral' as const) : ('happy' as const), talking: false, sit: seated })
  const you = useMemo(() => avatar && { ...avatar, backpack: false }, [avatar])
  const tako: V3 = [BARTENDER[0], 0, BARTENDER[1]]
  // At the counter you both face Tako-san, but turn to each other to talk.
  const facing = place === 'bar' && shotOf(at).face
  const spots = {
    table: { you: YOU, her: HER, youTo: HER, herTo: YOU },
    bar: { you: YOU_BAR, her: HER_BAR, youTo: facing ? HER_BAR : tako, herTo: facing ? YOU_BAR : tako },
    street: { you: YOU_OUT, her: HER_OUT, youTo: HER_OUT, herTo: YOU_OUT },
  }[place]
  const lean = place === 'bar' && !facing ? 0.1 : 0
  return (
    <>
      {/* A fresh pose for each place, so nobody is seen sitting down. */}
      <group key={place} position-y={place === 'street' ? DEPTH : 0}>
        <group ref={her} position={spots.her} rotation-y={toward(spots.her, spots.herTo) + lean}>
          <Person3D avatar={CHIEMI_AVATAR} drive={herState} sit={seated} jewelry="#f3eee4" paint={CHIEMI_PAINT} />
        </group>
        {you && (
          <group position={spots.you} rotation-y={toward(spots.you, spots.youTo) - lean}>
            <Person3D avatar={you} drive={youState} sit={seated} />
          </group>
        )}
      </group>
      {place !== 'street' && (
        <>
          <Phone />
          <Beer at={[4.62, T.h + 0.01, SEAT_B - 0.13]} full={late ? 0.06 : 0.55} />
          <Beer at={[5.14, T.h + 0.01, T.b + 0.14]} full={late ? 0.08 : ordered ? 0.86 : 0.2} tall={ordered} />
          {/* A light over the table, for faces. */}
          <pointLight position={[4.55, 1.75, SEAT_B + 0.35]} color="#ffcf9a" intensity={1.5} distance={3} decay={1.5} />
        </>
      )}
      {/* The light from the stairwell, on your faces. */}
      {place === 'street' && <pointLight position={[0.3, DEPTH + 2.1, -3]} color="#ffd2a0" intensity={3} distance={5} decay={1.4} />}
    </>
  )
}

/** The scene playing in this room, if one is. */
export function SceneSet({ it }: { it: Interior }) {
  const on = useScene((s) => sceneOf(s.id)?.place === it.id)
  return on ? (
    <Suspense fallback={null}>
      <Staged it={it} />
    </Suspense>
  ) : null
}
