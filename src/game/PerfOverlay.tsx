// ?perf=1: a small readout of what each frame costs, for checking real
// phones and laptops (the sandbox has no GPU, so frame rates only mean
// something on a real device).
//
// Frame rate and frame time (average and worst over the last 2 s), draw
// calls and triangles per frame, how many of those triangles were the
// shadow pass, the pixel ratio, compiled shaders, and memory where the
// browser tells us. The same numbers are on `window.nakanakaPerf`.
//
// It also times the start of the game: when the first frame came, every
// frame that took longer than 100 ms in the first minute, and how much of
// that time the browser spent compiling shaders and uploading textures and
// buffers (measured by wrapping those WebGL calls, which wait for the GPU
// driver). `window.nakanakaStartup` holds the details.
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { LOW_POWER } from './quality'

export const PERF_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('perf') === '1'

export type PerfStats = {
  fps: number
  ms: number
  worstMs: number
  draws: number
  triangles: number
  shadowTriangles: number
  dpr: number
  programs: number
  geometries: number
  textures: number
  heapMB: number | null
}

declare global {
  interface Window {
    nakanakaPerf?: PerfStats
  }
}

/** Time spent inside WebGL calls that wait on the driver, by kind. */
const gpuWait = { shaders: 0, textures: 0, buffers: 0, programs: 0 }
const STARTUP_MS = 60_000
const STALL_MS = 100

export type Stall = { at: number; ms: number; shaders: number; textures: number; buffers: number; programs: number }
export type StartupStats = {
  firstFrame: number | null
  smoothFrom: number | null
  stalledMs: number
  shaders: number
  textures: number
  buffers: number
  programs: number
  stalls: Stall[]
}

declare global {
  interface Window {
    nakanakaStartup?: StartupStats
  }
}

// Wrap before any WebGL context exists, so the very first shaders count.
// Shaders compile in the background in some browsers; the wait shows up in
// whichever call first needs the result (usually getProgramParameter).
if (PERF_ON && typeof window !== 'undefined') {
  const kinds: Record<string, keyof typeof gpuWait> = {
    compileShader: 'shaders',
    linkProgram: 'shaders',
    getProgramParameter: 'shaders',
    getShaderParameter: 'shaders',
    getProgramInfoLog: 'shaders',
    getShaderInfoLog: 'shaders',
    texImage2D: 'textures',
    texSubImage2D: 'textures',
    texImage3D: 'textures',
    texSubImage3D: 'textures',
    texStorage2D: 'textures',
    compressedTexImage2D: 'textures',
    generateMipmap: 'textures',
    bufferData: 'buffers',
    bufferSubData: 'buffers',
  }
  for (const Ctx of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!Ctx) continue
    const proto = Ctx.prototype as unknown as Record<string, (...a: unknown[]) => unknown>
    for (const [name, kind] of Object.entries(kinds)) {
      const orig = proto[name]
      if (typeof orig !== 'function') continue
      proto[name] = function (this: unknown, ...args: unknown[]) {
        const t = performance.now()
        try {
          return orig.apply(this, args)
        } finally {
          gpuWait[kind] += performance.now() - t
        }
      }
    }
    const link = proto.linkProgram
    proto.linkProgram = function (this: unknown, ...args: unknown[]) {
      gpuWait.programs++
      return link.apply(this, args)
    }
  }
}

const fmt = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n))

