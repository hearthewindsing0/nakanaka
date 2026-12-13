// The reference map: one HTML page (not part of the game) that shows every
// map area's bounds, every place you can walk into, Henry's favourite places
// and the hand-made landmarks, over the real streets.
//
//   bun run reference-map            → reference-map/index.html
//
// It reads, for each areas/<id>.json:
//   - data/places/walk-ins.json        the walk-in places (add new ones here)
//   - data/places/<id>.json            Henry's favourite places
//   - data/places/<id>.landmarks.json  the hand-made landmarks
//   - data/<id>.osm.json               streets, buildings, parks, water and
//                                      station exits (`bun run data:pull sources`;
//                                      without it the area is drawn without streets)
//
// It warns when the game builds a walk-in (a landmark with an `interior`, a
// station in scripts/stations.mjs, a place in scripts/interiors.mjs) that
// walk-ins.json doesn't list, so the map can't quietly fall behind.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { frameToLatLon } from './geo.mjs'

const root = new URL('../', import.meta.url)
const read = (p) => readFileSync(new URL(p, root), 'utf8')
const readJson = (p) => JSON.parse(read(p))
const has = (p) => existsSync(new URL(p, root))

const M_PER_DEG_LAT = 110574
const r1 = (v) => Math.round(v * 10) / 10

const walkIns = readJson('data/places/walk-ins.json').walkIns
const warnings = []

const areaIds = readdirSync(new URL('areas/', root))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5))
  .sort((a, b) => (a === 'roppongi' ? -1 : b === 'roppongi' ? 1 : a.localeCompare(b)))

const ROAD = {
  motorway: 1, trunk: 1, primary: 1, secondary: 2, tertiary: 2,
  motorway_link: 2, trunk_link: 2, primary_link: 2, secondary_link: 2, tertiary_link: 3,
  unclassified: 3, residential: 3, living_street: 3, pedestrian: 4, service: 4,
}

/** The station exit number from an entrance's tags (as scripts/stations.mjs). */
function exitRef(tags) {
  if (tags.ref) return tags.ref
  const tries = [
    [tags.name, /([0-9]+[a-z]?)\s*[番版]?\s*(出口|出入口)/i],
    [tags['name:en'], /exit\s*([0-9]+[a-z]?)/i],
    [tags['name:en'], /entrada\s*([0-9]+[a-z]?)/i],
  ]
  for (const [s, re] of tries) {
    const m = s?.match(re)
    if (m) return m[1].toLowerCase()
  }
  return ''
}

