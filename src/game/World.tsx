import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStreetLights, type StreetLights } from './streetLights'
import { useShaderWarmup } from './shaderWarmup'
import { Props } from './Props'
import { Signs } from './Signs'
import { patternedMaterial, type Pattern } from './patterns'
import {
  buildingsGeometry,
  dashesGeometry,
  drape,
  polygonsGeometry,
  ribbonsGeometry,
  surfacesGeometry,
  viaductsGeometry,
  type HeightFn,
} from './geometry'
import { Crowd } from './Crowd'
import { SHADOW_LAYER, updateNear, updateShadowBox } from './lod'
import { useShadowTwins } from './shadowTwins'
import { QUALITY } from './quality'
import { Signals } from './Signals.tsx'
import { Cars } from './Cars'
import type { StreetTime } from './crowd-mix'
import { crossingsOnRoad } from './crossings'
import { cutAtZebras, laneLines } from './traffic'
import { groundAt, tileGroundAt, type GameMap, type MapTile } from './map'
import { COLORS, T } from './tiles'
import type { SkyState } from './sky'
import { Weather as WeatherFx } from './Weather'
import { LANDMARK_SIGNS } from './Almond'
import { Facades } from './Facades.tsx'
import { Streetscape } from './Streetscape'
import { Trees } from './Trees'
import { groundHole, riverEdgeTest, Water, waterBodies } from './Water'
import { Landmarks } from './Landmarks'
import { SetPalette } from './SetPalette'
import { SEE_THROUGH_UNIFORMS, seeThroughGlsl, seeThroughUniforms, type SeeThroughUniforms } from './seeThrough'
import { placeProps } from './propSpots'
import type { InteriorPlace } from './interior'

/** Shared state the world reads every frame: where the player is. */
export interface Focus {
  x: number
  y: number
  /** Height you're standing at; underground, set by the stations. */
  z?: number
  /** True once you've gone down into a station. */
  under?: boolean
}

// Ground layers are stacked a few centimeters apart so they never z-fight.
// Footpaths often extend to the road centreline. Let the draped asphalt
// cover the ends and joins, including where a plaza overlaps a junction.
const Y = { area: 0.02, path: 0.03, sidewalk: 0.04, road: 0.06, line: 0.07, crossing: 0.09 }

// Park boundaries often contain a second polygon for a wooded patch
// or sports field. Leave room below paths for each overlapping surface.
const AREA_HEIGHT: Record<number, number> = {
  [T.GRASS]: 0.008,
  [T.WOODS]: 0.014,
  [T.PITCH]: 0.018,
  [T.PARKING]: 0.022,
  [T.SHRINE]: 0.026,
  [T.FOOTWAY]: Y.path,
}

const AREA_PATTERN: Record<number, Pattern | undefined> = {
  [T.GRASS]: 'grass',
  [T.WOODS]: 'grass',
  [T.PITCH]: 'grass',
  [T.PARKING]: 'asphalt',
  [T.SHRINE]: 'gravel',
  [T.FOOTWAY]: 'pavers',
}

const AREA_COLOR: Record<number, string> = {
  [T.GRASS]: COLORS.grass,
  [T.WOODS]: COLORS.woods,
  [T.PITCH]: COLORS.pitch,
  [T.WATER]: COLORS.water,
  [T.PARKING]: COLORS.parking,
  [T.SHRINE]: COLORS.shrine,
  [T.FOOTWAY]: COLORS.footway,
}

/** Everything a tile draws is clipped to its own square. */
function useClipPlanes(tile: MapTile) {
  return useMemo(
    () => [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), -tile.x0),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), tile.x1),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -tile.y0),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), tile.y1),
    ],
    [tile],
  )
}

const heightFn = (tile: MapTile): HeightFn => (x, z) => tileGroundAt(tile, x, z)
const cellOf = (tile: MapTile) => tile.ground?.cell ?? 4

/** The base ground: the terrain grid itself, each cell cut into two
 *  triangles the same way groundAt() reads it. */
