import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import { UJS, ujsPlan, type SignKey } from './ujs'

// Inside UJS日本語学校: a cutaway of the ground floor with low walls so the
// camera can see in. The lobby has the reception window (受付), a bookcase
// of textbooks, the notice board and the timetable; through the doorway is
// the classroom, with two-person desks in rows facing the whiteboard, the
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

/** Today's lesson on the whiteboard, in marker pen. */
function whiteboardTex(now: Date) {
  const b = UJS.board
  return canvasTexture(1024, 400, (c) => {
    c.fillStyle = '#fbfcfc'
    c.fillRect(0, 0, 1024, 400)
    c.strokeStyle = '#a7adb2'
    c.lineWidth = 12
    c.strokeRect(6, 6, 1012, 388)
    c.textBaseline = 'top'
    c.fillStyle = '#1f2a36'
    c.font = `600 26px ${HAND}`
    c.fillText(boardDate(now), 30, 26)
    c.fillStyle = '#1b4fb5'
    c.font = `800 40px ${HAND}`
    c.fillText(b.title, 30, 66)
    b.lines.forEach(([ja], i) => {
      c.fillStyle = i === 2 ? '#c0392b' : '#1f2a36'
      c.font = `600 34px ${HAND}`
      c.fillText(`${i + 1}. ${ja}`, 40, 134 + i * 58)
    })
    // New words down the right, with readings.
    c.fillStyle = '#1f7a3a'
    c.font = `700 26px ${HAND}`
    c.fillText('ことば', 760, 26)
    b.words.forEach(([w, r], i) => {
      c.font = `600 30px ${HAND}`
      c.fillText(w, 760, 66 + i * 52)
      c.font = `500 20px ${HAND}`
      c.fillText(r, 880, 74 + i * 52)
    })
    c.fillStyle = '#c0392b'
    c.font = `700 26px ${HAND}`
    c.fillText(b.homework, 40, 336)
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
const HANGING: SignKey[] = ['office', 'classroom', 'quiet', 'exit']

export function UjsRoom({ it, now }: { it: Interior; now: Date }) {
  const plan = useMemo(() => ujsPlan(it.place), [it.place])
  const { room, side } = plan
  const near = side > 0 ? room.a0 : room.a1
  const minute = Math.floor(now.getTime() / 60000)
  const tex = useMemo(
    () => ({
      floor: floorTex(),
      wall: wallTex(),
      board: whiteboardTex(new Date(minute * 60000)),
      timetable: timetableTex(),
      notices: noticesTex(),
      kana: kanaTex(),
      books: booksTex(),
      clock: clockTex(new Date(minute * 60000)),
      signs: plan.signs.map(([k]) => signTex(UJS.signs[k].t, UJS.signs[k].en)),
    }),
    [plan, minute],
  )
  useEffect(() => () => [tex.floor, tex.wall, tex.board, tex.timetable, tex.notices, tex.kana, tex.books, tex.clock, ...tex.signs].forEach((t) => t.dispose()), [tex])
  const mats = useMemo(() => {
    tex.floor.repeat.set((room.a1 - room.a0) / 2.4, (room.b1 - room.b0) / 2.4)
    const basic = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })
    return {
      floor: new THREE.MeshLambertMaterial({ map: tex.floor }),
      wall: new THREE.MeshLambertMaterial({ map: tex.wall }),
      glass: new THREE.MeshLambertMaterial({ color: '#b5cfd8', transparent: true, opacity: 0.32, side: THREE.DoubleSide }),
      board: new THREE.MeshBasicMaterial({ map: tex.board, side: THREE.DoubleSide }),
      timetable: basic(tex.timetable),
      notices: basic(tex.notices),
      kana: basic(tex.kana),
      books: new THREE.MeshLambertMaterial({ map: tex.books }),
      clock: new THREE.MeshBasicMaterial({ map: tex.clock, transparent: true }),
      white: new THREE.MeshLambertMaterial({ color: '#f4f4f2' }),
      deskTop: new THREE.MeshLambertMaterial({ color: '#e9e2d2' }),
      wood: new THREE.MeshLambertMaterial({ color: '#a77b52' }),
      steel: new THREE.MeshLambertMaterial({ color: '#8e979e' }),
      chair: new THREE.MeshLambertMaterial({ color: '#4f6d8a' }),
      dark: new THREE.MeshLambertMaterial({ color: '#2b2f33' }),
      frame: new THREE.MeshLambertMaterial({ color: '#b8bec3' }),
      panel: new THREE.MeshBasicMaterial({ color: '#f6fbff' }),
      signs: tex.signs.map((map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })),
    }
  }, [tex, room])
  useEffect(
    () => () => {
      for (const m of Object.values(mats)) for (const x of Array.isArray(m) ? m : [m]) x.dispose()
    },
    [mats],
  )
  // Walls: glass at the front (with the door gap), white round the rest,
  // and the partition between the lobby and the classroom.
  const walls = useMemo(() => {
    const runs: [number, number, number, number, 'glass' | 'wall' | 'partition'][] = [
      [room.a0, room.b0, plan.door.a0, room.b0, 'glass'],
      [plan.door.a1, room.b0, room.a1, room.b0, 'glass'],
      [room.a0, room.b1, room.a1, room.b1, 'wall'],
      [room.a0, room.b0, room.a0, room.b1, 'wall'],
      [room.a1, room.b0, room.a1, room.b1, 'wall'],
    ]
    for (const p of plan.boxes) if (p.kind === 'partition') runs.push([p.a - p.ha, p.b, p.a + p.ha, p.b, 'partition'])
    return runs.map(([a0, b0, a1, b1, kind]) => {
      const len = Math.hypot(a1 - a0, b1 - b0) + (kind === 'partition' ? 0 : 0.2)
      let mat: THREE.Material = mats.glass
      if (kind !== 'glass') {
        const m = mats.wall.clone()
        m.map = mats.wall.map!.clone()
        m.map.repeat.set(len / 2, 1)
        m.map.needsUpdate = true
        mat = m
      }
      const h = kind === 'glass' ? WALL_H + 0.4 : kind === 'partition' ? WALL_H - 0.3 : WALL_H
      return { a: (a0 + a1) / 2, b: (b0 + b1) / 2, len, h, ry: -Math.atan2(b1 - b0, a1 - a0), mat, kind, thick: kind === 'glass' ? 0.06 : kind === 'partition' ? 0.14 : 0.2 }
    })
  }, [room, plan, mats])
  useEffect(() => () => walls.forEach((w) => w.kind !== 'glass' && ((w.mat as THREE.MeshLambertMaterial).map?.dispose(), w.mat.dispose())), [walls])
  const lights = useMemo(() => {
    const out: [number, number][] = []
    for (let a = room.a0 + 1.5; a < room.a1 - 0.8; a += 2.6) for (let b = 1.4; b < room.b1 - 0.6; b += 2.4) out.push([a, b])
    return out
  }, [room])
  const wb = plan.whiteboard
  // The hiragana chart on the classroom's side wall (the one away from the
  // reception), and the clock above the whiteboard.
  const classMid = plan.partition ? (plan.lobby + room.b1) / 2 : room.b1 * 0.6
  const counter = plan.boxes.find((b) => b.kind === 'counter')!
  const shelf = plan.boxes.find((b) => b.kind === 'shelf')
  const signAt = (k: SignKey) => plan.signs.find(([key]) => key === k)
  const tt = signAt('timetable')
  const nt = signAt('notices')
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(room.a0 + room.a1) / 2, 0.01, (room.b0 + room.b1) / 2]} material={mats.floor} receiveShadow>
        <planeGeometry args={[room.a1 - room.a0, room.b1 - room.b0]} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.a, w.h / 2, w.b]} rotation-y={w.ry} material={w.mat}>
          <boxGeometry args={[w.len, w.h, w.thick]} />
        </mesh>
      ))}
      {/* Reception window: a white counter with a dark top, a bell and a
          tray of forms; the office desk behind it. */}
      <mesh position={[counter.a, counter.h / 2, counter.b]} material={mats.white} castShadow>
        <boxGeometry args={[counter.ha * 2, counter.h, counter.hb * 2]} />
      </mesh>
      <mesh position={[counter.a, counter.h + 0.02, counter.b]} material={mats.frame}>
        <boxGeometry args={[counter.ha * 2 + 0.1, 0.04, counter.hb * 2 + 0.05]} />
      </mesh>
      <mesh position={[counter.a, counter.h + 0.08, counter.b - counter.hb * 0.5]} material={mats.steel}>
        <sphereGeometry args={[0.06, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[counter.a, counter.h + 0.06, counter.b + counter.hb * 0.4]} material={mats.white}>
        <boxGeometry args={[0.3, 0.04, 0.22]} />
      </mesh>
      <group position={[(counter.a + (side > 0 ? room.a1 : room.a0)) / 2 + side * 0.15, 0, counter.b + 0.2]}>
        <mesh position={[0, 0.36, 0]} material={mats.wood}>
          <boxGeometry args={[0.6, 0.72, 1.2]} />
        </mesh>
        <mesh position={[0, 0.88, 0.1]} rotation-y={(-side * Math.PI) / 2} material={mats.dark}>
          <boxGeometry args={[0.4, 0.28, 0.03]} />
        </mesh>
      </group>
      {/* Bookcase of textbooks. */}
      {shelf && (
        <mesh position={[shelf.a, shelf.h / 2, shelf.b]} material={[mats.wood, mats.wood, mats.wood, mats.wood, mats.wood, mats.wood].map((m, i) => (i === (side > 0 ? 0 : 1) ? mats.books : m))}>
          <boxGeometry args={[shelf.ha * 2, shelf.h, shelf.hb * 2]} />
        </mesh>
      )}
      {/* Timetable and notice board on the lobby's side wall. */}
      {tt && (
        <mesh position={[near + side * 0.12, 1.5, tt[2]]} rotation-y={(side * Math.PI) / 2} material={mats.timetable}>
          <planeGeometry args={[0.6, 0.75]} />
        </mesh>
      )}
      {nt && (
        <mesh position={[near + side * 0.12, 1.45, nt[2]]} rotation-y={(side * Math.PI) / 2} material={mats.notices}>
          <planeGeometry args={[1.2, 0.8]} />
        </mesh>
      )}
      {/* The whiteboard on the back wall, on its aluminium frame and tray. */}
      <mesh position={[wb.a, 1.45, room.b1 - 0.12]} rotation-y={Math.PI} material={mats.board}>
        <planeGeometry args={[wb.w, wb.w * 0.39]} />
      </mesh>
      <mesh position={[wb.a, 1.45 - wb.w * 0.195 - 0.03, room.b1 - 0.17]} material={mats.frame}>
        <boxGeometry args={[wb.w, 0.04, 0.1]} />
      </mesh>
      {/* The projector screen box above it, rolled up. */}
      <mesh position={[wb.a, WALL_H - 0.1, room.b1 - 0.2]} rotation-z={Math.PI / 2} material={mats.white}>
        <cylinderGeometry args={[0.07, 0.07, wb.w * 0.8, 10]} />
      </mesh>
      <mesh position={[wb.a + Math.min(1.4, wb.w / 2 + 0.6), WALL_H - 0.35, room.b1 - 0.13]} rotation-y={Math.PI} material={mats.clock}>
        <circleGeometry args={[0.18, 24]} />
      </mesh>
      {/* Hiragana chart on the classroom's side wall. */}
      <mesh position={[near + side * 0.12, 1.5, classMid]} rotation-y={(side * Math.PI) / 2} material={mats.kana}>
        <planeGeometry args={[1.5, 0.88]} />
      </mesh>
      {plan.boxes.map((s, i) => {
        if (s.kind === 'teacher')
          return (
            <group key={i} position={[s.a, 0, s.b]}>
              <mesh position={[0, s.h / 2, 0]} material={mats.wood} castShadow>
                <boxGeometry args={[s.ha * 2, s.h, s.hb * 2]} />
              </mesh>
              {/* Laptop for the projector, and a stack of handouts. */}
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
            {/* Two chairs, tucked in (everyone is up for pair practice). */}
            {[-0.3, 0.3].map((k) => (
              <group key={k} position={[k, 0, -s.hb - 0.15]}>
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
            {/* Textbook and notebook. */}
            <mesh position={[-0.3, s.h + 0.03, 0]} material={mats.books}>
              <boxGeometry args={[0.21, 0.02, 0.28]} />
            </mesh>
            <mesh position={[0.3, s.h + 0.03, 0]} material={mats.white}>
              <boxGeometry args={[0.21, 0.01, 0.28]} />
            </mesh>
          </group>
        )
      })}
      {plan.signs.map(([k, a, b], i) =>
        HANGING.includes(k) ? (
          <mesh key={i} position={[a, WALL_H + 0.3, b]} rotation={[1.05, Math.PI, 0]} material={mats.signs[i]}>
            <planeGeometry args={[1.5, 0.56]} />
          </mesh>
        ) : null,
      )}
      {/* Flat ceiling lights. */}
      {lights.map(([a, b], i) => (
        <mesh key={i} position={[a, WALL_H - 0.02, b]} rotation-x={Math.PI / 2} material={mats.panel}>
          <planeGeometry args={[0.6, 0.6]} />
        </mesh>
      ))}
      <pointLight position={[(room.a0 + room.a1) / 2, 3.0, room.b1 * 0.6]} intensity={9} distance={24} decay={1.2} color="#f4f8ff" />
      <pointLight position={[wb.a, 2.6, room.b1 - 2]} intensity={5} distance={10} decay={1.2} color="#ffffff" />
      <pointLight position={[(room.a0 + room.a1) / 2, 2.8, Math.min(1.6, plan.lobby / 2)]} intensity={4} distance={10} decay={1.2} color="#fff6e8" />
      <ambientLight intensity={0.35} />
    </group>
  )
}