export function PerfOverlay() {
  const gl = useThree((s) => s.gl)
  const box = useMemo(() => {
    const d = document.createElement('div')
    Object.assign(d.style, {
      position: 'fixed',
      left: 'max(8px, env(safe-area-inset-left))',
      bottom: 'max(8px, env(safe-area-inset-bottom))',
      zIndex: '9999',
      pointerEvents: 'none',
      font: '12px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace',
      color: '#e8ffe8',
      background: 'rgba(8, 12, 20, 0.72)',
      padding: '6px 8px',
      borderRadius: '6px',
      whiteSpace: 'pre',
    })
    return d
  }, [])

  // Count every render of the frame together (shadow pass, the scene,
  // screen effects), then read and reset once a frame. The shadow pass is
  // timed by wrapping the shadow map's own render.
  const acc = useMemo(() => ({ shadowTris: 0, frames: [] as number[], last: 0, lastShown: 0, calls: 0, tris: 0, shadow: 0 }), [])
  const start = useMemo<StartupStats & { mark: typeof gpuWait; smoothSince: number }>(
    () => ({ firstFrame: null, smoothFrom: null, stalledMs: 0, shaders: 0, textures: 0, buffers: 0, programs: 0, stalls: [], mark: { ...gpuWait }, smoothSince: 0 }),
    [],
  )
  useEffect(() => {
    document.body.appendChild(box)
    gl.info.autoReset = false
    const sm = gl.shadowMap as typeof gl.shadowMap & { render: (...a: unknown[]) => void }
    const orig = sm.render
    sm.render = function (...args: unknown[]) {
      const before = gl.info.render.triangles
      orig.apply(this, args)
      acc.shadowTris += gl.info.render.triangles - before
    }
    return () => {
      box.remove()
      gl.info.autoReset = true
      sm.render = orig
    }
  }, [gl, box, acc])

  // Runs first each frame: whatever info holds now is the previous frame.
  useFrame(() => {
    const now = performance.now()
    if (acc.last) acc.frames.push(now - acc.last)
    // Startup: the first frame, each long frame and what it waited on, and
    // when frames last stayed under 100 ms for 3 s in a row.
    if (start.firstFrame == null) {
      start.firstFrame = now
      start.smoothSince = now
    } else if (now < STARTUP_MS) {
      const dt = now - acc.last
      if (dt > STALL_MS) {
        const d = (k: keyof typeof gpuWait) => Math.round(gpuWait[k] - start.mark[k])
        start.stalls.push({ at: Math.round(acc.last), ms: Math.round(dt), shaders: d('shaders'), textures: d('textures'), buffers: d('buffers'), programs: d('programs') })
        start.stalledMs += dt
        start.smoothSince = now
        start.smoothFrom = null
      } else if (start.smoothFrom == null && now - start.smoothSince > 3000) start.smoothFrom = start.smoothSince
    }
    start.mark = { ...gpuWait }
    start.shaders = gpuWait.shaders
    start.textures = gpuWait.textures
    start.buffers = gpuWait.buffers
    start.programs = gpuWait.programs
    acc.last = now
    const r = gl.info.render
    if (r.calls) {
      acc.calls = r.calls
      acc.tris = r.triangles
      acc.shadow = acc.shadowTris
    }
    gl.info.reset()
    acc.shadowTris = 0
    if (now - acc.lastShown < 500) return
    acc.lastShown = now
    const recent = acc.frames.slice(-240)
    acc.frames = recent
    const span = recent.slice(-Math.max(1, Math.round(2000 / (recent.at(-1) || 16))))
    const ms = span.reduce((s, x) => s + x, 0) / Math.max(1, span.length)
    const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    const stats: PerfStats = {
      fps: Math.round(1000 / Math.max(ms, 0.001)),
      ms: Math.round(ms * 10) / 10,
      worstMs: Math.round(Math.max(0, ...span) * 10) / 10,
      draws: acc.calls,
      triangles: acc.tris,
      shadowTriangles: acc.shadow,
      dpr: Math.round(gl.getPixelRatio() * 100) / 100,
      programs: gl.info.programs?.length ?? 0,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      heapMB: mem ? Math.round(mem.usedJSHeapSize / 1e6) : null,
    }
    window.nakanakaPerf = stats
    const { mark: _m, smoothSince: _s, ...startup } = start
    window.nakanakaStartup = startup
    const sec = (ms: number | null) => (ms == null ? '…' : (ms / 1000).toFixed(1) + ' s')
    const worst = [...start.stalls].sort((a, b) => b.ms - a.ms).slice(0, 3)
    box.textContent =
      `start: 1st frame ${sec(start.firstFrame)}  smooth ${sec(start.smoothFrom)}\n` +
      `stalls ${sec(start.stalledMs)}  shd ${sec(start.shaders)}/${start.programs}  tex ${sec(start.textures)}\n` +
      worst.map((w) => `  at ${sec(w.at)} ${w.ms} ms: shd ${w.shaders}/${w.programs} tex ${w.textures}\n`).join('') +
      `${stats.fps} fps  ${stats.ms} ms  worst ${stats.worstMs} ms\n` +
      `draws ${stats.draws}  tris ${fmt(stats.triangles)}  shadow ${fmt(stats.shadowTriangles)}\n` +
      `dpr ${stats.dpr}  ${LOW_POWER ? 'low' : 'high'} quality  shaders ${stats.programs}\n` +
      `geo ${stats.geometries}  tex ${stats.textures}` +
      (stats.heapMB != null ? `  heap ${stats.heapMB} MB` : '')
  }, -1000)
  return null
}
