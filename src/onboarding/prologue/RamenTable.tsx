import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Avatar } from '../../game/avatar'
import { Person3D, type PersonProps } from '../../game/people3d/Person3D'
import { LOW_POWER } from '../../game/quality'
import { MINCHO, lanternTex, norenTex, paint } from '../../game/walkins/Kit3D'
import { seeded } from './city'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const BROTH_Y = 0.1

function softDot(inner = 'rgba(255,255,255,1)') {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, inner)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}

/** `clear`: AFURI's bowl, white with a light golden broth. */
export function useMeal(clear = false) {
  const m = useMemo(() => {
    const broth = paint(256, 256, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      g.addColorStop(0, clear ? '#e6bd66' : '#c97c2c')
      g.addColorStop(0.76, clear ? '#efcf83' : '#de983f')
      g.addColorStop(1, clear ? '#c9923f' : '#88401c')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      // Little rings of oil.
      for (let i = 0; i < 70; i++) {
        const x = (Math.sin(i * 12.9) * 0.5 + 0.5) * w
        const y = (Math.sin(i * 78.2) * 0.5 + 0.5) * h
        c.strokeStyle = 'rgba(255,240,190,0.6)'
        c.lineWidth = 1.5
        c.beginPath()
        c.arc(x, y, 2 + (i % 6), 0, Math.PI * 2)
        c.stroke()
      }
      // Noodles under the surface.
      c.lineWidth = 4
      for (let i = 0; i < 70; i++) {
        c.strokeStyle = `rgba(250,${222 + (i % 4) * 6},${clear ? 196 : 150},${0.35 + (i % 3) * 0.2})`
        c.beginPath()
        let x = (Math.sin(i * 3.1) * 0.5 + 0.5) * w
        let y = (Math.sin(i * 7.7) * 0.5 + 0.5) * h
        let a = i * 2.4
        c.moveTo(x, y)
        for (let k = 0; k < 14; k++) {
          a += Math.sin(i + k) * 0.7
          x += Math.cos(a) * 12
          y += Math.sin(a) * 12
          c.lineTo(x, y)
        }
        c.stroke()
      }
    })
    const bowlOut = paint(512, 64, (c, w, h) => {
      c.fillStyle = clear ? '#f5f2ea' : '#1b1d22'
      c.fillRect(0, 0, w, h)
      if (clear) return
      c.strokeStyle = '#c8302a'
      c.lineWidth = 5
      c.beginPath()
      for (let x = 0; x <= w; x += 32) {
        c.moveTo(x, 8)
        c.lineTo(x + 16, 22)
        c.lineTo(x + 32, 8)
      }
      c.stroke()
    }, true)
    const chashu = paint(128, 128, (c) => {
      const meat = c.createRadialGradient(60, 63, 8, 64, 64, 64)
      meat.addColorStop(0, '#cb9273')
      meat.addColorStop(0.69, '#dda27a')
      meat.addColorStop(0.88, '#a6542a')
      meat.addColorStop(1, '#5d291d')
      c.fillStyle = meat
      c.fillRect(0, 0, 128, 128)
      c.beginPath()
      for (let i = 0; i < 150; i++) {
        const a = i * 0.107
        const r = 6 + 2.89 * a + Math.sin(4 * a) * 1.9
        c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r)
      }
      c.strokeStyle = '#91482e'
      c.lineWidth = 7
      c.stroke()
      c.strokeStyle = '#ffd7a4'
      c.lineWidth = 4.5
      c.stroke()
      const rnd = seeded(65)
      for (let k = 0; k < 480; k++) {
        c.fillStyle = k % 3 ? '#76331c59' : '#fff3c552'
        c.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 3, 1.3)
      }
    })
    const wood = paint(512, 256, (c, w, h) => {
      c.fillStyle = '#925338'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < h; i += 2) {
        c.beginPath()
        c.moveTo(0, i)
        c.bezierCurveTo(160, i + 7 * Math.sin(i * 0.2), 360, i - 9 * Math.cos(i * 0.1), w, i)
        c.strokeStyle = i % 8 ? '#57250e44' : '#ffc67555'
        c.stroke()
      }
    })
    const ale = paint(8, 128, (c, w, h) => {
      const amber = c.createLinearGradient(0, 0, 0, h)
      amber.addColorStop(0, '#ffce49')
      amber.addColorStop(0.46, '#f69a0d')
      amber.addColorStop(0.9, '#ce6103')
      amber.addColorStop(1, '#ffb719')
      c.fillStyle = amber
      c.fillRect(0, 0, w, h)
    })
    const paper = lanternTex('中華')
    paper.repeat.x = 3.9
    paper.offset.x = -1.45
    return {
      bowl: new THREE.MeshStandardMaterial({ map: bowlOut, roughness: 0.25, metalness: 0.05 }),
      inside: new THREE.MeshStandardMaterial({ color: clear ? '#f5f2ea' : '#b5281e', roughness: 0.25, side: THREE.BackSide }),
      broth: new THREE.MeshStandardMaterial({ map: broth, color: clear ? '#cdc4b4' : '#ffffff', roughness: clear ? 0.3 : 0.15, metalness: 0.05 }),
      noodle: new THREE.MeshStandardMaterial({ color: '#f7e2a0', roughness: 0.35, emissive: '#3a2a08', emissiveIntensity: 0.4 }),
      chashu: new THREE.MeshStandardMaterial({ map: chashu, roughness: 0.5 }),
      white: new THREE.MeshStandardMaterial({ color: '#fbf7ee', roughness: 0.3 }),
      yolk: new THREE.MeshStandardMaterial({ color: '#f09a1a', roughness: 0.35, emissive: '#5a2a00', emissiveIntensity: 0.3 }),
      nori: new THREE.MeshBasicMaterial({ color: '#0b140e', side: THREE.DoubleSide }),
      spoon: new THREE.MeshStandardMaterial({ color: clear ? '#22242a' : '#ac2419', roughness: 0.24, side: THREE.DoubleSide }),
      negi: new THREE.MeshStandardMaterial({ color: '#6fbf4a', roughness: 0.5 }),
      menma: new THREE.MeshStandardMaterial({ color: '#b8823a', roughness: 0.6 }),
      stick: new THREE.MeshStandardMaterial({ color: '#d9b98a', roughness: 0.6 }),
      counter: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.58 }),
      steam: new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, opacity: 0.22, depthWrite: false, color: '#ffffff' }),
      wall: new THREE.MeshBasicMaterial({ map: shopWall() }),
      noren: new THREE.MeshBasicMaterial({ map: norenTex('らーめん', '#1c3145', '#fff0c9', 4), alphaTest: 0.5 }),
      trim: new THREE.MeshStandardMaterial({ color: '#2b1815' }),
      stool: new THREE.MeshStandardMaterial({ color: '#942d24' }),
      lantern: new THREE.MeshBasicMaterial({ map: paper, toneMapped: false }),
      glass: new THREE.MeshStandardMaterial({ color: '#ddf1ff', roughness: 0.11, transparent: true, opacity: 0.19, depthWrite: false }),
      shine: new THREE.MeshBasicMaterial({ color: '#fffcef', transparent: true, opacity: 0.68 }),
      shadow: new THREE.MeshBasicMaterial({ color: '#210905', map: softDot(), transparent: true, opacity: 0.76, depthWrite: false }),
      gold: new THREE.MeshStandardMaterial({ map: ale, emissiveMap: ale, emissive: '#ffffff', emissiveIntensity: 0.48, roughness: 0.24 }),
      foam: new THREE.MeshStandardMaterial({ color: '#ffefd5' }),
      coaster: new THREE.MeshStandardMaterial({ color: '#75302a' }),
      dumpling: new THREE.MeshStandardMaterial({ color: '#ffe1ab' }),
      sear: new THREE.MeshStandardMaterial({ color: '#be6528' }),
    }
  }, [clear])
  // The bowl's wall, turned on a lathe.
  const bowlGeo = useMemo(() => {
    const pts = [V(0.0, 0, 0), V(0.07, 0, 0), V(0.075, 0.012, 0), V(0.11, 0.03, 0), V(0.15, 0.075, 0), V(0.17, 0.12, 0), V(0.175, 0.125, 0)].map((p) => new THREE.Vector2(p.x, p.y))
    return new THREE.LatheGeometry(pts, 48)
  }, [])
  // Noodles hanging from the chopsticks down into the broth.
  const noodleGeos = useMemo(
    () =>
      Array.from({ length: LOW_POWER ? 4 : 6 }, (_, i) => {
        const pts: THREE.Vector3[] = []
        for (let k = 0; k <= 10; k++) {
          const y = -k / 10
          // Spread wider toward the broth, where they hang loose.
          const loose = 1 - y * 1.8
          pts.push(V(Math.sin(k * 1.3 + i) * 0.004 * loose + (i - 2.5) * 0.0012 * loose, y, Math.cos(k * 1.1 + i * 2) * 0.004 * loose))
        }
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0028, 5)
      }),
    [],
  )
  const negi = useMemo(() => {
    const r = seeded(9)
    return Array.from({ length: 13 }, () => [(r() - 0.5) * 0.08 + 0.05, BROTH_Y + 0.004, (r() - 0.5) * 0.07 + 0.04] as [number, number, number])
  }, [])
  useEffect(() => () => {
    for (const material of Object.values(m)) {
      material.map?.dispose()
      material.dispose()
    }
    bowlGeo.dispose()
    for (const geo of noodleGeos) geo.dispose()
  }, [m, bowlGeo, noodleGeos])
  return { m, bowlGeo, noodleGeos, negi }
}

