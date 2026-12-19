// Which map area to play: ?area=<id> (an areas/<id>.json that has been
// built), Roppongi by default. Scripts (Voice lines, Dictionary) import
// this through passersby.ts in Bun, where there is no location.
const search = typeof location === 'undefined' ? '' : location.search
const param = new URLSearchParams(search).get('area') ?? ''
export const AREA_ID = /^[a-z0-9-]+$/.test(param) ? param : 'roppongi'
