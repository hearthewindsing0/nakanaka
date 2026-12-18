import { useFrame } from '@react-three/fiber'
import { useRef, type ReactNode } from 'react'
import * as THREE from 'three'

// Set dressing shared by landmarks, shops, platforms and train cars.
// Work in sRGB to give dark trim an ink tint without greying the blacks.
const ink = new THREE.Color('#222b38').convertLinearToSRGB()
const paper = new THREE.Color('#f7f3ec').convertLinearToSRGB()

function paintSet(m: THREE.Material) {
  if (m.userData.setPaint || m.userData.character) return
  const paint = m as THREE.MeshStandardMaterial
  if (!paint.color || paint.map || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial) return
  m.userData.setPaint = true
  const c = paint.color.convertLinearToSRGB()
  const light = 0.25 * c.r + 0.65 * c.g + 0.1 * c.b
  c.lerp(ink, 0.27 * (1 - light)).lerp(paper, 0.14 * light * light).convertSRGBToLinear()
  if (paint.isMeshStandardMaterial && paint.metalness < 0.4) {
    paint.roughness = Math.max(paint.roughness, 0.52)
  }
}

export function SetPalette({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const frame = useRef(0)
  useFrame(() => {
    // Models build over a few frames (and rooms load later), so look again
    // now and then; repainted materials are skipped.
    if (frame.current++ % 30 !== 0 || !group.current) return
    group.current.traverse((o) => {
      const mat = (o as THREE.Mesh).material
      if (!mat) return
      for (const m of Array.isArray(mat) ? mat : [mat]) paintSet(m)
    })
  })
  return <group ref={group}>{children}</group>
}
