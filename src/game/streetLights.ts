import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { isOpen } from './hours'
import type { MapTile } from './map'

// One shared light field across tile boundaries, sampled on the actual
// pavement. No per-lamp draw calls, even on the busiest shopping streets.
const SIZE = 512
const METRES = 256

function makeStreetLights() {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4)
  const texture = new THREE.DataTexture(new Uint8Array(data.buffer), SIZE, SIZE)
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  const origin = new THREE.Vector2()
  const tiles = new Set<MapTile>()
  const shopFronts = new Set<[number, number][]>()
  const festivals = new Set<number[]>()
  let dirty = true
  function registerShopFront(bays: [number, number][]) {
    shopFronts.add(bays)
    dirty = true
    return () => {
      shopFronts.delete(bays)
      dirty = true
    }
  }

  function registerLanterns(rail: number[]) {
    festivals.add(rail)
    dirty = true
    return () => {
      festivals.delete(rail)
      dirty = true
    }
  }

  function register(tile: MapTile) {
    tiles.add(tile)
    dirty = true
    return () => {
      tiles.delete(tile)
      dirty = true
    }
  }

  // RGB stores linear reflected light. Alpha stores contact shade.
  function spot(x: number, z: number, radius: number, r: number, g: number, b: number, shade = 0) {
    const cx = (x - origin.x) * SIZE / METRES - 0.5
    const cy = (z - origin.y) * SIZE / METRES - 0.5
    const d = radius * SIZE / METRES
    if (cx < -d || cx > SIZE + d || cy < -d || cy > SIZE + d) return
    for (let j = Math.max(0, Math.ceil(cy - d)); j <= Math.min(SIZE - 1, cy + d); j++) {
      for (let i = Math.max(0, Math.ceil(cx - d)); i <= Math.min(SIZE - 1, cx + d); i++) {
        const t = 1 - ((i - cx) ** 2 + (j - cy) ** 2) / (d * d)
        if (t <= 0) continue
        const k = 4 * (j * SIZE + i)
        const f = t * t * t
        data[k] += f * r
        data[k + 1] += f * g
        data[k + 2] += f * b
        data[k + 3] += f * shade
      }
    }
  }

  let lastTime = -1
  function update(x: number, y: number, day: number, minute: number, night: number) {
    uniforms.uStreetNight.value = night
    // Whole-texel steps keep the lights still when the field moves.
    const ox = Math.round(x / 32) * 32 - METRES / 2
    const oy = Math.round(y / 32) * 32 - METRES / 2
    if (!dirty && lastTime === day * 1440 + minute && origin.x === ox && origin.y === oy) return
    dirty = false
    lastTime = day * 1440 + minute
    origin.set(ox, oy)
    uniforms.uStreetRect.value.set(ox, oy, 1 / METRES)
    data.fill(0)
    for (const bays of shopFronts)
      for (const [x, y] of bays) spot(x, y, 5.6, 86, 15, 32)
    for (const tile of tiles) {
      if (tile.x1 < ox - 10 || tile.x0 > ox + METRES + 10 || tile.y1 < oy - 10 || tile.y0 > oy + METRES + 10) continue
      for (const p of tile.props) {
        if (p.k !== 'streetlight' && p.k !== 'pole') continue
        const out = p.k === 'pole' ? 0.95 : 1.5
        const lx = p.x + Math.cos(p.r) * out
        const ly = p.y + Math.sin(p.r) * out
        spot(lx, ly, 6.8, 65, 29, 15)
        spot(lx, ly, 3.7, 88, 62, 36)
        spot(p.x, p.y, 0.95, 0, 0, 0, 145)
      }
      for (const s of tile.signs) {
        if (s.oh && !isOpen(s.oh, day, minute)) continue
        const lx = s.x + Math.cos(s.r) * 0.9
        const ly = s.y + Math.sin(s.r) * 0.9
        if (s.t === 'ALMOND') continue
        if (s.k === 'konbini' || s.k === 'station') spot(lx, ly, 5, 48, 99, 125)
        else if (s.k === 'bar') spot(lx, ly, 4.5, 127, 19, 19)
        else spot(lx, ly, 4.3, 90, 48, 20)
      }
      for (let i = 0; i < tile.trees.length; i += 3)
        spot(tile.trees[i], tile.trees[i + 1], 1.6 * tile.trees[i + 2], 0, 0, 0, 155)
    }
    for (const rail of festivals) {
      for (let i = 0; i < rail.length; i += 12) spot(rail[i], rail[i + 2], 3.6, 119, 16, 26)
    }
    texture.needsUpdate = true
  }
  const uniforms = {
    uStreetMap: { value: texture },
    uStreetRect: { value: new THREE.Vector3() },
    uStreetNight: { value: 0 },
  }
  return { register, registerLanterns, registerShopFront, update, uniforms, texture }
}

export function useStreetLights(focus: React.RefObject<{ x: number; y: number }>, day: number, minute: number, night: number) {
  const field = useMemo(() => makeStreetLights(), [])
  useEffect(() => () => field.texture.dispose(), [field])
  useFrame(() => field.update(focus.current.x, focus.current.y, day, minute, night))
  return field
}

export type StreetLights = ReturnType<typeof useStreetLights>

export const STREET_GLSL = /* glsl */ `
  uniform sampler2D uStreetMap;
  uniform vec3 uStreetRect;
  uniform float uStreetNight;
  vec4 streetLight(vec2 p) {
    vec2 uv = (p - uStreetRect.xy) * uStreetRect.z;
    vec2 edge = abs(uv - 0.5);
    vec4 field = texture2D(uStreetMap, uv);
    field.rgb *= uStreetNight;
    return field * (1.0 - smoothstep(0.35, 0.5, max(edge.x, edge.y)));
  }
`
