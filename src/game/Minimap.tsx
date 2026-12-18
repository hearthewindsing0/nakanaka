import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MinimapFrame } from '../ui'
import { useGuide } from './tips'
import { view } from './input'
import { tileKey, type GameMap, type MapTile } from './map'
import { MINIMAP_COLORS } from './tiles'
import { queryClient } from '../query/client'
import { tileQuery } from '../query/queries'

/** Whole-map overview on a canvas, one pixel per grid cell. Each tile is
 *  painted in as it loads, and stays once seen. Opening the big map fetches
 *  the tiles not seen yet, so the whole area shows (not just around you). */
export function Minimap({
  map,
  tiles,
  x,
  y,
  big,
  label,
  actions,
  onToggleBig,
}: {
  map: GameMap
  tiles: MapTile[]
  x: number
  y: number
  big: boolean
  label?: ReactNode
  actions?: ReactNode
  onToggleBig: () => void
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
  const paint = (t: MapTile) => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || painted.current.has(t.key) || !t.gridW || !t.gridH) return
    painted.current.add(t.key)
    const img = ctx.createImageData(t.gridW, t.gridH)
    for (let i = 0; i < t.grid.length; i++) {
      const [r, g, b] = MINIMAP_COLORS[t.grid[i]] ?? [255, 0, 255]
      img.data.set([r, g, b, 255], i * 4)
    }
    ctx.putImageData(img, t.gx, t.gy)
  }
  useEffect(() => {
    for (const t of tiles) paint(t)
    // paint only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, tiles])
  // The big map: fetch every tile not painted yet, a few at a time.
  useEffect(() => {
    if (!big) return
    let alive = true
    const todo = map.index.filter(([c, r]) => !painted.current.has(tileKey(c, r)))
    const worker = async () => {
      for (let next = todo.shift(); next && alive; next = todo.shift()) {
        const t = await queryClient.fetchQuery(tileQuery(map, next[0], next[1])).catch(() => null)
        if (t && alive) paint(t)
      }
    }
    void Promise.all([worker(), worker(), worker(), worker()])
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [big, map])
  const gw = Math.round(map.width / map.cell)
  const gh = Math.round(map.height / map.cell)

  const guide = useGuide((s) => s.guide)
  const width = big ? map.width : 300
  const height = big ? map.height : 300
  const left = big ? 0 : x - width / 2
  const top = big ? 0 : y - height / 2
  const at = (px: number, py: number) => ({ left: ((px - left) / width) * 100 + '%', top: ((py - top) / height) * 100 + '%' })
  const points = [...(map.places ?? []).filter(p => !p.gone), ...(map.discoveries ?? [])]
    .filter(p => p.x >= left && p.x <= left + width && p.y >= top && p.y <= top + height && p.id !== guide?.id)
    .sort((a,b) => Math.hypot(a.x-x,a.y-y) - Math.hypot(b.x-x,b.y-y))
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
      label={guide ? <span title={guide.en}>📍 {Math.round(distance)} m · {guide.en}</span> : label ?? 'Map'}
      actions={big && actions}
      onToggleBig={onToggleBig}
      big={big}
      className="pointer-events-auto"
    >
      <canvas ref={canvas} width={gw} height={gh} className="absolute max-w-none" style={{...at(0,0), width: map.width/width*100+'%', height: map.height/height*100+'%'}} />
      {points.map(p => {
        const name = p.en || p.ja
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
            <span style={{ maxWidth }} className={`absolute w-max truncate rounded bg-ink/85 px-1 text-[10px] leading-4 text-white group-hover:block group-focus:block group-hover:max-w-none! group-focus:max-w-none! ${show ? '' : 'hidden'} ${right ? 'right-0' : 'left-0'} ${above ? 'bottom-2' : 'top-2'}`}>{name}</span>
          </span>
        )
      })}
      {guide && <span title={guide.en} className="absolute -translate-1/2 text-base drop-shadow-md" style={at(x+(guide.x-x)/scale,y+(guide.y-y)/scale)}>📍</span>}
      <div className="absolute grid size-4 -translate-1/2 place-items-center rounded-full bg-coral text-sumi ring-2 ring-white" style={at(x,y)}>
        <span ref={player} className="size-3 bg-sumi [clip-path:polygon(50%_0,98%_96%,50%_75%,2%_96%)]" />
      </div>
      {!big && <button type="button" aria-label="Expand map" className="absolute inset-0 cursor-zoom-in" onClick={onToggleBig} />}
    </MinimapFrame>
  )
}
