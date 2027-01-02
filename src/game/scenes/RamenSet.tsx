import { useMemo } from 'react'
import { Diner, TOP, useMeal } from '../../onboarding/prologue/RamenTable'
import type { Interior } from '../interior'
import { afuriPlan } from '../interiors/afuri'
import { Person3D } from '../people3d/Person3D'
import { acting } from './acting'
import { sceneOf, useScene } from './director'
import { FRIEND_AVATAR, RAMEN_AVATAR } from './people'
import { toward, useCamera, type Shot, type V3 } from './stage'

// Ramen with Sean, staged at AFURI's long counter (interiors/AfuriRoom.tsx
// draws the shop): seats 7 and 8, and the camera mostly in the kitchen,
// looking back at the two of you over the bowls. Local meters from the
// street door: [a, height, b]; the counter runs along b, kitchen on +a.

/** How high the counter's top is. */
const COUNTER = 0.912
/** From the counter's front edge to where you sit. */
const BACK = 0.3

function shots(you: V3, sean: V3, staff: V3): Record<string, Shot> {
  const mid = (you[2] + sean[2]) / 2
  const a = you[0]
  return {
    // Down the aisle, over the other customers' shoulders.
    aisle: { pos: [a - 0.62, 1.62, sean[2] - 2.1], look: [a, 1.25, sean[2]], fov: 38, wide: 30, to: { pos: [a - 0.58, 1.58, sean[2] - 1.7], look: [a, 1.27, sean[2]], over: 6 }, at: 'shop' },
    sit: { pos: [a + 1.75, 1.5, mid - 0.85], look: [a, 1.2, mid + 0.02], fov: 34, wide: 36, to: { pos: [a + 1.6, 1.48, mid - 0.75], look: [a, 1.2, mid + 0.02], over: 6 }, at: 'shop' },
    // Between your shoulders, up at the counter staff.
    serve: { pos: [a - 0.55, 1.55, mid + 0.02], look: [staff[0], 1.38, staff[2]], fov: 40, wide: 34, to: { pos: [a - 0.5, 1.53, mid + 0.02], look: [staff[0], 1.36, staff[2]], over: 5 }, at: 'shop' },
    bowl: { pos: [a + 0.62, 1.66, you[2] + 0.5], look: [a + 0.46, 0.98, you[2] + 0.02], fov: 34, wide: 28, to: { pos: [a + 0.6, 1.5, you[2] + 0.4], look: [a + 0.46, 0.98, you[2] + 0.02], over: 6 }, at: 'shop' },
    eat: { pos: [a + 1.7, 1.42, mid + 0.75], look: [a + 0.1, 1.14, mid], fov: 34, wide: 38, to: { pos: [a + 1.5, 1.38, mid + 0.65], look: [a + 0.1, 1.14, mid], over: 8 }, at: 'shop' },
    talk: { pos: [a + 1.4, 1.44, you[2] + 0.2], look: [a + 0.05, 1.27, sean[2] + 0.05], fov: 34, wide: 28, to: { pos: [a + 1.3, 1.42, you[2] + 0.14], look: [a + 0.05, 1.27, sean[2] + 0.05], over: 50 }, at: 'shop', face: true },
    done: { pos: [a + 1.5, 1.46, mid - 0.7], look: [a, 1.22, mid], fov: 34, wide: 36, to: { pos: [a + 1.75, 1.52, mid - 0.85], look: [a, 1.2, mid], over: 6 }, at: 'shop' },
  }
}

export function RamenSet({ it }: { it: Interior }) {
  const avatar = useScene((s) => s.avatar)
  const at = useScene((s) => s.step)
  const s = sceneOf(useScene((x) => x.id))
  const { you, sean, staff, list } = useMemo(() => {
    const { seats, counter } = afuriPlan(it.place)
    const spot = (n: number): V3 => [counter.a - BACK, 0, seats.find((x) => x.n === n)!.at[1]]
    const you = spot(8)
    const sean = spot(7)
    const staff: V3 = [counter.a + 0.86, 0, (you[2] + sean[2]) / 2]
    return { you, sean, staff, list: shots(you, sean, staff) }
  }, [it.place])
  useCamera(it, list, 'aisle', () => 0, () => [])
  const meal = useMeal(true)
  const shot = s?.steps[at]?.shot ?? 'aisle'
  const me = useMemo(() => avatar && { ...avatar, backpack: false }, [avatar])

  const served = at >= (s?.steps.findIndex((x) => x.shot === 'serve') ?? 0)
  const eating = shot === 'eat'
  const facing = shot === 'serve' || shot === 'bowl' || eating
  const y = COUNTER - TOP
  return (
    <group>
      {/* Sean, looking round for you, then across at you. */}
      <group position={[sean[0], y, sean[2]]} rotation-y={Math.PI / 2}>
        <Diner avatar={FRIEND_AVATAR} meal={meal} offset={0.4} eating={eating} served={served} stool={false} turn={shot === 'aisle' ? 1.15 : facing ? 0 : -0.55} drive={() => acting('friend', 'happy')} />
      </group>
      {me && shot !== 'aisle' && (
        <group position={[you[0], y, you[2]]} rotation-y={Math.PI / 2}>
          <Diner avatar={me} meal={meal} offset={1.7} eating={eating} served={served} stool={false} turn={facing ? 0 : 0.55} drive={() => ({ expression: 'happy' as const, talking: false })} />
        </group>
      )}
      {/* (Back to the noodles once you're served.) */}
      <group position={shot === 'serve' || shot === 'aisle' ? staff : [staff[0], 0, staff[2] - 2.6]} rotation-y={toward(staff, [you[0], 0, staff[2]])}>
        <Person3D avatar={RAMEN_AVATAR} drive={() => acting('ramen', 'happy')} />
      </group>
      {/* The bulbs over the counter, on your faces. */}
      <pointLight position={[you[0] + 1.1, 1.95, staff[2] + 0.1]} color="#ffe0b4" intensity={1.1} distance={3.5} decay={1.4} />
    </group>
  )
}
