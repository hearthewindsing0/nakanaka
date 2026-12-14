import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { PetSpot } from './Pets'
import { cardOf, type Case, type Pet } from './wan'

// Shared by the pet shop's room (WanRoom.tsx) and its window from the
// street (landmarks/Wan.tsx): the glass cases as merged meshes, the price
// cards on one sheet, and where the animals sit in their cases.

const GOTHIC = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "M PLUS 1 Variable", "Yu Gothic", sans-serif'
const noise = (i: number) => Math.abs(Math.sin(i * 91.7 + 13.1) * 43758.5) % 1

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Price cards, all on one sheet: breed, color, sex, birthday, price. */
export const CARD_W = 256
export const CARD_H = 128
export function cardSheet(pets: Pet[]) {
  const cols = 8
  const rows = Math.max(1, Math.ceil(pets.length / cols))
  const tex = canvasTexture(cols * CARD_W, rows * CARD_H, (c) => {
    pets.forEach((p, i) => {
      const x = (i % cols) * CARD_W
      const y = Math.floor(i / cols) * CARD_H
      const card = cardOf(p)
      c.fillStyle = '#fffdf6'
      c.fillRect(x, y, CARD_W, CARD_H)
      c.fillStyle = p.male ? '#3f8fd8' : '#ea6fa0'
      c.fillRect(x, y, CARD_W, 26)
      c.fillStyle = '#ffffff'
      c.font = `800 18px ${GOTHIC}`
      c.textBaseline = 'middle'
      c.fillText(card.breed.length > 11 ? card.breed.slice(0, 11) : card.breed, x + 8, y + 14)
      c.fillStyle = '#333'
      c.font = `600 15px ${GOTHIC}`
      c.fillText(`${card.color}  ${card.sex}`, x + 8, y + 42)
      c.fillText(`${card.born}生まれ`, x + 8, y + 62)
      c.font = `700 12px ${GOTHIC}`
      c.fillStyle = '#2e8b57'
      c.fillText('ワクチン済', x + 8, y + 82)
      c.fillStyle = '#d0281f'
      c.font = `900 28px ${GOTHIC}`
      c.textAlign = 'right'
      c.fillText(card.price, x + CARD_W - 8, y + 106)
      c.font = `700 11px ${GOTHIC}`
      c.fillText('(税込)', x + CARD_W - 8, y + 84)
      c.textAlign = 'left'
      c.strokeStyle = '#d8d2c2'
      c.lineWidth = 3
      c.strokeRect(x + 1.5, y + 1.5, CARD_W - 3, CARD_H - 3)
    })
  })
  return { tex, cols, rows }
}

type Col = [number, number, number]
const tmp = new THREE.Matrix4()
const qt = new THREE.Quaternion()
const eu = new THREE.Euler()

/** A box (or plane) placed and colored for merging. */
function piece(g: THREE.BufferGeometry, at: [number, number, number], scale: [number, number, number], color: Col, ry = 0) {
  const geo = (g.index ? g.toNonIndexed() : g.clone()) as THREE.BufferGeometry
  tmp.compose(new THREE.Vector3(...at), qt.setFromEuler(eu.set(0, ry, 0)), new THREE.Vector3(...scale))
  geo.applyMatrix4(tmp)
  const n = geo.getAttribute('position').count
  const col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) col.set(color, i * 3)
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return geo
}

const BOX = new THREE.BoxGeometry(1, 1, 1)
const rgb = (hex: string): Col => new THREE.Color(hex).toArray() as Col

/** Everything white and solid about the cases (frames, sides, backs, the
 *  cabinets under them), the bedding, water bottles, toys: one mesh with
 *  vertex colors. And the glass, as another. `outside`: just the window
 *  cases as seen from the street (Wan.tsx), with lit backs. */
