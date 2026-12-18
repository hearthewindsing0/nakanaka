// The whole area at a glance for the big map: the ground-type grid from
// data/<area>.map.json, shrunk 4 times (4 m a pixel) and run-length coded,
// written to public/tiles/<area>/overview.json. The game paints it under
// the tiles you've walked through, so the big map shows every street, not
// a black void around what's loaded (src/game/Minimap.tsx).
//
// Usage: AREA=roppongi bun scripts/build-overview.mjs (after the map is built
// or pulled). Uploaded with the tiles set (Map data and Map overview workflows).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { AREA } from './area.mjs'

const SCALE = 4
const map = JSON.parse(await readFile(`data/${AREA.id}.map.json`, 'utf8'))
const { cell, width: GW, height: GH } = map.grid
const grid = new Uint8Array(GW * GH)
{
  const b = Buffer.from(map.grid.rle, 'base64')
  let o = 0
  for (let i = 0; i < b.length; i += 2) {
    grid.fill(b[i], o, o + b[i + 1])
    o += b[i + 1]
  }
}
const w = Math.ceil(GW / SCALE)
const h = Math.ceil(GH / SCALE)
const small = new Uint8Array(w * h)
const count = new Uint16Array(256)
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    // The most common ground type in the block (roads and buildings keep
    // their shape better than with the first cell).
    count.fill(0)
    let best = 0
    for (let dy = 0; dy < SCALE && y * SCALE + dy < GH; dy++) {
      for (let dx = 0; dx < SCALE && x * SCALE + dx < GW; dx++) {
        const v = grid[(y * SCALE + dy) * GW + x * SCALE + dx]
        if (++count[v] > count[best]) best = v
      }
    }
    small[y * w + x] = best
  }
}
const out = []
for (let i = 0; i < small.length; ) {
  const v = small[i]
  let n = 1
  while (i + n < small.length && small[i + n] === v && n < 255) n++
  out.push(v, n)
  i += n
}
await mkdir(`public/tiles/${AREA.id}`, { recursive: true })
const file = `public/tiles/${AREA.id}/overview.json`
await writeFile(file, JSON.stringify({ cell: cell * SCALE, width: w, height: h, rle: Buffer.from(out).toString('base64') }))
console.log(`Saved ${file}: ${w}×${h}, ${out.length / 2} runs`)
