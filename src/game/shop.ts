// What things cost in the game, and the charge packs that turn real money
// into game yen on the カエルカード (KAERU card), the game's tap-to-pay IC
// card. Shared by the game and the Worker: the Worker prices every payment
// from this list itself, so a player can't send their own prices.
//
// Prices are real Tokyo prices (a ride costs what it costs at Roppongi), so
// reading them is practice too. Only the charge packs are made up.

import { ANTNBEE } from './interiors/antnbee'
import { menuItem } from './menus'
import { fareOf, MAX_RIDE_M } from './taxi/fare'

/** Yen a new card starts with, so everyone can try it before paying:
 *  enough for a first evening (a couple of beers at Ant 'n Bee, a bowl
 *  of ramen, a train ride), not just one large beer. */
export const STARTER_YEN = 3000

/** Real money in, game yen out. `cents`: US cents through Stripe. Stripe
 *  keeps about 30¢ + 2.9% of each, so packs under $2 don't pay. */
export const PACKS = [
  { id: 's', yen: 3000, cents: 199 },
  { id: 'm', yen: 10000, cents: 499 },
  { id: 'l', yen: 30000, cents: 999, tag: 'Best value' },
] as const
export type PackId = (typeof PACKS)[number]['id']
export const packOf = (id: string) => PACKS.find((p) => p.id === id)

/** The most a card can hold, like a real Suica or PASMO (¥20,000), plus
 *  room for the biggest pack. */
export const MAX_BALANCE = 50000

/** Shortest subway ride with an IC card, adults: ¥178 on Tokyo Metro and
 *  Toei (paper tickets are ¥180). Charged when you tap in. */
export const FARE_YEN = 178

/** One live AI reply on the game's key, once the day's free ones are used
 *  up (worker/npc-reply.ts). A reply costs the game about $0.0005. */
export const AI_REPLY_YEN = 10

/** A prepaid Japanese phone at the phone shop, on a shop campaign price
 *  (real shops shout キャンペーン prices too). Kept under the starter balance
 *  so nobody has to pay real money to get a number and meet people. */
export const PHONE_YEN = 500

/** Just a SIM card, for an unlocked phone you brought (same campaign). */
export const SIM_YEN = 300

/** The most a ぼったくり bill can take from the KAERU card: card yen may be
 *  real money, so the shock is in the story, not the wallet. */
export const KAMASUTRA_BILL_YEN = 8000

/** One thing to pay for, by id:
 *    fare:H04           a subway ride from that station number
 *    ai:reply           one live AI reply (AI_REPLY_YEN)
 *    antnbee:<size>     a beer at Ant 'n Bee, by glass size
 *    menu:<place>:<n>   item n on a walk-in's menu (menus.ts)
 *    phone:prepaid      a prepaid Japanese phone (PHONE_YEN)
 *    phone:sim          a prepaid SIM card only (SIM_YEN)
 *    kamasutra:bill     the club's padded bill, capped (KAMASUTRA_BILL_YEN)
 *    kamasutra:bill-fair  the bill after arguing it down (¥3,500)
 *    taxi:<m>:<s>:<d|n> a taxi ride on the meter: meters driven, seconds
 *                       at a crawl, day or late night (taxi/fare.ts). The
 *                       game's meter counts these; the price is worked out
 *                       here from them, never sent.
 *  Null for anything else. */
export function priceOf(item: string): { yen: number; ja: string; en: string } | null {
  // Kamasutra's padded bill: what you see is the real ぼったくり shock, but
  // the card is only ever charged this much (story/tout.ts).
  if (item === 'kamasutra:bill') return { yen: KAMASUTRA_BILL_YEN, ja: 'カーマスートラ お会計', en: 'Kamasutra bill (capped)' }
  if (item === 'kamasutra:bill-fair') return { yen: 3500, ja: 'カーマスートラ お会計', en: 'Kamasutra bill (argued down)' }
  if (item === 'phone:prepaid') return { yen: PHONE_YEN, ja: 'プリペイド携帯', en: 'Prepaid phone' }
  if (item === 'phone:sim') return { yen: SIM_YEN, ja: 'プリペイドSIM', en: 'Prepaid SIM card' }
  const taxi = /^taxi:(\d{1,5}):(\d{1,4}):([dn])$/.exec(item)
  if (taxi) {
    const m = Number(taxi[1])
    if (m > MAX_RIDE_M) return null
    return { yen: fareOf(m, Number(taxi[2]), taxi[3] === 'n'), ja: 'タクシー', en: `Taxi ride (${(m / 1000).toFixed(1)} km)` }
  }
  if (item === 'ai:reply') return { yen: AI_REPLY_YEN, ja: '会話', en: 'Conversation reply' }
  const fare = /^fare:([A-Z]{1,2}\d{2})$/.exec(item)
  if (fare) return { yen: FARE_YEN, ja: `乗車 ${fare[1]}`, en: `Subway ride from ${fare[1]}` }
  const dish = menuItem(item)
  if (dish) return { yen: dish.item.yen, ja: dish.item.ja, en: dish.item.en }
  const beer = /^antnbee:([a-z])$/.exec(item)
  if (beer) {
    const size = ANTNBEE.sizes.find((s) => s.id === beer[1])
    if (size) return { yen: size.yen, ja: 'アントンビー', en: `Ant 'n Bee: ${size.en.split(',')[0]} beer` }
  }
  return null
}

/** "¥1,234" */
export const yen = (n: number) => `¥${n.toLocaleString('en-US')}`
/** "$4.99" */
export const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`
