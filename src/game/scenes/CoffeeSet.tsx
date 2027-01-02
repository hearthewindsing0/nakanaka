import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useChat } from '../../state/chat'
import type { Expression } from '../people3d/expressions'
import type { Interior } from '../interior'
import { Person3D } from '../people3d/Person3D'
import { chatFace } from '../people3d/mode'
import { isSpeaking } from '../speech'
import { COFFEE } from './coffee'
import { saying, sceneOf, stepNow, useScene } from './director'
import { FRIEND_AVATAR, scenePerson } from './people'
import { toward, useCamera, type Shot, type V3 } from './stage'

// The friend with the coffee, staged on the pavement beside Kamasutra's
// door: two beer crates against the wall. Local meters from the street
// door: [a, height, b]; the street is toward -b, and your friend comes up
// it from -a.

const YOU: V3 = [-1.45, 0, -0.75]
const FRIEND: V3 = [-2.4, 0, -0.75]
/** Where your friend pulls up, and how far off you first see them. */
const STOP: V3 = [-2.75, 0, -1.55]
const FROM = 5.2
const WALK = 1.5
/** On your feet, then your friend's off down the street. */
const YOU_UP: V3 = [-1.55, 0, -1.5]
const FRIEND_UP: V3 = [-2.4, 0, -1.6]
const JOG = 2.1

const SHOTS: Record<string, Shot> = {
  alone: { pos: [-3.5, 1.5, -5.2], look: [-1.5, 0.95, -0.8], fov: 34, wide: 30, to: { pos: [-2.9, 1.25, -4], look: [-1.5, 0.92, -0.8], over: 8 }, at: 'street' },
  // Past your shoulder, down the street.
  comes: { pos: [-0.35, 1.3, -1.45], look: [-4, 1.15, -1.4], fov: 38, wide: 30, at: 'street' },
  found: { pos: [-1.2, 1.35, -2.75], look: [-2.75, 1.6, -1.55], fov: 36, wide: 28, to: { pos: [-1.28, 1.37, -2.68], look: [-2.75, 1.6, -1.55], over: 5 }, at: 'street' },
  cups: { pos: [-1.9, 1.15, -3.5], look: [-1.92, 0.88, -0.75], fov: 36, wide: 36, to: { pos: [-1.9, 1.1, -3.1], look: [-1.92, 0.88, -0.75], over: 6 }, at: 'street' },
  talk: { pos: [-1.0, 1.25, -1.95], look: [-2.36, 1.08, -0.78], fov: 34, wide: 28, to: { pos: [-1.08, 1.23, -1.9], look: [-2.36, 1.08, -0.78], over: 50 }, at: 'street', face: true },
  reveal: { pos: [-1.75, 1.18, -2.15], look: [-2.38, 1.1, -0.78], fov: 32, wide: 24, to: { pos: [-1.83, 1.16, -2], look: [-2.38, 1.1, -0.78], over: 7 }, at: 'street' },
  you: { pos: [-2.15, 1.16, -2.1], look: [-1.47, 1.06, -0.78], fov: 32, wide: 24, to: { pos: [-2.08, 1.15, -1.98], look: [-1.47, 1.06, -0.78], over: 6 }, at: 'street' },
  germany: { pos: [-1.8, 1.16, -2.05], look: [-2.38, 1.1, -0.78], fov: 32, wide: 24, at: 'street' },
  after: { pos: [-1.3, 1.22, -2.1], look: [-2.34, 1.08, -0.78], fov: 34, wide: 28, to: { pos: [-1.38, 1.2, -2.05], look: [-2.34, 1.08, -0.78], over: 50 }, at: 'street', face: true },
  up: { pos: [-1.95, 1.4, -4.5], look: [-1.98, 1.15, -1.5], fov: 34, wide: 36, at: 'street' },
  // Over your shoulder: off he goes.
  off: { pos: [-0.3, 1.5, -2.3], look: [-4, 1.25, -1.7], fov: 36, wide: 30, at: 'street' },
  left: { pos: [-3.2, 1.5, -2.9], look: [-1.55, 1.35, -1.5], fov: 34, wide: 28, to: { pos: [-3.6, 1.6, -3.4], look: [-1.55, 1.25, -1.5], over: 8 }, at: 'street' },
}

/** A plastic beer crate, stood on end to sit on. */
function Crate({ at, turn }: { at: V3; turn: number }) {
  return (
    <group position={at} rotation-y={turn}>
      {[0.03, 0.155, 0.28, 0.415].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <boxGeometry args={[0.38, 0.055, 0.34]} />
          <meshStandardMaterial color="#e0a51c" roughness={0.55} />
        </mesh>
      ))}
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x * 0.165, 0.22, z * 0.145]}>
          <boxGeometry args={[0.055, 0.42, 0.055]} />
          <meshStandardMaterial color="#c98f12" roughness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, 0.22, 0]}>
        <boxGeometry args={[0.3, 0.4, 0.26]} />
        <meshStandardMaterial color="#5f4209" roughness={0.8} />
      </mesh>
    </group>
  )
}