export function Bowl({ meal }: { meal: Meal }) {
  const { m, bowlGeo, negi } = meal
  const steam = useRef<THREE.Mesh[]>([])
  const steamMats = useMemo(() => Array.from({ length: 4 }, () => m.steam.clone()), [m])
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    steam.current.forEach((s, i) => {
      if (!s) return
      const life = (t * 0.35 + i / steam.current.length) % 1
      s.position.set(Math.sin(i * 2.1 + t * 0.5) * 0.06, BROTH_Y + 0.02 + life * 0.35, Math.cos(i * 1.7) * 0.05)
      s.scale.setScalar(0.08 + life * 0.18)
      ;(s.material as THREE.MeshBasicMaterial).opacity = Math.sin(life * Math.PI) * 0.12
      s.quaternion.copy(camera.quaternion)
    })
  })
  return (
    <>
      {/* Glazed lip and a red soup spoon resting beside the bowl. */}
      <mesh rotation-x={Math.PI / 2} position-y={0.124} material={m.white}>
        <torusGeometry args={[0.172, 0.0034, 8, 64]} />
      </mesh>
      <group position={[-0.192, 0.011, 0.008]} rotation-y={-0.14}>
        <mesh position-z={0.012} scale={[0.7, 0.32, 1.2]} material={m.spoon} castShadow>
          <sphereGeometry args={[0.034, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 0.019, -0.076]} rotation-x={0.22} material={m.spoon} castShadow>
          <boxGeometry args={[0.019, 0.007, 0.16]} />
        </mesh>
      </group>
      <mesh geometry={bowlGeo} material={m.bowl} castShadow />
      <mesh geometry={bowlGeo} material={m.inside} scale={0.97} position={[0, 0.003, 0]} />
      <mesh position={[0, BROTH_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.broth}>
        <circleGeometry args={[0.153, 40]} />
      </mesh>
      {/* Chashu, a halved egg, nori standing at the back, menma, negi. */}
      {[[-0.06, -0.03, 0.3], [-0.035, -0.07, -0.2]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, BROTH_Y + 0.006 + i * 0.004, z]} rotation={[-Math.PI / 2 + 0.12, 0, r]} material={m.chashu}>
          <circleGeometry args={[0.055, 28]} />
        </mesh>
      ))}
      <group position={[0.075, BROTH_Y + 0.004, -0.04]} rotation={[0, 0.4, 0]}>
        <mesh scale={[1, 0.55, 1.3]} material={m.white}>
          <sphereGeometry args={[0.03, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 0.014, 0]} scale={[1, 0.5, 1.12]} material={m.yolk}>
          <sphereGeometry args={[0.018, 20, 12]} />
        </mesh>
      </group>
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[-0.015 + 0.037 * i, BROTH_Y + 0.031, -0.127 + i * i * 0.012]} rotation={[-0.39, -0.5 * i, -i * 0.27]} material={m.nori}>
          <planeGeometry args={[0.046, 0.079]} />
        </mesh>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-0.08 + i * 0.012, BROTH_Y + 0.006, 0.07]} rotation={[0, 0.5 + i * 0.2, Math.PI / 2]} material={m.menma}>
          <boxGeometry args={[0.005, 0.04, 0.008]} />
        </mesh>
      ))}
      {negi.map((p, i) => (
        <mesh key={i} position={p} rotation={[Math.PI / 2, 0, 0]} material={m.negi}>
          <torusGeometry args={[0.0042, 0.0014, 5, 10]} />
        </mesh>
      ))}
      {steamMats.map((mat, i) => (
        <mesh key={i} ref={(s) => void (s && (steam.current[i] = s))} material={mat}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </>
  )
}

type Meal = ReturnType<typeof useMeal>
/** The table's top, where the bowls stand. */
export const TOP = 0.798
const SOUP = TOP + 0.1
const UP = V(0, 1, 0)
/** Chopsticks laid across the bowl. */
const RESTING = new THREE.Quaternion().setFromUnitVectors(UP, V(-0.25, 0, 0.97).normalize())

// Each person reaches from their own side of the table. The tips follow
// the bite and the other ends pass through the animated right palm.
// `eating`: false to sit back and talk, the chopsticks laid on the bowl
// (`turn`: how far round to whoever they're talking to).
export function Diner({ avatar, meal, offset, eating = true, served = true, stool = true, turn = 0, drive }: { avatar: Avatar; meal: Meal; offset: number; eating?: boolean; served?: boolean; stool?: boolean; turn?: number; drive?: PersonProps['drive'] }) {
  const { m, noodleGeos } = meal
  const seat = useRef<THREE.Group>(null)
  const sticks = useRef<THREE.Group>(null)
  const strands = useRef<THREE.Group>(null)
  const hand = useRef<THREE.Object3D | undefined>(undefined)
  const bite = useRef(0)
  const clock = useRef(offset)
  const elbow = useMemo(() => V(0, 0, 0), [])
  const palm = useMemo(() => V(0, 0, 0), [])
  useFrame((_, dt) => {
    clock.current += Math.min(dt, 0.08)
    const phase = clock.current * (Math.PI * 2 / 2.75)
    bite.current = 0.5 - 0.5 * Math.cos(phase)
  }, -1)
  useFrame(() => {
    const g = seat.current
    const pair = sticks.current
    const noodles = strands.current
    if (!g || !pair || !noodles) return
    if (!eating) {
      noodles.visible = false
      pair.position.set(0.05, TOP + 0.13, 0.36)
      pair.quaternion.copy(RESTING)
      return
    }
    const lift = bite.current
    hand.current ??= g.getObjectByName('RightHand')
    if (!hand.current) return
    g.worldToLocal(hand.current.getWorldPosition(palm))
    const tall = avatar.height === 'tall'
    const mouthY = tall ? 1.17 : 1.14
    const mouthZ = tall ? 0.23 : 0.19
    pair.position.set(-0.01, THREE.MathUtils.lerp(SOUP + 0.014, mouthY, lift), THREE.MathUtils.lerp(0.485, mouthZ, lift))
    // Reach into the palm from the wrist, leaving a short handle.
    const wrist = hand.current
    if (wrist.parent) {
      g.worldToLocal(wrist.parent.getWorldPosition(elbow))
      palm.addScaledVector(elbow.sub(palm).normalize(), -0.06)
    }
    palm.sub(pair.position)
    pair.quaternion.setFromUnitVectors(UP, palm.normalize())
    noodles.position.copy(pair.position)
    const drop = pair.position.y - SOUP + 0.007
    const reach = 0.485 - pair.position.z
    // The strands disappear into the mouth, then stay off the
    // chopsticks until they dip back into the broth for another bite.
    const cycle = (clock.current % 2.75) / 2.75
    const remaining = 1 - THREE.MathUtils.smoothstep(cycle, 0.41, 0.54) + THREE.MathUtils.smoothstep(cycle, 0.92, 1)
    noodles.visible = remaining > 0.01
    noodles.scale.y = Math.hypot(drop, reach) * remaining
    noodles.rotation.x = -Math.atan2(reach, drop)
  })
  return (
    <group ref={seat}>
      <group position-y={0.04} rotation-y={turn}>
        <Person3D avatar={avatar} sit bite={eating ? bite : undefined} expression="happy" drive={drive} castShadow={!LOW_POWER} />
      </group>
      {stool && (
        <>
          <mesh position-y={0.404} material={m.stool}>
            <cylinderGeometry args={[0.225, 0.21, 0.085, 24]} />
          </mesh>
          <mesh position-y={0.2} material={m.trim}>
            <cylinderGeometry args={[0.043, 0.085, 0.32, 12]} />
          </mesh>
        </>
      )}
      <group position={[0, TOP, 0.49]} rotation-y={Math.PI} visible={served}>
        <mesh position-y={0.001} rotation-x={-Math.PI / 2} material={m.shadow}>
          <planeGeometry args={[0.56, 0.48]} />
        </mesh>
        <Bowl meal={meal} />
      </group>
      <group ref={sticks} visible={served}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.009, 0.19, 0]} rotation-z={-s * 0.034} material={m.stick}>
            <cylinderGeometry args={[0.006, 0.0035, 0.38, 8]} />
          </mesh>
        ))}
      </group>
      <group ref={strands}>
        {noodleGeos.map((g, i) => <mesh key={i} geometry={g} material={m.noodle} />)}
      </group>
    </group>
  )
}

