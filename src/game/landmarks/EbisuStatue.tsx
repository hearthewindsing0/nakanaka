import { useMemo } from 'react'
import { cellAt, tileGroundAt, type GameMap, type MapTile } from '../map'
import { T } from '../tiles'
import { SoftBox } from '../SoftBox'
import { findPoi } from './common'

// えびす像, the bronze Ebisu outside Ebisu Station's west exit, the area's
// classic meeting point ("えびす像前で"). Ebisu, god of fishermen and luck
// (and of the beer the district is named after), sits cross-legged and
// laughing in a tall eboshi cap, a fishing rod over his shoulder and a big
// sea bream (鯛) under his arm, on a pale granite plinth with a dark name
// plate. Bronze gone soft green-grey. Modelled from photos at the size it
// stands: plinth about 1.6 m, figure about 1.3 m.

const BRONZE = '#6d725f'
const BRONZE_DARK = '#4c5244'
const GRANITE = '#e6e2da'
const PLATE = '#3a3b3d'
const TAI = '#c9533a'
const TAI_FIN = '#a8402c'
const FACE = '#8f8a68'
const CAP = '#2f342b'

/** Where the statue stands: its map point, or the spot from the first
 *  build, moved out onto the pavement if the station building's footprint
 *  covers it (it stood half inside the wall, out of sight). */
function spot(map: GameMap, tiles: MapTile[]) {
  const hit = findPoi(tiles, /えびす像|恵比寿像|恵比寿様/)
  let x = hit?.poi.x ?? 1328.9
  let y = hit?.poi.y ?? 1554.6
  if (!hit && map.id !== 'ebisu') return null
  const clear = (px: number, py: number) => {
    for (const [dx, dy] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
      const c = cellAt(map, px + dx, py + dy)
      if (c === T.BUILDING || c === T.ROAD || c === T.CROSSING) return false
    }
    return true
  }
  if (!clear(x, y)) {
    let best: [number, number] | null = null
    for (let r = 0.5; r <= 5 && !best; r += 0.5)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2
        if (clear(x + Math.cos(a) * r, y + Math.sin(a) * r)) {
          best = [x + Math.cos(a) * r, y + Math.sin(a) * r]
          break
        }
      }
    if (best) [x, y] = best
  }
  const tile = hit?.tile ?? tiles.find((t) => x >= t.x0 && x < t.x1 && y >= t.y0 && y < t.y1)
  return tile ? { tile, x, y } : null
}

/** Faces the most open side: away from the station building behind it. */
function facing(map: GameMap, x: number, y: number) {
  let best = 0
  let bestOpen = -1
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2
    let open = 0
    for (const d of [3, 6, 9, 12]) if (cellAt(map, x + Math.cos(a) * d, y + Math.sin(a) * d) !== T.BUILDING) open++
    if (open > bestOpen) {
      bestOpen = open
      best = a
    }
  }
  return best
}