/** The second time it's on you, it has sunk in. */
const SECOND = COFFEE.steps.findLastIndex((s) => s.shot === 'you')
const MY_FACE: Record<string, Expression> = { alone: 'sad', comes: 'surprised', found: 'sad', cups: 'happy', you: 'surprised', up: 'happy', off: 'happy', left: 'happy' }

export function CoffeeSet({ it }: { it: Interior }) {
  const avatar = useScene((s) => s.avatar)
  const at = useScene((s) => s.step)
  const s = sceneOf(useScene((x) => x.id))
  useCamera(it, SHOTS, 'alone', () => 0, () => [YOU, FRIEND, STOP])
  const shot = s?.steps[at]?.shot ?? 'alone'
  const me = useMemo(() => avatar && { ...avatar, backpack: false }, [avatar])
  const mine = useRef<THREE.Group>(null)
  const theirs = useRef<THREE.Group>(null)
  const since = () => Math.max(0, (performance.now() - useScene.getState().since) / 1000)

  /** Nobody drinks over a line: only while you talk. */
  const live = s?.steps[at]?.live !== undefined
  const coming = shot === 'comes'
  const standing = coming || shot === 'found'
  const off = shot === 'off' || shot === 'left'
  const up = shot === 'up' || off
  const talking = !standing && !up && shot !== 'alone'

  const myAt = up ? YOU_UP : YOU
  const friendAt = up ? FRIEND_UP : standing ? STOP : FRIEND

  useFrame(() => {
    const d = off ? since() * JOG + (shot === 'left' ? 7 : 0) : coming ? Math.max(0, FROM - since() * WALK) : 0
    if (theirs.current) theirs.current.position.set(friendAt[0] - d, 0, friendAt[2] - (off ? Math.min(0.75, d * 0.6) : 0))
  })

  const myState = () => ({ speed: 0, expression: at === SECOND ? ('sad' as const) : (MY_FACE[shot] ?? ('neutral' as const)), talking: false, sit: !up, stance: 'Idle' as const })
  const friendState = () => {
    const speed = off ? JOG : coming && since() < FROM / WALK ? WALK : 0
    const sit = talking
    const step = stepNow()
    if (step?.live !== undefined) {
      const chat = useChat.getState().chat
      const expression = chatFace.id === scenePerson('friend').id && chatFace.expression !== 'neutral' ? chatFace.expression : 'happy'
      return { speed, sit, expression, talking: !!chat && !chat.thinking && isSpeaking() }
    }
    return { speed, sit, expression: step?.who === 'friend' ? (step.face ?? 'happy') : ('neutral' as const), talking: saying('friend') }
  }

  // On the crates: to the street, turned a little to each other.
  const myTurn = shot === 'left' ? -Math.PI / 2 - 0.75 : off ? -Math.PI / 2 : up ? toward(YOU_UP, FRIEND_UP) - 0.5 : standing ? toward(YOU, STOP) : talking ? Math.PI + 0.6 : Math.PI
  const friendTurn = off ? -Math.PI / 2 : coming ? Math.PI / 2 : up ? toward(FRIEND_UP, YOU_UP) + 0.5 : standing ? toward(STOP, YOU) : Math.PI - 0.6
  return (
    <group>
      <Crate at={YOU} turn={0.08} />
      <Crate at={FRIEND} turn={-0.12} />
      {me && (
        <group ref={mine} key={up ? 'my-up' : 'my-seat'} position={myAt} rotation-y={myTurn}>
          <Person3D avatar={me} drive={myState} sit={!up} hold={talking || up ? 'coffee' : undefined} sip={live} />
        </group>
      )}
      {shot !== 'alone' && (
        <group ref={theirs} key={talking ? 'f-seat' : 'f-up'} position={friendAt} rotation-y={friendTurn}>
          <Person3D avatar={FRIEND_AVATAR} drive={friendState} sit={talking} hold={standing ? 'coffees' : 'coffee'} sip={live} />
        </group>
      )}
      {/* The light from the doorway and the signs, for faces. */}
      <pointLight position={[-1.5, 2.7, -3.9]} color="#ffd0b0" intensity={6} distance={7.5} decay={1.4} />
      <pointLight position={[0.2, 2, -1.2]} color="#ff7fb8" intensity={1.6} distance={4} decay={1.4} />
    </group>
  )
}
