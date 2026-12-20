import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type * as THREE from 'three'
import { groundAt, isBlocked, type GameMap } from './map'
import { addBody, BODY_R, newDodge, obstacleHit, steer, STEER_RANGE, tickBodies } from './bodies'
import { chatView } from './input'
import { inChatShot } from './streetChat'
import { lifeLive, tokyoMinute, whereabouts, type Life, type LifePerson, type Whereabouts } from './life'
import { Person, type PersonState } from './Talkers'
import { streetPeople } from './traffic'

// The people of the area (src/game/life.ts) on the street: walking their
// day's walks, and standing in a ring where their group meets while they
// talk. At home, at work or inside somewhere, they aren't drawn.

const SEEN = 260 // meters: people further than this from the player aren't drawn

export function LifePeople({ life, map, focus, rain }: { life: Life; map: GameMap; focus: { current: { x: number; y: number } }; rain: boolean }) {
  const now = useRef(new Map<string, Whereabouts>())
  const last = useRef(0)
  useFrame(() => {
    const t = performance.now()
    if (t - last.current < 100) return // ten times a second is plenty for walking pace
    last.current = t
    const f = focus.current
    const next = new Map<string, Whereabouts>()
    streetPeople.length = 0
    for (const w of whereabouts(life, tokyoMinute(new Date()))) {
      if (Math.hypot(w.x - f.x, w.y - f.y) >= SEEN) continue
      next.set(w.person.id, w)
      if (w.onZebra) streetPeople.push({ x: w.x, y: w.y })
    }
    now.current = next
  })
  useEffect(() => () => void (streetPeople.length = 0), [])
  return (
    <>
      {[...life.legsOf.keys()].map((id) => {
        const p = life.people.get(id)
        return p ? <Walker key={id} person={p} map={map} now={now} rain={rain} focus={focus} /> : null
      })}
    </>
  )
}

function Walker({
  person,
  map,
  now,
  rain,
  focus,
}: {
  person: LifePerson
  map: GameMap
  now: { current: Map<string, Whereabouts> }
  rain: boolean
  focus: { current: { x: number; y: number } }
}) {
  const group = useRef<THREE.Group>(null)
  const smooth = useRef<{ x: number; y: number; facing: number } | null>(null)
  const at = useRef<Whereabouts | null>(null)
  // Stepping aside to pass people (bodies.ts), across the way they face.
  const dodge = useRef(newDodge()).current
  const r = BODY_R * (person.look.height ?? 1)
  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const g = group.current
    if (!g) return
    tickBodies(state.clock.elapsedTime)
    // Stopped to talk to the player: stay put and face them.
    if (lifeLive.paused.has(person.id) && smooth.current) {
      const s = smooth.current
      const f = focus.current
      let df = Math.atan2(f.x - g.position.x, f.y - g.position.z) - s.facing
      df = Math.atan2(Math.sin(df), Math.cos(df))
      s.facing += df * Math.min(1, dt * 6)
      g.rotation.y = s.facing
      g.visible = true
      addBody(person.id, g.position.x, g.position.z, r)
      if (at.current) at.current = { ...at.current, walking: false }
      return
    }
    const w = now.current.get(person.id) ?? null
    at.current = w
    g.visible = !!w
    if (!w) {
      smooth.current = null
      dodge.o = 0
      lifeLive.drawn.delete(person.id)
      return
    }
    // Ease toward where they should be, so the 10 Hz updates don't step.
    const s = (smooth.current ??= { x: w.x, y: w.y, facing: w.facing })
    const k = Math.min(1, dt * 8)
    s.x += (w.x - s.x) * k
    s.y += (w.y - s.y) * k
    let df = w.facing - s.facing
    df = Math.atan2(Math.sin(df), Math.cos(df))
    s.facing += df * Math.min(1, dt * 6)
    // Walking near the player: step round people and poles; standing
    // with their group: stay where they are.
    const fx = Math.sin(s.facing)
    const fy = Math.cos(s.facing)
    const f = focus.current
    const near = Math.abs(s.x - f.x) < STEER_RANGE && Math.abs(s.y - f.y) < STEER_RANGE
    if (w.walking && near) {
      const ox = s.x + fy * dodge.o
      const oy = s.y - fx * dodge.o
      steer(dodge, person.id, ox, oy, fx, fy, fy, -fx, 1.3, r, dt, (dx, dy) => !isBlocked(map, ox + dx, oy + dy) && !obstacleHit(ox + dx, oy + dy, r, false), chatView.street)
    } else dodge.o *= Math.max(0, 1 - dt * 2)
    const x = s.x + fy * dodge.o
    const y = s.y - fx * dodge.o
    g.visible = !inChatShot(chatView.street, person.id, x, y)
    g.position.set(x, groundAt(map, x, y), y)
    g.rotation.y = s.facing
    if (near) addBody(person.id, x, y, r, undefined, w.walking ? fx * 1.3 * dodge.slow : 0, w.walking ? fy * 1.3 * dodge.slow : 0, w.walking)
    lifeLive.drawn.set(person.id, { x, y })
  })
  const state = (): PersonState => {
    const w = at.current
    if (!w) return null
    if (w.walking) return 'walk'
    const sp = lifeLive.speaking
    if (sp?.outing === 'player') return sp.person === person.id ? 'speak' : null
    if (!sp || sp.outing !== w.outing.id) return null
    return sp.person === person.id ? 'speak' : 'listen'
  }
  return (
    <group ref={group} visible={false}>
      <Person look={person.look} phase={(person.age * 1.37) % 6} rain={rain} state={state} id={person.id} female={person.gender === 'female'} />
    </group>
  )
}
