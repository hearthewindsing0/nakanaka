// Grid cell types. Must match T in scripts/build-map.mjs.
export const T = {
  VOID: 0,
  GROUND: 1,
  ROAD: 2,
  FOOTWAY: 3,
  GRASS: 4,
  WATER: 5,
  BUILDING: 6,
  TREE: 7,
  CROSSING: 8,
  PARKING: 9,
  WOODS: 10,
  PITCH: 11,
  SHRINE: 12,
  SIDEWALK: 13,
} as const

export const BLOCKED = new Set<number>([T.VOID, T.BUILDING, T.WATER, T.TREE])

/** Shared palette for the 3D world and the minimap. */
// Cool paving separates warm facades, gold tactile lines and ivory markings.
export const COLORS = {
  ground: '#b4b3af',
  road: '#4c5665',
  sidewalk: '#c4bdb5',
  footway: '#d6c5ad',
  crossing: '#f7f3ec',
  laneLine: '#f7f3ec',
  grass: '#87a573',
  woods: '#537c62',
  pitch: '#72a483',
  water: '#49869b',
  parking: '#808996',
  shrine: '#ceba99',
  trunk: '#624b42',
  leaves: ['#547e5b', '#679a69', '#417769', '#95ae6b'],
}

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

export const MINIMAP_COLORS: Record<number, [number, number, number]> = {
  [T.VOID]: [20, 20, 24],
  [T.GROUND]: rgb(COLORS.ground),
  [T.ROAD]: rgb(COLORS.road),
  [T.FOOTWAY]: rgb(COLORS.footway),
  [T.GRASS]: rgb(COLORS.grass),
  [T.WATER]: rgb(COLORS.water),
  [T.BUILDING]: [108, 119, 137],
  [T.TREE]: [44, 99, 80],
  [T.CROSSING]: rgb(COLORS.crossing),
  [T.PARKING]: rgb(COLORS.parking),
  [T.WOODS]: rgb(COLORS.woods),
  [T.PITCH]: rgb(COLORS.pitch),
  [T.SHRINE]: rgb(COLORS.shrine),
  [T.SIDEWALK]: rgb(COLORS.sidewalk),
}
