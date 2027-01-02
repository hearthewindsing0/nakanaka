import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Avatar } from '../avatar'
import type { Interior } from '../interior'
import type { Expression } from '../people3d/expressions'
import { Person3D } from '../people3d/Person3D'
import { Blk, useMats, useTextures, lanternTex, planks, paint } from '../walkins/Kit3D'
import { gonpachiPlan, HALL_H } from '../walkins/gonpachi'
import { acting } from './acting'
import { CHIEMI_AVATAR, CHIEMI_PAINT } from './chiemi-person'
import type { CastId } from './cast'
import { sceneOf, useScene } from './director'
import { AYA_AVATAR, DAIKI_AVATAR, FRIEND_AVATAR } from './people'
import { toward, useCamera, type Shot, type V3 } from './stage'

// Dinner with Sean and friends, staged at a table in the middle of
// Gonpachi's hall (walkins/Gonpachi3D.tsx draws it), then out on the
// pavement under its lanterns. Local meters from the street door:
// [a, height, b]; the kitchen's fire is at the back, +b.

/** The table: its middle and top (walkins/gonpachi.ts). */
const T = { a: 1, b: 6.8, h: 0.72 }
const YOU: V3 = [T.a - 0.38, 0, T.b - 0.74]
const CHIEMI: V3 = [T.a - 0.38, 0, T.b + 0.74]
const DAIKI: V3 = [T.a + 0.42, 0, T.b - 0.74]
const AYA: V3 = [T.a + 0.42, 0, T.b + 0.74]
const SEAN: V3 = [T.a + 1.12, 0, T.b]
/** Coming in, and hello. */
const YOU_IN: V3 = [1.85, 0, 3.3]
const YOU_HI: V3 = [1.9, 0, 5.3]
const SEAN_UP: V3 = [2.15, 0, 6.35]
/** Outside. */
const YOU_OUT: V3 = [-0.55, 0, -2.1]
const CHIEMI_OUT: V3 = [-1.25, 0, -2.0]
const SEAN_OUT: V3 = [0.5, 0, -2.0]
const AYA_OUT: V3 = [1.5, 0, -2.3]
const DAIKI_OUT: V3 = [2.2, 0, -2.9]
const DASH = 2.6

const SHOTS: Record<string, Shot> = {
  // In from the door, down the aisle, the whole place roaring.
  hall: { pos: [1.75, 1.95, 1.0], look: [1.7, 1.55, 7], fov: 46, wide: 34, to: { pos: [1.75, 1.8, 1.7], look: [1.75, 1.45, 7], over: 6 }, at: 'hall' },
  greet: { pos: [0.35, 1.5, 4.9], look: [2.05, 1.38, 5.95], fov: 36, wide: 32, to: { pos: [0.5, 1.48, 4.95], look: [2.05, 1.38, 5.95], over: 6 }, at: 'hall' },
  friends: { pos: [-0.75, 1.6, 5.5], look: [1.5, 1.17, 6.9], fov: 42, wide: 37, to: { pos: [-0.6, 1.57, 5.55], look: [1.5, 1.17, 6.9], over: 8 }, at: 'hall' },
  chiemi: { pos: [0.95, 1.3, 5.75], look: [0.62, 1.1, 7.5], fov: 30, wide: 24, to: { pos: [0.9, 1.24, 6.05], look: [0.62, 1.12, 7.5], over: 6 }, at: 'hall' },
  kanpai: { pos: [-0.95, 1.55, 6.8], look: [1.3, 0.98, 6.8], fov: 42, wide: 44, to: { pos: [-0.7, 1.45, 6.8], look: [1.3, 1.0, 6.8], over: 5 }, at: 'hall' },
  talk: { pos: [0.02, 1.3, 5.45], look: [0.6, 1.06, 7.52], fov: 32, wide: 26, to: { pos: [0.08, 1.27, 5.55], look: [0.6, 1.06, 7.52], over: 50 }, at: 'hall', face: true },
  plan: { pos: [-0.35, 1.42, 7.65], look: [1.6, 1.05, 6.35], fov: 38, wide: 34, to: { pos: [-0.2, 1.4, 7.55], look: [1.6, 1.05, 6.35], over: 7 }, at: 'hall' },
  // Just the two of you: she's leaned in, and you're the camera.
  slip: { pos: [0.3, 1.2, 6.2], look: [0.62, 1.08, 7.5], fov: 32, wide: 24, to: { pos: [0.34, 1.18, 6.28], look: [0.62, 1.08, 7.5], over: 40 }, at: 'hall', face: true },
  outside: { pos: [-1.9, 1.65, -5.6], look: [0.7, 1.25, -1.9], fov: 38, wide: 36, to: { pos: [-1.6, 1.6, -5.2], look: [0.7, 1.25, -1.9], over: 6 }, at: 'street' },
  warn: { pos: [-0.75, 1.55, -3.2], look: [0.45, 1.42, -2.0], fov: 34, wide: 26, to: { pos: [-0.68, 1.54, -3.1], look: [0.45, 1.42, -2.0], over: 5 }, at: 'street' },
  now: { pos: [-0.25, 1.48, -3.3], look: [-1.2, 1.36, -2.0], fov: 34, wide: 26, to: { pos: [-0.33, 1.47, -3.2], look: [-1.2, 1.36, -2.0], over: 5 }, at: 'street' },
  away: { pos: [0.9, 1.5, -2.6], look: [-5, 1.1, -2.1], fov: 36, wide: 30, to: { pos: [1.1, 1.8, -2.8], look: [-6, 1.1, -2.1], over: 7 }, at: 'street' },
}

