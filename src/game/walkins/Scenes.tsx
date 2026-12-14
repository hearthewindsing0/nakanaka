// Drawing the walk-in places in this folder: their fronts on the street
// (with the landmarks) and their rooms (with the other interiors).
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { GonpachiFront, GonpachiRoom } from './Gonpachi3D'

type FrontProps = { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }

const ROOMS: Record<string, (p: { it: Interior }) => React.JSX.Element> = {
  gonpachi: GonpachiRoom,
}

const FRONTS: ((p: FrontProps) => React.JSX.Element | null)[] = [GonpachiFront]

export const hasRoom = (id: string) => id in ROOMS

export function WalkInRoom({ it }: { it: Interior }) {
  const Room = ROOMS[it.id]
  return Room ? <Room it={it} /> : null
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
