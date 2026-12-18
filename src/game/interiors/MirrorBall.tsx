import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

// A club's mirror ball: little square mirrors, each catching the lights at
// its own brightness, hung from the ceiling on a short rod and turning
// slowly. Drawn self-lit, so it sparkles without an environment map (a
// plain metal sphere renders as a flat grey disc from the overhead
// camera).

function mirrorTex() {
  const cv = document.createElement('canvas')
  cv.width = 256
  cv.height = 128
  const c = cv.getContext('2d')!
  c.fillStyle = '#1a1c22'
  c.fillRect(0, 0, 256, 128)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const n = 8
  for (let y = 0; y < 128; y += n)
    for (let x = 0; x < 256; x += n) {
      const r = rnd()
      // Mostly dim silver, some bright, a few catching a coloured light.
      const v = r > 0.93 ? 255 : r > 0.75 ? 205 : 90 + Math.floor(rnd() * 70)
      const tint = r > 0.97 ? '#ff8fd0' : r > 0.955 ? '#8fd8ff' : null
      c.fillStyle = tint ?? `rgb(${v},${v},${Math.min(255, v + 12)})`
      c.fillRect(x + 1, y + 1, n - 2, n - 2)
    }
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** A mirror ball of radius `r` with its center at `position`, hung on a rod
 *  of `drop` meters from the ceiling above it. */
export function MirrorBall({ position, r, drop, spin = 0.5 }: { position: [number, number, number]; r: number; drop: number; spin?: number }) {
  const ball = useRef<THREE.Mesh>(null)
  const mats = useMemo(() => {
    const map = mirrorTex()
    return {
      ball: new THREE.MeshBasicMaterial({ map, toneMapped: false }),
      rod: new THREE.MeshLambertMaterial({ color: '#2a2a30' }),
    }
  }, [])
  useEffect(
    () => () => {
      mats.ball.map?.dispose()
      mats.ball.dispose()
      mats.rod.dispose()
    },
    [mats],
  )
  useFrame(({ clock }) => {
    if (ball.current) ball.current.rotation.y = clock.elapsedTime * spin
  })
  const rod = Math.max(0.05, drop - r)
  return (
    <group position={position}>
      <mesh ref={ball} material={mats.ball}>
        <sphereGeometry args={[r, 20, 14]} />
      </mesh>
      <mesh position={[0, r + rod / 2, 0]} material={mats.rod}>
        <cylinderGeometry args={[0.012, 0.012, rod, 6]} />
      </mesh>
    </group>
  )
}
