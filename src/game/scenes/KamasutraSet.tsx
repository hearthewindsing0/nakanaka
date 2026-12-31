import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useChat } from '../../state/chat'
import type { Avatar } from '../avatar'
import type { Interior } from '../interior'
import { clubUp, kamasutraPlan } from '../interiors/kamasutra'
import { Person3D } from '../people3d/Person3D'
import { chatFace } from '../people3d/mode'
import { isSpeaking } from '../speech'
import type { CastId } from './cast'
import { saying, sceneOf, stepNow, useScene } from './director'
import { CAMILA_AVATAR, KUROFUKU_AVATAR, MIHAIL_AVATAR, scenePerson, YUNA_AVATAR } from './people'
import { SPOTS, TOUTED } from './spots'
import { ease, toward, useCamera, type Shot, type V3 } from './stage'

// The touts' scene, staged outside Kamasutra and up in the club
// (interiors/KamasutraRoom.tsx draws the room). Local meters from the
// street door: [a, height, b]; you come walking from -a, and in the club
// heights are from its floor.

const UP = SPOTS.kamasutra.up

/** On the pavement: you, Mihail in your way, Yuna at your side. */
const YOU: V3 = [TOUTED[0], 0, TOUTED[1]]
const MIHAIL: V3 = [-1.1, 0, -1.85]
const YUNA: V3 = [-1.75, 0, -1.15]
/** At the door, on the way in. */
const YOU_DOOR: V3 = [-0.1, 0, -1.25]
const MIHAIL_DOOR: V3 = [-0.75, 0, -1.5]
const YUNA_DOOR: V3 = [0.75, 0, -1.3]
/** Thrown out: the man in black in the doorway, you out by the curb. */
const KURO_DOOR: V3 = [0, 0, -0.35]
const YOU_THROWN: V3 = [0.1, 0, -2.3]
/** How fast you walk, m/s. */
const WALK = 1.15
const WALK_FROM = 7.2

function shots(you: V3, camila: V3, table: V3, kuro: V3): Record<string, Shot> {
  const mid: V3 = [(you[0] + camila[0]) / 2, 0, (you[2] + camila[2]) / 2]
  return {
    // Down the street, you walking up it by yourself.
    walk: { pos: [-0.4, 1.35, -3.3], look: [-6, 1.15, -2.1], fov: 34, wide: 30, to: { pos: [0.1, 1.4, -3.4], look: [-3.4, 1.2, -2], over: 7 }, at: 'street' },
    // Past your shoulder: they step out in front of you.
    hey: { pos: [-3.0, 1.5, -4.0], look: [-1.4, 1.35, -1.75], fov: 38, wide: 34, to: { pos: [-2.85, 1.48, -3.75], look: [-1.4, 1.37, -1.75], over: 5 }, at: 'street' },
    girl: { pos: [-2.95, 1.62, -2.55], look: [-1.8, 1.52, -1.2], fov: 34, wide: 28, to: { pos: [-2.88, 1.6, -2.45], look: [-1.8, 1.52, -1.2], over: 6 }, at: 'street' },
    pitch: { pos: [-2.35, 1.62, -3.0], look: [-0.98, 1.58, -1.85], fov: 36, wide: 30, to: { pos: [-2.28, 1.6, -2.95], look: [-0.98, 1.58, -1.85], over: 50 }, at: 'street', face: true },
    door: { pos: [-1.9, 1.5, -4.3], look: [0, 1.35, -0.9], fov: 38, wide: 32, to: { pos: [-1.5, 1.5, -3.8], look: [0, 1.4, -0.9], over: 5 }, at: 'street' },
    // The club: past the stage to your booth.
    club: { pos: [1.1, 1.65, 1.6], look: [4.7, 1.1, 4.7], fov: 46, wide: 42, to: { pos: [2.2, 1.5, 2.1], look: [6.0, 1.0, 4.7], over: 6 }, at: 'club' },
    hello: { pos: [table[0] - 1.75, 1.3, table[2] - 0.5], look: [mid[0], 0.95, mid[2]], fov: 34, wide: 34, to: { pos: [table[0] - 1.5, 1.24, table[2] - 0.4], look: [mid[0], 0.97, mid[2]], over: 6 }, at: 'club' },
    close: { pos: [you[0] - 0.95, 1.28, you[2] - 0.42], look: [camila[0], 1.12, camila[2]], fov: 34, wide: 28, to: { pos: [you[0] - 0.85, 1.25, you[2] - 0.4], look: [camila[0], 1.12, camila[2]], over: 50 }, at: 'club', face: true },
    // Later, over all the empty glasses.
    after: { pos: [table[0] - 1.15, 0.8, table[2] + 0.1], look: [table[0] + 0.7, 0.98, table[2] + 0.02], fov: 38, wide: 36, to: { pos: [table[0] - 1.4, 0.84, table[2] + 0.12], look: [table[0] + 0.7, 0.98, table[2] + 0.02], over: 7 }, at: 'club' },
    // From the couch, up at the man in black.
    bill: { pos: [table[0] + 0.62, 1.0, table[2] + 0.1], look: [kuro[0], 1.4, kuro[2]], fov: 42, wide: 32, to: { pos: [table[0] + 0.5, 1.02, table[2] + 0.1], look: [kuro[0], 1.42, kuro[2]], over: 6 }, at: 'club' },
    shock: { pos: [table[0] - 0.55, 1.2, table[2] - 0.25], look: [you[0], 1.08, you[2]], fov: 34, wide: 28, to: { pos: [table[0] - 0.4, 1.18, table[2] - 0.27], look: [you[0], 1.08, you[2]], over: 4 }, at: 'club' },
    card: { pos: [table[0] + 0.35, 1.12, table[2] + 0.05], look: [kuro[0], 1.55, kuro[2]], fov: 32, wide: 26, at: 'club' },
    thrown: { pos: [-2.6, 1.15, -3.7], look: [0, 1.15, -1.4], fov: 36, wide: 34, at: 'street' },
    worst: { pos: [0.75, 1.45, -4.3], look: [0.1, 1.3, -2.3], fov: 34, wide: 28, to: { pos: [1.6, 2.1, -6], look: [0.1, 1.5, -2], over: 8 }, at: 'street' },
  }
}

