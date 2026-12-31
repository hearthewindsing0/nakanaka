import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { groundAt, type GameMap } from '../map'
import { useTrip } from './trip'

/** The star over where the story goes on: rocking in the air, with a ring
 *  of light on the pavement under it. */
export function StoryStar({ map }: { map: GameMap }) {
  const trip = useTrip((t) => t.trip)
  const star = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const shape = useMemo(() => {
    const s = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.36 : 0.85
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r)
    }
    return s
  }, [])
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    if (star.current) {
      // Facing you, from the street or from above, rocking a little.
      star.current.quaternion.copy(camera.quaternion)
      star.current.rotateZ(Math.sin(t * 1.6) * 0.18)
      star.current.position.y = 3 + Math.sin(t * 1.8) * 0.15
    }
    ring.current?.scale.setScalar(1 + 0.08 * Math.sin(t * 3))
  })
  if (!trip) return null
  return (
    <group position={[trip.x, groundAt(map, trip.x, trip.y), trip.y]}>
      {/* Over everything, so a roof never hides it. */}
      <mesh ref={star} renderOrder={50}>
        <extrudeGeometry args={[shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }]} />
        <meshBasicMaterial color="#ffd23f" toneMapped={false} depthTest={false} transparent />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.05} renderOrder={49}>
        <ringGeometry args={[0.8, 1.05, 40]} />
        <meshBasicMaterial color="#ffd23f" transparent opacity={0.75} toneMapped={false} depthTest={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
