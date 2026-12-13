import { readFile } from 'node:fs/promises'
import { latLonToFrame } from '../scripts/geo.mjs'
const area = JSON.parse(await readFile('areas/ebisu.json', 'utf8'))
const osm = JSON.parse(await readFile('data/ebisu.osm.json', 'utf8'))
const lms = JSON.parse(await readFile('data/places/ebisu.landmarks.json', 'utf8')).landmarks
const pls = JSON.parse(await readFile('data/places/ebisu.json', 'utf8')).places
const where = (e) => e.pos ?? (() => { const p = e.geom ?? e.members?.flatMap((m) => m.geom) ?? []; if (!p.length) return null; return [p.reduce((a, b) => a + b[0], 0) / p.length, p.reduce((a, b) => a + b[1], 0) / p.length] })()
const fr = (ll) => latLonToFrame(area, ll[0], ll[1])
const norm = (s) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const named = osm.elements.filter((e) => e.tags?.name).map((e) => ({ e, ll: where(e) })).filter((x) => x.ll)
for (const it of [...lms, ...pls]) {
  const [fx, fy] = fr([it.lat, it.lon])
  const keys = [...(it.find ?? []), it.ja, it.en].map(norm).filter((k) => k.length >= 3)
  const hits = named.filter(({ e, ll }) => { const n = [e.tags.name, e.tags['name:en'], e.tags['name:ja']].map(norm); const [x, y] = fr(ll); return Math.hypot(x - fx, y - fy) < 600 && n.some((a) => a && keys.some((k) => a.includes(k) || k.includes(a) && a.length >= 4)) })
  console.log(`== ${it.id}`)
  for (const { e, ll } of hits.slice(0, 6)) { const [x, y] = fr(ll); console.log(`   ${e.type}/${e.id} "${e.tags.name}" en=${e.tags['name:en'] ?? ''} ${Object.entries(e.tags).filter(([k]) => /amenity|shop|tourism|leisure|building|railway|historic/.test(k)).map(([k, v]) => k + '=' + v).join(' ')} ll=${ll.map((v) => v.toFixed(6))} d=${Math.round(Math.hypot(x - fx, y - fy))}`) }
}
console.log('== stations')
for (const { e, ll } of named.filter(({ e }) => e.tags.railway === 'station' || e.tags.railway === 'subway_entrance' || e.tags.public_transport === 'station')) console.log(`   ${e.type}/${e.id} ${e.tags.name} ref=${e.tags.ref ?? ''} station=${e.tags.station ?? ''} railway=${e.tags.railway} ll=${ll.map((v) => v.toFixed(6))}`)
console.log('== unnamed subway entrances', osm.elements.filter((e) => e.tags?.railway === 'subway_entrance').map((e) => `${e.id}:${e.tags.ref ?? ''}@${e.pos}`).join(' '))
const hist = new Array(90).fill(0)
for (const e of osm.elements) {
  if (e.type !== 'way' || !e.tags.highway || !e.geom) continue
  const w = { primary: 4, secondary: 3, tertiary: 2, residential: 1 }[e.tags.highway] ?? 0
  if (!w) continue
  for (let i = 1; i < e.geom.length; i++) {
    const dy = (e.geom[i][0] - e.geom[i - 1][0]) * 111000, dx = (e.geom[i][1] - e.geom[i - 1][1]) * 90500
    const len = Math.hypot(dx, dy); if (len < 1) continue
    const a = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 90
    hist[Math.floor(a)] += len * w
  }
}
const sm = hist.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((s, k) => s + hist[(i + k + 90) % 90], 0))
console.log('== road bearing peaks (deg ccw from east, mod 90)', sm.map((v, i) => [i, Math.round(v)]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([i, v]) => `${i}:${v}`).join(' '))
const sp = area.spawn; const near = named.filter(({ ll }) => { const [a, b] = fr(ll), [c, d] = fr([sp.lat, sp.lon]); return Math.hypot(a - c, b - d) < 60 })
console.log('== near spawn', near.map(({ e }) => e.tags.name).join(' | '))
