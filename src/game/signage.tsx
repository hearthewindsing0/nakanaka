import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

// Indoor signs for the walk-in places, made the way real ones in Tokyo are:
// a flat aluminium-framed panel hung from the ceiling on two rods, printed
// on both sides, lit by the room (with a soft backlight so it still reads in
// a dark bar). The face follows Japanese public signage: a JIS-style
// pictogram tile when there is one for the thing (toilet, exit, elevator,
// stairs, pay...), the Japanese big, the English small under it, and an
// arrow when the sign points up or down. Width follows the words.

const GOTHIC = '"M PLUS 1 Variable", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif'

/** Colors of a place's signs: panel, ink, and the accent (English line,
 *  rule, frame tint). */
export interface SignLook {
  bg: string
  fg: string
  accent: string
}

export const DARK_SIGN: SignLook = { bg: '#1d2024', fg: '#ffffff', accent: '#9fdcff' }

type Kind = 'toilet' | 'men' | 'women' | 'exit' | 'elevator' | 'stairs' | 'escalator' | 'pay' | 'info' | 'nosmoking' | 'nophoto' | 'lockers' | 'reception' | 'ticket' | 'food' | 'cafe' | 'bar' | 'beer' | 'water' | 'atm' | 'shop' | 'wait'

const KINDS: [Kind, RegExp][] = [
  ['men', /^men$|男性/i],
  ['women', /^women$|女性|レディース/i],
  ['toilet', /toilet|restroom|washroom|お手洗|トイレ/i],
  ['exit', /^exit|way out|出口/i],
  ['elevator', /elevator|^lift$|エレベーター/i],
  ['escalator', /escalator|エスカレーター/i],
  ['stairs', /stairs|階段|upstairs|downstairs/i],
  ['nosmoking', /no smoking|禁煙/i],
  ['nophoto', /no photo|撮影禁止/i],
  ['atm', /^atm$/i],
  ['pay', /checkout|register|pay here|^pay$|お会計|レジ|tax-free|免税/i],
  ['ticket', /ticket|券売機|食券|チケット|entry|入場料|cover charge|エントランス料金/i],
  ['lockers', /locker|ロッカー|宅配ボックス/i],
  ['reception', /reception|受付|フロント|front desk/i],
  ['info', /information|インフォメーション|guide|案内|notice|お知らせ|掲示板/i],
  ['wait', /wait to be seated|お待ちください/i],
  ['water', /water|お水/i],
  ['cafe', /coffee|café|cafe|カフェ|コーヒー/i],
  ['beer', /beer|draught|on tap|生ビール|ビール|lager/i],
  ['bar', /^bar$|^the bar$|drink counter|whisky|tequila|mezcal|バー/i],
  ['food', /food|dining|menu|フード|ダイニング|メニュー/i],
  ['shop', /shop|merchandise|goods|supplies|グッズ|ショップ|用品/i],
]

/** The pictogram that fits a sign, if any (by its key, Japanese or English). */
export function signKind(key: string, t: string, en: string): Kind | null {
  for (const [k, re] of KINDS) if (re.test(key) || re.test(t) || re.test(en)) return k
  return null
}

function arrowOf(key: string, t: string, en: string): 'up' | 'down' | null {
  const s = `${key} ${t} ${en}`
  if (/↓|downstairs|地下へ|stairsDown|down$/i.test(s)) return 'down'
  if (/↑|upstairs|up escalator|上りエスカレーター|上の階|stairsUp|二階|2階|2F|3F|classrooms upstairs|seats upstairs/i.test(s)) return 'up'
  return null
}

// Signs a real place would actually hang. Everything else (a label over
// the agave plant, 洋室 in the middle of a flat) stays off the ceiling; its
// word still shows on the walk-up card.
const REAL = /toilet|restroom|washroom|お手洗|トイレ|^men$|^women$|男性用|女性用|^exit|way out|出口|elevator|^lift$|エレベーター|escalator|エスカレーター|stairs|階段|upstairs|downstairs|上の階|地下へ|^\d?F |^B\d|禁煙|喫煙|撮影禁止|register|checkout|pay here|お会計|^レジ|免税|reception|受付|フロント|ticket|券売機|食券|チケット|入場料|エントランス料金|coin lockers|コインロッカー|^lockers$|ロッカー$|order here|order at|ご注文|pick-up|お受け取り|floor guide|フロアガイド|directory|テナント案内|教室案内|price system|料金システム|dress code|ドレスコード|年齢確認|wait to be seated|お待ちください|self-service|セルフサービス|たたかないで|service charge|サービス料|授業中|教室|classroom|^atm$|gift shop/i

