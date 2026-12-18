// The walk-in places in this folder, for the shared code that lists
// places (interior.ts, App.tsx's doors, Interiors.tsx's people). Their
// drawing is in Scenes.tsx.
import type { Interior, InteriorInfo, InteriorLayout, InteriorPlace } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Figure } from '../interiors/people'
import { GONPACHI, gonpachiCast, gonpachiDoor, gonpachiLayout, gonpachiTime } from './gonpachi'
import { KONBINI, konbiniCast, konbiniDoor, konbiniLayout, konbiniTime } from './konbini'
import { ROASTERY, roasteryCast, roasteryDoor, roasteryLayout, roasteryTime } from './roastery'
import { YOKOCHO, yokochoCast, yokochoDoor, yokochoLayout, yokochoTime } from './yokocho'
import { ICHIRAN, ichiranCast, ichiranDoor, ichiranLayout, ichiranTime } from './ichiran'
import { FLOOR_H as RESIDIA_FLOOR_H, RESIDIA, residiaCast, residiaDoor, residiaLayout, residiaTime } from './residia'
import { GRUB, grubCast, grubDoor, grubLayout, grubTime } from './grub'
import { UNIT, unitCast, unitDoor, unitLayout, unitTime } from './unit'
import { YEBISU, yebisuCast, yebisuDoor, yebisuLayout, yebisuTime } from './yebisu'
import { ASAKURA, asakuraCast, asakuraDoor, asakuraLayout, asakuraTime } from './asakura'
import { ONIBUS, UP as ONIBUS_UP, onibusCast, onibusDoor, onibusLayout, onibusTime } from './onibus'
import { AGAVE, agaveCast, agaveDoor, agaveLayout, agaveTime } from './agave'
import { LATINO, latinoCast, latinoDoor, latinoLayout, latinoTime } from './latino'
import { SOFTBANK, softbankCast, softbankDoor, softbankLayout, softbankTime } from './softbank'
import { RITZ, ritzBucket, ritzCast, ritzDoor, ritzLayout } from './ritz'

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
  { id: 'ichiran', info: info(ICHIRAN), layout: ichiranLayout, door: ichiranDoor, cast: ichiranCast, bucket: ichiranTime },
  { id: 'konbini', info: info(KONBINI), layout: konbiniLayout, door: konbiniDoor, cast: konbiniCast, bucket: konbiniTime },
  { id: 'roastery', info: info(ROASTERY), layout: roasteryLayout, door: roasteryDoor, cast: roasteryCast, bucket: roasteryTime },
  { id: 'yokocho', info: info(YOKOCHO), layout: yokochoLayout, door: yokochoDoor, cast: yokochoCast, bucket: yokochoTime },
  { id: 'residia', info: { ...info(RESIDIA), storey: RESIDIA_FLOOR_H }, layout: residiaLayout, door: residiaDoor, cast: residiaCast, bucket: residiaTime },
  { id: 'grub', info: info(GRUB), layout: grubLayout, door: grubDoor, cast: grubCast, bucket: grubTime },
  { id: 'unit', info: info(UNIT), layout: unitLayout, door: unitDoor, cast: unitCast, bucket: unitTime },
  { id: 'yebisu', info: info(YEBISU), layout: yebisuLayout, door: yebisuDoor, cast: yebisuCast, bucket: yebisuTime },
  { id: 'asakura', info: info(ASAKURA), layout: asakuraLayout, door: asakuraDoor, cast: asakuraCast, bucket: asakuraTime },
  { id: 'onibus', info: { ...info(ONIBUS), storey: ONIBUS_UP }, layout: onibusLayout, door: onibusDoor, cast: onibusCast, bucket: onibusTime },
  { id: 'agave', info: info(AGAVE), layout: agaveLayout, door: agaveDoor, cast: agaveCast, bucket: agaveTime },
  { id: 'latino', info: info(LATINO), layout: latinoLayout, door: latinoDoor, cast: latinoCast, bucket: latinoTime },
  { id: 'softbank', info: info(SOFTBANK), layout: softbankLayout, door: softbankDoor, cast: softbankCast, bucket: softbankTime },
  { id: 'ritz', info: info(RITZ), layout: ritzLayout, door: ritzDoor, cast: ritzCast, bucket: ritzBucket },
]

export const walkIn = (id: string) => WALKINS.find((w) => w.id === id)

/** Every door of these places found in the loaded tiles. */
export const walkInDoors = (map: GameMap | null, tiles: MapTile[]) => WALKINS.map((w) => w.door(map, tiles)).filter((d): d is InteriorPlace => !!d)