const GLAM = { lips: '#b3123f', shoes: '#0d0d0d', trim: '#d4af37' }

/** Someone in the scene: they face where they're told, and talk and make
 *  faces with their lines or, in a live part, with the chat. */
function Player3D({ who, avatar, at, face, sit, glam }: { who: CastId; avatar: Avatar; at: V3; face: number; sit?: boolean; glam?: boolean }) {
  const drive = () => {
    const step = stepNow()
    if (step?.live !== undefined) {
      const chat = useChat.getState().chat
      const mine = sceneOf(useScene.getState().id)?.parts[step.live].who === who
      const face = mine && chatFace.id === scenePerson(who).id && chatFace.expression !== 'neutral' ? chatFace.expression : 'happy'
      return { expression: face, talking: mine && !!chat && !chat.thinking && isSpeaking(), sit }
    }
    const said = step?.who === who
    return { expression: said ? (step.face ?? 'happy') : who === 'kurofuku' ? ('neutral' as const) : ('happy' as const), talking: saying(who), sit }
  }
  return (
    <group position={at} rotation-y={face}>
      <Person3D avatar={avatar} drive={drive} sit={sit} {...(glam ? { paint: GLAM, jewelry: '#e8c766', flirt: true } : {})} />
    </group>
  )
}

/** What's been drunk: highballs, shots, and the champagne. */
function Drinks({ at, late }: { at: V3; late: boolean }) {
  const glasses = late ? [[-0.2, 0.12], [-0.05, 0.24], [0.13, 0.2], [0.24, 0.02], [0.05, -0.2], [-0.16, -0.18], [-0.27, -0.03]] : [[0.18, -0.18], [0.2, 0.16]]
  return (
    <group position={at}>
      {glasses.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.065, z]}>
          <cylinderGeometry args={[0.032, 0.026, 0.13, 14]} />
          <meshStandardMaterial color={i % 3 ? '#e8d9b8' : '#d98f3a'} transparent opacity={late ? 0.45 : 0.8} roughness={0.1} />
        </mesh>
      ))}
      {late && (
        <group position={[0.02, 0, 0.02]}>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.045, 0.047, 0.2, 18]} />
            <meshStandardMaterial color="#12301d" roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.016, 0.044, 0.1, 18]} />
            <meshStandardMaterial color="#12301d" roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <cylinderGeometry args={[0.017, 0.017, 0.07, 14]} />
            <meshStandardMaterial color="#d4af37" roughness={0.3} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.0475, 0.0475, 0.07, 18]} />
            <meshStandardMaterial color="#e9d9a0" roughness={0.6} />
          </mesh>
        </group>
      )}
    </group>
  )
}

/** The room comes in a file of its own, and its people take a moment to load:
 *  the black stays till both are done, but never over 10 s. */
const clubIn = () => {
  const now = performance.now()
  return (clubUp.at > 0 && now - clubUp.at > 1500) || now - useScene.getState().since > 10000
}