/** Whether a real place would hang this sign. */
export function hangs(key: string, t: string, en: string) {
  return REAL.test(key) || REAL.test(t) || REAL.test(en)
}

// --- pictograms, drawn in a 100 x 100 box -------------------------------

function person(c: CanvasRenderingContext2D, x: number, y: number, s: number, dress = false) {
  c.beginPath()
  c.arc(x, y - 30 * s, 8 * s, 0, Math.PI * 2)
  c.fill()
  c.beginPath()
  if (dress) {
    c.moveTo(x - 7 * s, y - 19 * s)
    c.lineTo(x + 7 * s, y - 19 * s)
    c.lineTo(x + 15 * s, y + 12 * s)
    c.lineTo(x - 15 * s, y + 12 * s)
  } else {
    c.roundRect(x - 11 * s, y - 19 * s, 22 * s, 30 * s, 5 * s)
  }
  c.fill()
  c.fillRect(x - 8 * s, y + 8 * s, 6 * s, 26 * s)
  c.fillRect(x + 2 * s, y + 8 * s, 6 * s, 26 * s)
}

function pictogram(c: CanvasRenderingContext2D, kind: Kind, ink: string) {
  c.fillStyle = ink
  c.strokeStyle = ink
  c.lineCap = 'round'
  c.lineJoin = 'round'
  switch (kind) {
    case 'toilet':
      person(c, 28, 52, 1)
      person(c, 72, 52, 1, true)
      c.fillRect(48.5, 14, 3, 72)
      break
    case 'men':
      person(c, 50, 52, 1.2)
      break
    case 'women':
      person(c, 50, 52, 1.2, true)
      break
    case 'exit': {
      // Running figure going out through a door.
      c.lineWidth = 5
      c.strokeRect(58, 14, 30, 72)
      c.beginPath()
      c.arc(40, 24, 8, 0, Math.PI * 2)
      c.fill()
      c.lineWidth = 9
      c.beginPath()
      c.moveTo(38, 36)
      c.lineTo(32, 58)
      c.moveTo(32, 58)
      c.lineTo(46, 70)
      c.lineTo(42, 86)
      c.moveTo(32, 58)
      c.lineTo(20, 72)
      c.lineTo(10, 72)
      c.moveTo(37, 40)
      c.lineTo(52, 48)
      c.moveTo(37, 40)
      c.lineTo(22, 46)
      c.stroke()
      break
    }
    case 'elevator':
      c.lineWidth = 5
      c.strokeRect(36, 14, 52, 72)
      person(c, 62, 54, 0.85)
      c.beginPath()
      c.moveTo(20, 18)
      c.lineTo(30, 34)
      c.lineTo(10, 34)
      c.closePath()
      c.moveTo(20, 82)
      c.lineTo(30, 66)
      c.lineTo(10, 66)
      c.closePath()
      c.fill()
      break
    case 'stairs':
      c.beginPath()
      c.moveTo(10, 88)
      for (let i = 0; i < 4; i++) {
        c.lineTo(10 + i * 20, 70 - i * 18)
        c.lineTo(30 + i * 20, 70 - i * 18)
      }
      c.lineTo(90, 88)
      c.closePath()
      c.fill()
      person(c, 36, 34, 0.6)
      break
    case 'escalator':
      c.lineWidth = 12
      c.beginPath()
      c.moveTo(8, 80)
      c.lineTo(28, 80)
      c.lineTo(72, 30)
      c.lineTo(92, 30)
      c.stroke()
      person(c, 48, 36, 0.62)
      break
    case 'pay':
      c.lineWidth = 6
      c.beginPath()
      c.arc(50, 50, 36, 0, Math.PI * 2)
      c.stroke()
      c.font = `900 50px ${GOTHIC}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('¥', 50, 53)
      break
    case 'atm':
      c.fillRect(18, 14, 64, 58)
      c.fillStyle = '#ffffff'
      c.fillRect(26, 22, 48, 26)
      c.fillStyle = ink
      c.fillRect(30, 76, 40, 8)
      c.font = `900 15px ${GOTHIC}`
      c.textAlign = 'center'
      c.fillText('ATM', 50, 64)
      break
    case 'ticket':
      c.beginPath()
      c.moveTo(12, 30)
      c.lineTo(88, 30)
      c.lineTo(88, 42)
      c.arc(88, 50, 8, -Math.PI / 2, Math.PI / 2, true)
      c.lineTo(88, 70)
      c.lineTo(12, 70)
      c.lineTo(12, 58)
      c.arc(12, 50, 8, Math.PI / 2, -Math.PI / 2, true)
      c.closePath()
      c.fill()
      break
    case 'lockers':
      c.lineWidth = 4
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 3; j++) {
          c.strokeRect(18 + i * 34, 12 + j * 26, 30, 22)
          c.fillRect(40 + i * 34, 20 + j * 26, 4, 6)
        }
      break
    case 'reception':
      person(c, 50, 38, 0.8)
      c.fillRect(12, 58, 76, 10)
      c.fillRect(18, 68, 64, 22)
      break
    case 'info':
      c.lineWidth = 6
      c.beginPath()
      c.arc(50, 50, 36, 0, Math.PI * 2)
      c.stroke()
      c.font = `900 50px ${GOTHIC}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('i', 50, 53)
      break
    case 'wait':
      person(c, 34, 50, 0.9)
      person(c, 66, 50, 0.9)
      break
    case 'water':
      c.beginPath()
      c.moveTo(50, 12)
      c.bezierCurveTo(68, 40, 76, 52, 76, 64)
      c.arc(50, 64, 26, 0, Math.PI)
      c.bezierCurveTo(24, 52, 32, 40, 50, 12)
      c.fill()
      break
    case 'cafe':
      c.beginPath()
      c.moveTo(18, 40)
      c.lineTo(70, 40)
      c.lineTo(64, 82)
      c.lineTo(24, 82)
      c.closePath()
      c.fill()
      c.lineWidth = 6
      c.beginPath()
      c.arc(72, 56, 10, -Math.PI / 2, Math.PI / 2)
      c.stroke()
      c.lineWidth = 4
      for (const x of [32, 44, 56]) {
        c.beginPath()
        c.moveTo(x, 32)
        c.bezierCurveTo(x - 6, 24, x + 6, 20, x, 12)
        c.stroke()
      }
      break
    case 'beer':
      c.fillRect(22, 30, 42, 56)
      c.lineWidth = 7
      c.beginPath()
      c.arc(64, 56, 13, -Math.PI / 2, Math.PI / 2)
      c.stroke()
      c.beginPath()
      c.arc(30, 26, 10, 0, Math.PI * 2)
      c.arc(46, 22, 11, 0, Math.PI * 2)
      c.arc(60, 27, 9, 0, Math.PI * 2)
      c.fill()
      break
    case 'bar':
      c.beginPath()
      c.moveTo(18, 16)
      c.lineTo(82, 16)
      c.lineTo(53, 50)
      c.lineTo(53, 80)
      c.lineTo(70, 86)
      c.lineTo(30, 86)
      c.lineTo(47, 80)
      c.lineTo(47, 50)
      c.closePath()
      c.fill()
      break
    case 'food':
      // Fork and knife.
      c.fillRect(28, 14, 5, 22)
      c.fillRect(36, 14, 5, 22)
      c.fillRect(44, 14, 5, 22)
      c.beginPath()
      c.roundRect(28, 32, 21, 10, 4)
      c.fill()
      c.fillRect(34, 40, 9, 46)
      c.beginPath()
      c.moveTo(60, 14)
      c.bezierCurveTo(76, 22, 76, 46, 70, 52)
      c.lineTo(70, 86)
      c.lineTo(62, 86)
      c.closePath()
      c.fill()
      break
    case 'shop':
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(34, 38)
      c.bezierCurveTo(34, 14, 66, 14, 66, 38)
      c.stroke()
      c.fillRect(20, 36, 60, 50)
      break
    case 'nosmoking':
    case 'nophoto':
      if (kind === 'nosmoking') {
        c.fillRect(18, 46, 52, 12)
        c.fillRect(72, 46, 10, 12)
        c.lineWidth = 4
        c.beginPath()
        c.moveTo(78, 40)
        c.bezierCurveTo(70, 32, 86, 26, 78, 16)
        c.stroke()
      } else {
        c.beginPath()
        c.roundRect(20, 34, 60, 40, 6)
        c.fill()
        c.fillRect(38, 26, 24, 10)
        c.fillStyle = '#ffffff'
        c.beginPath()
        c.arc(50, 54, 12, 0, Math.PI * 2)
        c.fill()
      }
      c.strokeStyle = '#d7261e'
      c.lineWidth = 9
      c.beginPath()
      c.arc(50, 50, 40, 0, Math.PI * 2)
      c.moveTo(22, 22)
      c.lineTo(78, 78)
      c.stroke()
      break
  }
}

