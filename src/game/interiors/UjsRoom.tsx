import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { FLOOR_H, LEVELS, UJS, guideText, ujsPlan, type PlanSign } from './ujs'
import { CLASSES, lessonOf, type SchoolClass } from '../lessons'
import { useClassroom } from '../lessons/classroom'
import type { Focus } from '../World'

// Inside UJS日本語学校: a cutaway of each floor with no ceiling so the
// camera can see in. The lobby has the reception desk (受付), the classroom
// guide (教室案内), a bookcase of textbooks, the notice board and the
// timetable; up the stairs, a classroom on each floor, with two-person
// desks in rows facing the whiteboard (today's lesson on it), the
// teacher's desk, a hiragana chart and a clock, under flat ceiling lights.

const WALL_H = 2.5
const NAVY = '#1d4e89'
const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif'
const HAND = '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "M PLUS 1 Variable", sans-serif'

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Pale grey vinyl tiles. */
function floorTex() {
  return canvasTexture(
    256,
    256,
    (c) => {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const n = Math.abs(Math.sin((i * 7 + j) * 12.9898) * 43758.5) % 1
          c.fillStyle = `rgb(${196 + n * 14},${198 + n * 14},${196 + n * 12})`
          c.fillRect(i * 64, j * 64, 64, 64)
        }
      c.fillStyle = 'rgba(90,95,100,0.25)'
      for (let k = 0; k <= 256; k += 64) {
        c.fillRect(k, 0, 1, 256)
        c.fillRect(0, k, 256, 1)
      }
    },
    true,
  )
}

/** White walls over a grey skirting. */
function wallTex() {
  return canvasTexture(
    256,
    128,
    (c) => {
      c.fillStyle = '#f1f0eb'
      c.fillRect(0, 0, 256, 128)
      c.fillStyle = '#7d8790'
      c.fillRect(0, 118, 256, 10)
    },
    true,
  )
}

/** "12月12日（金）" in Tokyo time. */
function boardDate(now: Date) {
  const f = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', weekday: 'short' })
  const parts = f.formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('month')}月${get('day')}日（${get('weekday')}）`
}

/** Today's lesson on the whiteboard, in marker pen: the date, the
 *  lesson's title and example sentences, new words down the right, and the
 *  room and level in the corner. */
function whiteboardTex(now: Date, cls: SchoolClass, playing?: string) {
  const l = cls.lessons.find((x) => x.id === playing) ?? lessonOf(cls, now)
  const b = l.board
  return canvasTexture(1024, 400, (c) => {
    c.fillStyle = '#fbfcfc'
    c.fillRect(0, 0, 1024, 400)
    c.strokeStyle = '#a7adb2'
    c.lineWidth = 12
    c.strokeRect(6, 6, 1012, 388)
    c.textBaseline = 'top'
    c.fillStyle = '#1f2a36'
    c.font = `600 26px ${HAND}`
    c.fillText(`${boardDate(now)}　${cls.room}　${cls.level}（${cls.jlpt}）`, 30, 26)
    c.fillStyle = '#1b4fb5'
    c.font = `800 ${b.title.length > 16 ? 32 : 40}px ${HAND}`
    c.fillText(b.title, 30, 66, 700)
    b.lines.forEach(([ja], i) => {
      c.fillStyle = i === b.lines.length - 1 ? '#c0392b' : '#1f2a36'
      c.font = `600 ${ja.length > 20 ? 26 : 32}px ${HAND}`
      c.fillText(`${i + 1}. ${ja}`, 40, 134 + i * 58, 690)
    })
    c.fillStyle = '#1f7a3a'
    c.font = `700 26px ${HAND}`
    c.fillText('ことば', 760, 26)
    b.words.forEach(([w, r], i) => {
      c.font = `600 ${w.length > 3 ? 24 : 30}px ${HAND}`
      c.fillText(w, 760, 66 + i * 52, 120)
      c.font = `500 20px ${HAND}`
      c.fillText(r, 890, 74 + i * 52, 120)
    })
    c.fillStyle = '#c0392b'
    c.font = `700 24px ${HAND}`
    c.fillText(`ポイント：${l.point}`, 40, 336, 940)
  })
}

/** 教室案内: the classroom guide in the lobby, a floor to a row. */
function guideTex() {
  const g = guideText()
  return canvasTexture(320, 512, (c) => {
    c.fillStyle = '#f7f8f9'
    c.fillRect(0, 0, 320, 512)
    c.fillStyle = NAVY
    c.fillRect(0, 0, 320, 70)
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 38px ${GOTHIC}`
    c.fillText('教室案内', 160, 30)
    c.font = `600 14px ${GOTHIC}`
    c.fillText('CLASSROOM GUIDE', 160, 58)
    const colors = ['#7b3fb5', '#c0392b', '#e67e22', '#2e8b57', '#4a5560']
    g.rows.forEach((row, i) => {
      const y = 92 + i * 82
      const [fl, ...rest] = row.split('　')
      c.fillStyle = colors[i] ?? '#4a5560'
      c.fillRect(14, y, 64, 64)
      c.fillStyle = '#fff'
      c.font = `800 30px ${GOTHIC}`
      c.fillText(fl, 46, y + 33)
      c.textAlign = 'left'
      c.fillStyle = '#1f2a36'
      c.font = `800 24px ${GOTHIC}`
      c.fillText(rest.slice(0, 2).join(' '), 90, y + 20, 220)
      c.font = `600 19px ${GOTHIC}`
      c.fillStyle = '#4a5560'
      c.fillText(rest.slice(2).join(' '), 90, y + 48, 220)
      c.textAlign = 'center'
    })
  })
}

