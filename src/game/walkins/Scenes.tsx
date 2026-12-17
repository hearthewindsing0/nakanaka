// Drawing the walk-in places in this folder: their fronts on the street
// (with the landmarks) and their rooms (with the other interiors).
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { GonpachiFront, GonpachiRoom } from './Gonpachi3D'
import { IchiranFront, IchiranRoom } from './Ichiran3D'
import { KonbiniFront, KonbiniRoom } from './Konbini3D'
import { RoasteryFront, RoasteryRoom } from './Roastery3D'
import { YokochoFront, YokochoRoom } from './Yokocho3D'
import { ResidiaFront, ResidiaRoom } from './Residia3D'
import { GrubFront, GrubRoom } from './Grub3D'
import { UnitFront, UnitRoom } from './Unit3D'
import { YebisuFront, YebisuRoom } from './Yebisu3D'
import { AsakuraFront, AsakuraRoom } from './Asakura3D'
import { OnibusFront, OnibusRoom } from './Onibus3D'
import { AgaveFront, AgaveRoom } from './Agave3D'
import { LatinoFront, LatinoRoom } from './Latino3D'
import { RitzFront, RitzRoom } from './Ritz3D'
import { SoftbankFront, SoftbankRoom } from './Softbank3D'

type FrontProps = { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }

type RoomProps = { it: Interior; focus?: React.RefObject<Focus>; night?: boolean; now: Date }

const ROOMS: Record<string, (p: RoomProps) => React.JSX.Element> = {
  gonpachi: GonpachiRoom,
  ichiran: IchiranRoom,
  konbini: KonbiniRoom,
  roastery: RoasteryRoom,
  yokocho: YokochoRoom,
  grub: GrubRoom,
  unit: UnitRoom,
  yebisu: YebisuRoom,
  asakura: AsakuraRoom,
  onibus: OnibusRoom,
  ritz: RitzRoom,
  agave: AgaveRoom,
  latino: LatinoRoom,
  residia: ResidiaRoom,
  softbank: SoftbankRoom,
}

const FRONTS: ((p: FrontProps) => React.JSX.Element | null)[] = [GonpachiFront, IchiranFront, KonbiniFront, RoasteryFront, YokochoFront, GrubFront, UnitFront, YebisuFront, AsakuraFront, OnibusFront, RitzFront, AgaveFront, LatinoFront, ResidiaFront, SoftbankFront]

export const hasRoom = (id: string) => id in ROOMS

export function WalkInRoom(props: RoomProps) {
  const Room = ROOMS[props.it.id]
  return Room ? <Room {...props} /> : null
}

export function WalkInFronts(props: FrontProps) {
  return (
    <>
      {FRONTS.map((F, i) => (
        <F key={i} {...props} />
      ))}
    </>
  )
}