export function caseGeometry(cases: Case[], pets: Pet[], seeThroughBack: boolean) {
  const solid: THREE.BufferGeometry[] = []
  const glass: THREE.BufferGeometry[] = []
  const WHITE = rgb('#f7f6f2')
  const FRAME = rgb('#ffffff')
  const SHEET = [rgb('#cfe6f5'), rgb('#e9dcb5'), rgb('#f3efe4')]
  const occupied = new Set(pets.map((p) => p.c))
  cases.forEach((c, i) => {
    const f = c.face
    const front = c.b + f * c.hb
    const back = c.b - f * c.hb
    // Floor, roof, two sides, back (open to the window for the window run).
    solid.push(piece(BOX, [c.a, c.y - 0.015, c.b], [c.ha * 2, 0.03, c.hb * 2], WHITE))
    glass.push(piece(BOX, [c.a, c.y + c.h + 0.015, c.b], [c.ha * 2, 0.01, c.hb * 2], WHITE))
    for (const s of [-1, 1]) solid.push(piece(BOX, [c.a + s * c.ha, c.y + c.h / 2, c.b], [0.03, c.h + 0.06, c.hb * 2], FRAME))
    if (c.run === 'window' && seeThroughBack) glass.push(piece(BOX, [c.a, c.y + c.h / 2, back], [c.ha * 2, c.h, 0.01], FRAME))
    else solid.push(piece(BOX, [c.a, c.y + c.h / 2, back], [c.ha * 2, c.h, 0.02], rgb('#eef2f3')))
    // The white front frame round the glass, and the glass.
    solid.push(piece(BOX, [c.a, c.y + 0.02, front], [c.ha * 2 + 0.04, 0.05, 0.03], FRAME))
    solid.push(piece(BOX, [c.a, c.y + c.h - 0.01, front], [c.ha * 2 + 0.04, 0.04, 0.03], FRAME))
    glass.push(piece(BOX, [c.a, c.y + c.h / 2, front], [c.ha * 2, c.h, 0.01], FRAME))
    // Bedding: a pet sheet (blue), straw or a towel.
    solid.push(piece(BOX, [c.a, c.y + 0.004, c.b], [c.ha * 2 - 0.06, 0.008, c.hb * 2 - 0.06], SHEET[Math.floor(noise(i) * 3)]))
    if (occupied.has(i)) {
      // A water bottle clipped to the side, and a toy.
      const s = noise(i + 7) > 0.5 ? 1 : -1
      solid.push(piece(BOX, [c.a + s * (c.ha - 0.04), c.y + c.h * 0.55, c.b], [0.04, 0.16, 0.04], rgb('#bfe3f2')))
      solid.push(piece(BOX, [c.a + s * (c.ha - 0.04), c.y + c.h * 0.42, c.b], [0.012, 0.06, 0.012], rgb('#9aa3a8')))
      if (noise(i + 13) > 0.4) solid.push(piece(new THREE.SphereGeometry(1, 8, 6), [c.a - s * (c.ha * 0.5), c.y + 0.035, c.b - f * 0.1], [0.035, 0.035, 0.035], rgb(['#e2453c', '#f2c230', '#3a8fd6', '#5cbf63'][i % 4])))
      solid.push(piece(BOX, [c.a - s * (c.ha * 0.55), c.y + 0.02, c.b + f * 0.12], [0.08, 0.035, 0.08], rgb('#d9dfe3')))
    }
  })
  return { solid: mergeGeometries(solid)!, glass: glass.length ? mergeGeometries(glass)! : null }
}

/** Card planes for the pets (the first in each case), UVs into the sheet. */
export function cardGeometry(cases: Case[], pets: Pet[], cols: number, rows: number) {
  const out: THREE.BufferGeometry[] = []
  const seen = new Set<number>()
  pets.forEach((p, i) => {
    if (seen.has(p.c) || p.c < 0) return
    seen.add(p.c)
    const c = cases[p.c]
    const g = new THREE.PlaneGeometry(0.2, 0.1)
    const u0 = (i % cols) / cols
    const v1 = 1 - Math.floor(i / cols) / rows
    const uv = g.getAttribute('uv') as THREE.BufferAttribute
    for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / cols, v1 - (1 - uv.getY(k)) / rows)
    // On the glass, low in a corner, facing out.
    const ry = c.face > 0 ? 0 : Math.PI
    const side = noise(p.c + 3) > 0.5 ? 1 : -1
    tmp.compose(new THREE.Vector3(c.a + side * (c.ha - 0.14) * (c.face > 0 ? 1 : -1), c.y + 0.11, c.b + c.face * (c.hb + 0.012)), qt.setFromEuler(eu.set(0, ry, 0)), new THREE.Vector3(1, 1, 1))
    g.applyMatrix4(tmp)
    out.push(g)
  })
  return out.length ? mergeGeometries(out)! : null
}

/** The pets as drawn: in their cases, a little back from the glass. */
export function petSpots(cases: Case[], pets: Pet[]): PetSpot[] {
  return pets.map((p) => {
    const c = cases[p.c]
    const yaw = c.face > 0 ? 0 : Math.PI
    return { key: p.key, breed: p.breed, x: p.a, y: p.y + 0.008, z: p.b - c.face * 0.08, face: yaw, roam: Math.max(0, c.ha - 0.16), front: Math.max(0, c.hb - 0.2), mood: p.mood, seed: p.seed }
  })
}

