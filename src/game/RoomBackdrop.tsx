import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

/** Faint overlapping seigaiha waves printed behind the cutaway. Paint
 *  once at screen aspect, independent of the camera zoom and room size. */
export function RoomBackdrop() {
  const aspect = useThree(({ size }) => size.width / Math.max(1, size.height))
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    const w = canvas.width = Math.round(1280 * Math.min(1, aspect))
    const h = canvas.height = Math.round(1280 / Math.max(1, aspect))
    const ctx = canvas.getContext('2d')!
    const r = 39
    ctx.fillStyle = '#222335'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#313144'
    ctx.lineWidth = 1.2
    for (let row = -1; row * r < h + 2 * r; row++) {
      for (let x = (row % 2) * r; x <= w + r; x += 2 * r) {
        for (let j = 0; j < 4; j++) {
          ctx.beginPath()
          ctx.arc(x, row * r, r - j * 8, Math.PI, Math.PI * 2)
          if (j === 0) ctx.fill()
          ctx.stroke()
        }
      }
    }
    const fade = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) * 0.5)
    fade.addColorStop(0, '#805447a8')
    fade.addColorStop(0.5, '#352d414d')
    fade.addColorStop(1, '#0a101abf')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, w, h)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
  }, [aspect])
  useEffect(() => () => map.dispose(), [map])
  return <primitive attach="background" object={map} />
}
