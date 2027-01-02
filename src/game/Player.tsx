import { FootShadow } from './FootShadow'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { Person3D } from './people3d/Person3D'
import type { Avatar } from './avatar'
import * as THREE from 'three'
import { autopilot, cameraNudge, chaseView, chatView, input, platformView, rideView, sceneView, view } from './input'
import { circleBlocked, groundAt, isBlocked, type GameMap } from './map'
import { chatCut, seeThroughCone } from './seeThrough'
import type { Underground } from './station'
import type { Focus } from './World'
import { useChat } from '../state/chat'
import { lifeLive, streetLive } from './life'
import { rideLive, seatsOf } from './ride'
import { carLocal, carPoint } from './station'
import { standUp } from './ride-seat'
import { carToMap, taxiLive, useTaxi } from './taxi/ride'
import { classSeat } from './lessons/classroom'
import { stepLifts } from './elevator'
import { behind } from '../state/prefs'
import { addBody, carHit, obstacleHit, personBlocks, tickBodies } from './bodies'

const WALK_SPEED = 4.5 // m/s
const RUN_SPEED = 9
const RADIUS = 0.3
/** Talking with someone, you stand about this far from them (meters,
 *  center to center): close enough to talk, not in their face. */
const TALK_NEAR = 0.95
const TALK_AT = 1.2
const TALK_FAR = 1.75
const CAMERA_PITCH = (54 * Math.PI) / 180
/** On a platform: a low camera, at about eye height over the player's
 *  shoulder, looking a little down. */
const PLATFORM_PITCH = (14 * Math.PI) / 180
const PLATFORM_EYE = 2.1
/** The usual long lens from above (it flattens the city into a diorama),
 *  and a wider one on the platform. */
const FOV = 24
const PLATFORM_FOV = 62
/** Talking to someone: the camera comes down behind your shoulder, about
 *  where your own eyes would be, a step back (meters). */
const CHAT_BACK = 2.5
const CHAT_HEIGHT = 1.86
/** The street model's eyes sit at 1.486 m before PERSON_SCALE. */
const CHAT_FACE = 1.63
/** In a taxi's back seat: where your eyes are (car space: x to the door
 *  side, z forward, meters) and the lens, wide enough for the windscreen,
 *  the driver and the meter. */
const RIDE_EYE = { x: 0.3, y: 1.33, z: -0.8 }
const RIDE_FOV = 66
/** Camera behind you (the "behind" camera): a wider lens, low and a few
 *  steps back, looking ahead up the street. How far back follows the zoom. */
const CHASE_FOV = 56
const CHASE_MIN = 2.4
const CHASE_MAX = 12
/** Turning, radians a second, and walking backwards (share of walk speed). */
const CHASE_TURN = 2.3
const CHASE_BACK_SPEED = 0.55

/** The narrowest the chat lens gets (vertical, degrees), and the widest. */
const CHAT_FOV = 26
const CHAT_FOV_MAX = 72
/** How much of the view, side to side, a lone person and your shoulder take. */
const CHAT_HALF_WIDTH = (18 * Math.PI) / 180
/** How much further back the long lens sits than the old 38° one, to frame the same view. */
export const LENS = Math.tan((38 / 2) * (Math.PI / 180)) / Math.tan((FOV / 2) * (Math.PI / 180))

interface Props {
  /** How the player looks (made in the character creator). */
  avatar: Avatar
  map: GameMap
  /** The map's stations, for walking down into them. */
  ug: Underground | null
  focus: React.RefObject<Focus>
  /** Camera distance from the player, in meters. */
  distance: number
  /** Called when the player has moved at least a meter since the last call. */
  onMove: (x: number, y: number, under: boolean) => void
}

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))

const toHead = new THREE.Vector3()
const toFace = new THREE.Vector3()
/** Whether your head, seen from the chat camera at `cam`, covers the face
 *  of whoever's talking. Chibi heads are big, so "covers" is generous; once
 *  hidden it takes a clearer view to come back, so it doesn't flicker. */
function blocksSpeaker(cam: THREE.Vector3, px: number, py: number, ground: number, was: boolean) {
  const sp = chatView.people[chatView.speaker] ?? chatView.people[0]
  if (!sp) return false
  toHead.set(px, ground + CHAT_FACE - 0.05, py).sub(cam)
  toFace.set(sp.x, ground + CHAT_FACE, sp.y).sub(cam)
  const dh = toHead.length()
  if (dh > toFace.length() + 0.1) return false
  const reach = Math.atan(0.42 / Math.max(0.3, dh)) * (was ? 1.25 : 1)
  return toHead.angleTo(toFace) < reach
}

/** Free movement with sliding collisions, a small 3D walker, and a camera
 *  that follows from behind and above. */
