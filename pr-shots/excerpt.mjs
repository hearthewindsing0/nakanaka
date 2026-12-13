// One-off: cut the T-Site neighbourhood out of the Ebisu tiles for local work.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { latLonToFrame } from '../scripts/geo.mjs'
const area = JSON.parse(readFileSync('areas/ebisu.json', 'utf8'))
const [cx, cy] = latLonToFrame(area, 35.648948, 139.699489)
const R = 110
const near = (p) => { for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - cx, p[i + 1] - cy) < R) return true; return false }
const out = { cx, cy, buildings: [], pois: [], paths: [], roads: [], areas: [], trees: [], signs: [], props: [] }
const dir = 'public/tiles/ebisu'
console.log(readdirSync(dir).slice(0, 5))
for (const f of readdirSync(dir)) {
  if (!/^\d+_\d+\.json$/.test(f)) continue
  const t = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
  for (const b of t.buildings ?? []) if (near(b.p)) out.buildings.push({ ...b, tile: f })
  for (const p of t.pois ?? []) if (Math.hypot(p.x - cx, p.y - cy) < R) out.pois.push(p)
  for (const p of t.paths ?? []) if (near(p.p)) out.paths.push(p)
  for (const p of t.roads ?? []) if (near(p.p)) out.roads.push(p)
  for (const p of t.areas ?? []) if (near(p.p)) out.areas.push(p)
  for (let i = 0; i < (t.trees ?? []).length; i += 3) if (Math.hypot(t.trees[i] - cx, t.trees[i + 1] - cy) < R) out.trees.push(t.trees.slice(i, i + 3))
  for (const s of t.signs ?? []) if (Math.hypot(s.x - cx, s.y - cy) < R) out.signs.push(s)
  for (const s of t.props ?? []) if (Math.hypot(s.x - cx, s.y - cy) < R) out.props.push(s)
  if (!out.tileKeys) out.tileKeys = Object.keys(t)
}
writeFileSync('pr-shots/tsite.json', JSON.stringify(out))
console.log('buildings', out.buildings.length, 'pois', out.pois.map((p) => p.name).join(' | '))