/** The timetable by the door. */
function timetableTex() {
  return canvasTexture(256, 320, (c) => {
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, 256, 320)
    c.fillStyle = NAVY
    c.fillRect(0, 0, 256, 54)
    c.fillStyle = '#fff'
    c.font = `800 30px ${GOTHIC}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('時間割', 128, 28)
    c.fillStyle = '#222'
    c.font = `700 22px ${GOTHIC}`
    c.fillText('午前クラス', 128, 90)
    c.font = `500 22px ${GOTHIC}`
    c.fillText('9:00 〜 12:30', 128, 122)
    c.font = `700 22px ${GOTHIC}`
    c.fillText('午後クラス', 128, 172)
    c.font = `500 22px ${GOTHIC}`
    c.fillText('13:20 〜 16:50', 128, 204)
    c.fillStyle = '#666'
    c.font = `500 18px ${GOTHIC}`
    c.fillText('月曜日 〜 金曜日', 128, 254)
    c.fillText('土・日・祝日 休み', 128, 284)
  })
}

/** Cork notice board with flyers. */
function noticesTex() {
  return canvasTexture(384, 256, (c) => {
    c.fillStyle = '#b98b5a'
    c.fillRect(0, 0, 384, 256)
    c.fillStyle = 'rgba(80,50,20,0.25)'
    for (let i = 0; i < 400; i++) c.fillRect((i * 97) % 384, (i * 61) % 256, 2, 2)
    c.strokeStyle = '#6e4a28'
    c.lineWidth = 10
    c.strokeRect(5, 5, 374, 246)
    const flyer = (x: number, y: number, w: number, h: number, bg: string, t: string, sub: string, rot: number) => {
      c.save()
      c.translate(x + w / 2, y + h / 2)
      c.rotate(rot)
      c.fillStyle = bg
      c.fillRect(-w / 2, -h / 2, w, h)
      c.fillStyle = '#222'
      c.textAlign = 'center'
      c.font = `800 20px ${GOTHIC}`
      c.fillText(t, 0, -h / 2 + 30)
      c.font = `500 15px ${GOTHIC}`
      c.fillText(sub, 0, -h / 2 + 56)
      c.fillStyle = '#d6303a'
      c.beginPath()
      c.arc(0, -h / 2 + 8, 5, 0, Math.PI * 2)
      c.fill()
      c.restore()
    }
    flyer(20, 24, 160, 100, '#fffbe6', '日本語能力試験', '申込受付中', -0.04)
    flyer(200, 20, 160, 100, '#e6f2ff', 'スピーチ', 'コンテスト', 0.05)
    flyer(30, 140, 150, 96, '#ffffff', '進学相談会', '大学・専門学校', 0.03)
    flyer(205, 140, 150, 96, '#eaf7ea', 'アルバイト', '週28時間まで', -0.05)
  })
}

/** The hiragana chart (あいうえお表) on the classroom wall. */
function kanaTex() {
  const rows = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や ゆ よ', 'らりるれろ', 'わ を ん']
  return canvasTexture(512, 300, (c) => {
    c.fillStyle = '#fffdf5'
    c.fillRect(0, 0, 512, 300)
    c.strokeStyle = '#d0c7b0'
    c.lineWidth = 6
    c.strokeRect(3, 3, 506, 294)
    c.fillStyle = '#d6303a'
    c.font = `800 24px ${GOTHIC}`
    c.textAlign = 'center'
    c.fillText('ひらがな', 256, 32)
    c.fillStyle = '#222'
    c.font = `700 30px ${GOTHIC}`
    // Read right to left, top to bottom, the way the charts hang in Japan.
    rows.forEach((r, i) => {
      const x = 470 - i * 48
      ;[...r].forEach((ch, j) => c.fillText(ch, x, 78 + j * 46))
    })
  })
}

/** Textbook spines. */
function booksTex() {
  return canvasTexture(256, 256, (c) => {
    c.fillStyle = '#e8e4da'
    c.fillRect(0, 0, 256, 256)
    const cols = ['#d6303a', '#1d4e89', '#f2b705', '#2e8b57', '#7b3fb5', '#e67e22', '#ffffff']
    for (let s = 0; s < 4; s++) {
      let x = 6
      let i = s * 5
      while (x < 250) {
        const w = 10 + ((i * 37) % 9)
        c.fillStyle = cols[i % cols.length]
        c.fillRect(x, s * 64 + 8, w - 2, 52)
        x += w
        i++
      }
      c.fillStyle = '#8c8577'
      c.fillRect(0, s * 64 + 60, 256, 4)
    }
  })
}

/** Hanging sign: white on navy, English under it. */
function signTex(t: string, en: string) {
  return canvasTexture(512, 192, (c) => {
    c.fillStyle = NAVY
    c.fillRect(0, 0, 512, 192)
    c.strokeStyle = '#ffffff'
    c.lineWidth = 6
    c.strokeRect(10, 10, 492, 172)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `800 ${t.length > 6 ? 50 : 72}px ${GOTHIC}`
    c.fillText(t, 256, 80)
    c.font = `600 ${en.length > 24 ? 22 : 30}px ${GOTHIC}`
    c.fillText(en.toUpperCase(), 256, 150)
  })
}

/** Clock face at the given time. */
function clockTex(now: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0)
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
  return canvasTexture(128, 128, (c) => {
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.arc(64, 64, 60, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#333'
    c.lineWidth = 6
    c.stroke()
    c.lineCap = 'round'
    const hand = (a: number, l: number, w: number) => {
      c.lineWidth = w
      c.beginPath()
      c.moveTo(64, 64)
      c.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l)
      c.stroke()
    }
    hand((((h % 12) + m / 60) / 12) * Math.PI * 2, 30, 6)
    hand((m / 60) * Math.PI * 2, 46, 4)
  })
}

/** Signs that hang from the ceiling (the rest are on the walls). */
const HANGING: PlanSign['key'][] = ['office', 'exit', 'stairs', 'room']

/** The school, all five floors: the lobby on the ground floor and a
 *  classroom on each floor above, joined by the stairs. Only your floor and
 *  the ones just below it show (like the station floors), so the camera
 *  looks down into the room you're in. */
export function UjsRoom({ it, now, focus }: { it: Interior; now: Date; focus: React.RefObject<Focus> }) {
  const plan = useMemo(() => ujsPlan(it.place), [it.place])
  const { room, main, cr, lanes, flight, side } = plan
  const D = room.b1
  const re = side > 0 ? room.a1 : room.a0
  /** The back wall of a classroom (deeper than the lobby, see ujs.ts). */
  const CB = cr.b1
  const minute = Math.floor(now.getTime() / 60000)
  // The whiteboards change with the lesson (twice a day, or the one you're
  // sitting through) and the date.
  const playing = useClassroom((s) => s.playing)
  const boardKey = `${boardDate(now)}:${CLASSES.map((c) => playing[c.id] ?? lessonOf(c, now).id).join()}`
  const boards = useMemo(
    () => Object.fromEntries(CLASSES.map((c) => [c.id, whiteboardTex(now, c, playing[c.id])])) as Record<string, THREE.Texture>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boardKey],
  )
  useEffect(() => () => Object.values(boards).forEach((t) => t.dispose()), [boards])
  const clock = useMemo(() => clockTex(new Date(minute * 60000)), [minute])
  useEffect(() => () => clock.dispose(), [clock])
  const tex = useMemo(
    () => ({
      floor: floorTex(),
      wall: wallTex(),
      timetable: timetableTex(),
      notices: noticesTex(),
      kana: kanaTex(),
      books: booksTex(),
      guide: guideTex(),
      signs: plan.signs.map((s) => {
        if (!HANGING.includes(s.key)) return null
        const d = s.key === 'room' || s.key === 'stairs' ? { t: s.t ?? UJS.signs.stairs.t, en: s.en ?? UJS.signs.stairs.en } : UJS.signs[s.key]
        return signTex(d.t, d.en)
      }),
    }),
    [plan],
  )
  useEffect(() => () => [tex.floor, tex.wall, tex.timetable, tex.notices, tex.kana, tex.books, tex.guide, ...tex.signs].forEach((t) => t?.dispose()), [tex])
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 2.4, (room.b1 - room.b0) / 2.4)
    const basic = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      wall: new THREE.MeshLambertMaterial({ map: tex.wall }),
      glass: new THREE.MeshLambertMaterial({ color: '#b5cfd8', transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
      timetable: basic(tex.timetable),
      notices: basic(tex.notices),
      kana: basic(tex.kana),
      guide: new THREE.MeshBasicMaterial({ map: tex.guide, side: THREE.DoubleSide }),
      books: new THREE.MeshLambertMaterial({ map: tex.books }),
      white: new THREE.MeshLambertMaterial({ color: '#f4f4f2' }),
      deskTop: new THREE.MeshLambertMaterial({ color: '#e9e2d2' }),
      wood: new THREE.MeshLambertMaterial({ color: '#a77b52' }),
      step: new THREE.MeshLambertMaterial({ color: '#c9c4ba' }),
      steel: new THREE.MeshLambertMaterial({ color: '#8e979e' }),
      chair: new THREE.MeshLambertMaterial({ color: '#4f6d8a' }),
      dark: new THREE.MeshLambertMaterial({ color: '#2b2f33' }),
      frame: new THREE.MeshLambertMaterial({ color: '#b8bec3' }),
      panel: new THREE.MeshBasicMaterial({ color: '#f6fbff' }),
      ceiling: new THREE.MeshLambertMaterial({ color: '#e9eaea' }),
      signs: tex.signs.map((map) => (map ? new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }) : null)),
    }
  }, [tex, room])
  const boardMats = useMemo(() => Object.fromEntries(Object.entries(boards).map(([k, t]) => [k, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })])) as Record<string, THREE.Material>, [boards])
  const clockMat = useMemo(() => new THREE.MeshBasicMaterial({ map: clock, transparent: true }), [clock])
  useEffect(
    () => () => {
      for (const m of [...Object.values(mats), ...Object.values(boardMats), clockMat]) for (const x of Array.isArray(m) ? m : [m]) x?.dispose()
    },
    [mats, boardMats, clockMat],
  )
  const sa0 = Math.min(lanes[0][0], lanes[1][0])
  const sa1 = Math.max(lanes[0][1], lanes[1][1])
  const inner = plan.stair > 0 ? sa0 : sa1
  const laneSplit = plan.stair > 0 ? lanes[0][0] : lanes[0][1]
  // Walls on every floor: glass along the front (the door on the ground
  // floor), white round the rest; a low wall between the rooms and the
  // stairwell, and a rail between the two flights.
  const walls = useMemo(() => {
    const out: { level: number; a: number; b: number; len: number; h: number; ry: number; mat: THREE.Material; kind: string; thick: number }[] = []
    for (let k = 0; k < LEVELS; k++) {
      type Run = [number, number, number, number, 'glass' | 'wall' | 'rail']
      const se = plan.stair > 0 ? room.a1 : room.a0
      // Upstairs the classroom reaches out past the lobby's side and back.
      const a0 = k ? Math.min(room.a0, cr.a0) : room.a0
      const a1 = k ? Math.max(room.a1, cr.a1) : room.a1
      const front: Run[] =
        k === 0
          ? [
              [room.a0, room.b0, plan.door.a0, room.b0, 'glass'],
              [plan.door.a1, room.b0, room.a1, room.b0, 'glass'],
            ]
          : [[a0, room.b0, a1, room.b0, 'glass']]
      const back: Run[] =
        k === 0
          ? [
              [room.a0, room.b1, room.a1, room.b1, 'wall'],
              [room.a0, room.b0, room.a0, room.b1, 'wall'],
              [room.a1, room.b0, room.a1, room.b1, 'wall'],
            ]
          : [
              // Behind the stairs, the stairs' side, then round the classroom.
              [se, room.b1, inner, room.b1, 'wall'],
              [se, room.b0, se, room.b1, 'wall'],
              [inner, room.b1, inner, CB, 'wall'],
              [cr.a0, CB, cr.a1, CB, 'wall'],
              [cr.re, room.b0, cr.re, CB, 'wall'],
            ]
      const runs: Run[] = [
        ...front,
        ...back,
        [inner, flight.b0, inner, flight.b1, 'rail'],
        [laneSplit, flight.b0, laneSplit, flight.b1, 'rail'],
      ]
      for (const [a0, b0, a1, b1, kind] of runs) {
        const len = Math.hypot(a1 - a0, b1 - b0) + (kind === 'wall' ? 0.2 : 0)
        let mat: THREE.Material = mats.glass
        if (kind === 'wall') {
          const m = mats.wall.clone()
          m.map = mats.wall.map!.clone()
          m.map.repeat.set(len / 2, 1)
          m.map.needsUpdate = true
          mat = m
        } else if (kind === 'rail') mat = mats.white
        const h = kind === 'glass' ? WALL_H + 0.25 : kind === 'rail' ? 1.0 : WALL_H
        out.push({ level: k, a: (a0 + a1) / 2, b: (b0 + b1) / 2, len, h, ry: -Math.atan2(b1 - b0, a1 - a0), mat, kind, thick: kind === 'glass' ? 0.06 : kind === 'rail' ? 0.08 : 0.2 })
      }
    }
    return out
  }, [room, plan, mats, inner, laneSplit, flight, cr, CB])
  useEffect(() => () => walls.forEach((w) => w.kind === 'wall' && ((w.mat as THREE.MeshLambertMaterial).map?.dispose(), w.mat.dispose())), [walls])
  // Ceiling panels: the lobby's, and a classroom's (bigger) upstairs.
  const lights = useMemo(() => {
    const grid = (a0: number, a1: number, b1: number) => {
      const out: [number, number][] = []
      for (let a = a0 + 1.2; a < a1 - 0.6; a += 2.4) for (let b = 1.4; b < b1 - 0.6; b += 2.4) out.push([a, b])
      return out
    }
    return { lobby: grid(main.a0, main.a1, D), cls: grid(cr.a0, cr.a1, CB) }
  }, [main, D, cr, CB])
  // Each flight of stairs: steps on a sloping slab, from one floor to the next.
  const steps = useMemo(() => {
    const n = 15
    const run = flight.b1 - flight.b0
    return Array.from({ length: LEVELS - 1 }, (_, k) => {
      const lane = lanes[k % 2]
      const am = (lane[0] + lane[1]) / 2
      const w = lane[1] - lane[0] - 0.06
      const dir = k % 2 ? -1 : 1
      const start = k % 2 ? flight.b1 : flight.b0
      return {
        k,
        am,
        w,
        tread: run / n,
        riser: FLOOR_H / n,
        list: Array.from({ length: n }, (_, i) => [start + dir * (i + 0.5) * (run / n), (i + 1) * (FLOOR_H / n)] as [number, number]),
        slab: { b: start + (dir * run) / 2, y: FLOOR_H / 2 - 0.12, len: Math.hypot(run, FLOOR_H), tilt: -dir * Math.atan2(FLOOR_H, run) },
      }
    })
  }, [flight, lanes])
  const levelRefs = useRef<(THREE.Group | null)[]>([])
  const lightRef = useRef<THREE.Group>(null)
  useFrame(() => {
    const rel = (focus.current.z ?? it.z) - it.z
    levelRefs.current.forEach((g, k) => {
      if (g) g.visible = k * FLOOR_H <= rel + 1.2 && k * FLOOR_H >= rel - 3.2
    })
    if (lightRef.current) lightRef.current.position.y = Math.max(0, Math.min(LEVELS - 1, Math.round(rel / FLOOR_H))) * FLOOR_H
  })
  const wb = plan.whiteboard
  const signAt = (k: PlanSign['key']) => plan.signs.find((s) => s.key === k)
  const tt = signAt('timetable')
  const nt = signAt('notices')
  const lobby = plan.levels[0]
  const counter = lobby.boxes.find((b) => b.kind === 'counter')!
  const shelf = lobby.boxes.find((b) => b.kind === 'shelf')
  const guide = lobby.boxes.find((b) => b.kind === 'guide')
  const wallSide = (side * Math.PI) / 2
  return (
    <group>
      {plan.levels.map((lv) => (
        <group key={lv.level} position-y={lv.z} ref={(g) => void (levelRefs.current[lv.level] = g)}>
          {/* The floor: the rooms, and the landings either end of the stairs. */}
          {lv.level ? (
            <mesh rotation-x={-Math.PI / 2} position={[cr.mid, 0.01, CB / 2]} material={mats.floor} receiveShadow>
              <planeGeometry args={[cr.a1 - cr.a0, CB]} />
            </mesh>
          ) : (
            <mesh rotation-x={-Math.PI / 2} position={[(main.a0 + main.a1) / 2, 0.01, D / 2]} material={mats.floor} receiveShadow>
              <planeGeometry args={[main.a1 - main.a0, D]} />
            </mesh>
          )}
          {[
            [0, flight.b0],
            [flight.b1, D],
          ].map(([b0, b1], i) => (
            <mesh key={i} rotation-x={-Math.PI / 2} position={[(sa0 + sa1) / 2, 0.01, (b0 + b1) / 2]} material={mats.floor} receiveShadow>
              <planeGeometry args={[sa1 - sa0, b1 - b0]} />
            </mesh>
          ))}
          {walls
            .filter((w) => w.level === lv.level)
            .map((w, i) => (
              <mesh key={i} position={[w.a, w.h / 2, w.b]} rotation-y={w.ry} material={w.mat}>
                <boxGeometry args={[w.len, w.h, w.thick]} />
              </mesh>
            ))}
          {steps
            .filter((f) => f.k === lv.level)
            .map((f) => (
              <group key={f.k}>
                {f.list.map(([b, y], i) => (
                  <mesh key={i} position={[f.am, y - f.riser / 2, b]} material={mats.step} castShadow receiveShadow>
                    <boxGeometry args={[f.w, f.riser, f.tread + 0.01]} />
                  </mesh>
                ))}
                <mesh position={[f.am, f.slab.y, f.slab.b]} rotation-x={f.slab.tilt} material={mats.white}>
                  <boxGeometry args={[f.w, 0.1, f.slab.len]} />
                </mesh>
              </group>
            ))}
          {lv.level === 0 ? (
            <>
              {/* Reception: a white desk across the back, facing the door,
                  with a bell and a tray of forms. */}
              <mesh position={[counter.a, counter.h / 2, counter.b]} material={mats.white} castShadow>
                <boxGeometry args={[counter.ha * 2, counter.h, counter.hb * 2]} />
              </mesh>
              <mesh position={[counter.a, counter.h + 0.02, counter.b]} material={mats.frame}>
                <boxGeometry args={[counter.ha * 2 + 0.1, 0.04, counter.hb * 2 + 0.05]} />
              </mesh>
              <mesh position={[counter.a - counter.ha * 0.5, counter.h + 0.08, counter.b - counter.hb * 0.4]} material={mats.steel}>
                <sphereGeometry args={[0.06, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
              </mesh>
              <mesh position={[counter.a + counter.ha * 0.6, counter.h + 0.06, counter.b]} material={mats.white}>
                <boxGeometry args={[0.3, 0.04, 0.22]} />
              </mesh>
              <mesh position={[counter.a + counter.ha * 0.1, counter.h + 0.17, counter.b + 0.12]} rotation-x={-0.2} material={mats.dark}>
                <boxGeometry args={[0.42, 0.28, 0.03]} />
              </mesh>
              {/* The classroom guide, on a stand against the side wall. */}
              {guide && (
                <group position={[guide.a, 0, guide.b]} rotation-y={-wallSide}>
                  <mesh position={[0, 1.15, -0.02]} material={mats.guide}>
                    <planeGeometry args={[0.9, 1.44]} />
                  </mesh>
                  <mesh position={[0, 1.15, -0.06]} material={mats.frame}>
                    <boxGeometry args={[0.98, 1.52, 0.05]} />
                  </mesh>
                </group>
              )}
              {shelf && (
                <mesh position={[shelf.a, shelf.h / 2, shelf.b]} material={[mats.wood, mats.wood, mats.wood, mats.wood, mats.wood, mats.wood].map((m, i) => (i === (side > 0 ? 1 : 0) ? mats.books : m))}>
                  <boxGeometry args={[shelf.ha * 2, shelf.h, shelf.hb * 2]} />
                </mesh>
              )}
              {tt && (
                <mesh position={[re - side * 0.12, 1.5, tt.b]} rotation-y={-wallSide} material={mats.timetable}>
                  <planeGeometry args={[0.6, 0.75]} />
                </mesh>
              )}
              {nt && (
                <mesh position={[re - side * 0.12, 1.45, nt.b]} rotation-y={-wallSide} material={mats.notices}>
                  <planeGeometry args={[1.2, 0.8]} />
                </mesh>
              )}
            </>
          ) : (
            lv.cls && (
              <>
                {/* The whiteboard on the back wall, on its frame and tray,
                    the projector screen rolled up over it, and the clock. */}
                <mesh position={[wb.a, 1.45, CB - 0.12]} rotation-y={Math.PI} material={boardMats[lv.cls.id]}>
                  <planeGeometry args={[wb.w, wb.w * 0.39]} />
                </mesh>
                <mesh position={[wb.a, 1.45 - wb.w * 0.195 - 0.03, CB - 0.17]} material={mats.frame}>
                  <boxGeometry args={[wb.w, 0.04, 0.1]} />
                </mesh>
                <mesh position={[wb.a, WALL_H - 0.12, CB - 0.2]} rotation-z={Math.PI / 2} material={mats.white}>
                  <cylinderGeometry args={[0.07, 0.07, wb.w * 0.8, 10]} />
                </mesh>
                <mesh position={[wb.a + side * Math.min(2.0, wb.w / 2 + 0.4), WALL_H - 0.35, CB - 0.13]} rotation-y={Math.PI} material={clockMat}>
                  <circleGeometry args={[0.18, 24]} />
                </mesh>
                {lv.cls.id === 'n5' && (
                  <mesh position={[cr.re - side * 0.12, 1.5, CB * 0.45]} rotation-y={-wallSide} material={mats.kana}>
                    <planeGeometry args={[1.5, 0.88]} />
                  </mesh>
                )}
                {lv.cls.id !== 'n5' && (
                  <mesh position={[cr.re - side * 0.12, 1.45, CB * 0.45]} rotation-y={-wallSide} material={mats.notices}>
                    <planeGeometry args={[1.2, 0.8]} />
                  </mesh>
                )}
                {lv.boxes.map((s, i) => {
                  if (s.kind === 'teacher')
                    return (
                      <group key={i} position={[s.a, 0, s.b]}>
                        <mesh position={[0, s.h / 2, 0]} material={mats.wood} castShadow>
                          <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
                        </mesh>
                        <mesh position={[0.2, s.h + 0.01, 0]} material={mats.dark}>
                          <boxGeometry args={[0.34, 0.02, 0.24]} />
                        </mesh>
                        <mesh position={[0.2, s.h + 0.12, 0.11]} rotation-x={-0.3} material={mats.dark}>
                          <boxGeometry args={[0.34, 0.22, 0.015]} />
                        </mesh>
                        <mesh position={[-0.3, s.h + 0.04, 0]} material={mats.white}>
                          <boxGeometry args={[0.21, 0.06, 0.3]} />
                        </mesh>
                      </group>
                    )
                  if (s.kind !== 'desk') return null
                  return (
                    <group key={i} position={[s.a, 0, s.b]}>
                      <mesh position={[0, s.h, 0]} material={mats.deskTop} castShadow>
                        <boxGeometry args={[s.ha * 2, 0.04, s.hb * 2]} />
                      </mesh>
                      {[-1, 1].map((k) => (
                        <mesh key={k} position={[k * (s.ha - 0.05), s.h / 2, 0]} material={mats.steel}>
                          <boxGeometry args={[0.04, s.h, s.hb * 1.6]} />
                        </mesh>
                      ))}
                      {/* Two chairs, pulled out to sit on. */}
                      {[-0.3, 0.3].map((k) => (
                        <group key={k} position={[k, 0, -0.5]}>
                          <mesh position={[0, 0.44, 0]} material={mats.chair}>
                            <boxGeometry args={[0.4, 0.05, 0.4]} />
                          </mesh>
                          <mesh position={[0, 0.7, -0.19]} material={mats.chair}>
                            <boxGeometry args={[0.4, 0.4, 0.04]} />
                          </mesh>
                          <mesh position={[0, 0.22, 0]} material={mats.steel}>
                            <boxGeometry args={[0.3, 0.44, 0.3]} />
                          </mesh>
                        </group>
                      ))}
                      <mesh position={[-0.3, s.h + 0.03, 0]} material={mats.books}>
                        <boxGeometry args={[0.21, 0.02, 0.28]} />
                      </mesh>
                      <mesh position={[0.3, s.h + 0.03, 0]} material={mats.white}>
                        <boxGeometry args={[0.21, 0.01, 0.28]} />
                      </mesh>
                    </group>
                  )
                })}
              </>
            )
          )}
          {plan.signs.map((s, i) =>
            s.level === lv.level && mats.signs[i] ? (
              <mesh key={i} position={[s.a, WALL_H + 0.1, s.b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]!}>
                <planeGeometry args={[1.5, 0.56]} />
              </mesh>
            ) : null,
          )}
          {/* The ceiling: seen only from below (from your seat), so the
              camera above still looks in. */}
          {lv.level ? (
            <>
              <mesh rotation-x={Math.PI / 2} position={[cr.mid, WALL_H, CB / 2]} material={mats.ceiling}>
                <planeGeometry args={[cr.a1 - cr.a0, CB]} />
              </mesh>
              <mesh rotation-x={Math.PI / 2} position={[(sa0 + sa1) / 2, WALL_H, D / 2]} material={mats.ceiling}>
                <planeGeometry args={[sa1 - sa0, D]} />
              </mesh>
            </>
          ) : (
            <mesh rotation-x={Math.PI / 2} position={[(room.a0 + room.a1) / 2, WALL_H, D / 2]} material={mats.ceiling}>
              <planeGeometry args={[room.a1 - room.a0, D]} />
            </mesh>
          )}
          {(lv.level ? lights.cls : lights.lobby).map(([a, b], i) => (
            <mesh key={i} position={[a, WALL_H - 0.03, b]} rotation-x={Math.PI / 2} material={mats.panel}>
              <planeGeometry args={[0.6, 0.6]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* The lights of the floor you're on. */}
      <group ref={lightRef}>
        <pointLight position={[cr.mid, 3.0, CB * 0.5]} intensity={10} distance={22} decay={1.2} color="#f4f8ff" />
        <pointLight position={[wb.a, 2.4, CB - 2]} intensity={4} distance={9} decay={1.2} color="#ffffff" />
        <pointLight position={[(sa0 + sa1) / 2, 2.6, D / 2]} intensity={3} distance={8} decay={1.2} color="#fff6e8" />
      </group>
      <ambientLight intensity={0.35} />
    </group>
  )
}
