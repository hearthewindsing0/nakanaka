import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { seeded } from './buildingKind'
import type { Focus } from './World'

const AREA = 70 // meters around the player
const TOP = 40

/** Falling rain streaks or snowflakes in a box that follows the player. */
export function Weather({ focus, rain, snow }: { focus: React.RefObject<Focus>; rain: number; snow: number }) {
  const amount = Math.max(rain, snow)
  const count = Math.round(2500 * Math.min(1.3, amount))
  const mesh = useRef<THREE.InstancedMesh>(null)
  const isSnow = snow > 0
  const geo = useMemo(
    () => (isSnow ? new THREE.IcosahedronGeometry(0.07, 0) : new THREE.BoxGeometry(0.022, 0.72, 0.022)),
    [isSnow],
  )
  useEffect(() => () => geo.dispose(), [geo])
  // Each drop: offset in the box and a speed.
  const drops = useMemo(() => {
    const next = seeded(7631)
    return Array.from({ length: count }, () => ({
      x: next() * AREA,
      y: next() * TOP,
      z: next() * AREA,
      v: isSnow ? 1.2 + next() * 0.8 : 16 + next() * 6,
      scale: 0.55 + next() * 0.7,
      p: next() * Math.PI * 2,
    }))
  }, [count, isSnow])
  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 1).normalize(), 0.12), [])
  const upright = useMemo(() => new THREE.Quaternion(), [])
  const scale = useMemo(() => new THREE.Vector3(), [])
  const p = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    const im = mesh.current
    if (!im) return
    const { x, y, z = 0 } = focus.current
    const t = state.clock.elapsedTime
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]
      const height = TOP - ((d.y + d.v * t) % TOP)
      // Wrap into the box around the player, so drops never run out.
      const wx = x - AREA / 2 + ((((d.x - x) % AREA) + AREA) % AREA)
      const wz = y - AREA / 2 + ((((d.z - y) % AREA) + AREA) % AREA)
      const drift = isSnow ? Math.sin(t * 0.8 + d.p) * 0.6 : (TOP - height) * 0.085
      p.set(wx + drift, z - 5 + height, wz - drift * 0.8)
      m.compose(p, isSnow ? upright : q, scale.setScalar(d.scale))
      im.setMatrixAt(i, m)
    }
    im.instanceMatrix.needsUpdate = true
  })

  if (!count) return null
  return (
    <instancedMesh key={`${count}-${isSnow}`} ref={mesh} args={[geo, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial
        color={isSnow ? '#ffffff' : '#b8c7d9'}
        transparent
        opacity={isSnow ? 0.85 : 0.36}
        depthWrite={false}
      />
    </instancedMesh>
  )
}
