import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { Approachable } from './life'
import { groundAt, type GameMap } from './map'

// A speech bubble bobbing over the head of whoever you're close enough to
// talk to, so it's plain who Space (or a tap) will talk to.
export function ApproachMarker({
  near,
  map,
  onTap,
  hint,
}: {
  near: Approachable | null
  map: GameMap
  onTap: () => void
  /** A key to show in the bubble (Space), on the clean screen. */ hint?: string
}) {
  const group = useRef<THREE.Group>(null)
  const at = useRef<{ x: number; y: number } | null>(null)
  useFrame(({ clock }, dt) => {
    const g = group.current
    if (!g) return
    const w = near?.where() ?? null
    g.visible = !!w
    if (!w) {
      at.current = null
      return
    }
    // Ease after walkers, so the bubble doesn't jitter.
    const s = (at.current ??= { ...w })
    const k = Math.min(1, dt * 12)
    s.x += (w.x - s.x) * k
    s.y += (w.y - s.y) * k
    g.position.set(s.x, (near?.z ?? groundAt(map, s.x, s.y)) + 2.25 + Math.sin(clock.elapsedTime * 3) * 0.06, s.y)
  })
  if (!near) return null
  return (
    <group ref={group} visible={false}>
      <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <button
          type="button"
          onClick={onTap}
          aria-label={`Talk to ${near.person.family}${near.person.name}`}
          className="pointer-events-auto relative flex select-none items-center gap-1 whitespace-nowrap corner-sm border border-solid border-paper/70 bg-ink/90 px-2.5 py-2 font-sans text-[13px] font-semibold leading-none text-paper focus-visible:outline-coral"
        >
          <span aria-hidden className="text-coral">→</span>
          <span>{near.group.length > 1 ? '会話に入る' : '話しかける'}</span>
          {hint && <span className="ml-0.5 corner-sm border border-solid border-white/60 px-1 py-px text-[10px] font-semibold">{hint}</span>}
          <span className="absolute -bottom-[7px] left-1/2 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[7px] border-x-transparent border-t-coral" />
        </button>
      </Html>
    </group>
  )
}
