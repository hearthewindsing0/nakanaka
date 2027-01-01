import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { overviewQuery } from '../query/queries'
import { MinimapFrame } from '../ui'
import { useTrip } from './scenes/trip'
import { useGuide } from './tips'
import { view } from './input'
import type { GameMap, MapTile } from './map'
import { MINIMAP_COLORS } from './tiles'

/** Whole-map overview on a canvas, one pixel per grid cell. Each tile is
 *  painted in as it loads, and stays once seen. */
export function Minimap({
  map,
  tiles,
  x,
  y,
  big,
  label,
  actions,
  onToggleBig,
  onCollapse,
}: {
  map: GameMap
  tiles: MapTile[]
  x: number
  y: number
  big: boolean
  label?: ReactNode
  actions?: ReactNode
  onToggleBig: () => void
  /** Phones: fold the small map back into its compass button. */
  onCollapse?: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const player = useRef<HTMLSpanElement>(null)

  // The map stays fixed. The arrow points in the camera's forward direction.
  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (player.current)
        player.current.style.transform = `rotate(${-view.yaw * 180 / Math.PI}deg)`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [map])

  const painted = useRef(new Set<string>())
  useEffect(() => {
    painted.current.clear()
  }, [map])
  // The whole area at a glance, fetched the first time the big map opens,
  // painted under the tiles (which are sharper) so nothing is a black void.
  const [wanted, setWanted] = useState(big)
  if (big && !wanted) setWanted(true)
  const [repaint, setRepaint] = useState(0)
  const overview = useQuery({ ...overviewQuery(map), enabled: wanted }).data ?? null
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !overview) return
    const img = new ImageData(overview.width, overview.height)
    for (let i = 0; i < overview.grid.length; i++) {
      const [r, g, b] = MINIMAP_COLORS[overview.grid[i]] ?? [0, 0, 0]
      img.data.set([r, g, b, 255], i * 4)
    }
    const small = document.createElement('canvas')
    small.width = overview.width
    small.height = overview.height
    small.getContext('2d')!.putImageData(img, 0, 0)
    const k = overview.cell / map.cell
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(small, 0, 0, overview.width * k, overview.height * k)
    // The loaded tiles go back on top.
    painted.current.clear()
    setRepaint((n) => n + 1)
  }, [overview, map])
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    for (const t of tiles) {
      if (painted.current.has(t.key) || !t.gridW || !t.gridH) continue
      painted.current.add(t.key)
      const img = ctx.createImageData(t.gridW, t.gridH)
      for (let i = 0; i < t.grid.length; i++) {
        const [r, g, b] = MINIMAP_COLORS[t.grid[i]] ?? [255, 0, 255]
        img.data.set([r, g, b, 255], i * 4)
      }
      ctx.putImageData(img, t.gx, t.gy)
    }
  }, [map, tiles, repaint])
  const gw = Math.round(map.width / map.cell)
  const gh = Math.round(map.height / map.cell)

  const { guide, mark } = useWay()
  const width = big ? map.width : 300
  const height = big ? map.height : 300
  const left = big ? 0 : x - width / 2
  const top = big ? 0 : y - height / 2
  const at = (px: number, py: number) => ({ left: ((px - left) / width) * 100 + '%', top: ((py - top) / height) * 100 + '%' })
  for (const p of map.places ?? []) PICKED.add(p)
  const points = [...(map.places ?? []).filter(p => !p.gone), ...(map.discoveries ?? [])]
    .filter(p => p.x >= left && p.x <= left + width && p.y >= top && p.y <= top + height && p.id !== guide?.id)
    // Names worth a label first: the hand-picked places (most you can walk
    // into), then big sights, then the rest; nearest first within each. Every
    // pin still shows its name on hover or focus.
    .sort((a,b) => rank(a) - rank(b) || Math.hypot(a.x-x,a.y-y) - Math.hypot(b.x-x,b.y-y))
  // Keep nearby names readable in dense blocks. The other pins still
  // expose the full name when hovered or focused on the expanded map.
  const [size, setSize] = useState(150)
  useEffect(() => {
    const frame = canvas.current?.parentElement
    if (!frame) return
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect.width))
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])
  const labels = [{ x: (x-left)*size/width, y: (y-top)*size/width, half: 12 }]
  const distance = guide ? Math.hypot(guide.x - x, guide.y - y) : 0
  const scale = guide && !big ? Math.max(1, Math.abs(guide.x-x)/135, Math.abs(guide.y-y)/135) : 1
  return (
    <MinimapFrame
      width={big ? 'min(calc(var(--hud-h) * 0.8 - 40px), calc(var(--hud-w) - 24px))' : 'min(168px, calc(var(--hud-w) * 0.34), calc(var(--hud-h) * 0.27))'}
      aspect={big ? gw / gh : 1}
      marker={false}
      heading={-map.rotationDeg}
      label={guide ? <span title={guide.en}>{mark} {Math.round(distance)} m · {big ? guide.en : guide.en.replace(/\s*\(.*\)$/, '')}</span> : onCollapse && !big ? null : (label ?? 'Map')}
      actions={
        big
          ? actions
          : onCollapse && (
              <button type="button" onClick={onCollapse} aria-label="Hide map" title="Hide map" className="corner-sm grid h-6 min-w-6 pointer-coarse:h-8 pointer-coarse:min-w-8 place-items-center bg-ink-3 px-1 text-paper hover:bg-paper hover:text-ink">
                ✕
              </button>
            )
      }
      onToggleBig={onToggleBig}
      big={big}
      className="pointer-events-auto"
    >
      <canvas ref={canvas} width={gw} height={gh} className="absolute max-w-none" style={{...at(0,0), width: map.width/width*100+'%', height: map.height/height*100+'%'}} />
      {points.map(p => {
        const name = p.en || p.ja
        // "7-Eleven (Roppongi Crossing, north)" → "7-Eleven" on the label.
        const short = name.replace(/\s*\(.*\)$/, '')
        const maxWidth = Math.min(big ? 112 : 82, size * 0.48)
        const dx = (p.x-left)*size/width
        const dy = (p.y-top)*size/width
        const right = dx > size/2
        const above = dy > size*height/width/2
        const half = maxWidth/2
        const box = { x: dx + (right ? -1 : 1) * (half-4), y: dy + (above ? -12 : 12), half }
        const show = labels.length <= (big ? 16 : 2) &&
          !labels.some(q => Math.abs(q.x-box.x) < q.half + half + 3 && Math.abs(q.y-box.y) < 21)
        if (show) labels.push(box)
        return (
          <span key={p.id} title={name} tabIndex={big ? 0 : undefined} aria-label={name}
            className="group absolute size-2 -translate-1/2 rounded-full border border-ink bg-gold hover:z-10 focus:z-10"
            style={at(p.x,p.y)}>
            <span style={{ maxWidth }} className={`absolute w-max truncate rounded bg-ink/85 px-1 text-[10px] leading-4 text-white group-hover:block group-focus:block group-hover:max-w-none! group-focus:max-w-none! ${show ? '' : 'hidden'} ${right ? 'right-0' : 'left-0'} ${above ? 'bottom-2' : 'top-2'}`}>{short}</span>
          </span>
        )
      })}
      {guide && <span title={guide.en} className="absolute -translate-1/2 text-base drop-shadow-md" style={at(x+(guide.x-x)/scale,y+(guide.y-y)/scale)}>{mark}</span>}
      <div className="absolute grid size-4 -translate-1/2 place-items-center rounded-full bg-coral text-sumi ring-2 ring-white" style={at(x,y)}>
        <span ref={player} className="size-3 bg-sumi [clip-path:polygon(50%_0,98%_96%,50%_75%,2%_96%)]" />
      </div>
      {!big && <button type="button" aria-label="Expand map" className="absolute inset-0 cursor-zoom-in" onClick={onToggleBig} />}
    </MinimapFrame>
  )
}

