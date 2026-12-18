import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { lifeLive } from './life'
import { talkLive } from './talk'
import { groundAt, type GameMap } from './map'

// The subtitle's speaker colours (SPEAKER_COLORS), as plain values: the
// theme's CSS variables aren't set out here in the 3D scene's overlay.
const COLORS = ['#ff755c', '#f7f3ec', '#93cfe4', '#f4b6c1']

/** Where the person saying the overheard line stands now, or null. */
function speakerAt(map: GameMap): { x: number; y: number; z: number } | null {
  const t = talkLive.speaking
  if (t) {
    const place = talkLive.places.get(t.spot)
    if (place) {
      const p = t.s === 0 ? place.a : place.b
      return { x: p.x, y: p.y, z: place.ground }
    }
  }
  const l = lifeLive.speaking
  if (l && l.outing !== 'player') {
    const p = lifeLive.drawn.get(l.person)
    if (p) return { x: p.x, y: p.y, z: groundAt(map, p.x, p.y) }
  }
  return null
}

// A small "…" bubble over whoever is speaking in the conversation you're
// overhearing, in the same colour as their name on the subtitle, so you can
// tell which people on the street are talking.
export function SpeakerMarker({
  map,
  speakerIndex,
  raised = false,
}: {
  map: GameMap
  speakerIndex: number | null
  /** Sit higher, above the 話しかける bubble when that's up too. */
  raised?: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const at = useRef<{ x: number; y: number } | null>(null)
  useFrame(({ clock }, dt) => {
    const g = group.current
    if (!g) return
    const w = speakerIndex == null ? null : speakerAt(map)
    g.visible = !!w
    if (!w) {
      at.current = null
      return
    }
    const s = (at.current ??= { x: w.x, y: w.y })
    const k = Math.min(1, dt * 12)
    s.x += (w.x - s.x) * k
    s.y += (w.y - s.y) * k
    g.position.set(s.x, w.z + 2.15 + Math.sin(clock.elapsedTime * 4) * 0.05, s.y)
  })
  if (speakerIndex == null) return null
  const color = COLORS[speakerIndex % COLORS.length]
  return (
    <group ref={group} visible={false}>
      <Html center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div
          aria-hidden
          className="relative flex h-5 select-none items-center gap-[3px] corner-sm bg-ink/85 px-1.5 transition-transform duration-300"
          style={{ boxShadow: `0 0 0 1.5px ${color}`, transform: raised ? 'translateY(-46px)' : undefined }}
        >
          {[0, 1, 2].map((i) => (
            <span key={i} className="jg-speak-dot h-[5px] w-[5px] rounded-full" style={{ background: color, animationDelay: `${i * 0.15}s` }} />
          ))}
          <span className="absolute -bottom-[5px] left-1/2 h-0 w-0 -translate-x-1/2 border-x-[4px] border-t-[5px] border-x-transparent" style={{ borderTopColor: color }} />
        </div>
      </Html>
    </group>
  )
}
