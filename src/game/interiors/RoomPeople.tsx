import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Look } from '../character'
import type { Avatar } from '../avatar'
import { Person as StreetPerson, type PersonState } from '../Talkers'
import type { Dance } from '../people3d/Person3D'
import type { Hold } from '../people3d/hold'
import { lifeLive, streetLive, type LifePerson } from '../life'
import { hashId, roomPerson } from '../passersby'
import type { Figure } from './people'
import { classLive } from '../lessons/classroom'
import type { Focus } from '../World'

// The people standing about in a place you can walk into (and the station
// staff): drawn like everyone else, and each someone you can walk up to and
// talk to (Approach.tsx), like the people on the street.

/** One person standing still, drawn like everyone else: modeled up close,
 *  the simple chibi build farther off (Talkers.tsx Person). `id` is who
 *  they are (lifeLive), so they talk and make faces in a chat. */
export function Person({ look, position, face, refCb, id, female, sit, dress, glam, flirt, dance, hold, full, speaking }: { look: Look; position: [number, number, number]; face: number; refCb?: (g: THREE.Group | null) => void; id?: string; female?: boolean; sit?: boolean; dress?: Partial<Avatar>; glam?: boolean; flirt?: boolean; dance?: Dance; hold?: Hold; full?: boolean; speaking?: () => boolean }) {
  const state = (): PersonState => {
    if (speaking?.()) return 'speak'
    if (id && classLive.speaker === id) return 'speak'
    if (!id || !lifeLive.paused.has(id)) return null
    const sp = lifeLive.speaking
    return sp?.outing === 'player' && sp.person === id ? 'speak' : 'listen'
  }
  return (
    <group position={position} rotation-y={face} ref={refCb}>
      <StreetPerson look={look} phase={0} rain={false} state={state} id={id} female={female ?? look.longHair} sit={sit} dress={dress} glam={glam} flirt={flirt} hold={hold} full={full} dance={dance && (() => (id && lifeLive.paused.has(id) ? null : dance))} />
    </group>
  )
}

const yaw = (x: number, y: number) => Math.atan2(x, y)

/** Draws `figures` and makes them talkable, under the streetLive key `src`.
 *  Whoever you're talking to turns to you, then back. */
export function RoomPeople({ src, figures, focus, show }: { src: string; figures: Figure[]; focus: React.RefObject<Focus>; show?: (z: number, you: number) => boolean }) {
  useEffect(() => {
    const list = figures.map((f) => {
      const id = `${src}:${f.key}`
      let person: LifePerson | null = null
      return { id, x: f.x, y: f.y, z: f.z, walking: false, quiet: f.quiet, group: f.group && `${src}:${f.group}`, person: () => (person ??= roomPerson(id, hashId(id), f.look, f.role, f.female, f.who, f.job)) }
    })
    streetLive.set(src, () => list)
    return () => {
      streetLive.delete(src)
    }
  }, [src, figures])
  const refs = useRef<(THREE.Group | null)[]>([])
  // How each dancer moves: their own style, a little off the beat.
  const moves = useMemo(() => figures.map((f, i): Dance | undefined => (f.dance ? { style: typeof f.dance === 'number' ? f.dance : hashId(`${src}:${f.key}`) % 3, ph: i * 1.7 } : undefined)), [figures, src])
  useFrame(({ clock }) => {
    const p = focus.current
    const t = clock.elapsedTime
    figures.forEach((f, i) => {
      const g = refs.current[i]
      if (!g) return
      // Hidden on floors above you, like the station floors.
      // (Or as the place says: Feria shows only the floor you're on.)
      g.visible = show ? show(f.z, p.z ?? 0) : f.z <= (p.z ?? 0) + 1.2
      const talking = lifeLive.paused.has(`${src}:${f.key}`)
      // Dancers bob on the beat (128 bpm) and sway, each a little off.
      const groove = f.dance && !talking
      const ph = i * 1.7
      g.position.y = f.z + (f.lift ?? 0) + (groove ? Math.abs(Math.sin(t * Math.PI * 2.13 + ph * 0.3)) * 0.07 : 0)
      const want = (talking ? yaw(p.x - f.x, p.y - f.y) : yaw(f.fx, f.fy)) + (groove ? Math.sin(t * 1.1 + ph) * 0.35 : 0)
      const d = want - g.rotation.y
      g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * 0.08
    })
  })
  return (
    <>
      {figures.map((f, i) => (
        <Person key={f.key} id={`${src}:${f.key}`} female={f.female} sit={f.sit} dress={f.dress} glam={f.glam} flirt={f.flirt} hold={f.hold} dance={moves[i]} look={f.look} position={[f.x, f.z + (f.lift ?? 0), f.y]} face={yaw(f.fx, f.fy)} refCb={(g) => void (refs.current[i] = g)} />
      ))}
    </>
  )
}