export function KamasutraSet({ it }: { it: Interior }) {
  const avatar = useScene((s) => s.avatar)
  const at = useScene((s) => s.step)
  const s = sceneOf(useScene((x) => x.id))
  const plan = useMemo(() => kamasutraPlan(it.place), [it.place])
  // The empty booth: you and Camila on the couch, the man in black at its
  // open side.
  const { you, camila, table, kuro, all } = useMemo(() => {
    const b = plan.booths[2]
    const seat = (deg: number): V3 => {
      const t = b.open + Math.PI + (deg * Math.PI) / 180
      return [b.a + Math.sin(t) * 0.78, 0, b.b + Math.cos(t) * 0.78]
    }
    const you = seat(30)
    const camila = seat(-27)
    const table: V3 = [b.a, 0.52, b.b]
    const kuro: V3 = [b.a + Math.sin(b.open) * 1.25, 0, b.b + Math.cos(b.open) * 1.25]
    return { you, camila, table, kuro, all: shots(you, camila, table, kuro) }
  }, [plan])
  const shotOf = useCamera(it, all, 'hey', (x) => (x === 'street' ? 0 : UP), () => [YOU, MIHAIL, YUNA], (x) => x === 'street' || clubIn())
  const shot = s?.steps[at]?.shot ?? 'hey'
  const street = shotOf(at).at === 'street'
  const me = useMemo(() => avatar && { ...avatar, backpack: false }, [avatar])
  const body = useRef<THREE.Group>(null)

  // You: walking up the street, and stumbling out of the door.
  useFrame(() => {
    if (!body.current || !street) return
    const t = Math.max(0, (performance.now() - useScene.getState().since) / 1000)
    const g = body.current
    g.rotation.x = 0
    if (shot === 'walk') g.position.x = Math.min(YOU[0], YOU[0] - WALK_FROM + t * WALK)
    else if (shot === 'thrown') {
      const k = ease((t - 0.15) / 0.75)
      g.position.set(YOU_THROWN[0] * k, 0, KURO_DOOR[2] - 0.35 + (YOU_THROWN[2] - KURO_DOOR[2] + 0.35) * k)
      // Pitched forward by the shove, then catching yourself.
      g.rotation.x = 0.42 * ease(t / 0.3) * (1 - ease((t - 0.75) / 0.7))
    }
  })
  const myState = () => {
    const step = stepNow()
    const t = (performance.now() - useScene.getState().since) / 1000
    const speed = shot === 'walk' && t < WALK_FROM / WALK ? WALK : shot === 'thrown' && t < 1 ? 2 : 0
    const expression = shot === 'walk' ? 'neutral' : shot === 'hey' || shot === 'girl' || shot === 'shock' || shot === 'thrown' ? 'surprised' : shot === 'worst' || shot === 'card' ? 'sad' : shot === 'after' ? 'confused' : 'happy'
    return { speed, expression: expression as 'happy', talking: false, sit: !street, stance: 'Idle' as const, live: step?.live }
  }
  const atDoor = shot === 'door'
  const out = shot === 'thrown' || shot === 'worst'
  const mine: V3 = !street ? you : out ? YOU_THROWN : atDoor ? YOU_DOOR : YOU
  const myFace = !street
    ? shot === 'close' || shot === 'hello' ? toward(you, camila) - 0.35 : toward(you, table)
    : shot === 'walk' ? Math.PI / 2 : out ? Math.PI : atDoor ? 0 : toward(YOU, shot === 'girl' ? YUNA : MIHAIL)
  const late = ['after', 'bill', 'shock', 'card'].includes(shot)
  return (
    <group key={street ? (out ? 'out' : 'street') : 'club'} position-y={street ? 0 : UP}>
      {me && (
        <group ref={body} key={shot === 'walk' ? 'walk' : atDoor ? 'door' : 'me'} position={mine} rotation-y={myFace}>
          <Person3D avatar={me} drive={myState} sit={!street} />
        </group>
      )}
      {street && !out && (
        <>
          {/* Waiting for someone like you. */}
          <Player3D who="mihail" avatar={MIHAIL_AVATAR} at={atDoor ? MIHAIL_DOOR : MIHAIL} face={toward(atDoor ? MIHAIL_DOOR : MIHAIL, atDoor ? YOU_DOOR : YOU)} />
          <Player3D who="yuna" avatar={YUNA_AVATAR} at={atDoor ? YUNA_DOOR : YUNA} face={toward(atDoor ? YUNA_DOOR : YUNA, atDoor ? YOU_DOOR : YOU)} glam />
        </>
      )}
      {(out || late) && shot !== 'worst' && shot !== 'after' && <Player3D who="kurofuku" avatar={KUROFUKU_AVATAR} at={out ? KURO_DOOR : kuro} face={out ? Math.PI : toward(kuro, you)} />}
      {!street && (
        <>
          <Player3D who="camila" avatar={CAMILA_AVATAR} at={camila} face={shot === 'close' || shot === 'hello' ? toward(camila, you) + 0.35 : toward(camila, table)} sit glam />
          <Drinks at={table} late={late} />
          {/* The stage's pink, out over the room. */}
          <pointLight position={[plan.stage.a, 2.2, plan.stage.b]} color="#ff5fae" intensity={5} distance={7} decay={1.2} />
          {/* A little more light on the booth, for faces. */}
          <pointLight position={[table[0] - 0.7, 1.9, table[2] - 0.2]} color="#ffc6a0" intensity={2.2} distance={3.6} decay={1.4} />
        </>
      )}
      {street && <pointLight position={[-0.8, 2.6, -2.9]} color="#ffb0d0" intensity={3} distance={5.5} decay={1.4} />}
    </group>
  )
}