export function EbisuStatue({ map, tiles }: { map: GameMap; tiles: MapTile[] }) {
  const at = useMemo(() => spot(map, tiles), [map, tiles])
  const yaw = useMemo(() => (at ? facing(map, at.x, at.y) : 0), [map, at])
  if (!at) return null
  const g = tileGroundAt(at.tile, at.x, at.y)
  return (
    // Modelled facing +X; the map's angle runs the other way round from three's.
    <group position={[at.x, g, at.y]} rotation={[0, -yaw, 0]}>
      {/* Plinth: a low base step and a tall granite block with the name plate. */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <SoftBox args={[1.5, 0.24, 1.5]} />
        <meshLambertMaterial color={GRANITE} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <SoftBox args={[1.05, 1.4, 1.05]} />
        <meshLambertMaterial color={GRANITE} />
      </mesh>
      <mesh position={[0, 1.66, 0]} castShadow>
        <SoftBox args={[1.15, 0.12, 1.15]} />
        <meshLambertMaterial color={GRANITE} />
      </mesh>
      <mesh position={[0.53, 1.12, 0]}>
        <boxGeometry args={[0.02, 0.34, 0.5]} />
        <meshBasicMaterial color={PLATE} />
      </mesh>
      {[-0.19, 0.19].flatMap((z) => [-0.12, 0.12].map((y) => (
        <mesh key={z + ':' + y} position={[0.541, 1.12 + y, z]}>
          <sphereGeometry args={[0.014, 6, 4]} />
          <meshPhongMaterial color="#c9ad6d" />
        </mesh>
      )))}
      {/* The figure, sitting cross-legged on the plinth, a little larger
          than life so it reads from the street camera. Built as a robed
          seated figure (wide lap, sleeves, shoulders) rather than stacked
          balls, with a lighter face, the folded eboshi tipping forward, and
          the red sea bream big on his lap. */}
      <group position={[0, 1.72, 0]} scale={1.25}>
        {/* Lap and crossed legs: a wide, flat oval of robe. */}
        <mesh position={[0.06, 0.14, 0]} scale={[0.5, 0.16, 0.62]} castShadow>
          <sphereGeometry args={[1, 18, 10]} />
          <meshPhongMaterial color={BRONZE} specular="#8a7d55" shininess={24} />
        </mesh>
        {/* Robe: wide at the hips, narrowing to the shoulders. */}
        <mesh position={[-0.04, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.27, 0.4, 0.58, 16]} />
          <meshPhongMaterial color={BRONZE} specular="#8a7d55" shininess={24} />
        </mesh>
        {/* Round belly pushing the robe out in front. */}
        <mesh position={[0.12, 0.42, 0]} scale={[0.26, 0.26, 0.3]} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
          <meshPhongMaterial color={BRONZE} specular="#8a7d55" shininess={24} />
        </mesh>
        {/* Shoulders and the big hanging sleeves. */}
        <mesh position={[-0.03, 0.78, 0]} scale={[0.25, 0.1, 0.38]} castShadow>
          <sphereGeometry args={[1, 14, 8]} />
          <meshPhongMaterial color={BRONZE} specular="#8a7d55" shininess={24} />
        </mesh>
        {[1, -1].map((z) => (
          <mesh key={z} position={[0.08, 0.5, z * 0.36]} rotation={[0, 0, -0.35]} scale={[0.2, 0.3, 0.1]} castShadow>
            <sphereGeometry args={[1, 12, 8]} />
            <meshPhongMaterial color={BRONZE} specular="#8a7d55" shininess={24} />
          </mesh>
        ))}
        {/* Head, laughing: a broad, lighter bronze face (rubbed shiny). */}
        <mesh position={[0.03, 1.0, 0]} scale={[0.2, 0.2, 0.21]} castShadow>
          <sphereGeometry args={[1, 18, 14]} />
          <meshPhongMaterial color={FACE} specular="#c8b27a" shininess={40} />
        </mesh>
        {/* Full cheeks and long earlobes. */}
        {[1, -1].map((z) => (
          <group key={z}>
            <mesh position={[0.15, 0.95, z * 0.1]}>
              <sphereGeometry args={[0.075, 10, 8]} />
              <meshPhongMaterial color={FACE} specular="#c8b27a" shininess={40} />
            </mesh>
            <mesh position={[0.0, 0.93, z * 0.205]} scale={[0.04, 0.09, 0.03]}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshPhongMaterial color={FACE} />
            </mesh>
            {/* Eyes squeezed shut with laughing. */}
            <mesh position={[0.2, 1.04, z * 0.075]} rotation={[0, 0, 0]} scale={[0.01, 0.012, 0.05]}>
              <sphereGeometry args={[1, 6, 4]} />
              <meshBasicMaterial color={BRONZE_DARK} />
            </mesh>
          </group>
        ))}
        {/* The wide open laugh. */}
        <mesh position={[0.2, 0.92, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1, 0.6, 1]}>
          <torusGeometry args={[0.06, 0.016, 6, 12, Math.PI]} />
          <meshBasicMaterial color={BRONZE_DARK} />
        </mesh>
        <mesh position={[0.19, 0.905, 0]} scale={[0.012, 0.03, 0.05]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshBasicMaterial color="#2e3229" />
        </mesh>
        {/* Eboshi: the tall folded black cap, flat-sided, its top tipping forward. */}
        <group position={[-0.02, 1.17, 0]} rotation={[0, 0, -0.32]}>
          <mesh position={[0, 0.17, 0]} castShadow>
            <SoftBox args={[0.24, 0.36, 0.28]} />
            <meshPhongMaterial color={CAP} specular="#55594c" shininess={30} />
          </mesh>
          <mesh position={[0.06, 0.37, 0]} rotation={[0, 0, -0.5]} castShadow>
            <SoftBox args={[0.16, 0.12, 0.27]} />
            <meshPhongMaterial color={CAP} specular="#55594c" shininess={30} />
          </mesh>
        </group>
        {/* Right arm up to the rod; left arm round the fish. */}
        <mesh position={[0.1, 0.72, -0.28]} rotation={[-0.3, 0, -0.5]} castShadow>
          <capsuleGeometry args={[0.07, 0.26, 4, 8]} />
          <meshPhongMaterial color={BRONZE} specular="#8a7d55" shininess={24} />
        </mesh>
        <mesh position={[0.22, 0.4, 0.24]} rotation={[0.2, 0, -1.25]} castShadow>
          <capsuleGeometry args={[0.07, 0.26, 4, 8]} />
          <meshPhongMaterial color={BRONZE} specular="#8a7d55" shininess={24} />
        </mesh>
        {/* The sea bream (鯛) across his lap: big, red, tail flicked up. */}
        <group position={[0.36, 0.34, 0.08]} rotation={[0, -0.35, 0.18]}>
          <mesh scale={[0.36, 0.2, 0.09]} castShadow>
            <sphereGeometry args={[1, 16, 10]} />
            <meshPhongMaterial color={TAI} specular="#f0b090" shininess={50} />
          </mesh>
          <mesh position={[0.27, 0.03, 0]} scale={[0.1, 0.1, 0.05]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshPhongMaterial color={TAI} />
          </mesh>
          <mesh position={[0.3, 0.06, 0.05]}>
            <sphereGeometry args={[0.022, 8, 6]} />
            <meshBasicMaterial color="#1d1d1d" />
          </mesh>
          <mesh position={[-0.4, 0.1, 0]} rotation={[0, 0, Math.PI / 2 + 0.5]} scale={[1, 1, 0.25]}>
            <coneGeometry args={[0.14, 0.2, 3]} />
            <meshPhongMaterial color={TAI} />
          </mesh>
          {/* Dorsal fin. */}
          <mesh position={[-0.02, 0.2, 0]} scale={[0.22, 0.06, 0.02]}>
            <sphereGeometry args={[1, 10, 6]} />
            <meshPhongMaterial color={TAI_FIN} />
          </mesh>
        </group>
        {/* Fishing rod over the right shoulder, the line hanging off the tip. */}
        <mesh position={[-0.2, 1.15, -0.42]} rotation={[-0.35, 0, 0.62]} castShadow>
          <cylinderGeometry args={[0.012, 0.024, 2.1, 6]} />
          <meshLambertMaterial color={BRONZE_DARK} />
        </mesh>
        <mesh position={[-0.81, 1.3, -0.77]}>
          <cylinderGeometry args={[0.003, 0.003, 1.3, 3]} />
          <meshBasicMaterial color="#2b2f27" />
        </mesh>
      </group>
    </group>
  )
}