function arrow(c: CanvasRenderingContext2D, x: number, y: number, s: number, dir: 'up' | 'down') {
  c.save()
  c.translate(x, y)
  if (dir === 'down') c.rotate(Math.PI)
  c.beginPath()
  c.moveTo(0, -40 * s)
  c.lineTo(34 * s, -2 * s)
  c.lineTo(12 * s, -2 * s)
  c.lineTo(12 * s, 40 * s)
  c.lineTo(-12 * s, 40 * s)
  c.lineTo(-12 * s, -2 * s)
  c.lineTo(-34 * s, -2 * s)
  c.closePath()
  c.fill()
  c.restore()
}

// --- the printed face ----------------------------------------------------

const PX = 360 // canvas pixels per meter
const SIGN_H = 0.44

export interface SignFace {
  tex: THREE.CanvasTexture
  w: number
  h: number
}

/** Prints a sign face; its width follows the words (1 m to 2.2 m). */
export function signFace(key: string, t: string, en: string, look: SignLook = DARK_SIGN): SignFace {
  const kind = signKind(key, t, en)
  const dir = arrowOf(key, t, en)
  // The green JIS exit, whatever the place's colors.
  const exit = kind === 'exit'
  const bg = exit ? '#00845a' : look.bg
  const fg = exit ? '#ffffff' : look.fg
  const accent = exit ? '#ffffff' : look.accent
  const H = Math.round(SIGN_H * PX)
  const pad = H * 0.16
  const tile = kind ? H - pad * 2 : 0
  // A long English note ("Price system: set charge ...") keeps its title.
  const cut = en.length > 24 ? en.search(/:| \(/) : -1
  const short = cut > 0 ? en.slice(0, cut) : en
  const enText = short.length > 38 ? `${short.slice(0, 36).trimEnd()}…` : short
  const jpSize = H * (t.length > 12 ? 0.34 : 0.44)
  const enSize = H * 0.19
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = `800 ${jpSize}px ${GOTHIC}`
  const jpW = probe.measureText(t).width
  probe.font = `600 ${enSize}px ${GOTHIC}`
  const enW = probe.measureText(enText).width
  const textW = Math.max(jpW, enW)
  const arrowW = dir ? H * 0.62 : 0
  const inner = (kind ? tile + pad : 0) + textW + arrowW
  const W = Math.round(Math.min(2.2 * PX, Math.max(1.0 * PX, inner + pad * 2.4)))
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')!
  c.fillStyle = bg
  c.fillRect(0, 0, W, H)
  // A faint sheen across the acrylic.
  const g = c.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, 'rgba(255,255,255,0.07)')
  g.addColorStop(0.5, 'rgba(255,255,255,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.06)')
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
  let x = pad * 1.2
  if (kind) {
    // White tile with a dark pictogram (exit: white figure on the green).
    c.save()
    c.translate(x, pad)
    if (!exit) {
      c.fillStyle = '#ffffff'
      c.beginPath()
      c.roundRect(0, 0, tile, tile, tile * 0.08)
      c.fill()
    }
    c.translate(tile * 0.1, tile * 0.1)
    c.scale((tile * 0.8) / 100, (tile * 0.8) / 100)
    pictogram(c, kind, exit ? '#ffffff' : '#1b1b1b')
    c.restore()
    x += tile + pad
  }
  const room = W - x - pad * 1.2 - arrowW
  // Center the words in what's left when the sign is wider than they are.
  const cx = x + Math.max(0, (room - textW) / 2)
  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  c.fillStyle = fg
  c.font = `800 ${jpSize}px ${GOTHIC}`
  c.fillText(t, cx, H * 0.55, room)
  c.fillStyle = accent
  c.globalAlpha = exit ? 0.9 : 1
  c.font = `600 ${enSize}px ${GOTHIC}`
  c.fillText(enText, cx, H * 0.85, room)
  c.globalAlpha = 1
  if (dir) {
    c.fillStyle = fg
    arrow(c, W - pad * 1.2 - arrowW / 2, H / 2, H / 130, dir)
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return { tex, w: W / PX, h: H / PX }
}

// --- the hung panel ------------------------------------------------------

const FRAME = new THREE.MeshLambertMaterial({ color: '#b9bcc0' })
const ROD = new THREE.MeshLambertMaterial({ color: '#8d9095' })
const DEPTH = 0.035
const EDGE = 0.012

/** A sign hung from the ceiling at `top` (meters up) by two rods `drop`
 *  long, over (a, b). It swings round on its hanger to face the camera (yaw
 *  only, so it stays upright) and its panel leans a little toward you, the
 *  way angled ceiling signs do, so it reads from the camera above. */
export function HungSign({ a, b, top, sign, t, en, look, drop = 0.22, glow = 0.35, tilt = 0.45, always = false }: { a: number; b: number; top: number; sign: string; t: string; en: string; look?: SignLook; drop?: number; glow?: number; tilt?: number; always?: boolean }) {
  const shown = always || hangs(sign, t, en)
  const lk = look ? `${look.bg}|${look.fg}|${look.accent}` : ''
  const face = useMemo(
    () => (typeof document === 'undefined' || !(always || hangs(sign, t, en)) ? null : signFace(sign, t, en, look)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sign, t, en, lk, always],
  )
  const mat = useMemo(() => (face ? new THREE.MeshLambertMaterial({ map: face.tex, emissive: '#ffffff', emissiveMap: face.tex, emissiveIntensity: glow }) : null), [face, glow])
  useEffect(
    () => () => {
      face?.tex.dispose()
      mat?.dispose()
    },
    [face, mat],
  )
  const ref = useRef<THREE.Group>(null)
  useFrame(({ camera }) => {
    const g = ref.current
    if (!g?.parent) return
    g.parent.worldToLocal(CAM.copy(camera.position))
    g.rotation.y = Math.atan2(CAM.x - a, CAM.z - b)
  })
  if (!face || !mat || !shown) return null
  const { w, h } = face
  return (
    <group ref={ref} position={[a, top, b]}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * w) / 2.6, -drop / 2, 0]} material={ROD}>
          <cylinderGeometry args={[0.006, 0.006, drop, 6]} />
        </mesh>
      ))}
      <group position-y={-drop} rotation-x={-tilt}>
        {/* Aluminium frame round the panel. */}
        <mesh position={[0, -h / 2, 0]} material={FRAME} castShadow>
          <boxGeometry args={[w + EDGE * 2, h + EDGE * 2, DEPTH]} />
        </mesh>
        {/* Printed on both sides, each reading the right way round. */}
        <mesh position={[0, -h / 2, DEPTH / 2 + 0.001]} material={mat}>
          <planeGeometry args={[w, h]} />
        </mesh>
        <mesh position={[0, -h / 2, -DEPTH / 2 - 0.001]} rotation-y={Math.PI} material={mat}>
          <planeGeometry args={[w, h]} />
        </mesh>
      </group>
    </group>
  )
}

const CAM = new THREE.Vector3()
