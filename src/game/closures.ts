// Closed for maintenance (Henry, 2026-12-14): for now the Hibiya Line only
// runs between Roppongi and Naka-meguro (the stations between are closed
// and trains run through them; hibiya.ts OPEN), the Roppongi platform for
// Kita-senju has no service, and the Toei Oedo Line is shut. Closed
// platforms get no trains (trains.ts departures), their boards say why,
// and the Oedo Line's ticket gates won't let you in.
import { CLOSED_NOTE, HIBIYA, ROPPONGI, terminus } from './hibiya'
import type { Station } from './station'

/** Whole stations with no service. */
export const CLOSED_STATIONS = new Set(['E23'])

/** A platform with no trains. */
export function platformClosed(station: Station, platform: number) {
  if (CLOSED_STATIONS.has(station.id)) return true
  if (station.id === HIBIYA[ROPPONGI].ref) {
    // Toward Kita-senju: nothing past Roppongi is open.
    const next = station.platforms[platform]?.next
    return terminus(1) === ROPPONGI && next === HIBIYA[ROPPONGI + 1].ja
  }
  return false
}

/** What the boards and signs say on a closed platform, or null. */
export function closedNote(station: Station, platform: number): { ja: string; en: string } | null {
  if (!platformClosed(station, platform)) return null
  if (CLOSED_STATIONS.has(station.id)) return { ja: `${station.line.ja}は${CLOSED_NOTE.ja}`, en: `${station.line.en}: ${CLOSED_NOTE.en.toLowerCase()}` }
  return { ja: `北千住方面は${CLOSED_NOTE.ja}　中目黒方面をご利用ください`, en: `Toward Kita-senju: ${CLOSED_NOTE.en.toLowerCase()}. Trains for Naka-meguro run from the other platform.` }
}

/** Turned away at a closed line's ticket gates. */
export function gateClosedNote(station: string) {
  return CLOSED_STATIONS.has(station) ? { ja: '大江戸線は工事のため運休中です', en: 'The Oedo Line is closed for maintenance. No trains are running.' } : null
}