/** Where you're headed: the story's star, or where someone pointed you. */
function useWay() {
  const trip = useTrip((s) => s.trip)
  const guide = useGuide((s) => s.guide)
  return trip ? { guide: trip, mark: '⭐' } : { guide, mark: '📍' }
}

/** The minimap folded away (phones): a small compass that opens it. The N
 *  tick shows where north is on the map, the arrow where you're facing,
 *  and with a destination set, how far it is. */
export function MapChip({ map, x, y, onOpen }: { map: GameMap; x: number; y: number; onOpen: () => void }) {
  const arrow = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (arrow.current) arrow.current.style.transform = `rotate(${(-view.yaw * 180) / Math.PI}deg)`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  const { guide, mark } = useWay()
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Show map"
      title="Show map"
      className="pointer-events-auto flex h-11 items-center gap-2 corner-sm bg-ink/90 pr-1.5 pl-1.5 text-sm text-paper frame elevation hover:text-accent"
    >
      <span className="relative grid size-8 place-items-center rounded-full bg-[#1d2a22] ring-1 ring-paper/35">
        <span className="absolute inset-0" style={{ transform: `rotate(${-map.rotationDeg}deg)` }} aria-hidden>
          <span className="absolute top-[2px] left-1/2 -translate-x-1/2 font-mono text-[9px] leading-none font-bold text-paper">N</span>
        </span>
        <span ref={arrow} className="mt-1 size-3.5 bg-coral [clip-path:polygon(50%_0,98%_96%,50%_75%,2%_96%)]" />
      </span>
      {guide && (
        <span className="max-w-[7rem] truncate pr-1" title={guide.en}>
          {mark} {Math.round(Math.hypot(guide.x - x, guide.y - y))} m
        </span>
      )}
    </button>
  )
}

/** Small temples, shrines and slopes crowd out the places people look for. */
const MINOR = /temple|shrine|steep road|geodetic|church/i
/** Label order: hand-picked places (0), sights (1), minor ones (2). */
const PICKED = new WeakSet<object>()
function rank(p: { kind?: string }) {
  if (PICKED.has(p)) return 0
  return MINOR.test(p.kind ?? '') ? 2 : 1
}
