import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

/** Mount alongside the actors inside their Suspense boundary. Let the
 *  fade start only when the camera and the cast can render together. */
export function FirstFrame({ onReady }: { onReady: () => void }) {
  const sent = useRef(false)
  useFrame(() => {
    if (sent.current) return
    sent.current = true
    onReady()
  })
  return null
}
