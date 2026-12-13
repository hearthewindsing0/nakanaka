// What a Tokyo taxi charges, the way the meter works it out. Fares for the
// 23 wards (and Musashino and Mitaka) from 20 April 2026 (Tokyo Taxi
// Association notice of 3 April 2026; MLIT approval of 19 March 2026):
//   初乗り   ¥500 for the first 1.0 km
//   加算     ¥100 for every 232 m after that
//   時間距離 ¥100 for every 1 min 25 s spent at 10 km/h or slower (lights,
//            jams), counted on the same meter as the distance
//   深夜     22:00 to 5:00 costs 20% more (2割増): the meter counts each
//            distance and time step 1.2 times as fast, so steps stay ¥100.
// Shared by the game (the meter on the dashboard) and the Worker (which
// prices the ride itself when the card pays for it, see shop.ts).

export const FLAG_YEN = 500
export const FLAG_M = 1000
export const STEP_YEN = 100
export const STEP_M = 232
/** Seconds at a crawl that count as one step. */
export const STEP_S = 85
/** At or under this speed (m/s), time counts instead of distance. */
export const CRAWL = 10 / 3.6
export const NIGHT_RATE = 1.2

/** Whether a Tokyo hour (0-24) is in the late-night surcharge. */
export const isNight = (hour: number) => hour >= 22 || hour < 5

/** The fare for meters driven and seconds spent crawling. */
export function fareOf(meters: number, crawlS: number, night: boolean) {
  const k = night ? NIGHT_RATE : 1
  // Time at a crawl, as the distance it counts for.
  const run = (Math.max(0, meters) + (Math.max(0, crawlS) * STEP_M) / STEP_S) * k
  if (run <= FLAG_M) return FLAG_YEN
  return FLAG_YEN + STEP_YEN * Math.ceil((run - FLAG_M) / STEP_M - 1e-9)
}

/** The longest ride the card will pay for, in meters (the map is about
 *  2 km across; a long way round is still well under this). */
export const MAX_RIDE_M = 20000
