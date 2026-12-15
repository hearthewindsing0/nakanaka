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

type FrontProps = { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }

const ROOMS: Record<string, (p: { it: Interior; focus: React.RefObject<Focus> }) => React.JSX.Element> = {
  gonpachi: GonpachiRoom,
  ichiran: IchiranRoom,
  konbini: KonbiniRoom,
  roastery: RoasteryRoom,
  yokocho: YokochoRoom,
  residia: ResidiaRoom,
}

const FRONTS: ((p: FrontProps) => React.JSX.Element | null)[] = [GonpachiFront, IchiranFront, KonbiniFront, RoasteryFront, YokochoFront, ResidiaFront]

export const hasRoom = (id: string) => id in ROOMS

export function WalkInRoom({ it, focus }: { it: Interior; focus: React.RefObject<Focus> }) {
  const Room = ROOMS[it.id]
  return Room ? <Room it={it} focus={focus} /> : null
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
