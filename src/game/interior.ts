// Places you can walk into: a room (or rooms) below or behind a building's
// front door. The map build finds the door (scripts/interiors.mjs); the
// layout is written in the game, per place (src/game/interiors/). Walking
// works like the stations: flat floors, stairs from the street, and boxes
// you can't walk through (see station.ts).
import type { StationFloor, StationRamp, StationSign } from './station'
import type { Lift } from './elevator'
import { antnbeeLayout, ANTNBEE } from './interiors/antnbee'
import { brewdogLayout, BREWDOG } from './interiors/brewdog'
import { freysLayout, FREYS } from './interiors/freys'
import { donkiLayout, DONKI } from './interiors/donki'
import { nactLayout, NACT } from './interiors/nact'
import { starbucksLayout, STARBUCKS } from './interiors/starbucks'
import { FLOOR_H as UJS_FLOOR_H, ujsLayout, UJS } from './interiors/ujs'
import { kamasutraLayout, KAMASUTRA } from './interiors/kamasutra'
import { colorLayout, COLOR } from './interiors/color'
import { feriaLayout, FERIA } from './interiors/feria'
import { shamrockLayout, SHAMROCK } from './interiors/shamrock'
import { r2Layout, R2 } from './interiors/r2'
import { tsiteLayout, TSITE, UP as TSITE_UP } from './interiors/tsite'
import { afuriLayout, AFURI } from './interiors/afuri'
import { hardrockLayout, HARDROCK } from './interiors/hardrock'
import { wanLayout, WAN } from './interiors/wan'
import { WALKINS } from './walkins/places'
import { frijolesLayout, FRIJOLES } from './interiors/frijoles'

/** Where a place's front door is, from the map build. */
export interface InteriorPlace {
  id: string
  /** Middle of the front, on the building face. */
  x: number
  y: number
  /** Street height there. */
  z: number
  /** Along the building face; into the building is (-uy, ux). */
  ux: number
  uy: number
  /** Length of the building's front. */
  front: number
  /** A ground-floor room worked out from the building's outline (landmarks
   *  found in the game, not the map build): its extent along the front and
   *  how deep it goes, in meters from the door. */
  room?: { a0: number; a1: number; depth: number }
  /** Or a free-form floor in map meters (flat x, y list), with named spots
   *  in it (map meters), for rooms that follow a curved wall. */
  poly?: number[]
  /** The first this many edges of `poly` are glass (the rest solid wall). */
  glass?: number
  spots?: Record<string, [number, number]>
}

/** Furniture and counters you bump into: boxes like gate cabinets. */
export interface InteriorBlock {
  x: number
  y: number
  ax: number
  ay: number
  hl: number
  hd: number
  z: number
}

export interface InteriorLayout {
  /** Floor height. */
  z: number
  floors: StationFloor[]
  ramps: StationRamp[]
  blocks: InteriorBlock[]
  signs: StationSign[]
  /** Elevators (elevator.ts). */
  lifts?: Lift[]
  /** Locked doors (an autolock, a flat's front door): asked as you walk
   *  through, like a ticket gate (see station.ts lanes). */
  locks?: InteriorLock[]
  /** Spots by a big window (map polygon, floor height) where the camera
   *  comes down to eye level and looks out (ox, oy: outward, map). */
  vistas?: Vista[]
}

/** A locked door: a lane across the doorway, like a row of ticket gates.
 *  (ax, ay) runs along the doorway; `paid` is the inside: +1 or -1 along
 *  (-ay, ax). Its id goes to Underground.onGate as the 'station'. */
export interface InteriorLock {
  id: string
  x: number
  y: number
  ax: number
  ay: number
  w: number
  z: number
  paid: number
}

export interface Vista {
  p: number[]
  z: number
  ox: number
  oy: number
}

/** What the HUD says about a place. */
export interface InteriorInfo {
  name: string
  nameEn: string
  kind: string
  kindEn: string
  floor: string
  /** Short floor chip (B1, 1F) and the floor in English. */
  chip: string
  floorEn: string
  /** The sign by the door, and how to go in. */
  door: { t: string; en: string; n: string }
  enter: string
  /** Places on several floors: the height of one, so the HUD can say
   *  which floor you're on (floorEn stays for the ground floor). */
  storey?: number
}

export interface Interior extends InteriorLayout, InteriorInfo {
  id: string
  place: InteriorPlace
}

/** The places the game knows how to lay out, by id. */
const KNOWN: Record<string, { layout: (p: InteriorPlace) => InteriorLayout; info: InteriorInfo }> = {
  antnbee: {
    layout: antnbeeLayout,
    info: { ...ANTNBEE, chip: 'B1', floorEn: 'basement 1', door: ANTNBEE.signs.street, enter: 'Walk down the stairs to go in.' },
  },
  brewdog: { layout: brewdogLayout, info: BREWDOG },
  freys: { layout: freysLayout, info: FREYS },
  donki: { layout: donkiLayout, info: DONKI },
  nact: { layout: nactLayout, info: NACT },
  starbucks: { layout: starbucksLayout, info: STARBUCKS },
  ujs: { layout: ujsLayout, info: { ...UJS, storey: UJS_FLOOR_H } },
  kamasutra: { layout: kamasutraLayout, info: KAMASUTRA },
  color: { layout: colorLayout, info: COLOR },
  feria: { layout: feriaLayout, info: FERIA },
  shamrock: { layout: shamrockLayout, info: SHAMROCK },
  r2: { layout: r2Layout, info: R2 },
  tsite: { layout: tsiteLayout, info: { ...TSITE, storey: TSITE_UP } },
  afuri: { layout: afuriLayout, info: AFURI },
  hardrock: { layout: hardrockLayout, info: HARDROCK },
  wan: { layout: wanLayout, info: WAN },
  ...Object.fromEntries(WALKINS.map((w) => [w.id, { layout: w.layout, info: w.info }])),
  frijoles: { layout: frijolesLayout, info: FRIJOLES },
}

export function buildInteriors(places: InteriorPlace[] | undefined): Interior[] {
  const out: Interior[] = []
  for (const place of places ?? []) {
    const k = KNOWN[place.id]
    if (!k) continue
    const { name, nameEn, kind, kindEn, floor, chip, floorEn, door, enter, storey } = k.info
    out.push({ id: place.id, name, nameEn, kind, kindEn, floor, chip, floorEn, door, enter, storey, place, ...k.layout(place) })
  }
  return out
}

const ORDINAL = ['ground', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th']

/** The floor you're on in a place, in English: its own words on the
 *  ground floor, else counted up (or down) from the street by its storey. */
export function floorHere(it: Pick<Interior, 'floorEn' | 'storey' | 'place'>, z: number): string {
  if (!it.storey) return it.floorEn
  const n = Math.round((z - it.place.z) / it.storey)
  if (n === 0) return / to | and |floors/.test(it.floorEn) ? 'ground floor' : it.floorEn
  if (n < 0) return `basement ${-n}`
  return `${ORDINAL[n] ?? `${n + 1}th`} floor`
}
