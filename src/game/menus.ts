// What you can order at the walk-ins with a real menu, and how you order
// there: a ticket machine (AFURI, Ichiran), a register (7-Eleven,
// Frijoles), the bar (BrewDog) or your table (Hard Rock). Ant 'n Bee has
// its own bar menu (BarMenu.tsx).
//
// Shared by the game and the Worker: an item's id is `menu:<place>:<n>`,
// and shop.ts prices it from here, so the price the card is charged is
// always the one on the menu.

import afuri from './interiors/afuri.json'
import brewdog from './interiors/brewdog.json'
import frijoles from './interiors/frijoles.json'
import hardrock from './interiors/hardrock.json'
import ichiran from './walkins/ichiran.json'
import konbini from './walkins/konbini.json'

export interface MenuItem {
  ja: string
  /** Reading, where the menu gives one (the rest get furigana from the dictionary). */
  kana?: string
  en: string
  yen: number
  /** The house favourite. */
  star?: boolean
}

/** How you order, which sets what's said and the order of things. */
export type OrderHow = 'ticket' | 'register' | 'bar' | 'table'

export interface Menu {
  how: OrderHow
  /** The panel's title, e.g. "AFURI · 券売機". */
  title: string
  /** Groups of the menu, each a run of items. */
  groups: { ja: string; en: string; from: number; to: number }[]
  items: MenuItem[]
  /** A line under the list (when the prices are from, how it works). */
  note?: string
}

const yenOf = (s: string) => Number(s.replace(/[^\d]/g, ''))

function build(how: OrderHow, title: string, parts: { ja: string; en: string; items: MenuItem[] }[], note?: string): Menu {
  const items: MenuItem[] = []
  const groups: Menu['groups'] = []
  for (const p of parts) {
    groups.push({ ja: p.ja, en: p.en, from: items.length, to: items.length + p.items.length })
    items.push(...p.items)
  }
  return { how, title, groups, items, note }
}

export const MENUS: Record<string, Menu> = {
  afuri: build(
    'ticket',
    'AFURI · 券売機',
    [{ ja: 'メニュー', en: 'Menu', items: afuri.menu.map((m) => ({ ja: m.ja, kana: m.kana, en: m.en, yen: m.yen, star: 'star' in m ? !!m.star : undefined })) }],
    afuri.menuNote,
  ),
  ichiran: build(
    'ticket',
    '一蘭 · 券売機',
    [{ ja: '食券', en: 'Meal tickets', items: ichiran.tickets.map(([ja, en, y]) => ({ ja: String(ja), en: String(en), yen: Number(y) })) }],
    'Buy a ticket at the machine, then fill in the order sheet in your booth (flavour, richness, garlic, noodles...).',
  ),
  konbini: build('register', 'セブン-イレブン · レジ', [{ ja: '商品', en: 'In the shop', items: konbini.goods.map(([ja, en, y]) => ({ ja: String(ja), en: String(en), yen: Number(y) })) }]),
  frijoles: build(
    'register',
    'Frijoles · レジ',
    [
      { ja: 'メニュー', en: 'Menu', items: frijoles.menu.map(([ja, en, y]) => ({ ja, en, yen: yenOf(y) })) },
      { ja: 'ドリンク', en: 'Drinks', items: frijoles.drinks.map(([ja, en, y]) => ({ ja, en, yen: yenOf(y) })) },
    ],
    'Pick a filling on the line (チキン, カルニタス, ステーキ, ベジ), then pay at the register.',
  ),
  brewdog: build('bar', 'BrewDog · Bar', [
    {
      ja: 'タップ',
      en: 'On tap',
      items: brewdog.taps.flatMap((t) => t.sizes.map((s, i) => ({ ja: `${t.ja}（${s}パイント）`, en: `${t.en}, ${s} pint (${t.abv}%)`, yen: t.yen[i] }))),
    },
  ]),
  hardrock: build('table', 'Hard Rock Cafe · Menu', [{ ja: 'メニュー', en: 'Menu', items: hardrock.dishes.map((d) => ({ ja: d.ja, en: d.en, yen: d.yen })) }]),
}

/** `menu:<place>:<n>` → that place's item n. */
export function menuItem(id: string): { place: string; n: number; item: MenuItem } | null {
  const m = /^menu:([a-z]+):(\d{1,3})$/.exec(id)
  if (!m) return null
  const item = MENUS[m[1]]?.items[Number(m[2])]
  return item ? { place: m[1], n: Number(m[2]), item } : null
}
