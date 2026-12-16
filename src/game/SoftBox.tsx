import { extend } from '@react-three/fiber'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const Bevel = extend(RoundedBoxGeometry)

/** One bevel segment catches the light on furniture and upholstery.
 *  Leave thin trim and structural pieces square so their joints stay flush. */
export function SoftBox({ args, radius = 0.035 }: { args: [number, number, number]; radius?: number }) {
  const min = Math.min(...args)
  if (min < 0.065 || Math.max(...args) > 3.6 || args[1] > 1.85) return <boxGeometry args={args} />
  return <Bevel args={[...args, 1, Math.min(radius, min * 0.24)]} />
}