const EAR = { lips: '#c4565a' }

/** Skewers, edamame, small plates: a table that's being enjoyed. */
function Food({ late }: { late: boolean }) {
  const m = useMats(
    () => ({
      plate: new THREE.MeshLambertMaterial({ color: '#3a4652' }),
      white: new THREE.MeshLambertMaterial({ color: '#f1ece0' }),
      stick: new THREE.MeshLambertMaterial({ color: '#d9b98a' }),
      meat: new THREE.MeshStandardMaterial({ color: '#a35a24', roughness: 0.35 }),
      leek: new THREE.MeshLambertMaterial({ color: '#9fbf5f' }),
      bean: new THREE.MeshLambertMaterial({ color: '#6fa63a' }),
      egg: new THREE.MeshStandardMaterial({ color: '#f2a21c', roughness: 0.25 }),
    }),
    [],
  )
  const skewers = late ? 1 : 5
  return (
    <group position={[T.a, T.h, T.b]}>
      <Blk a={-0.12} b={0} ha={0.2} hb={0.11} h={0.016} mat={m.plate} cast={false} />
      {Array.from({ length: skewers }, (_, i) => (
        <group key={i} position={[-0.26 + i * 0.07, 0.03, 0]} rotation-y={0.12 * (i - 2)}>
          <mesh rotation-x={Math.PI / 2} material={m.stick}>
            <cylinderGeometry args={[0.0025, 0.0025, 0.22, 6]} />
          </mesh>
          {[-0.05, -0.015, 0.02].map((z, k) => (
            <mesh key={z} position={[0, 0.004, z]} scale={[1, 0.8, 1]} material={i % 2 && k === 1 ? m.leek : m.meat} castShadow>
              <sphereGeometry args={[0.019, 12, 8]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* The raw egg yolk to dip them in. */}
      <mesh position={[-0.42, 0.015, 0.06]} material={m.white}>
        <cylinderGeometry args={[0.045, 0.03, 0.03, 18]} />
      </mesh>
      <mesh position={[-0.42, 0.03, 0.06]} scale={[1, 0.5, 1]} material={m.egg}>
        <sphereGeometry args={[0.022, 14, 8]} />
      </mesh>
      <mesh position={[0.3, 0.025, 0.06]} material={m.plate}>
        <cylinderGeometry args={[0.075, 0.045, 0.05, 20]} />
      </mesh>
      {Array.from({ length: late ? 4 : 13 }, (_, i) => (
        <mesh key={i} position={[0.3 + Math.sin(i * 2.4) * 0.04, 0.052 + (i % 3) * 0.008, 0.06 + Math.cos(i * 2.4) * 0.04]} rotation={[0.3, i, 0.4]} scale={[1, 0.45, 0.4]} material={m.bean}>
          <sphereGeometry args={[0.024, 8, 6]} />
        </mesh>
      ))}
      {[[-0.4, -0.27], [-0.4, 0.27], [0.4, -0.27], [0.4, 0.27], [0.62, 0]].map(([a, b]) => (
        <mesh key={`${a}${b}`} position={[a, 0.006, b]} material={m.white}>
          <cylinderGeometry args={[0.055, 0.045, 0.012, 20]} />
        </mesh>
      ))}
    </group>
  )
}

/** The hall above the cutaway walls: dark timber and plaster up to a
 *  ceiling, so a low camera doesn't look out over the top. */
function Above({ it }: { it: Interior }) {
  const { room } = useMemo(() => gonpachiPlan(it.place), [it.place])
  const tex = useTextures(
    () => ({
      wall: paint(
        256,
        256,
        (c) => {
          c.fillStyle = '#cdbd9f'
          c.fillRect(0, 0, 256, 256)
          c.fillStyle = '#2c1d13'
          for (const x of [0, 128]) c.fillRect(x, 0, 16, 256)
          for (const y of [0, 110, 240]) c.fillRect(0, y, 256, 16)
        },
        true,
      ),
      roof: paint(256, 256, (c) => planks(c, 256, 256, [52, 35, 23], 8, true), true),
      lantern: lanternTex('酒'),
    }),
    [],
  )
  const W = room.a1 - room.a0
  const D = room.b1
  const mid = (room.a0 + room.a1) / 2
  const h = HALL_H - 2.7
  const walls: [V3, number, number][] = [
    [[mid, 2.7 + h / 2, D - 0.05], Math.PI, W],
    [[mid, 2.7 + h / 2, 0.05], 0, W],
    [[room.a0 + 0.05, 2.7 + h / 2, D / 2], Math.PI / 2, D],
    [[room.a1 - 0.05, 2.7 + h / 2, D / 2], -Math.PI / 2, D],
  ]
  const maps = useMemo(
    () =>
      walls.map(([, , w]) => {
        const t = tex.wall.clone()
        t.repeat.set(w / 3, h / 2.4)
        return t
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tex, h],
  )
  return (
    <group>
      {walls.map(([at, ry, w], i) => (
        <mesh key={i} position={at} rotation-y={ry}>
          <planeGeometry args={[w, h]} />
          <meshLambertMaterial map={maps[i]} />
        </mesh>
      ))}
      <mesh position={[mid, HALL_H, D / 2]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshLambertMaterial map={tex.roof} />
      </mesh>
    </group>
  )
}

export function DinnerSet({ it }: { it: Interior }) {
  const avatar = useScene((s) => s.avatar)
  const at = useScene((s) => s.step)
  const s = sceneOf(useScene((x) => x.id))
  useCamera(it, SHOTS, 'hall', (where) => (where === 'street' ? it.place.z - it.z : 0), () => [YOU_OUT, CHIEMI_OUT, SEAN_OUT, DAIKI_OUT])
  const shot = s?.steps[at]?.shot ?? 'hall'
  const me = useMemo(() => avatar && { ...avatar, backpack: false }, [avatar])
  const runners = useRef<THREE.Group>(null)
  const since = () => Math.max(0, (performance.now() - useScene.getState().since) / 1000)

  const street = SHOTS[shot].at === 'street'
  const arriving = shot === 'hall' || shot === 'greet'
  const standing = arriving || shot === 'friends' || shot === 'chiemi'
  const away = shot === 'away'
  const cheers = shot === 'kanpai'
  const late = at > (s?.steps.findIndex((x) => x.live !== undefined) ?? 0)
  const live = s?.steps[at]?.live !== undefined
  const leaving = street && !away && at >= (s?.steps.findLastIndex((x) => x.shot === 'warn') ?? 99) && shot !== 'warn'

  useFrame(() => {
    if (runners.current) runners.current.position.x = away ? -since() * DASH : 0
  })

  /** Someone at the table, or out on the pavement. */
  const person = (who: CastId, look: Avatar, seat: V3, out: V3 | null, to: V3, rest: Expression = 'happy') => {
    const where = street ? out : seat
    if (!where) return null
    return (
      <group key={`${who}-${street ? 'out' : 'seat'}`} position={where} rotation-y={toward(where, to)}>
        <Person3D avatar={look} paint={who === 'chiemi' ? CHIEMI_PAINT : who === 'aya' ? EAR : undefined} jewelry={who === 'chiemi' ? '#f3eee4' : undefined} sit={!street} hold={street || standing ? undefined : 'mug'} raise={cheers} sip={live && who !== 'chiemi'} drive={() => acting(who, rest)} />
      </group>
    )
  }
  const mid: V3 = [T.a, 0, T.b]
  // Who everyone's looking at: you, when you've just come in.
  const eyes = standing ? YOU_HI : mid

  const myAt = street ? YOU_OUT : shot === 'hall' ? YOU_IN : standing ? YOU_HI : YOU
  const myTo = street ? (shot === 'now' ? CHIEMI_OUT : SEAN_OUT) : shot === 'hall' || shot === 'greet' ? SEAN_UP : shot === 'plan' ? CHIEMI : cheers ? mid : CHIEMI
  const seanUp = arriving || shot === 'friends'
  const run = () => ({ speed: DASH, expression: 'happy' as const, talking: false })
  return (
    <group position-y={street ? it.place.z - it.z : 0}>
      {!street && (
        <>
          <Above it={it} />
          <Food late={late} />
          {/* Sean's extra stool. */}
          <Blk a={SEAN[0]} b={SEAN[2]} ha={0.16} hb={0.16} h={0.45} color="#7a5332" />
          {/* The lantern over the table, for faces. */}
          <pointLight position={[0.9, 2.1, 6.2]} color="#ffd2a0" intensity={2.6} distance={5} decay={1.4} />
        </>
      )}
      {away ? (
        <group ref={runners}>
          <group position={CHIEMI_OUT} rotation-y={-Math.PI / 2}>
            <Person3D avatar={CHIEMI_AVATAR} paint={CHIEMI_PAINT} jewelry="#f3eee4" drive={run} />
          </group>
          {me && (
            <group position={[YOU_OUT[0], 0, YOU_OUT[2] - 0.35]} rotation-y={-Math.PI / 2}>
              <Person3D avatar={me} drive={run} />
            </group>
          )}
        </group>
      ) : (
        <>
          {person('chiemi', CHIEMI_AVATAR, CHIEMI, CHIEMI_OUT, street ? (shot === 'now' ? [-0.4, 0, -3.0] : SEAN_OUT) : shot === 'chiemi' ? [0.95, 0, 5.8] : shot === 'plan' ? YOU : standing ? YOU_HI : YOU)}
          {!leaving && shot !== 'now' && person('aya', AYA_AVATAR, AYA, AYA_OUT, street ? DAIKI_OUT : shot === 'friends' ? [0.2, 0, 5.6] : eyes)}
          {!leaving && shot !== 'now' && person('daiki', DAIKI_AVATAR, DAIKI, DAIKI_OUT, street ? SEAN_OUT : shot === 'friends' ? [-0.3, 0, 6.4] : shot === 'plan' ? [-0.3, 0, 7.4] : eyes)}
          {seanUp && !street ? (
            <group key="sean-up" position={SEAN_UP} rotation-y={shot === 'friends' ? toward(SEAN_UP, [0.4, 0, 6.3]) : toward(SEAN_UP, arriving && shot === 'hall' ? YOU_IN : YOU_HI)}>
              <Person3D avatar={FRIEND_AVATAR} drive={() => acting('friend', 'happy')} gesture={shot === 'hall' ? 'Wave' : null} gestureKey={at} />
            </group>
          ) : (
            shot !== 'now' && person('friend', FRIEND_AVATAR, SEAN, SEAN_OUT, street ? YOU_OUT : eyes)
          )}
          {me && shot !== 'slip' && shot !== 'friends' && shot !== 'chiemi' && shot !== 'now' && (
            <group key={`me-${street ? 'out' : standing ? shot : 'seat'}`} position={myAt} rotation-y={toward(myAt, myTo)}>
              <Person3D avatar={me} sit={!street && !standing} hold={street || standing ? undefined : 'mug'} raise={cheers} sip={false} drive={() => ({ expression: 'happy' as const, talking: false })} />
            </group>
          )}
        </>
      )}
      {street && <pointLight position={[-0.4, 2.4, -3.6]} color="#ffb98a" intensity={5} distance={7} decay={1.4} />}
    </group>
  )
}
