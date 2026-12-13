// Sitting down on the train and standing up again.
import { view } from './input'
import { rideLive, seatsOf, SEAT_ACROSS, useCarFolk, useRide } from './ride'
import { carLocal, carPoint } from './station'
import type { Focus } from './World'

/** The free seat nearest you in your car, if one's within reach. */
export function freeSeatNear(f: Focus, reach = 1.6): number | null {
  const tr = rideLive.train
  const space = rideLive.space
  if (!tr || !space || !rideLive.on || rideLive.seat != null) return null
  const l = carLocal(space, f.x, f.y)
  if (l.car !== tr.car) return null
  const taken = new Set(useCarFolk.getState().list.map((p) => p.seat).filter((x) => x != null))
  let best: number | null = null
  let bestD = reach
  seatsOf(tr, tr.car).forEach((s, i) => {
    if (taken.has(i)) return
    const d = Math.hypot(s.along - l.along, s.side * SEAT_ACROSS - l.across)
    if (d < bestD) {
      bestD = d
      best = i
    }
  })
  return best
}

/** Sit in a seat: you move onto it, facing across the car, looking
 *  through your own eyes. */
export function sitDown(f: Focus, seat: number) {
  const tr = rideLive.train
  const space = rideLive.space
  if (!tr || !space) return
  const s = seatsOf(tr, tr.car)[seat]
  if (!s) return
  const [x, y] = carPoint(space, s.along, s.side * SEAT_ACROSS)
  f.x = x
  f.y = y
  rideLive.seat = seat
  // Looking the way you face: across the aisle.
  const fx = space.dy * s.side
  const fy = -space.dx * s.side
  view.target = view.yaw + Math.atan2(Math.sin(Math.atan2(-fx, -fy) - view.yaw), Math.cos(Math.atan2(-fx, -fy) - view.yaw))
  useRide.setState({ seated: true })
}

/** Stand up into the aisle in front of your seat. */
export function standUp(f: Focus) {
  const tr = rideLive.train
  const space = rideLive.space
  const seat = rideLive.seat
  rideLive.seat = null
  useRide.setState({ seated: false })
  if (!tr || !space || seat == null) return
  const s = seatsOf(tr, tr.car)[seat]
  if (!s) return
  const [x, y] = carPoint(space, s.along, s.side * 0.4)
  f.x = x
  f.y = y
}
