// A lighter render budget for phones and tablets (and low-memory
// computers): their GPUs share a few GB with everything else, and iOS kills
// a tab that takes too much.
const nav = typeof navigator === 'undefined' ? null : (navigator as Navigator & { deviceMemory?: number })
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
// ?quality=low or ?quality=high forces it, for testing.
const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('quality')

export const LOW_POWER = forced ? forced === 'low' : coarse || (nav?.deviceMemory ?? 8) <= 4

// ?crowd=1.5 overrides the crowd density, for testing.
const crowdParam = typeof location === 'undefined' ? null : Number(new URLSearchParams(location.search).get('crowd')) || null
// ?detailshadows=0 or 1 overrides whether small details cast shadows, for testing.
const detailShadowsParam = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('detailshadows')

export const QUALITY = LOW_POWER
  ? {
      /** Highest device pixel ratio drawn (phones are often 3). */
      maxDpr: 1.5,
      /** Shadow map size. */
      shadowMap: 1024,
      /** drei SoftShadows (PCSS): many shadow-map reads per pixel. */
      softShadows: false,
      /** How many passers-by a full street holds, times the phone count
       *  (Crowd.tsx: one walker per 25 m of busy sidewalk). */
      crowd: crowdParam ?? 1,
      /** Screen effects (PostFx.tsx: ambient occlusion, night bloom). */
      post: false,
      /** Small details cast shadows: facade parts (AC units, balconies, roof
       *  tanks) and the planter hedges. There are thousands of them, and the
       *  shadow pass draws every one a second time for a few dark specks. */
      detailShadows: detailShadowsParam ? detailShadowsParam === '1' : false,
      /** How far small details and the crowd are drawn (lod.ts), times the
       *  camera's distance: 2.2 is where the fog starts. */
      reach: 2.35,
    }
  : // Desktops draw a properly busy street: one walker per 10 m at peak.
    { maxDpr: 2, shadowMap: 2048, softShadows: true, crowd: crowdParam ?? 3.5, post: true, detailShadows: detailShadowsParam ? detailShadowsParam === '1' : true, reach: 2.6 }