function Beer({ m }: { m: Meal['m'] }) {
  return (
    <group>
      <mesh position-y={0.001} rotation-x={-Math.PI / 2} material={m.shadow}>
        <planeGeometry args={[0.35, 0.36]} />
      </mesh>
      <mesh material={m.coaster} position-y={0.003}>
        <cylinderGeometry args={[0.091, 0.091, 0.006, 24]} />
      </mesh>
      <mesh material={m.glass} position-y={0.139}>
        <cylinderGeometry args={[0.071, 0.066, 0.266, 18]} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map(i => (
        <mesh key={i} position={[0.047 * Math.sin(i * 1.9), 0.056 + i * 0.026, 0.056]} material={m.shine}>
          <sphereGeometry args={[0.0035 + (i % 2) * 0.002, 6, 5]} />
        </mesh>
      ))}
      <mesh material={m.gold} position-y={0.119}>
        <cylinderGeometry args={[0.065, 0.059, 0.19, 18]} />
      </mesh>
      <mesh material={m.foam} position-y={0.242}>
        <cylinderGeometry args={[0.067, 0.065, 0.057, 24]} />
      </mesh>
      <mesh material={m.foam} position-y={0.27} scale={[1, 0.17, 1]}>
        <sphereGeometry args={[0.067, 20, 8]} />
      </mesh>
      <mesh material={m.glass} position={[0.06, 0.136, 0]} rotation-z={-Math.PI / 2} scale={[1.15, 0.85, 1]}>
        <torusGeometry args={[0.066, 0.013, 8, 24, Math.PI]} />
      </mesh>
      <mesh position={[-0.032, 0.138, 0.058]} material={m.shine}>
        <boxGeometry args={[0.009, 0.207, 0.006]} />
      </mesh>
      <mesh position-y={0.018} material={m.shine} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.064, 0.004, 6, 20]} />
      </mesh>
    </group>
  )
}