function buildArea(id) {
  const a = readJson(`areas/${id}.json`)
  a.rotationDeg ??= 0
  const mLon = 111320 * Math.cos((a.center.lat * Math.PI) / 180)
  // Local meters around the center: x east, y south (screen down).
  const local = (lat, lon) => [r1((lon - a.center.lon) * mLon), r1(-(lat - a.center.lat) * M_PER_DEG_LAT)]
  const frame = [
    [0, 0],
    [a.width, 0],
    [a.width, a.height],
    [0, a.height],
  ].map(([x, y]) => frameToLatLon(a, x, y))
  const half = Math.hypot(a.width, a.height) / 2 + 150
  const near = ([x, y]) => Math.abs(x) < half && Math.abs(y) < half

  const osmPath = `data/${id}.osm.json`
  const osm = has(osmPath) ? readJson(osmPath) : null
  const byId = new Map((osm?.elements ?? []).map((e) => [`${e.type}/${e.id}`, e]))
  const where = (e) => {
    if (!e) return null
    if (e.pos) return e.pos
    const g = e.geom ?? e.members?.flatMap((m) => m.geom ?? [])
    if (!g?.length) return null
    return [g.reduce((s, p) => s + p[0], 0) / g.length, g.reduce((s, p) => s + p[1], 0) / g.length]
  }

  // Streets, buildings, parks and water as SVG path data in local meters.
  const layers = { park: [], water: [], building: [], road1: [], road2: [], road3: [], road4: [], foot: [], river: [] }
  const path = (g, close) => {
    const pts = []
    for (const [lat, lon] of g) {
      const p = local(lat, lon)
      const q = pts[pts.length - 1]
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= 1) pts.push(p)
    }
    if (pts.length < 2 || !pts.some(near)) return null
    return 'M' + pts.map((p) => p.join(' ')).join('L') + (close ? 'Z' : '')
  }
  for (const e of osm?.elements ?? []) {
    const t = e.tags ?? {}
    const g = e.geom
    if (!g) continue
    let layer = null
    let close = false
    if (t.highway && ROAD[t.highway] && t.tunnel !== 'yes' && t.layer !== '-1') layer = `road${ROAD[t.highway]}`
    else if (t.highway === 'footway' || t.highway === 'steps' || t.highway === 'path') layer = 'foot'
    else if (t.building) [layer, close] = ['building', true]
    else if (t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'grass' || t.landuse === 'cemetery') [layer, close] = ['park', true]
    else if (t.natural === 'water') [layer, close] = ['water', true]
    else if (t.waterway === 'river' || t.waterway === 'canal') layer = 'river'
    if (!layer) continue
    const d = path(g, close)
    if (d) layers[layer].push(d)
  }
  for (const k of Object.keys(layers)) layers[k] = layers[k].join('')

  // Henry's favourite places.
  const favFile = `data/places/${id}.json`
  const favs = (has(favFile) ? readJson(favFile).places : []).map((p) => {
    const ll = (p.osm && byId.get(`node/${p.osm}`)?.pos) ?? (p.lat != null ? [p.lat, p.lon] : null)
    return {
      id: p.id, ja: p.ja, en: p.en, kind: p.kind, status: p.status ?? 'unknown', years: p.years ?? '',
      precision: p.precision ?? '', address: p.address ?? '', note: p.note ?? '',
      at: ll ? local(...ll) : null, ll,
    }
  })

  // Landmarks.
  const lmFile = `data/places/${id}.landmarks.json`
  const landmarks = (has(lmFile) ? readJson(lmFile).landmarks : []).map((l) => {
    const el = l.osm ? byId.get(`${l.osmType ?? 'node'}/${l.osm}`) : null
    const ll = where(el) ?? (l.lat != null ? [l.lat, l.lon] : null)
    const door = l.door ? [l.door.lat, l.door.lon] : null
    return { id: l.id, ja: l.ja, en: l.en, kind: l.life, note: l.note ?? '', interior: l.interior ?? '', model: l.model ?? '', at: ll ? local(...ll) : null, ll, door }
  })
  for (const l of landmarks) {
    if (l.interior && !walkIns.some((w) => w.area === id && w.landmark === l.id)) warnings.push(`${id}: landmark "${l.id}" has an interior but no entry in walk-ins.json`)
    if (!l.at) warnings.push(`${id}: landmark "${l.id}" has no position (no OSM snapshot? run bun run data:pull sources)`)
  }

  // Walk-ins.
  const walks = walkIns
    .filter((w) => w.area === id)
    .map((w) => {
      let ll = w.lat != null ? [w.lat, w.lon] : null
      if (w.landmark) {
        const l = landmarks.find((x) => x.id === w.landmark)
        if (!l) warnings.push(`${id}: walk-in "${w.id}" names landmark "${w.landmark}", which isn't in ${lmFile}`)
        ll = l?.door ?? l?.ll ?? ll
      }
      if (w.place) {
        const p = favs.find((x) => x.id === w.place)
        if (!p) warnings.push(`${id}: walk-in "${w.id}" names place "${w.place}", which isn't in ${favFile}`)
        ll = p?.ll ?? ll
      }
      let exits = []
      if (w.station && osm) {
        const name = w.station
        const nameEn = osm.elements.find((e) => e.tags?.railway === 'station' && e.tags.name === name)?.tags['name:en'] ?? ''
        const seen = new Set()
        exits = osm.elements
          .filter((e) => e.type === 'node' && e.tags?.railway === 'subway_entrance')
          .filter((e) => {
            const s = e.tags.name ?? ''
            return s === name || s.startsWith(name + '駅') || (nameEn && (s === nameEn || s.startsWith(nameEn + ' ') || s.startsWith(nameEn + ',')))
          })
          .map((e) => ({ ref: exitRef(e.tags), at: local(...e.pos) }))
          .filter((x) => x.ref && (!w.exits || w.exits.includes(x.ref)) && !seen.has(x.ref) && seen.add(x.ref))
          .sort((p, q) => p.ref.localeCompare(q.ref, 'en', { numeric: true }))
      }
      const missing = (w.exits ?? []).filter((r) => !exits.some((x) => x.ref === r))
      if (!ll) warnings.push(`${id}: walk-in "${w.id}" has no position`)
      return { ...w, at: ll ? local(...ll) : null, exits, missingExits: osm ? missing : [] }
    })

  return {
    id, name: a.name, nameEn: a.nameEn, note: a.note ?? '', width: a.width, height: a.height,
    rotationDeg: a.rotationDeg, center: a.center,
    frame: frame.map((ll) => local(...ll)),
    corners: frame.map(([lat, lon]) => [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5]),
    spawn: a.spawn ? local(a.spawn.lat, a.spawn.lon) : null,
    spawnNote: a.spawnNote ?? '',
    streets: !!osm, osmDate: osm?.fetchedAt ?? '',
    layers, favs, landmarks, walks,
  }
}

const areas = areaIds.map(buildArea)

// Walk-ins the game builds that the list doesn't have.
for (const m of read('scripts/stations.mjs').matchAll(/^ {2}([A-Z]\d{2}): \{/gm)) {
  if (!walkIns.some((w) => w.lines?.some((l) => l.ref === m[1]))) warnings.push(`scripts/stations.mjs builds station ${m[1]}, which walk-ins.json doesn't list`)
}
for (const m of read('scripts/interiors.mjs').matchAll(/^ {4}id: '([\w-]+)'/gm)) {
  if (!walkIns.some((w) => w.id === m[1])) warnings.push(`scripts/interiors.mjs builds "${m[1]}", which walk-ins.json doesn't list`)
}
for (const w of walkIns) if (!areaIds.includes(w.area)) warnings.push(`walk-in "${w.id}" is in area "${w.area}", which has no areas/${w.area}.json`)

const built = new Date().toISOString().slice(0, 10)
const data = { built, areas, warnings }
const json = JSON.stringify(data).replace(/</g, '\\u003c')
const template = read('scripts/reference-map.html')
const html = template.replace('/*DATA*/null', () => json)
mkdirSync(new URL('reference-map/', root), { recursive: true })
writeFileSync(new URL('reference-map/index.html', root), html)

const kb = Math.round(html.length / 1024)
console.log(`reference-map/index.html (${kb} KB): ${areas.map((a) => `${a.id} ${a.walks.length} walk-ins, ${a.favs.length} favourites, ${a.landmarks.length} landmarks${a.streets ? '' : ', NO streets'}`).join('; ')}`)
for (const w of warnings) console.warn('warning:', w)
