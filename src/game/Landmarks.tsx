import { Afuri } from './landmarks/Afuri'
import { Almond } from './Almond'
import { BrewDog } from './landmarks/BrewDog'
import { Freys } from './landmarks/Freys'
import { Wan } from './landmarks/Wan'
import { Color } from './landmarks/Color'
import { Feria } from './landmarks/Feria'
import { Shamrock } from './landmarks/Shamrock'
import { R2 } from './landmarks/R2'
import { DonQuijote } from './landmarks/DonQuijote'
import { Frijoles } from './landmarks/Frijoles'
import { EbisuStatue } from './landmarks/EbisuStatue'
import { Maman } from './landmarks/Maman'
import { Midtown } from './landmarks/Midtown'
import { MoriTower } from './landmarks/MoriTower'
import { Nact } from './landmarks/Nact'
import { Ujs } from './landmarks/Ujs'
import { Kamasutra } from './landmarks/Kamasutra'
import { TSite } from './landmarks/TSite'
import { HardRock } from './landmarks/HardRock'
import { WalkInFronts } from './walkins/Scenes'
import type { GameMap, MapTile } from './map'
import type { StreetLights } from './streetLights'
import type { Focus } from './World'

// Hand-made landmarks, each modelled on the real place and placed from the
// map (its point of interest and building outline). Their places for
// people's day plans are listed in data/places/<area>.landmarks.json.
export function Landmarks({ lights, ...props }: { lights: StreetLights; map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  return (
    <>
      <Almond lights={lights} {...props} />
      <Maman {...props} />
      <MoriTower {...props} />
      <DonQuijote {...props} />
      <Nact {...props} />
      <Midtown {...props} />
      <Ujs {...props} />
      <Kamasutra {...props} />
      <EbisuStatue {...props} />
      <BrewDog {...props} />
      <Freys {...props} />
      <Wan {...props} />
      <Color {...props} />
      <Feria {...props} />
      <Shamrock {...props} />
      <R2 {...props} />
      <TSite {...props} />
      <Afuri {...props} />
      <HardRock {...props} />
      <WalkInFronts {...props} />
      <Frijoles {...props} />
    </>
  )
}