function groundGeometry(tile: MapTile) {
  const g = tile.ground
  if (!g) {
    const rect = [tile.x0, tile.y0, tile.x1, tile.y0, tile.x1, tile.y1, tile.x0, tile.y1]
    return polygonsGeometry([{ p: rect }], 0)
  }
  const pos = new Float32Array(g.width * g.height * 3)
  for (let y = 0; y < g.height; y++)
    for (let x = 0; x < g.width; x++) {
      const i = (y * g.width + x) * 3
      pos[i] = (g.ox + x) * g.cell
      pos[i + 1] = g.h[y * g.width + x]
      pos[i + 2] = (g.oy + y) * g.cell
    }
  const index: number[] = []
  for (let y = 0; y + 1 < g.height; y++)
    for (let x = 0; x + 1 < g.width; x++) {
      const a = y * g.width + x
      const b = a + 1
      const c = a + g.width
      const d = c + 1
      // Wound to face +Y; the diagonal runs from b to c.
      index.push(a, c, b, b, c, d)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

function useDisposable<T extends { dispose(): void }>(make: () => T, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(make, deps)
  useEffect(() => () => value.dispose(), [value])
  return value
}

function Ground({ tile, clip, sky, lights }: { lights: StreetLights; tile: MapTile; clip: THREE.Plane[]; sky: SkyState }) {
  const { rain } = sky
  const wet = useMemo(() => new THREE.Uniform(Math.min(1, rain)), [rain])
  const hole = useMemo(() => groundHole(tile), [tile])
  useEffect(() => () => hole?.tex.dispose(), [hole])
  const areaLayers = useMemo(() => {
    const byType = new Map<number, MapTile['areas']>()
    // Water is drawn sunk below the street, by Water.tsx.
    for (const a of tile.areas) if (a.t !== T.WATER) byType.set(a.t, [...(byType.get(a.t) ?? []), a])
    // Footway plazas sit with the paths, above the other areas.
    return [...byType.entries()].map(([t, list]) => ({
      t,
      geo: drape(polygonsGeometry(list, AREA_HEIGHT[t] ?? Y.area), heightFn(tile), cellOf(tile), tile),
    }))
  }, [tile])
  useEffect(() => () => areaLayers.forEach((l) => l.geo.dispose()), [areaLayers])

  const geos = useMemo(() => {
    const roads = tile.roads
    const sidewalks = roads.filter((r) => r.s > 0).map((r) => ({ p: r.p, w: r.w + r.s * 2 }))
    const footways = tile.paths.filter((p) => p.t !== 'crossing')
    const crossings = crossingsOnRoad(tile)
    // Lane lines where the cars drive (see traffic.ts), stopping at the
    // crosswalks.
    const centerLines = cutAtZebras(laneLines(roads), crossings)
    const h = heightFn(tile)
    const c = cellOf(tile)
    return {
      base: groundGeometry(tile),
      sidewalk: drape(ribbonsGeometry(sidewalks, Y.sidewalk), h, c, tile),
      road: drape(ribbonsGeometry(roads, Y.road), h, c, tile),
      line: drape(dashesGeometry(centerLines, Y.line), h, c, tile),
      footway: drape(ribbonsGeometry(footways, Y.path), h, c, tile),
      crossing: drape(ribbonsGeometry(crossings, Y.crossing, false), h, c, tile),
    }
  }, [tile])
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos])

  const mats = useMemo(() => {
    const areas = Object.fromEntries(
      Object.entries(AREA_COLOR).map(([t, color]) => {
        const pattern = AREA_PATTERN[Number(t)]
        const m = pattern
          ? patternedMaterial(color, pattern, clip, hole, wet, lights)
          : new THREE.MeshLambertMaterial({ color, clippingPlanes: clip })
        return [t, m]
      }),
    )
    return {
      areas,
      ground: patternedMaterial(COLORS.ground, 'slabs', clip, hole, wet, lights),
      sidewalk: patternedMaterial(COLORS.sidewalk, 'bricks', clip, null, wet, lights),
      road: patternedMaterial(COLORS.road, 'asphalt', clip, null, wet, lights),
      footway: patternedMaterial(COLORS.footway, 'pavers', clip, null, wet, lights),
    }
  }, [clip, hole, wet, lights])
  useEffect(
    () => () => {
      Object.values(mats.areas).forEach((m) => m.dispose())
      mats.ground.dispose()
      mats.sidewalk.dispose()
      mats.road.dispose()
      mats.footway.dispose()
    },
    [mats],
  )

  // Painted markings receive shadows and the same lamp light as the
  // asphalt. The bars run across the walk, 45 cm of paint every 90 cm.
  const crossingMat = useDisposable(() => {
    const m = patternedMaterial(COLORS.crossing, 'asphalt', clip, null, wet, lights)
    const compile = m.onBeforeCompile
    m.onBeforeCompile = (shader, renderer) => {
      compile.call(m, shader, renderer)
      shader.vertexShader = 'varying vec2 vPaint;\n' + shader.vertexShader.replace(
        '#include <uv_vertex>', '#include <uv_vertex>\nvPaint = uv;',
      )
      shader.fragmentShader = 'varying vec2 vPaint;\n' + shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (fract(vPaint.x / 0.9) > 0.5 || vPaint.y < 0.04 || vPaint.y > 0.96) discard;`,
      )
    }
    m.customProgramCacheKey = () => 'street-crossing'
    return m
  }, [clip, wet, lights])
  const lineMat = useDisposable(
    () => patternedMaterial(COLORS.laneLine, 'asphalt', clip, null, wet, lights),
    [clip, wet, lights],
  )

  return (
    <group>
      <mesh geometry={geos.base} material={mats.ground} receiveShadow />
      {areaLayers.map((l) => (
        <mesh key={l.t} geometry={l.geo} material={mats.areas[l.t]} receiveShadow />
      ))}
      <mesh geometry={geos.sidewalk} material={mats.sidewalk} receiveShadow />
      <mesh geometry={geos.road} material={mats.road} receiveShadow />
      <mesh geometry={geos.line} material={lineMat} receiveShadow />
      <mesh geometry={geos.footway} material={mats.footway} receiveShadow />
      <mesh geometry={geos.crossing} material={crossingMat} receiveShadow />
    </group>
  )
}

/** The buildings' look: windows, shop fronts, roof panels, and the
 *  see-through hole around the player (see seeThrough.ts). */
function buildingMaterial(uniforms: SeeThroughUniforms & { uNight: { value: number } }, opts: Parameters<typeof seeThroughGlsl>[0] = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aWall; attribute float aU; attribute float aTop; attribute float aBase; attribute vec2 aSeg; attribute float aStyle;
        varying float vWall; varying float vU; varying float vTop; varying float vBase; varying vec3 vWorld; varying vec2 vSeg; varying float vStyle;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWall = aWall; vU = aU; vTop = aTop; vBase = aBase; vSeg = aSeg; vStyle = aStyle;
        vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${SEE_THROUGH_UNIFORMS} uniform float uNight;
        varying float vWall; varying float vU; varying float vTop; varying float vBase; varying vec3 vWorld; varying vec2 vSeg; varying float vStyle;
        float roundBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        ${seeThroughGlsl(opts)}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float winGlow = 0.0;
        vec3 lamp = vec3(1.0, 0.57, 0.26);
        if (vWall > 1.5) {
          // Cornice trim: plain, with a light edge at the corners.
          float d = min(vU - vSeg.x, vSeg.y - vU);
          float lip = vTop + vBase - vWorld.y;
          diffuseColor.rgb *= 0.58 + 0.64 * smoothstep(0.0, 0.08, 0.36 - lip);
          diffuseColor.rgb += vec3(0.18, 0.21, 0.24) * (1.0 - smoothstep(0.03, 0.08, min(d, lip)));
        } else if (vWall > 0.5) {
          float y = vWorld.y - vBase;
          // Window style by building kind (buildingKind.ts): 0 rounded
          // windows, 1 office ribbon windows, 2 apartment balcony doors,
          // 3 glass curtain wall, 4 tiled tenant building, small windows.
          float st = floor(vStyle + 0.5);
          float corner = min(vU - vSeg.x, vSeg.y - vU);
          // Ground floor: recessed shop bays and a dark plinth.
          vec2 sp = vec2((fract(vU / 4.0) - 0.535) * 4.0, y - 1.55);
          float reveal = roundBox(sp, vec2(1.54, 1.1), 0.09);
          float shop = 1.0 - smoothstep(-0.025, 0.025, reveal);
          float casing = 1.0 - smoothstep(0.09, 0.14, reveal);
          float baseTrim = 1.0 - smoothstep(0.58, 0.65, y);
          float lintel = 1.0 - smoothstep(0.08, 0.14, abs(y - 2.83));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.033, 0.046, 0.066),
                                 max(max(casing, baseTrim), lintel) * 0.85);
          float fy = fract((y - 3.0) / 3.2);
          float rowOk = step(3.0, y) * step(y, vTop - 0.6);
          float row = 0.0;
          float frame = 0.0;
          float cellX = floor(vU / 2.4);
          float wu = 0.5;
          vec3 glass = vec3(0.12, 0.22, 0.31);
          if (st < 0.5) {
            // Rows of rounded windows every 3.2 m.
            vec2 wp = vec2((fract(vU / 2.4) - 0.5) * 2.4, (fy - 0.54) * 3.2);
            float wd = roundBox(wp, vec2(0.72, 0.79), 0.115);
            row = rowOk * (1.0 - smoothstep(-0.02, 0.02, wd));
            frame = rowOk * (1.0 - smoothstep(0.06, 0.11, abs(wd - 0.04)));
            wu = fract(vU / 2.4);
          } else if (st < 1.5) {
            // Office: a glass band round each floor, mullions every 1.6 m,
            // a pale spandrel between.
            float band = smoothstep(0.26, 0.29, fy) * (1.0 - smoothstep(0.85, 0.88, fy)) * step(0.45, corner);
            float d = abs(fract(vU / 1.6) - 0.5) * 1.6;
            float mull = smoothstep(0.7, 0.74, d);
            row = rowOk * band * (1.0 - mull);
            frame = rowOk * band * mull * 2.0;
            cellX = floor(vU / 1.6);
            wu = fract(vU / 1.6);
            glass = vec3(0.086, 0.19, 0.26);
            diffuseColor.rgb *= 1.0 + rowOk * (1.0 - band) * 0.05;
          } else if (st < 2.5) {
            // Apartments: wide balcony doors every 3.6 m (the balconies
            // themselves are in facades.ts).
            vec2 wp = vec2((fract(vU / 3.6) - 0.5) * 3.6, (fy - 0.45) * 3.2);
            float wd = roundBox(wp, vec2(0.99, 1.08), 0.06);
            row = rowOk * (1.0 - smoothstep(-0.02, 0.02, wd)) * step(0.6, corner);
            frame = rowOk * (1.0 - smoothstep(0.05, 0.1, abs(wd - 0.03)));
            cellX = floor(vU / 3.6);
            wu = fract(vU / 3.6);
          } else if (st < 3.5) {
            // Glass tower: the whole wall is glass, floor lines and thin
            // mullions; a tall glass lobby at the bottom.
            float up = step(3.0, y) * step(y, vTop - 0.15);
            float d = abs(fract(vU / 1.6) - 0.5) * 1.6;
            float mull = smoothstep(0.73, 0.77, d);
            float slab = 1.0 - smoothstep(0.05, 0.09, fy);
            row = up * (1.0 - max(mull, slab)) * step(0.3, corner);
            frame = up * max(mull * 0.8, slab * 1.6);
            cellX = floor(vU / 1.6);
            wu = fract(vU / 1.6);
            glass = mix(vec3(0.063, 0.16, 0.23), vec3(0.3, 0.52, 0.64), smoothstep(0.1, 1.0, fy) * 0.6);
            // Lobby: glass between pillars every 6 m.
            float pillar = step(abs(fract(vU / 6.0) - 0.5) * 6.0, 2.7);
            shop = step(0.25, y) * step(y, 2.75) * pillar * step(0.5, corner);
          } else {
            // Tenant building: small square windows every 2 m on a wall of
            // little tiles.
            vec2 wp = vec2((fract(vU / 2.0) - 0.5) * 2.0, (fy - 0.52) * 3.2);
            float wd = roundBox(wp, vec2(0.57, 0.64), 0.065);
            row = rowOk * (1.0 - smoothstep(-0.02, 0.02, wd));
            frame = rowOk * (1.0 - smoothstep(0.05, 0.1, abs(wd - 0.03)));
            cellX = floor(vU / 2.0);
            wu = fract(vU / 2.0);
            float ty = fract(y / 0.3);
            float tx = fract((vU + step(0.5, fract(y / 0.6)) * 0.3) / 0.6);
            float joint = max(1.0 - smoothstep(0.0, 0.08, ty), 1.0 - smoothstep(0.0, 0.04, tx));
            diffuseColor.rgb *= 1.0 - joint * 0.06 * step(3.0, y);
          }
          float win = max(shop, row);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.04, 0.06), min(1.0, frame) * 0.8);
          // Floor joints and a highlight along the sill.
          diffuseColor.rgb *= 1.0 - rowOk * 0.22 * (1.0 - smoothstep(0.0, 0.032, fy));
          diffuseColor.rgb += vec3(0.1, 0.095, 0.08) * frame * step(fy, 0.33);
          vec2 room = shop > 0.5 ? vec2(floor(vU / 4.0), -1.0) : vec2(cellX, floor((y - 3.0) / 3.2));
          float cellId = fract(sin(dot(room + floor(vTop * 7.0) + floor(vBase), vec2(12.9898, 78.233))) * 43758.5453);
          // Curtains drawn across some home and shop windows.
          // A shaded recess, a pale sill, and a broad reflection sweeping
          // across adjacent panes. Tint each room independently.
          float paneY = shop > 0.5 ? clamp((y - 0.5) / 2.1, 0.0, 1.0) : fy;
          float sweep = fract(vU * 0.081 - vWorld.y * 0.047 + vBase * 0.13);
          float gleam = 1.0 - smoothstep(0.035, 0.115, abs(sweep - 0.47));
          // Broken reflections of the skyline stretch across adjacent bays.
          float silhouette = fract(sin(floor(vU * 0.24 + vBase) * 31.23) * 1571.37);
          float reflectedSky = smoothstep(0.26, 0.3, paneY - 0.42 * silhouette);
          vec3 wc = glass * (0.38 + 0.67 * reflectedSky + 0.32 * cellId);
          wc += vec3(0.08, 0.13, 0.16) * gleam;
          wc *= 1.0 - 0.24 * smoothstep(0.72, 0.92, paneY);
          wc += vec3(0.024, 0.03, 0.035) * (1.0 - smoothstep(0.26, 0.31, paneY));
          if (st != 1.0 && st != 3.0 && shop < 0.5) {
            float side = step(cellId, 0.4) * step(wu, 0.42) + step(0.82, cellId) * step(0.6, wu);
            wc = mix(wc, mix(vec3(0.96, 0.9, 0.8), vec3(0.93, 0.82, 0.84), step(0.25, fract(cellId * 7.0))), side * 0.38);
          }
          // Recessed shop displays. Dark divisions and stock silhouettes
          // cut both the reflected daylight and the light from inside.
          float shade = 1.0;
          if (shop > 0.0) {
            float mullion = 1.0 - smoothstep(0.022, 0.065, abs(abs(sp.x) - 0.52));
            float transom = 1.0 - smoothstep(0.018, 0.055, abs(sp.y - 0.59));
            float counter = 1.0 - smoothstep(0.16, 0.23, paneY);
            float goods = step(0.42, cellId) * step(0.55, abs(sp.x)) *
              step(paneY, 0.26 + 0.12 * fract(floor(vU * 5.0) * 0.731)) * step(0.15, fract(vU * 5.0));
            shade -= max(max(mullion, transom) * 0.91, max(counter * 0.66, goods * 0.54));
            wc = mix(wc, vec3(0.69, 0.42, 0.21), 0.48 * step(0.42, cellId));
            // Lamps suspended behind the glass, either side of the entrance.
            vec2 bulb = vec2(abs(sp.x) - 0.96, sp.y - 0.23);
            float cord = step(0.23, sp.y) * (1.0 - smoothstep(0.01, 0.025, abs(bulb.x)));
            shade *= 1.0 - 0.68 * cord;
            shade += 1.8 * (1.0 - smoothstep(0.1, 0.15, length(bulb * vec2(0.85, 1.5))));
            shade += 0.52 * exp(-7.0 * dot(bulb, bulb));
          } else {
            float blind = smoothstep(0.0, 0.04, paneY - (0.52 + 0.46 * fract(cellId * 3.7)));
            shade *= 1.0 - blind * 0.53;
            float stile = 1.0 - smoothstep(0.009, 0.024, abs(wu - 0.5));
            if (st != 1.0 && st != 3.0) shade *= 1.0 - 0.9 * stile;
          }
          wc *= 0.18 + 0.82 * shade;
          diffuseColor.rgb = mix(diffuseColor.rgb, wc, win * 0.97);
          // At night most shop fronts and some windows light up: offices a
          // cool white, homes warm.
          bool office = shop < 0.5 && (st == 1.0 || st == 3.0);
          float lit = step(shop > 0.5 ? 0.17 : (office ? 0.64 : 0.56), cellId);
          float warmth = fract(cellId * 13.0);
          lamp = office ? mix(vec3(0.37, 0.7, 1.0), vec3(0.87, 0.94, 1.0), warmth)
                        : mix(vec3(1.0, 0.22, 0.105), vec3(1.0, 0.75, 0.41), warmth);
          float lampLevel = mix(0.22, 0.89, fract(cellId * 5.7)) + shop * 0.14;
          winGlow = win * lit * shade * (uNight + shop * 0.09) * lampLevel * (0.55 + 0.64 * paneY);
          // Bevel: walls catch a little light near their corners and top,
          // so the blocks look rounded off.
          if (vSeg.y > vSeg.x) {
            float d = min(vU - vSeg.x, vSeg.y - vU);
            diffuseColor.rgb *= 1.0 + 0.09 * (1.0 - smoothstep(0.0, 0.5, d));
          }
          // Soft shade at the foot of the wall, as if from the ground.
          diffuseColor.rgb *= mix(0.69, 1.0, smoothstep(0.0, 1.65, y));
          diffuseColor.rgb *= mix(0.85, 1.0, smoothstep(0.0, 0.45, vTop - y));
        } else if (vWorld.y - vBase < vTop + 0.05) {
          // Roofs: Tokyo's flat roofs seen from above are mostly grey
          // concrete, green or grey waterproofing and pale tiles, not the
          // walls' color. One per building (its height picks it).
          float rh = fract(sin(vTop * 91.7 + vBase * 13.1) * 43758.5453);
          vec3 roof = rh < 0.38 ? vec3(0.74, 0.74, 0.72) : rh < 0.58 ? vec3(0.6, 0.7, 0.62) : rh < 0.78 ? vec3(0.62, 0.63, 0.66) : vec3(0.86, 0.85, 0.81);
          diffuseColor.rgb = mix(diffuseColor.rgb, roof, 0.16);
          // Big soft panels.
          vec2 q = vWorld.xz / 3.0;
          vec2 g = abs(fract(q) - 0.5);
          float n = fract(sin(dot(floor(q), vec2(127.1, 311.7))) * 43758.5453);
          diffuseColor.rgb *= 1.0 + (n - 0.5) * 0.11 - step(0.48, max(g.x, g.y)) * 0.12;
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += lamp * winGlow;`,
      )
  }
  // Different see-through options need their own shader program.
  m.customProgramCacheKey = () => `building-${JSON.stringify(opts)}`
  return m
}

function Buildings({
  map,
  tile,
  clip,
  focus,
  night,
}: {
  map: GameMap
  tile: MapTile
  clip: THREE.Plane[]
  focus: React.RefObject<Focus>
  night: number
}) {
  const geo = useDisposable(() => buildingsGeometry(tile.buildings, heightFn(tile)), [tile])
  // Bridges and the Shuto Expressway viaducts: weathered concrete.
  const bridgeGeo = useDisposable(() => surfacesGeometry(tile.bridges, '#828999'), [tile])
  const viaductGeo = useDisposable(
    () => viaductsGeometry(tile.viaducts, heightFn(tile), { deck: '#737e88', side: '#b5bab8', road: COLORS.road }),
    [tile],
  )
  const camera = useThree((s) => s.camera)
  const uniforms = useMemo(
    () => ({ ...seeThroughUniforms(), uNight: { value: 0 } }),
    [],
  )

  const material = useDisposable(() => buildingMaterial(uniforms), [uniforms])
  // The Shuto decks also open up overhead, so the pavement under them shows.
  // The overhead view looks across a lot of deck, so all of
  // it in front of the player opens up.
  const viaductMaterial = useDisposable(() => buildingMaterial(uniforms, { overhead: 60 }), [uniforms])
  useLayoutEffect(() => {
    material.clippingPlanes = clip
    viaductMaterial.clippingPlanes = clip
  }, [material, viaductMaterial, clip])

  useFrame(() => {
    const { x, y } = focus.current
    uniforms.uPlayer.value.set(x, groundAt(map, x, y) + 1.0, y)
    uniforms.uCam.value.copy(camera.position)
    uniforms.uNight.value = night
  })

  return (
    <>
      <mesh geometry={geo} material={material} castShadow receiveShadow />
      <mesh geometry={bridgeGeo} material={material} castShadow receiveShadow />
      <mesh geometry={viaductGeo} material={viaductMaterial} castShadow receiveShadow />
    </>
  )
}

/** Match the fog at the horizon, including in the low chase and taxi views. */
function SkyDome({ sky }: { sky: SkyState }) {
  const dome = useRef<THREE.Mesh>(null)
  useFrame(({ camera }) => dome.current?.position.copy(camera.position))
  const uniforms = useMemo(() => ({
    horizon: { value: sky.background }, zenith: { value: sky.zenith },
    sun: { value: sky.lightDir }, glow: { value: sky.glow },
  }), [sky])
  return (
    <mesh ref={dome} renderOrder={-100} frustumCulled={false}>
      <sphereGeometry args={[1200, 32, 16]} />
      <shaderMaterial
        side={THREE.BackSide} depthWrite={false} uniforms={uniforms}
        vertexShader={`
          varying vec3 ray;
          void main() {
            ray = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`}
        fragmentShader={`
          varying vec3 ray;
          uniform vec3 horizon, zenith, sun;
          uniform float glow;
          void main() {
            vec3 dir = normalize(ray);
            float height = max(dir.y, 0.);
            float halo = max(dot(dir, sun), 0.);
            vec3 sky = mix(horizon, zenith, 1. - exp(-4.5 * height));
            sky += vec3(1., .74, .46) * glow * (0.38 * pow(halo, 9.) + 1.6 * smoothstep(.9994, .99965, halo));
            gl_FragColor = vec4(sky, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}

/** Sun (or moon) with a shadow box that follows the player. */
function Sun({ map, focus, sky, surface }: { map: GameMap; focus: React.RefObject<Focus>; sky: SkyState; surface: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => new THREE.Object3D(), [])
  const sunDir = useMemo(() => new THREE.Vector3(), [])
  const span = surface ? 70 : 22
  useFrame(() => {
    const l = light.current
    if (!l) return
    const { x, y } = focus.current
    const h = surface ? groundAt(map, x, y) : (focus.current.z ?? 0)
    target.position.set(x, h, y)
    target.updateMatrixWorld()
    if (surface) l.position.set(x + sky.lightDir.x * 90, h + sky.lightDir.y * 90, y + sky.lightDir.z * 90)
    else l.position.set(x + 28, h + 80, y + 38)
    // Small things only draw into the shadow map inside this box (lod.ts).
    sunDir.copy(l.position).sub(target.position).normalize()
    updateShadowBox(x, h, y, sunDir, span)
    l.shadow.camera.layers.enable(SHADOW_LAYER)
  })

  return (
    <>
      {surface && <SkyDome sky={sky} />}
      {/* A steady softbox indoors. Each room supplies its own practical lights. */}
      <hemisphereLight color={surface ? sky.hemi.sky : '#e4efff'} groundColor={surface ? sky.hemi.ground : '#ba8679'} intensity={surface ? sky.hemi.intensity : 1.08} />
      <directionalLight
        ref={light}
        target={target}
        intensity={surface ? sky.sun.intensity : 1.35}
        color={surface ? sky.sun.color : '#ffe5bf'}
        castShadow
        shadow-mapSize={[QUALITY.shadowMap, QUALITY.shadowMap]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-near={1}
        shadow-camera-far={220}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <primitive object={target} />
    </>
  )
}

/** One square of the map: everything on it, clipped to its edges. */
function TileView({ map, tile, focus, sky, when, day, minute, doors, lights }: { lights: StreetLights; map: GameMap; tile: MapTile; focus: React.RefObject<Focus>; sky: SkyState; when: StreetTime; day: number; minute: number; doors: InteriorPlace[] }) {
  const clip = useClipPlanes(tile)
  const height = useMemo(() => heightFn(tile), [tile])
  // Cherry trees line the rivers; railings stop where a road bridges them.
  const bodies = useMemo(() => waterBodies(tile), [tile])
  const byRiver = useMemo(() => riverEdgeTest(bodies, 7), [bodies])
  const onBridge = useMemo(() => {
    const segs: number[] = []
    for (const r of tile.roads) for (let i = 0; i + 3 < r.p.length; i += 2) segs.push(r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2 + (r.s || 0) + 0.5)
    for (const p of tile.paths) for (let i = 0; i + 3 < p.p.length; i += 2) segs.push(p.p[i], p.p[i + 1], p.p[i + 2], p.p[i + 3], Math.max(p.w, 1.5) / 2 + 0.3)
    return (x: number, y: number) => {
      for (let i = 0; i < segs.length; i += 5) {
        const ax = segs[i]
        const ay = segs[i + 1]
        const dx = segs[i + 2] - ax
        const dy = segs[i + 3] - ay
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9)))
        if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < segs[i + 4]) return true
      }
      return false
    }
  }, [tile])
  // Street-photo props off the carriageway and out of doorways (propSpots.ts).
  const propTile = useMemo(() => ({ ...tile, props: placeProps(tile, doors) }), [tile, doors])
  useLayoutEffect(() => lights.register(propTile), [lights, propTile])
  // Landmarks bring their own signs.
  const signTile = useMemo(() => (tile.signs.some((s) => LANDMARK_SIGNS.has(s.t)) ? { ...tile, signs: tile.signs.filter((s) => !LANDMARK_SIGNS.has(s.t)) } : tile), [tile])
  return (
    <>
      <Ground lights={lights} tile={tile} clip={clip} sky={sky} />
      <Streetscape tile={propTile} clip={clip} height={height} cell={cellOf(tile)} night={sky.night} />
      <Buildings map={map} tile={tile} clip={clip} focus={focus} night={sky.night} />
      <Facades map={map} tile={tile} clip={clip} height={height} focus={focus} night={sky.night} />
      <Water lights={lights} tile={tile} clip={clip} cell={cellOf(tile)} onBridge={onBridge} lanterns={map.id === 'ebisu' && (when.month === 3 || when.month === 4)} night={sky.night} />
      <Trees tile={tile} clip={clip} month={when.month} banks={map.id === 'ebisu' ? bodies : undefined} onBridge={onBridge} byRiver={byRiver} streets={map.streets} night={sky.night} />
      <Props tile={propTile} slopes={map.slopes} clip={clip} night={sky.night} />
      <Signs tile={signTile} clip={clip} height={height} day={day} minute={minute} night={sky.night} />
      <Crowd tile={tile} clip={clip} flow={map.peopleFlow} when={when} rain={sky.rain} />
    </>
  )
}

const NO_DOORS: InteriorPlace[] = []

export function World({
  map,
  tiles,
  focus,
  sky,
  when,
  day,
  minute,
  surface = true,
  outdoors = surface,
  distance = 32,
  doors = NO_DOORS,
}: {
  map: GameMap
  /** The loaded tiles; a new array whenever one loads or unloads. */
  tiles: MapTile[]
  focus: React.RefObject<Focus>
  sky: SkyState
  /** Tokyo month, hour and whether it's a holiday, for how many people are out. */
  when: StreetTime
  /** Tokyo weekday (0 = Monday) and minute of the day, for shop hours. */
  day: number
  minute: number
  /** False while the player is down in a station: the street is hidden. */
  surface?: boolean
  outdoors?: boolean
  /** Camera distance, for how far around the player cars drive. */
  distance?: number
  /** Walk-in doors, kept clear of street props. */
  doors?: InteriorPlace[]
}) {
  // New shaders compile in the background (shaderWarmup.ts).
  useShaderWarmup()
  const lights = useStreetLights(focus, day, minute, sky.night)
  // Keep the detail radius (lod.ts) round the player.
  useFrame(() => updateNear(focus.current.x, focus.current.y, distance))
  useShadowTwins()
  return (
    <>
      <Sun map={map} focus={focus} sky={sky} surface={surface} />
      <group visible={surface}>
        {tiles.map((t) => (
          <TileView lights={lights} key={t.key} map={map} tile={t} focus={focus} sky={sky} when={when} day={day} minute={minute} doors={doors} />
        ))}
        <SetPalette>
          <Landmarks lights={lights} map={map} tiles={tiles} focus={focus} night={sky.night} />
        </SetPalette>
        <Cars map={map} tiles={tiles} focus={focus} hour={when.hour} night={sky.night} distance={distance} />
        <Signals map={map} tiles={tiles} />
      </group>
      {outdoors && <WeatherFx focus={focus} rain={sky.rain} snow={sky.snow} />}
    </>
  )
}
