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
const TAI = '#b9654a'

/** Where the statue stands: its map point, or the spot from the first build. */
function spot(map: GameMap, tiles: MapTile[]) {
  const hit = findPoi(tiles, /えびす像|恵比寿像|恵比寿様/)
  if (hit) return { tile: hit.tile, x: hit.poi.x, y: hit.poi.y }
  if (map.id !== 'ebisu') return null
  const x = 1328.9
  const y = 1554.6
  const tile = tiles.find((t) => x >= t.x0 && x < t.x1 && y >= t.y0 && y < t.y1)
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
      {/* The figure, sitting cross-legged on the plinth. */}
      <group position={[0, 1.72, 0]}>
        {/* Crossed legs and lap. */}
        <mesh position={[0.08, 0.18, 0]} scale={[0.55, 0.22, 0.62]} castShadow>
          <sphereGeometry args={[1, 16, 10]} />
          <meshPhongMaterial color={BRONZE} specular="#7d7453" shininess={21} />
        </mesh>
        {/* Round belly and robe. */}
        <mesh position={[0, 0.55, 0]} scale={[0.36, 0.42, 0.38]} castShadow>
          <sphereGeometry args={[1, 16, 12]} />
          <meshPhongMaterial color={BRONZE} specular="#7d7453" shininess={21} />
        </mesh>
        {/* Head, laughing. */}
        <mesh position={[0.04, 1.05, 0]} castShadow>
          <sphereGeometry args={[0.2, 16, 12]} />
          <meshPhongMaterial color={BRONZE} specular="#7d7453" shininess={21} />
        </mesh>
        {/* Cheeks and ears. */}
        <mesh position={[0.17, 1.0, 0.09]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshPhongMaterial color={BRONZE} specular="#7d7453" shininess={21} />
        </mesh>
        <mesh position={[0.17, 1.0, -0.09]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshPhongMaterial color={BRONZE} specular="#7d7453" shininess={21} />
        </mesh>
        {/* Eboshi: the tall soft cap, leaning back. */}
        <mesh position={[-0.04, 1.32, 0]} rotation={[0, 0, 0.35]} castShadow>
          <coneGeometry args={[0.15, 0.42, 12]} />
          <meshLambertMaterial color={BRONZE_DARK} />
        </mesh>
        {/* Arms. */}
        <mesh position={[0.15, 0.62, 0.3]} rotation={[0.5, 0, -0.9]} castShadow>
          <capsuleGeometry args={[0.08, 0.3, 4, 8]} />
          <meshPhongMaterial color={BRONZE} specular="#7d7453" shininess={21} />
        </mesh>
        <mesh position={[0.15, 0.62, -0.3]} rotation={[-0.5, 0, -0.9]} castShadow>
          <capsuleGeometry args={[0.08, 0.3, 4, 8]} />
          <meshPhongMaterial color={BRONZE} specular="#7d7453" shininess={21} />
        </mesh>
        {/* The sea bream under his left arm, tail up. */}
        <group position={[0.3, 0.5, 0.28]} rotation={[0, 0.3, 0.35]}>
          <mesh scale={[0.32, 0.17, 0.07]} castShadow>
            <sphereGeometry args={[1, 14, 10]} />
            <meshLambertMaterial color={TAI} />
          </mesh>
          <mesh position={[-0.34, 0.04, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.3]}>
            <coneGeometry args={[0.12, 0.16, 3]} />
            <meshLambertMaterial color={TAI} />
          </mesh>
        </group>
        {/* Fishing rod over the right shoulder. */}
        <mesh position={[-0.1, 1.05, -0.3]} rotation={[-0.4, 0, 0.75]} castShadow>
          <cylinderGeometry args={[0.015, 0.025, 1.9, 6]} />
          <meshLambertMaterial color={BRONZE_DARK} />
        </mesh>
      </group>
    </group>
  )
}

