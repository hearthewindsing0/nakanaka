import { expect, it } from 'bun:test'
import { crossingsOnRoad } from '../src/game/crossings'
import { overlap } from '../src/game/vehicleSpace'

it('keeps both ends of every diagonal stripe inside the road', () => {
  const runs = crossingsOnRoad({
    roads: [{ t: 'primary', p: [-20, 0, 20, 0], w: 10, s: 3, b: 0 }],
    paths: [{ t: 'crossing', p: [-10, -10, 10, 10], w: 2 }],
  })
  expect(runs).toHaveLength(1)
  const { p, w } = runs[0]
  expect(w).toBe(4)
  expect(p[1]).toBeLessThan(-3)
  expect(p.at(-1)).toBeGreaterThan(3)
  for (let i = 1; i < p.length; i += 2) expect(Math.abs(p[i]) + w / Math.sqrt(8)).toBeLessThan(5)
})

it('checks the full turning footprint, including the side of a stopped car', () => {
  const car = { kind: 'sedan' as const, x: 0, y: 0, z: 0, len: 4.6, heading: 0 }
  const turn = { ...car, x: 2.5, heading: Math.PI / 3 }
  expect(overlap(car, turn)).toBe(true)
  expect(overlap(turn, car)).toBe(true)
  expect(overlap(car, { ...turn, heading: 0 })).toBe(false)
  expect(overlap(car, { ...turn, z: 5 })).toBe(false)
  expect(overlap(car, { ...car, y: 4 })).toBe(true)
})
