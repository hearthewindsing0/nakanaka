// Where a story scene stands you, apart from the staging so the game can
// put you there without loading it: in the place's local meters [a, b]
// (interiors/antnbee.ts toMap), with the height of the floor.

/** On the pavement by Ant 'n Bee's stairs. The street runs along a, and the
 *  crossing (and the station) is toward -a. */
export const OUTSIDE: [number, number] = [0.45, -1.8]
/** On the pavement outside Kamasutra, where the touts stop you. */
export const TOUTED: [number, number] = [-1.9, -2]

/** `up`: above (or below) the place's own floor height (Interior.z). `start`:
 *  a scene begins out in the street. */
export const SPOTS: Record<string, { in: [number, number]; up: number; out: [number, number]; street?: boolean }> = {
  antnbee: { in: [3.4, 4.3], up: 0, out: OUTSIDE },
  kamasutra: { in: [6.0, 4.5], up: 9, out: TOUTED, street: true },
}
