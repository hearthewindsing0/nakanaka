// Where a story scene stands you, apart from the staging so the game can
// put you there without loading it: in the place's local meters [a, b]
// (interiors/antnbee.ts toMap), with the height of the floor.

/** On the pavement by Ant 'n Bee's stairs. The street runs along a, and the
 *  crossing (and the station) is toward -a. */
export const OUTSIDE: [number, number] = [0.45, -1.8]
/** On the pavement outside Kamasutra, where the touts stop you. */
export const TOUTED: [number, number] = [-1.9, -2]

/** The seats at AFURI's counter that are yours and Sean's, and one either
 *  side (interiors/casts.ts keys; numbers from the window). */
export const RAMEN_SEATS = ['seat-7', 'seat-8', 'seat-9', 'seat-10']

/** Sean's table at Gonpachi, and the one the camera looks over
 *  (walkins/gonpachi.ts cast keys). */
export const DINNER_TABLE = ['waiter-1', ...['g32', 'g27'].flatMap((g) => [0, 1, 2, 3].map((i) => `${g}-${i}`))]

/** `up`: above (or below) the place's own floor height (Interior.z). `start`:
 *  a scene begins out in the street. `pin`: where it is on the map (meters),
 *  for getting there before its building is loaded. */
export const SPOTS: Record<string, { in: [number, number]; up: number; out: [number, number]; street?: boolean; pin?: [number, number] }> = {
  antnbee: { in: [3.4, 4.3], up: 0, out: OUTSIDE },
  kamasutra: { in: [6.0, 4.5], up: 9, out: TOUTED, street: true },
  // In the aisle by the door; Sean's table is at a 1, b 6.8.
  gonpachi: { in: [1.85, 3.4], up: 0, out: [0, -2], pin: [230.2, 836.5] },
  // In the aisle behind your stools.
  afuri: { in: [-0.2, 6.4], up: 0, out: [0, -1.8], pin: [1137, 931.1] },
  // Unit 212, on 2F (walkins/residia.ts): Sean's place, in the story.
  residia: { in: [4.9, 5.6], up: 3, out: [0, -1.8], pin: [1431.6, 552.1] },
}