function shopWall() {
  return paint(2048, 1024, (c, w, h) => {
    const rand = seeded(80)
    c.fillStyle = '#391e1a'
    c.fillRect(0, 0, w, h)
    // Vertical cedar boards and a strip of midnight blue tile.
    for (let x = 0; x < w; x += 46) {
      c.fillStyle = ['#753d24', '#884829', '#693520'][Math.floor(rand() * 3)]
      c.fillRect(x, 0, 43, h)
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#ffc47f22' : '#2b150f3d'
        c.fillRect(x + rand() * 41, rand() * 860, 1 + rand(), 380)
      }
    }
    c.fillStyle = '#271a1a'
    c.fillRect(0, 634, w, 220)
    for (let y = 650; y < 833; y += 46)
      for (let x = 0; x < w; x += 46) {
        c.fillStyle = rand() > 0.4 ? '#233a41' : '#293d47'
        c.fillRect(x, y, 44, 44)
      }
    const menu = ['焼餃子', '味玉', '生ビール', '醤油', '塩そば', '辛味噌', 'つけ麺', '替玉', '焼豚', '炒飯']
    menu.forEach((item, i) => {
      const x = 275 + (i % 5) * 92 + (i >= 5 ? 1130 : 0)
      const y = 258 + Math.round(rand() * 12)
      c.fillStyle = '#451b13'
      c.fillRect(x + 6, y + 8, 77, 290)
      c.fillStyle = '#ffe6b1'
      c.fillRect(x, y, 77, 290)
      c.textAlign = 'center'
      c.fillStyle = '#271b22'
      c.font = '900 50px ' + MINCHO
      Array.from(item).forEach((ch, j) => c.fillText(ch, x + 38, y + 55 + j * 52))
      c.fillStyle = '#ae2916'
      c.font = 'bold 30px ' + MINCHO
      c.fillText(['450','150','580','850','900','950','980','150','350','700'][i], x + 38, y + 263)
    })
  })
}

