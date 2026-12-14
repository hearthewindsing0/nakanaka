// The walk-in places in this folder, for the shared code that lists
// places (interior.ts, App.tsx's doors, Interiors.tsx's people). Their
// drawing is in Scenes.tsx.
import type { Interior, InteriorInfo, InteriorLayout, InteriorPlace } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Figure } from '../interiors/people'
import { GONPACHI, gonpachiCast, gonpachiDoor, gonpachiLayout, gonpachiTime } from './gonpachi'

export interface WalkIn {
  id: string
  info: InteriorInfo
  layout(p: InteriorPlace): InteriorLayout
  door(map: GameMap | null, tiles: MapTile[]): InteriorPlace | null
  cast(it: Interior, now: Date): Figure[]
  /** Who's in changes when this does. */
  bucket(now: Date): string
}

const info = (d: { name: string; nameEn: string; kind: string; kindEn: string; floor: string; floorEn: string; chip: string; door: InteriorInfo['door']; enter: string }): InteriorInfo => ({
  name: d.name,
  nameEn: d.nameEn,
  kind: d.kind,
  kindEn: d.kindEn,
  floor: d.floor,
  floorEn: d.floorEn,
  chip: d.chip,
  door: d.door,
  enter: d.enter,
})

export const WALKINS: WalkIn[] = [
  { id: 'gonpachi', info: info(GONPACHI), layout: gonpachiLayout, door: gonpachiDoor, cast: gonpachiCast, bucket: gonpachiTime },
]

export const walkIn = (id: string) => WALKINS.find((w) => w.id === id)

/** Every door of these places found in the loaded tiles. */
export const walkInDoors = (map: GameMap | null, tiles: MapTile[]) => WALKINS.map((w) => w.door(map, tiles)).filter((d): d is InteriorPlace => !!d)
