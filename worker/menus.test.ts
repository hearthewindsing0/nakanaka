import { describe, expect, it } from 'bun:test'
import { MENUS } from '../src/game/menus'
import { priceOf } from '../src/game/shop'

describe('walk-in menus', () => {
  it('every item has a name, an English line and a price', () => {
    for (const [place, m] of Object.entries(MENUS)) {
      expect(m.items.length).toBeGreaterThan(0)
      m.items.forEach((it, n) => {
        expect(it.ja.length).toBeGreaterThan(0)
        expect(it.en.length).toBeGreaterThan(0)
        expect(it.yen).toBeGreaterThan(0)
        // The Worker charges what the menu says.
        expect(priceOf(`menu:${place}:${n}`)?.yen).toBe(it.yen)
      })
    }
  })
  it('prices only what is on a menu', () => {
    expect(priceOf('menu:afuri:0')?.yen).toBe(980)
    expect(priceOf('menu:afuri:99')).toBeNull()
    expect(priceOf('menu:nowhere:0')).toBeNull()
    expect(priceOf('menu:afuri:-1')).toBeNull()
  })
})