export function RamenTable({ friends }: { friends: Avatar[] }) {
  const meal = useMeal()
  const { m } = meal
  return (
    <>
      <color attach="background" args={['#231512']} />
      <hemisphereLight args={['#ffead1', '#c78471', 0.76]} />
      <directionalLight position={[1, 3, 4]} color="#fff0de" intensity={1.35} />
      <pointLight position={[0, 2.28, 0.32]} color="#ffcf84" intensity={4.3} distance={4} castShadow={!LOW_POWER} />
      <pointLight position={[0, 1.7, -1.68]} color="#ff8640" intensity={2.2} distance={3} />
      <mesh position={[0, 2.74, -2.53]} material={m.trim}>
        <boxGeometry args={[7.6, 0.18, 0.2]} />
      </mesh>
      <mesh position={[0, 1.52, -2.6]} material={m.wall}>
        <planeGeometry args={[7.6, 3.8]} />
      </mesh>
      <mesh material={m.trim}>
        <boxGeometry args={[8, 0.08, 7]} />
      </mesh>
      <mesh position-y={0.041} rotation-x={-Math.PI / 2} material={m.shadow}>
        <planeGeometry args={[4.6, 3.9]} />
      </mesh>
      <mesh position={[0, 1.2, -2.51]} material={m.trim}>
        <boxGeometry args={[1.72, 2.4, 0.14]} />
      </mesh>
      <mesh position={[0, 2.04, -2.42]} material={m.noren}>
        <planeGeometry args={[1.86, 0.76]} />
      </mesh>
      <mesh position={[0, 1.06, -2.47]} material={m.counter}>
        <boxGeometry args={[7.6, 0.1, 0.29]} />
      </mesh>
      {[-1, 1].map(s => (
        <group key={s}>
          <mesh position={[s * 0.92, 1.38, -2.45]} material={m.trim}>
            <boxGeometry args={[0.1, 2.76, 0.12]} />
          </mesh>
          <group position={[s * 1.82, 1.93, -1.36]}>
            <mesh material={m.lantern} rotation-y={Math.PI}>
              <cylinderGeometry args={[0.174, 0.174, 0.52, 28]} />
            </mesh>
            {[-1,1].map(end => (
              <mesh key={end} material={m.trim} position-y={end * 0.267}>
                <cylinderGeometry args={[0.142, 0.142, 0.031, 24]} />
              </mesh>
            ))}
            <mesh material={m.trim} position-y={0.65}>
              <cylinderGeometry args={[0.009, 0.009, 0.8, 6]} />
            </mesh>
            <pointLight position={[0, 0, -0.3]} color="#ff733d" intensity={1.7} distance={2.5} />
          </group>
        </group>
      ))}
      <mesh position={[0, TOP - 0.025, 0]} material={m.counter} receiveShadow>
        <boxGeometry args={[1.83, 0.05, 1.24]} />
      </mesh>
      <mesh position={[0, 0.394, 0]} material={m.trim}>
        <boxGeometry args={[0.18, 0.708, 0.18]} />
      </mesh>
      <group position={[-1.16, 0, -0.2]} rotation-y={1.08}><Diner avatar={friends[0]} meal={meal} offset={0.68} /></group>
      <group position={[0, 0, -0.91]} rotation-y={0.04}><Diner avatar={friends[2]} meal={meal} offset={0.04} /></group>
      <group position={[1.16, 0, -0.2]} rotation-y={-1.08}><Diner avatar={friends[1]} meal={meal} offset={1.74} /></group>
      {[[-0.448, 0.454], [0.328, -0.178], [0.448, 0.454]].map(([x,z], i) => (
        <group key={i} position={[x, TOP, z]} rotation-y={i === 0 ? Math.PI : 0}><Beer m={m} /></group>
      ))}
      {/* A shared plate of gyoza. */}
      <group position={[0, TOP, 0.2]} rotation-y={-0.14}>
        <mesh position-y={0.001} rotation-x={-Math.PI / 2} material={m.shadow}>
          <planeGeometry args={[0.94, 0.57]} />
        </mesh>
        <mesh position-y={0.014} scale={[1.85, 1, 1]} material={m.white}>
          <cylinderGeometry args={[0.156, 0.13, 0.028, 30]} />
        </mesh>
        {[-2,-1,0,1,2].map(i => (
          <group key={i} position={[i * 0.088, 0.04, 0]} rotation-y={0.22}>
            <mesh scale={[0.95, 0.98, 2.3]} material={m.dumpling}>
              <sphereGeometry args={[0.041, 14, 10]} />
            </mesh>
            <mesh scale={[0.48, 0.32, 2.1]} position-y={0.029} material={m.sear}>
              <sphereGeometry args={[0.039, 14, 8]} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  )
}
