import { expect, it } from 'bun:test'
import { addBody, BODY_R, newDodge, steer, tickBodies } from '../src/game/bodies'
import { inChatShot, type StreetChat } from '../src/game/streetChat'

const chat: StreetChat = {
  group: [{ x: 0, y: -0.6 }, { x: 0, y: 0.6 }],
  ids: new Set(['speaker']),
  camera: { x: 1.6, z: -3 },
}
const dt = 1 / 30

it('keeps both streams moving around the speakers on a busy pavement', () => {
  const walkers = Array.from({ length: 16 }, (_, i) => {
    const dir = i % 2 ? 1 : -1
    return { id: String(i), dir, x: -dir * (4 + Math.floor(i / 2) * 1.6), speed: 1.1 + 0.2 * Math.sin(i * 2), dodge: newDodge() }
  })
  let clearance = Infinity
  let turns = 0
  for (let frame = 0; frame < 30 / dt; frame++) {
    tickBodies(frame)
    addBody('player', 0, -0.6)
    addBody('speaker', 0, 0.6)
    for (const w of walkers) {
      const { dodge, dir, speed, id } = w
      w.x += dir * speed * dodge.slow * dt
      const action = steer(dodge, id, w.x, dodge.o, dir, 0, 0, 1, speed, BODY_R, dt, (_, dy) => Math.abs(dodge.o + dy) <= 1.4, chat)
      if (action === 'turn') turns++
      if (Math.abs(w.x) < 0.6) clearance = Math.min(clearance, Math.abs(dodge.o) - 0.6)
      addBody(id, w.x, dodge.o, BODY_R, undefined, dir * speed * dodge.slow, 0, true)
    }
  }
  expect(turns).toBe(0)
  expect(clearance).toBeGreaterThan(2 * BODY_R)
  for (const w of walkers) expect(w.x * w.dir).toBeGreaterThan(3)
})

it('takes the open side, or turns back before reaching a fully blocked conversation', () => {
  const d = newDodge()
  steer(d, 'walker', -2, 0, 1, 0, 0, 1, 1.3, BODY_R, dt, (_, dy) => dy > 0, chat)
  expect(d.o).toBeGreaterThan(0)
  expect(steer(newDodge(), 'walker', -2, 0, 1, 0, 0, 1, 1.3, BODY_R, dt, () => false, chat)).toBe('turn')
  expect(steer(newDodge(), 'walker', -2, 0, 1, 0, 0, 1, 1.3, BODY_R, dt, () => false, null)).toBeUndefined()
})

it('protects each face and the player from either shoulder and leaves the background visible', () => {
  const group = [...chat.group, { x: 2, y: 0.6 }]
  const shot = { ...chat, group, ids: new Set(['speaker', 'friend']) }
  for (const x of [-1.6, 1.6]) {
    shot.camera = { x, z: -3 }
    for (const p of group) expect(inChatShot(shot, 'walker', (x + p.x) / 2, (-3 + p.y) / 2)).toBe(true)
    expect(inChatShot(shot, 'friend', 2, 0.6)).toBe(false)
    expect(inChatShot(shot, 'walker', 0, 3)).toBe(false)
    expect(inChatShot(shot, 'walker', x, -5)).toBe(false)
  }
  expect(inChatShot(null, 'walker', 0, 0)).toBe(false)
  expect(inChatShot({ ...shot, camera: null }, 'walker', 0, 0)).toBe(false)
})