export function Player({ avatar, map, ug, focus, distance, onMove }: Props) {
  const root = useRef<THREE.Group>(null)
  const s = useRef({ heading: autopilot.heading ?? 0, speed: 0, ground: 0, lastX: focus.current.x, lastY: focus.current.y, lastUnder: false, lastZ: focus.current.z ?? 0, stuck: 0, talkStuck: 0, talking: false, turnVel: 0 })
  const camera = useThree((st) => st.camera)
  // Raising a hand for a taxi.
  const wave = useTaxi((t) => t.wave)
  const placed = useRef(false)
  const onPlatform = useRef<string | null>(null)
  const look = useRef(new THREE.Vector3()).current
  const lookAt = useRef(new THREE.Vector3()).current
  /** The chat shot's aim and lens, eased. */
  const held = useRef({ on: false, look: new THREE.Vector3(), fov: FOV, yaw: 0, across: 1 })
  /** Your own figure is out of the chat shot (it hid whoever's talking). */
  const selfHidden = useRef(false)
  /** A story scene had the camera last frame. */
  const sceneWas = useRef(false)

  /** The over-the-shoulder shot while talking: where the camera sits
   *  (as a turn, distance and height from the player), which way it
   *  looks, and how wide. */
  const chatShot = (px: number, py: number, ground: number, gx: number, gy: number, aspect: number) => {
    const people = chatView.people
    const sp = people[chatView.speaker] ?? people[0]
    // Aim between the group's middle and whoever is talking.
    const ax = gx + (sp.x - gx) * 0.35
    const ay = gy + (sp.y - gy) * 0.35
    const a = Math.atan2(ax - px, ay - py)
    const fx = Math.sin(a)
    const fy = Math.cos(a)
    // Your right, as you face them (screen right, seen from behind).
    const rx = -Math.cos(a)
    const ry = Math.sin(a)
    // Far enough to the side that your head doesn't hide theirs: toy heads
    // are big, so the closer they stand, the further out it goes.
    const reach = Math.hypot(ax - px, ay - py)
    let lat = 0.9
    const apart = Math.atan(0.4 / CHAT_BACK) + Math.atan(0.4 / (CHAT_BACK + reach)) + 0.03
    while (lat < 1.6 && Math.atan(lat / CHAT_BACK) - Math.atan(lat / (CHAT_BACK + reach)) < apart) lat += 0.1
    // Over the shoulder you picked if there's room, else the other one;
    // closer in if a wall is right behind you.
    // Below the street (in a bar): over the floor, clear of the furniture
    // and of everyone else's heads.
    const under = focus.current.under && ug ? ug : null
    // On a crowded platform there may be no spot clear of everyone: then
    // only the walls and furniture count.
    const others = under ? [...streetLive.values()].flatMap((l) => l()).filter((w) => w.z !== undefined && Math.abs(w.z - ground) < 1.5) : []
    let crowd = true
    const free = (x: number, y: number) =>
      under ? !!under.standCircle(x, y, ground, 0.35) && (!crowd || others.every((w) => Math.hypot(w.x - x, w.y - y) > 0.6)) : !circleBlocked(map, x, y, 0.25)
    // If nowhere's clear, still off to one side, so your head doesn't
    // hide theirs.
    let cx = px - fx * 1.6 + rx * chatView.side * lat
    let cy = py - fy * 1.6 + ry * chatView.side * lat
    let used = chatView.side
    // Back off less before trying the other shoulder.
    find: for (const strict of under && others.length ? [true, false] : [true]) {
      crowd = strict
      for (let b = CHAT_BACK; b >= 1.2; b -= 0.25) {
        for (const side of [chatView.side, -chatView.side]) {
          const x = px - fx * b + rx * side * lat
          const y = py - fy * b + ry * side * lat
          if (free(x, y) && free((x + px) / 2, (y + py) / 2)) {
            cx = x
            cy = y
            used = side
            break find
          }
        }
      }
    }
    if (used !== chatView.used) {
      chatView.used = used
      useChat.setState({ side: used < 0 ? -1 : 1 })
    }
    const camY = ground + CHAT_HEIGHT
    // The room the chat boxes leave: beside them when they're docked to a
    // side (wide screens), above them otherwise (phones).
    const u = { top: chatView.uiTop, left: chatView.uiLeft, right: chatView.uiRight }
    const docked = u.left >= 0.5 || u.right <= 0.5
    const x0 = docked && u.left >= 0.5 ? 0 : docked ? u.right : 0
    const x1 = docked && u.left >= 0.5 ? u.left : 1
    const y1 = docked ? 1 : Math.max(0.3, u.top)
    // Fit them in, side to side, with room for a body either side, and the
    // near edge of your own back so the shot reads as over your shoulder.
    const center = Math.atan2(gx - cx, gy - cy)
    let lo = Infinity
    let hi = -Infinity
    const fit = (x: number, y: number, body: number) => {
      const d = Math.max(0.5, Math.hypot(x - cx, y - cy))
      const t0 = Math.atan2(x - cx, y - cy) - center
      const t = Math.atan2(Math.sin(t0), Math.cos(t0))
      const m = Math.atan(body / d)
      lo = Math.min(lo, t - m)
      hi = Math.max(hi, t + m)
    }
    for (const p of people) fit(p.x, p.y, 0.5)
    fit(px, py, 0)
    // How wide the whole picture must be for that to fill the free room.
    const share = Math.max(0.3, x1 - x0)
    const need = Math.max(CHAT_HALF_WIDTH, (hi - lo) / 2 + 0.05)
    const halfW = Math.atan(Math.tan(need) / share)
    const fov = Math.min(CHAT_FOV_MAX, Math.max(CHAT_FOV, (2 * Math.atan(Math.tan(halfW) / Math.max(0.3, aspect)) * 180) / Math.PI))
    const realHalfW = Math.atan(Math.tan((fov * Math.PI) / 360) * aspect)
    // Turn so the middle of all that sits in the middle of the free room
    // (a bigger yaw is further left on screen).
    const ndcX = x0 + x1 - 1
    const lookYaw = center + (lo + hi) / 2 + Math.atan(ndcX * Math.tan(realHalfW))
    // Up and down: their face a little above the middle of the free room.
    const faceY = (under ? ground : groundAt(map, ax, ay)) + CHAT_FACE
    const el = Math.atan2(faceY - camY, Math.hypot(ax - cx, ay - cy))
    const frac = Math.min(0.42, Math.max(0.2, y1 * 0.45))
    const lift = Math.atan((1 - 2 * frac) * Math.tan((fov * Math.PI) / 360))
    const pitch = el - lift
    const lookV = new THREE.Vector3(Math.sin(lookYaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(lookYaw) * Math.cos(pitch))
    chatCut.uAim.value.set(ax, faceY, ay)
    return {
      yaw: Math.atan2(cx - px, cy - py),
      across: Math.max(0.1, Math.hypot(cx - px, cy - py)),
      up: CHAT_HEIGHT,
      look: lookV,
      fov,
    }
  }

  /** While talking: which way to step (unit x, y) and how far it is, to
   *  stand at a normal distance from the people you're talking with, or
   *  null if you're there. */
  const talkSpot = (px: number, py: number, going: boolean) => {
    const people = chatView.people
    if (!chatView.on || !people.length || rideView.on || sceneView.on) return null
    // Where to stand: the nearest spot at TALK_AT from the one you're
    // closest to (alone), or on the edge of the group's ring, and never
    // closer than TALK_NEAR to anyone in it.
    let gx = 0
    let gy = 0
    for (const p of people) {
      gx += p.x / people.length
      gy += p.y / people.length
    }
    let tx: number
    let ty: number
    if (people.length === 1) {
      const p = people[0]
      const d = Math.hypot(px - p.x, py - p.y)
      if (!going && d >= TALK_NEAR && d <= TALK_FAR) return null
      const ux = d > 0.05 ? (px - p.x) / d : Math.sin(s.current.heading + Math.PI)
      const uy = d > 0.05 ? (py - p.y) / d : Math.cos(s.current.heading + Math.PI)
      tx = p.x + ux * TALK_AT
      ty = p.y + uy * TALK_AT
    } else {
      let ring = 0
      for (const p of people) ring = Math.max(ring, Math.hypot(p.x - gx, p.y - gy))
      const d = Math.hypot(px - gx, py - gy)
      const nearest = Math.min(...people.map((p) => Math.hypot(px - p.x, py - p.y)))
      if (!going && nearest >= TALK_NEAR && nearest <= TALK_FAR + 0.4 && d >= ring * 0.8) return null
      const ux = d > 0.05 ? (px - gx) / d : 1
      const uy = d > 0.05 ? (py - gy) / d : 0
      const r = Math.max(ring + 0.35, TALK_AT)
      tx = gx + ux * r
      ty = gy + uy * r
      // Clear of each of them.
      for (let k = 0; k < 3; k++)
        for (const p of people) {
          const e = Math.hypot(tx - p.x, ty - p.y)
          if (e < TALK_AT && e > 0.01) {
            tx = p.x + ((tx - p.x) / e) * TALK_AT
            ty = p.y + ((ty - p.y) / e) * TALK_AT
          }
        }
    }
    const dx = tx - px
    const dy = ty - py
    const d = Math.hypot(dx, dy)
    // Once you're stepping, all the way there.
    if (d < 0.06) return null
    return { x: dx / d, y: dy / d, d }
  }

  /** One step: on the street, or underground once you've gone down an
   *  exit's stairs. */
  const tryMove = (nx: number, ny: number) => {
    const f = focus.current
    if (ug) ug.street = (x, y) => (isBlocked(map, x, y) ? null : groundAt(map, x, y))
    // Other people, cars and street furniture are in the way too, except
    // when you're walked somewhere (arriving, getting into a taxi): that
    // path is planned clear of the walls, and people step aside for it.
    const solid = !autopilot.path.length
    if (f.under && ug) {
      const at = ug.standCircle(nx, ny, f.z ?? 0, RADIUS)
      if (!at) return
      if (solid && personBlocks(f.x, f.y, nx, ny, RADIUS, f.z ?? 0)) return
      // Through a ticket gate: tap the IC card, if there's a reader.
      const gate = ug.onGate && ug.gateCrossing(f.x, f.y, nx, ny, at.z)
      if (gate && !ug.onGate!(gate.station, gate.inward)) return
      f.x = nx
      f.y = ny
      f.z = at.z
      if (at.street) f.under = false
      return
    }
    if (circleBlocked(map, nx, ny, RADIUS)) return
    if (solid) {
      // Poles, benches, guard rails; cars (not the cab you're getting
      // into); and people.
      if (obstacleHit(nx, ny, RADIUS) && !obstacleHit(f.x, f.y, RADIUS)) return
      if (carHit(taxiLive.sim?.cars, nx, ny, RADIUS, (c) => !!c.ours) && !carHit(taxiLive.sim?.cars, f.x, f.y, RADIUS, (c) => !!c.ours)) return
      if (personBlocks(f.x, f.y, nx, ny, RADIUS)) return
    }
    const g = groundAt(map, nx, ny)
    if (ug) {
      const z = ug.exitStairsAt(nx, ny, g)
      if (z != null && ug.standCircle(nx, ny, z, RADIUS)) {
        f.x = nx
        f.y = ny
        f.z = z
        f.under = true
        return
      }
      if (ug.overStairwell(nx, ny, g)) return
    }
    f.x = nx
    f.y = ny
    f.z = g
  }

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const st = s.current
    const f = focus.current
    tickBodies(state.clock.elapsedTime)
    const was = { x: f.x, y: f.y }
    let [ix, iy] = input.vector()
    // Sitting on the train: a push of the stick stands you up.
    if (rideLive.seat != null) {
      if (ix || iy) standUp(focus.current)
      ix = iy = 0
    }
    // Sitting in on a class: in your seat, facing the front, not walking.
    const seat = classSeat.now
    if (seat) {
      f.x = seat.x
      f.y = seat.y
      f.z = seat.z
      f.under = true
      ix = iy = 0
      if (!chatView.on) {
        const d = Math.atan2(Math.sin(seat.heading - st.heading), Math.cos(seat.heading - st.heading))
        st.heading += d * (1 - Math.exp(-8 * dt))
      }
    }
    // In an elevator: it has you until the doors open again.
    if (ug?.lifts.length && stepLifts(ug.lifts, f, dt)) ix = iy = 0
    // Walking on its own (the arrival scene): toward the next point.
    const auto = seat ? undefined : autopilot.path[0]
    if (auto) {
      const dx = auto[0] - f.x
      const dy = auto[1] - f.y
      const d = Math.hypot(dx, dy)
      st.stuck += dt
      if (d < 0.35 || st.stuck > 4) {
        autopilot.path.shift()
        st.stuck = 0
        if (!autopilot.path.length) autopilot.done?.()
        ix = iy = 0
      } else {
        ix = dx / d
        iy = dy / d
      }
    }
    // Talking with someone: step to a normal talking distance (back a
    // step if you walked right up into them, in a little if you stopped
    // a way off), still facing them.
    if (!chatView.on) st.talkStuck = 0
    // (Not if something's in the way: then where you are will do.)
    const talkStep = !auto && !seat && rideLive.seat == null && !(ix || iy) && st.talkStuck < 0.5 ? talkSpot(f.x, f.y, st.talking) : null
    st.talking = !!talkStep
    if (talkStep) {
      ix = talkStep.x
      iy = talkStep.y
    }
    // Camera behind you: left/right turn you (and the camera with you); you
    // always face into the screen, and down backs you up.
    const chase = behind() && !auto && !seat && !talkStep && rideLive.seat == null && !rideView.on
    let backing = false
    if (chase) {
      // Turning speeds up and settles quickly (no jolt on a key press), and
      // moves the camera's yaw directly: no extra easing behind it, which
      // made turns feel swimmy.
      const t = input.turn()
      const want = -t * CHASE_TURN * (input.running() ? 1.2 : 1)
      st.turnVel = damp(st.turnVel, want, t ? 9 : 16, dt)
      if (Math.abs(st.turnVel) < 0.002 && !t) st.turnVel = 0
      view.target += st.turnVel * dt
      view.yaw += st.turnVel * dt
      const fwd = -Math.sin(view.yaw) * ix - Math.cos(view.yaw) * iy
      backing = fwd < -0.01
      if (!chatView.on) {
        const d = Math.atan2(Math.sin(view.yaw + Math.PI - st.heading), Math.cos(view.yaw + Math.PI - st.heading))
        st.heading += d * (1 - Math.exp(-22 * dt))
      }
    }
    const target = ix || iy ? (backing ? WALK_SPEED * CHASE_BACK_SPEED : talkStep ? WALK_SPEED * 0.3 * Math.min(1, talkStep.d / 0.25 + 0.3) : input.running() && !auto ? RUN_SPEED : auto ? WALK_SPEED * 0.75 : WALK_SPEED) : 0
    st.speed = damp(st.speed, target, 14, dt)

    if (ix || iy) {
      // Turn smoothly toward the input direction (not when stepping to
      // talk: you keep facing them).
      const want = Math.atan2(ix, iy)
      let diff = want - st.heading
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      if (!talkStep && !chase) st.heading += diff * (1 - Math.exp(-18 * dt))
      const step = st.speed * dt
      // Move each axis on its own so the player slides along walls.
      const bx = f.x
      const by = f.y
      tryMove(f.x + ix * step, f.y)
      tryMove(f.x, f.y + iy * step)
      // Stopped dead (a pole, someone in the way): edge round it, trying a
      // little to either side, so walking down a busy street doesn't snag.
      if (f.x === bx && f.y === by && !auto && !talkStep) {
        for (const a of [0.5, -0.5, 1, -1]) {
          const c = Math.cos(a)
          const sn = Math.sin(a)
          const dx = (ix * c - iy * sn) * step * 0.8
          const dy = (ix * sn + iy * c) * step * 0.8
          tryMove(f.x + dx, f.y + dy)
          if (f.x !== bx || f.y !== by) break
        }
      }
    }

    if (talkStep) st.talkStuck = Math.hypot(f.x - was.x, f.y - was.y) < 0.05 * dt ? st.talkStuck + dt : 0

    // Your body, for everyone else to step round, and the people who
    // don't put their own in (talking pairs, people in bars and shops).
    if (!(rideView.on && rideView.amount > 0.3)) addBody('player', f.x, f.y, RADIUS, f.under ? (f.z ?? 0) : undefined, (f.x - was.x) / dt, (f.y - was.y) / dt)
    for (const [k, list] of streetLive) {
      if (k.startsWith('crowd:')) continue
      for (const w of list()) if (Math.abs(w.x - f.x) < 40 && Math.abs(w.y - f.y) < 40) addBody(w.id, w.x, w.y, undefined, w.z)
    }

    // Talking to someone: turn to face them (the middle of their group).
    const people = chatView.people
    // (Not in a taxi: the back seat holds the view while you talk.)
    const chatOn = chatView.on && people.length > 0 && !rideView.on
    chatView.amount = placed.current ? damp(chatView.amount, chatOn ? 1 : 0, 3.2, dt) : chatOn ? 1 : 0
    if (chatView.amount < 0.002 && !chatOn) chatView.amount = 0
    let gx = 0
    let gy = 0
    for (const p of people) {
      gx += p.x / Math.max(1, people.length)
      gy += p.y / Math.max(1, people.length)
    }
    if (chatOn && Math.hypot(gx - f.x, gy - f.y) > 0.2) {
      let diff = Math.atan2(gx - f.x, gy - f.y) - st.heading
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      st.heading += diff * (1 - Math.exp(-6 * dt))
    }

    // Seated: facing across the car.
    const seatNow = rideLive.seat != null && rideLive.train && rideLive.space ? seatsOf(rideLive.train, rideLive.train.car)[rideLive.seat] : null
    if (seatNow && rideLive.space) {
      const sp = rideLive.space
      const want = Math.atan2(sp.dy * seatNow.side, -sp.dx * seatNow.side)
      let diff = want - st.heading
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      st.heading += diff * (1 - Math.exp(-10 * dt))
    }

    // Follow the ground smoothly up and down slopes.
    const gh = f.under ? (f.z ?? 0) : groundAt(map, f.x, f.y)
    st.ground = placed.current ? damp(st.ground, gh, 20, dt) : gh
    if (root.current) {
      root.current.position.set(f.x, st.ground, f.y)
      root.current.rotation.y = st.heading
      // Sitting on the train, the camera's where your eyes are; in the taxi
      // you're the camera.
      root.current.visible = !(rideLive.seat != null && chatView.amount < 0.5) && !(rideView.on && rideView.amount > 0.3) && !selfHidden.current && !sceneView.on
    }
    // Getting into a taxi: the camera swoops down into the back seat.
    const cab = taxiLive.car
    rideView.amount = placed.current ? damp(rideView.amount, rideView.on && cab ? 1 : 0, 2.4, dt) : rideView.on && cab ? 1 : 0
    if (rideView.amount < 0.002 && !rideView.on) rideView.amount = 0
    const ra = rideView.amount
    const re = ra * ra * (3 - 2 * ra)

    // On a station platform, the camera comes down to eye level and, when
    // you step onto the platform, turns to look along it.
    const onPlat = f.under && ug ? ug.platformAt(f.x, f.y, f.z ?? 0) : null
    // In a train car (or sitting in one): the same low camera, looking
    // along the car, kept inside it.
    const car = f.under && rideLive.on && rideLive.space && rideLive.train ? rideLive.space : null
    const plat = onPlat ?? (car ? { station: rideLive.train!.station, frame: { i: rideLive.train!.track, ux: car.dx, uy: car.dy } } : null)
    // At a big window (the sky lounge): eye level too, looking out.
    const vista = !plat && !seat && f.under && ug ? ug.vistaAt(f.x, f.y, f.z ?? 0) : null
    const key = plat ? `${plat.station.id}:${plat.frame.i}` : seat ? `seat:${seat.x},${seat.y}` : vista ? `vista:${vista.ox.toFixed(2)},${vista.oy.toFixed(2)}` : null
    if (key !== onPlatform.current) {
      onPlatform.current = key
      if (vista) {
        const want = Math.atan2(-vista.ox, -vista.oy)
        view.target = view.yaw + Math.atan2(Math.sin(want - view.yaw), Math.cos(want - view.yaw))
      }
      // In a seat: the camera at eye level behind you, toward the board.
      else if (seat) {
        const want = seat.heading + Math.PI
        view.target = view.yaw + Math.atan2(Math.sin(want - view.yaw), Math.cos(want - view.yaw))
      } else if (plat) {
        // Of the two ways along the track, the one nearer where you look.
        const a = Math.atan2(-plat.frame.ux, -plat.frame.uy)
        const turns = [a, a + Math.PI].map((t) => view.yaw + Math.atan2(Math.sin(t - view.yaw), Math.cos(t - view.yaw)))
        view.target = Math.abs(turns[0] - view.yaw) < Math.abs(turns[1] - view.yaw) ? turns[0] : turns[1]
      }
    }
    const eye = !!plat || !!seat || !!vista
    platformView.on = eye
    platformView.amount = placed.current ? damp(platformView.amount, eye ? 1 : 0, 4, dt) : eye ? 1 : 0
    const k = platformView.amount
    const cam = camera as THREE.PerspectiveCamera
    const c = chatView.amount
    // Eased both ways, so it sets off and settles gently.
    const e = c * c * (3 - 2 * c)
    chatView.street = sceneView.on ? sceneView.street : chatOn && !f.under ? { group: [f, ...people], ids: lifeLive.paused, camera: e > 0.65 ? camera.position : null } : null
    const raw = e > 0 ? chatShot(f.x, f.y, st.ground, gx, gy, cam.aspect) : null
    // Eased, so a change of shoulder or the chat boxes moving across glide
    // rather than cut.
    const sm = held.current
    if (!raw) sm.on = false
    else if (!sm.on) {
      sm.on = true
      sm.look.copy(raw.look)
      sm.fov = raw.fov
      sm.yaw = raw.yaw
      sm.across = raw.across
    } else {
      sm.look.lerp(raw.look, 1 - Math.exp(-5 * dt)).normalize()
      sm.fov = damp(sm.fov, raw.fov, 5, dt)
      // Round behind you (an arc), not through your head.
      sm.yaw += Math.atan2(Math.sin(raw.yaw - sm.yaw), Math.cos(raw.yaw - sm.yaw)) * (1 - Math.exp(-4 * dt))
      sm.across = damp(sm.across, raw.across, 4, dt)
    }
    const shot = raw && { ...raw, look: sm.look, fov: sm.fov, yaw: sm.yaw, across: sm.across }
    // The behind camera: eased in and out, and not on platforms, in seats
    // or at windows (those have their own low views).
    chaseView.amount = placed.current ? damp(chaseView.amount, behind() ? 1 : 0, 3, dt) : behind() ? 1 : 0
    const ch0 = chaseView.amount * chaseView.amount * (3 - 2 * chaseView.amount)
    const ch = ch0 * (1 - k)
    const baseFov = FOV + (CHASE_FOV - FOV) * ch
    const fov = ((baseFov + (PLATFORM_FOV - baseFov) * k) * (1 - e) + (shot?.fov ?? FOV) * e) * (1 - re) + RIDE_FOV * re
    const near = (0.5 - 0.3 * Math.max(k, e)) * (1 - re) + 0.05 * re
    if (Math.abs(cam.fov - fov) > 0.05 || Math.abs(cam.near - near) > 0.01) {
      cam.fov = fov
      cam.near = near
      cam.updateProjectionMatrix()
    }
    // The see-through hole shrinks: this close, a big one would eat the
    // walls beside you.
    seeThroughCone.value = (1 - 0.85 * Math.max(e, ch * 0.7)) * (1 - 0.95 * re)
    // With the camera behind you, trees and awnings between it and you open
    // up the same way (aimed at your shoulders).
    if (e < 0.01) chatCut.uAim.value.set(f.x, st.ground + 0.9, f.y)
    chatCut.uCut.value = Math.max(e, ch * 1.1 * (1 - re))
    chatCut.uCam.value.copy(camera.position)

    // Camera: behind and above the player, turned by the view's yaw.
    view.yaw = placed.current ? damp(view.yaw, view.target, 7, dt) : view.target
    let back0 = Math.min(9, Math.max(4.5, distance * 0.3))
    // Don't back through the wall: stay over the platform (or the room, or
    // in the car).
    if (car) {
      const here = carLocal(car, f.x, f.y)
      const x0 = -car.half + here.car * car.carLen + 0.4
      for (let d = 0.25; d <= back0; d += 0.25) {
        const l = carLocal(car, f.x + Math.sin(view.yaw) * d, f.y + Math.cos(view.yaw) * d)
        if (Math.abs(l.across) > 1.15 || l.along < x0 || l.along > x0 + car.carLen - 0.8) {
          back0 = Math.max(0.35, d - 0.3)
          break
        }
      }
    } else if ((plat || seat || vista) && ug) {
      for (let d = 1.5; d <= back0; d += 0.5) {
        if (!ug.inHall(f.x + Math.sin(view.yaw) * d, f.y + Math.cos(view.yaw) * d, f.z ?? 0)) {
          back0 = Math.max(1.5, d - 0.6)
          break
        }
      }
    }
    const low = back0
    const pitch = CAMERA_PITCH + (PLATFORM_PITCH - CAMERA_PITCH) * k
    // The long lens sits further back to frame the same "distance".
    const dist = distance * LENS + (low - distance * LENS) * k
    let back = Math.cos(pitch) * dist
    // Close in, a little higher, to see over the player's head.
    let rise = Math.sin(pitch) * dist * (1 - k) + (PLATFORM_EYE + Math.max(0, 4 - low) * 0.2) * k
    // Under the car's ceiling.
    if (car) rise = Math.min(rise, 1.95)
    // Look at the player's chest from above; on a platform, ahead along it
    // at about head height, so the boards and signs are in view.
    const lookY = 0.8 * (1 - k) + 1.5 * k
    const ahead = back + 8 * k
    look.set(-Math.sin(view.yaw) * ahead, lookY - rise, -Math.cos(view.yaw) * ahead)
    if (ch > 0) {
      // Behind you, a little above head height, looking up the street
      // ahead; zooming moves it closer (almost your own eyes) or further.
      // (On a tall phone screen, a step further back and looking a little
      // lower, so you're not filling the bottom of it.)
      const tall = cam.aspect < 1
      let cb = Math.min(CHASE_MAX, Math.max(CHASE_MIN, distance * 0.14)) * (tall ? 1.3 : 1)
      // Not back into a building (or through a room's wall): come in closer.
      for (let d = 0.5; d <= cb; d += 0.25) {
        const bx = f.x + Math.sin(view.yaw) * d
        const by = f.y + Math.cos(view.yaw) * d
        if (f.under ? ug && !ug.inHall(bx, by, f.z ?? 0) : isBlocked(map, bx, by)) {
          cb = Math.max(0.6, d - 0.45)
          break
        }
      }
      // About 40° down on the street ahead: you stand in the lower middle
      // of the screen, above the captions, with the street beyond you (it
      // used to look further up the street and leave you at the very
      // bottom, under the caption box).
      const cr = 2.6 + 0.85 * cb
      const ca = cb + 2.5
      const cl = new THREE.Vector3(-Math.sin(view.yaw) * ca, (tall ? 0 : 0.6) - cr, -Math.cos(view.yaw) * ca).normalize()
      back += (cb - back) * ch
      rise += (cr - rise) * ch
      look.normalize().multiplyScalar(1 - ch).addScaledVector(cl, ch)
    }
    let yaw = view.yaw
    let across = back
    let up = rise
    if (shot) {
      // From the view above down to the shoulder: swing round the player
      // (the shorter way), closing in on a log scale so the long drop
      // from overhead doesn't rush the last few meters.
      const turn = Math.atan2(Math.sin(shot.yaw - yaw), Math.cos(shot.yaw - yaw))
      yaw += turn * e
      across = Math.exp(Math.log(Math.max(0.1, back)) * (1 - e) + Math.log(shot.across) * e)
      up = Math.exp(Math.log(Math.max(0.1, rise)) * (1 - e) + Math.log(shot.up) * e)
      look.normalize().multiplyScalar(1 - e).addScaledVector(shot.look, e)
    }
    let cx = f.x + Math.sin(yaw) * across
    let cy = st.ground + up
    let cz = f.y + Math.cos(yaw) * across
    // Sitting on the train: your own eyes, looking across the car (drag or
    // Q/E to look around).
    if (seatNow && !shot) {
      cx = f.x - Math.sin(yaw) * 0.32
      cy = st.ground + 1.22
      cz = f.y - Math.cos(yaw) * 0.32
      look.set(-Math.sin(view.yaw), -0.08, -Math.cos(view.yaw))
    }
    camera.position.x += cameraNudge.x
    camera.position.z += cameraNudge.y
    cameraNudge.x = cameraNudge.y = 0
    if (!placed.current) {
      camera.position.set(cx, cy, cz)
      placed.current = true
    } else {
      // Quicker while talking, so the shot holds steady on them.
      // Behind you, the camera stays locked to you (its smoothness comes
      // from the turning); trailing behind made walking feel floaty.
      const rate = (8 + 10 * e) * (1 - ch) + 30 * ch
      // Out of a story scene: cut, don't glide across the street from it.
      if (sceneWas.current && !sceneView.on) camera.position.set(cx, cy, cz)
      camera.position.x = damp(camera.position.x, cx, rate, dt)
      camera.position.y = damp(camera.position.y, cy, rate, dt)
      camera.position.z = damp(camera.position.z, cz, rate, dt)
    }
    // In a car the camera never leaves it, even while easing in from the
    // view above (it'd see the roof, or the tunnel through it).
    if (car && !shot) {
      const l = carLocal(car, camera.position.x, camera.position.z)
      const x0 = -car.half + carLocal(car, f.x, f.y).car * car.carLen + 0.4
      const along = Math.max(x0, Math.min(x0 + car.carLen - 0.8, l.along))
      const across = Math.max(-1.1, Math.min(1.1, l.across))
      if (across !== l.across || along !== l.along || camera.position.y > st.ground + 2.05) {
        const [x, y] = carPoint(car, along, across)
        camera.position.set(x, Math.min(camera.position.y, st.ground + 2.05), y)
      }
    }
    if (re > 0 && cab) {
      // The back seat on the door side, looking ahead (turn the view to
      // look round the cab and out of the side windows).
      const side = cab.curbSide ?? 1
      const eye = carToMap(cab, RIDE_EYE.x * side, RIDE_EYE.z)
      const turn = Math.max(-2.6, Math.min(2.6, Math.atan2(Math.sin(view.yaw - rideView.base), Math.cos(view.yaw - rideView.base))))
      // A little toward the middle, where the road ahead is.
      const yaw2 = cab.heading - turn - side * 0.06
      const pitch2 = -0.07
      camera.position.lerp(new THREE.Vector3(eye.x, cab.z + RIDE_EYE.y, eye.y), re)
      look.normalize().multiplyScalar(1 - re).addScaledVector(new THREE.Vector3(Math.sin(yaw2) * Math.cos(pitch2), Math.sin(pitch2), Math.cos(yaw2) * Math.cos(pitch2)), re)
    }
    lookAt.copy(camera.position).add(look)
    // A story scene's own shot: cut to it, whatever the rest was doing.
    sceneWas.current = sceneView.on
    if (sceneView.on && sceneView.fov) {
      camera.position.set(sceneView.x, sceneView.z, sceneView.y)
      lookAt.set(sceneView.lookX, sceneView.lookZ, sceneView.lookY)
      cam.fov = sceneView.fov
      cam.near = 0.1
      cam.updateProjectionMatrix()
      chatCut.uCut.value = 0
      seeThroughCone.value = 0.05
    }
    camera.lookAt(lookAt)
    // In a crowd the shot can end up right behind you, your head over
    // theirs: then step out of the picture (like strangers in front of a
    // low camera), and back in once they're clear.
    selfHidden.current = shot && e > 0.6 ? blocksSpeaker(camera.position, f.x, f.y, st.ground, selfHidden.current) : false

    // (Also after an elevator ride: the floor you're on changed.)
    if (Math.hypot(f.x - st.lastX, f.y - st.lastY) > 1 || st.lastUnder !== !!f.under || Math.abs((f.z ?? 0) - st.lastZ) > 2) {
      st.lastX = f.x
      st.lastZ = f.z ?? 0
      st.lastY = f.y
      st.lastUnder = !!f.under
      onMove(f.x, f.y, !!f.under)
    }
  })

  return (
    <group ref={root}>
      {/* soft blob shadow so the player reads even in building shade */}
      <FootShadow height={0.1} />
      {/* The modeled person made in the creator. */}
      <Suspense fallback={null}>
        <Person3D avatar={avatar} gesture={wave ? 'Wave' : null} gestureKey={wave} drive={() => ({ speed: s.current.speed, sit: !!classSeat.now || rideLive.seat != null })} />
      </Suspense>
    </group>
  )
}
