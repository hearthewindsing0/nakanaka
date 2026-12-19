// Shaders compile off the main thread, so new things don't freeze a frame.
//
// The first time three.js draws something with a new kind of material, it
// compiles that shader right then, inside the frame. On a desktop that's
// about 200 shaders for the street alone, and more as walk-ins, people and
// rides come into view; Safari especially stalls on each one.
//
// Where the browser can compile in the background
// (KHR_parallel_shader_compile), anything newly added to the scene is
// first moved to a layer no camera draws, its shaders are started with
// `compileAsync`, and it's put back once they're ready, usually a frame or
// two later. Things whose shaders already exist come back on the next
// frame. Without the extension nothing changes.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { QUALITY } from './quality'

/** A layer nothing renders: no camera or shadow camera enables it. */
const WAITING_LAYER = 30
/** Longest anything waits before it's drawn anyway. */
const MAX_WAIT_MS = 1500

/** Screen effects on (PostFx.tsx): the scene is drawn into a buffer. */
const POST_ON = QUALITY.post && (typeof location === 'undefined' || new URLSearchParams(location.search).get('fx') !== '0')
/** ?warmup=0 turns this off and ?warmup=1 forces it on (without the
 *  extension it then only adds the wait), for testing. */
const param = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('warmup')

type Drawable = THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite

export function useShaderWarmup() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const parallel = useMemo(() => (param ? param === '1' : gl.extensions.has('KHR_parallel_shader_compile')), [gl])
  const seen = useMemo(() => new WeakSet<THREE.Object3D>(), [])
  // With screen effects on, the scene is drawn into the composer's buffer,
  // not the screen, and shaders built for one don't fit the other (color
  // space, tone mapping). So compile against a stand-in buffer then.
  const stand = useMemo(() => (POST_ON ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null), [])
  useEffect(() => () => stand?.dispose(), [stand])

  // Everything already there when this starts counts as seen: the first
  // frame compiles it as before.
  useEffect(() => {
    scene.traverse((o) => void seen.add(o))
  }, [scene, seen])

  // What's waiting, with the layers it goes back to and when at the latest.
  const waiting = useMemo(() => new Map<THREE.Object3D, { mask: number; until: number; ready: boolean }>(), [])

  useFrame(() => {
    if (!parallel) return
    const now = performance.now()
    const fresh: Drawable[] = []
    scene.traverse((o) => {
      // On the waiting layer but not ours: a copy of something that was
      // waiting (people are cloned from one loaded model). Show it.
      if (o.layers.mask === 1 << WAITING_LAYER && !waiting.has(o)) o.layers.mask = 1
      if (seen.has(o)) return
      seen.add(o)
      const d = o as Drawable
      if ((d as THREE.Mesh).isMesh || (d as THREE.Points).isPoints || (d as THREE.Line).isLine || (d as THREE.Sprite).isSprite) fresh.push(d)
    })
    // Back as they were once ready (or waited long enough), unless
    // something else changed their layers since.
    for (const [o, w] of waiting) {
      if (!w.ready && now < w.until) continue
      if (o.layers.mask === 1 << WAITING_LAYER) o.layers.mask = w.mask
      waiting.delete(o)
    }
    // One compile per material (and kind of object), for everything new
    // that uses it. Materials already drawn with are ready: no wait.
    const pending = new Map<string, { ready: boolean }[]>()
    for (const o of fresh) {
      const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[]
      const cold = mats.filter((m) => m && !(gl.properties.get(m) as { currentProgram?: unknown }).currentProgram)
      if (!cold.length) continue
      const kind = `${(o as THREE.InstancedMesh).isInstancedMesh ? 'i' : ''}${(o as THREE.SkinnedMesh).isSkinnedMesh ? 's' : ''}${(o as THREE.Mesh).morphTargetInfluences ? 'm' : ''}`
      const key = cold.map((m) => m.uuid).join() + kind
      let group = pending.get(key)
      if (!group) {
        const members: { ready: boolean }[] = []
        group = members
        pending.set(key, members)
        const was = gl.getRenderTarget()
        if (stand) gl.setRenderTarget(stand)
        void gl
          .compileAsync(o, camera, scene)
          .catch(() => {})
          .then(() => members.forEach((w) => (w.ready = true)))
        if (stand) gl.setRenderTarget(was)
      }
      const w = { mask: o.layers.mask, until: now + MAX_WAIT_MS, ready: false }
      group.push(w)
      waiting.set(o, w)
      o.layers.set(WAITING_LAYER)
    }
  })
}
