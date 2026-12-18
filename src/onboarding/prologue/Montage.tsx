import { FootShadow } from '../../game/FootShadow'
import { paintDrinks } from '../../game/drinkDisplay'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { presetFor, randomAvatar, type Avatar, type Gender } from '../../game/avatar'
import { Person3D, type Dance } from '../../game/people3d/Person3D'
import type { Clip, Expression } from '../../game/people3d/expressions'
import { LOW_POWER } from '../../game/quality'
import { tappedAudio } from '../../game/speech'
import { GOTHIC, MINCHO, lanternTex, paint } from '../../game/walkins/Kit3D'
import { cn } from '../../ui'
import { RamenTable } from './RamenTable'
import { FirstFrame } from './FirstFrame'
import { CityBlocks } from './expressway'
import { CityLights, seeded, type Block } from './city'
import { Skytree, TokyoTowerLit } from './lights'

// "There's so much to do in Tokyo": a montage of moments cut together
// after the seatmate (or the driver) says so. Seven short shots, each a
// little set of its own with a slow camera move: a toast at a bar, a club,
// a class, friends laughing in an alley, a bouncer throwing you out of
// Kamasutra, ramen with friends, the city from up high. No words on screen,
// just the scenes and a beat of music made on the spot (no files). A tap
// skips it (Prologue.tsx).

export const SHOT_S = 2.5
const DIP_MS = 320
/** How long a shot may take to draw its first frame before it's skipped. */
const SHOT_WAIT_MS = 3000

/** The shots, in order (no titles: just the scenes). */
export const MONTAGE = ['bar', 'club', 'class', 'friends', 'thrown', 'ramen', 'view']

/** The length of the whole montage, in ms (with the fade back out). */
export const MONTAGE_MS = MONTAGE.length * SHOT_S * 1000 + 700

// ─── Little helpers ─────────────────────────────────────────────────────

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const ease = (u: number) => u * u * (3 - 2 * u)
const clamp01 = (u: number) => Math.min(1, Math.max(0, u))

/** DEV: ?at=1.2 holds shots at that many seconds in (for screenshots). */
const AT = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('at') ?? NaN) : NaN
const devT = (t: number) => (Number.isNaN(AT) ? t : AT)

/** Seconds since this shot came on screen, and the camera, every frame. */
function useShot(fov: number, move: (cam: THREE.PerspectiveCamera, t: number, u: number) => void, portraitWidth = 0.82) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const t = useRef(0)
  const aspect = useThree(({ size }) => size.width / Math.max(size.height, 1))
  useLayoutEffect(() => {
    // Fit the central action in a portrait frame without stretching
    // the figures or changing the camera path.
    const scale = Math.min(2.35, Math.max(1, portraitWidth / aspect))
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * scale))
    camera.near = 0.02
    camera.far = 20000
    camera.updateProjectionMatrix()
  }, [camera, fov, aspect, portraitWidth])
  useFrame((_, dt) => {
    t.current = devT(t.current + Math.min(dt, 0.1))
    move(camera, t.current, clamp01(t.current / SHOT_S))
  })
  return t
}

/** A camera that glides from one spot to another, looking from one point to another. */
function glide(cam: THREE.Camera, u: number, from: THREE.Vector3, to: THREE.Vector3, lookA: THREE.Vector3, lookB: THREE.Vector3) {
  const k = ease(u) * 0.75 + u * 0.25
  cam.position.lerpVectors(from, to, k)
  cam.lookAt(tmp.lerpVectors(lookA, lookB, k))
}
const tmp = new THREE.Vector3()

/** Somebody, the same every time (seeded), dressed for the scene. */
function someone(seed: number, gender: Gender, keep: Partial<Avatar> = {}): Avatar {
  // Nearby seeds start alike in this generator: scramble the seed first.
  const r = seeded(Math.imul(seed, 0x9e3779b1) ^ 0x5bd1e995)
  r()
  r()
  const a = randomAvatar(presetFor(gender), r)
  // Keep the cast recognizable even under the saturated club lights.
  const hair = ['#241b22', '#54322a', '#291c1c', '#381e24', '#65402b', '#392f43']
  const clothes = ['#bf4e41', '#395371', '#f1cb83', '#647e76', '#993d60', '#fbe6c5']
  return {
    ...a, name: '', kana: '', backpack: false, hat: 'none',
    hairColor: hair[seed % hair.length], top: clothes[(seed + 1) % clothes.length],
    bottom: seed % 2 ? '#263046' : '#483d46', accent: '#ead8b6',
    ...keep,
  }
}

function Who({ a, at, drink, yaw = 0, scale = 1, sit, dance, expression = 'happy', talking, gesture, every = 0, timeScale }: { a: Avatar; at: [number, number, number]; drink?: 'beer' | 'cocktail'; yaw?: number; scale?: number; sit?: boolean; dance?: Dance; expression?: Expression; talking?: boolean; gesture?: Clip; every?: number; timeScale?: number }) {
  // A gesture now and then (laughing, nodding), played again every `every` s.
  const [k, setK] = useState(0)
  const [x, , z] = at
  useEffect(() => {
    if (!gesture) return
    const first = window.setTimeout(() => setK(1), 250 + (Math.abs(Math.round(x * 997 + z * 131)) % 500))
    const again = every ? window.setInterval(() => setK((n) => n + 1), every * 1000) : undefined
    return () => (window.clearTimeout(first), window.clearInterval(again))
  }, [gesture, every, x, z])
  return (
    <group position={at} rotation={[0, yaw, 0]} scale={scale}>
      <Person3D avatar={a} hold={drink} sit={sit} dance={dance ?? null} expression={expression} talking={talking} gesture={k ? gesture : null} gestureKey={k} castShadow={!LOW_POWER} timeScale={timeScale} />
    </group>
  )
}

/** A glowing thing that blooms (colors past 1 aren't tone-mapped). */
function glow(color: string, k: number) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false })
}

// ─── 1. 飲む: a toast at a bar counter ───────────────────────────────────

function BarShot() {
  const m = useMemo(() => {
    const wood = paint(512, 256, (c, w, h) => {
      c.fillStyle = '#6b3d22'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 90; i++) {
        c.strokeStyle = `rgba(${40 + (i % 7) * 6},${20 + (i % 5) * 4},10,0.35)`
        c.lineWidth = 1 + (i % 3)
        c.beginPath()
        const y = (i / 90) * h
        c.moveTo(0, y)
        c.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y + 3)
        c.stroke()
      }
    }, true)
    const panel = paint(256, 256, (c, w, h) => {
      c.fillStyle = '#2b1a12'
      c.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 32) {
        c.fillStyle = x % 64 ? '#33211a' : '#2a1913'
        c.fillRect(x, 0, 30, h)
      }
    }, true)
    panel.repeat.set(6, 1.5)
    const label = paint(128, 64, (c) => {
      c.fillStyle = '#f3e7c8'
      c.fillRect(0, 0, 128, 64)
      c.fillStyle = '#8a1d14'
      c.font = `900 30px ${MINCHO}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('生ビール', 64, 34)
    })
    return {
      wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.32, metalness: 0.05 }),
      panel: new THREE.MeshStandardMaterial({ map: panel, roughness: 0.8 }),
      dark: new THREE.MeshStandardMaterial({ color: '#1b120d', roughness: 0.7 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#d8d8dc', roughness: 0.18, metalness: 1 }),
      back: glow('#ffb35c', 1.32),
      paper: new THREE.MeshBasicMaterial({ color: '#d9bc85' }),
      seal: new THREE.MeshBasicMaterial({ color: '#862b27' }),
      beer: new THREE.MeshPhysicalMaterial({ color: '#f0a52a', roughness: 0.1, transmission: 0.35, thickness: 0.05, emissive: '#7a3d00', emissiveIntensity: 0.35 }),
      pod: new THREE.MeshStandardMaterial({ color: '#8da53f' }),
      foam: new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.9 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.35 }),
      bulb: glow('#ffcf8a', 3.2),
      shade: new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }),
      label: new THREE.MeshBasicMaterial({ map: label }),
    }
  }, [])
  // Bottles on three backlit shelves.
  const bottles = useMemo(() => {
    const r = seeded(5)
    const out: { x: number; y: number; h: number; c: string }[] = []
    const colors = ['#3d6b2a', '#7a4513', '#c9a24a', '#e8e4da', '#5a1d1d', '#2a4a6b', '#a66a1c']
    for (const y of [1.25, 1.75, 2.25]) for (let x = -2.6; x < 2.6; x += 0.13 + r() * 0.08) out.push({ x, y, h: 0.22 + r() * 0.14, c: colors[Math.floor(r() * colors.length)] })
    return out
  }, [])
  const bottleMats = useMemo(() => {
    const map = new Map<string, THREE.Material>()
    for (const b of bottles) if (!map.has(b.c)) map.set(b.c, new THREE.MeshStandardMaterial({ color: b.c, roughness: 0.15, metalness: 0.1, emissive: b.c, emissiveIntensity: 0.6 }))
    return map
  }, [bottles])
  const [yuki, ken, tako] = useMemo(() => [someone(11, 'woman', { hair: 'long', outfit: 'tee', top: '#ac404d', glasses: 'none' }), someone(23, 'man', { outfit: 'tee', top: '#426275' }), someone(31, 'man', { outfit: 'shirt', top: '#f4f1ea', accent: '#1d2a44', hair: 'buzz' })], [])
  useShot(42, (cam, _t, u) => glide(cam, u, V(0.18, 1.54, 2.94), V(-0.29, 1.38, 2.52), V(-0.48, 1.28, 0.5), V(-0.49, 1.28, 0.58)), 1.08)
  return (
    <>
      <color attach="background" args={['#0d0806']} />
      <fog attach="fog" args={['#140b07', 3, 9]} />
      <ambientLight intensity={0.18} color="#ffb98a" />
      <hemisphereLight args={['#ffe0b8', '#905847', 0.69]} />
      <directionalLight position={[-1, 2, 4]} intensity={2.25} color="#ffe3cf" />
      <directionalLight position={[1, 1, -2]} intensity={1.05} color="#ffc481" />
      {/* A warm fill from where you sit, so faces aren't lost in shadow. */}
      <pointLight position={[0.9, 1.5, 1.9]} color="#ffc896" intensity={1.6} distance={4} decay={1.5} />
      {[-1.4, -0.28, 0.85].map((x) => (
        <group key={x} position={[x, 2.05, 0]}>
          <mesh position={[0, 0.5, 0]} material={m.dark}>
            <cylinderGeometry args={[0.006, 0.006, 1, 6]} />
          </mesh>
          <mesh material={m.shade}>
            <coneGeometry args={[0.16, 0.18, 24, 1, true]} />
          </mesh>
          <mesh position={[0, -0.06, 0]} material={m.bulb}>
            <sphereGeometry args={[0.045, 16, 10]} />
          </mesh>
          <pointLight position={[0, -0.12, 0]} color="#ffb874" intensity={2.4} distance={3.2} decay={1.6} castShadow={!LOW_POWER && x === -0.28} />
        </group>
      ))}
      {/* The counter: a thick slab of wood, a dark front, a brass foot rail. */}
      <mesh position={[0, 1.02, 0]} material={m.wood} receiveShadow>
        <boxGeometry args={[5.6, 0.07, 0.72]} />
      </mesh>
      <mesh position={[0, 0.5, 0.18]} material={m.panel}>
        <boxGeometry args={[5.6, 1, 0.3]} />
      </mesh>
      <mesh position={[0, 0.14, 0.46]} rotation={[0, 0, Math.PI / 2]} material={m.chrome}>
        <cylinderGeometry args={[0.022, 0.022, 5.6, 10]} />
      </mesh>
      {/* Taps. */}
      {[-0.25, -0.05].map((x) => (
        <group key={x} position={[x - 1.5, 1.06, -0.22]}>
          <mesh position={[0, 0.16, 0]} material={m.chrome}>
            <cylinderGeometry args={[0.025, 0.03, 0.32, 12]} />
          </mesh>
          <mesh position={[0, 0.36, 0]} material={m.dark}>
            <cylinderGeometry args={[0.016, 0.02, 0.16, 8]} />
          </mesh>
        </group>
      ))}
      <mesh position={[-1.6, 1.43, -0.22]} material={m.label}>
        <planeGeometry args={[0.32, 0.16]} />
      </mesh>
      {/* Back bar: a glowing panel behind the shelves of bottles. */}
      <mesh position={[0, 1.75, -1.65]} material={m.panel}>
        <planeGeometry args={[7, 3.6]} />
      </mesh>
      {[1.25, 1.75, 2.25].map((y) => (
        <group key={y}>
          <mesh position={[0, y + 0.18, -1.6]} material={m.back}>
            <planeGeometry args={[5.4, 0.42]} />
          </mesh>
          <mesh position={[0, y - 0.01, -1.5]} material={m.glass}>
            <boxGeometry args={[5.4, 0.02, 0.22]} />
          </mesh>
        </group>
      ))}
      {bottles.map((b, i) => (
        <group key={i} position={[b.x, b.y, -1.5]}>
          <mesh position={[0, b.h / 2, 0]} material={bottleMats.get(b.c)}>
            <cylinderGeometry args={[0.035, 0.035, b.h, 10]} />
          </mesh>
          <mesh position={[0, b.h * 0.48, 0.036]} material={i % 4 ? m.paper : m.seal}>
            <planeGeometry args={[0.059, b.h * (i % 3 ? 0.41 : 0.28)]} />
          </mesh>
          <mesh position={[0, b.h + 0.04, 0]} material={bottleMats.get(b.c)}>
            <cylinderGeometry args={[0.012, 0.03, 0.08, 8]} />
          </mesh>
        </group>
      ))}
      {/* Low stools and a dish of edamame between the two drinks. */}
      {[-1.11, 0.16].map((x) => (
        <group key={x} position={[x, 0, 0.72]}>
          <mesh position-y={0.63} material={m.panel}>
            <cylinderGeometry args={[0.22, 0.21, 0.1, 24]} />
          </mesh>
          <mesh position-y={0.31} material={m.chrome}>
            <cylinderGeometry args={[0.035, 0.07, 0.62, 14]} />
          </mesh>
        </group>
      ))}
      <group position={[-0.5, 1.071, 0.19]}>
        <mesh material={m.foam}>
          <cylinderGeometry args={[0.16, 0.105, 0.035, 22]} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} material={m.pod} position={[0.065 * Math.sin(i * 2), 0.03 + i * 0.005, 0.056 * Math.cos(i * 2)]} scale={[1, 0.21, 0.31]} rotation-y={i}>
            <sphereGeometry args={[0.065, 10, 6]} />
          </mesh>
        ))}
      </group>
      {/* A third glass on the bar. */}
      <mesh position={[0.7, 1.13, 0.05]} material={m.beer}>
        <cylinderGeometry args={[0.05, 0.046, 0.15, 16]} />
      </mesh>
      <Who a={yuki} at={[-1.11, 0.245, 0.72]} yaw={1.12} sit drink="cocktail" expression="laughing" talking />
      <Who a={ken} at={[0.16, 0.245, 0.72]} yaw={-1.06} sit drink="beer" expression="happy" talking />
      <Who a={tako} at={[-0.5, 0, -0.94]} yaw={0.15} expression="happy" gesture="Laugh" every={2.2} />
    </>
  )
}

// ─── 2. 踊る: a club, from the middle of the crowd ───────────────────────

const LED = {
  vertex: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragment: /* glsl */ `
    uniform float uTime; varying vec2 vUv;
    void main(){
      vec2 p = vUv * vec2(32.0, 12.0);
      vec2 cell = floor(p); vec2 f = fract(p) - 0.5;
      float beat = fract(uTime * 1.6);
      float wave = sin(cell.x * 0.45 + uTime * 3.0) * 0.5 + 0.5;
      float bar = step(cell.y / 12.0, wave * (1.0 - beat * 0.5));
      vec3 a = vec3(1.0, 0.1, 0.65); vec3 b = vec3(0.1, 0.7, 1.0);
      vec3 col = mix(a, b, sin(uTime * 0.9 + cell.x * 0.12) * 0.5 + 0.5);
      float bulb = 1.0 - smoothstep(0.31, 0.48, length(f));
      float ring = 1.0 - smoothstep(0.0, 0.08, abs(length(vUv - 0.5) * 2.2 - beat));
      gl_FragColor = vec4(col * bulb * (bar * 2.2 + ring * 2.5 + 0.06), 1.0);
    }`,
}

// Leave room for outstretched arms. Stagger the rows so the DJ is
// visible between the friends. The first nine spots also work on mobile.
const DANCE_FLOOR: [number, number][] = [
  [-2.19, -1.08], [1.89, -1.24], [-0.53, -1.28],
  [-2.78, -2.88], [-0.89, -2.72], [0.99, -2.85], [2.85, -2.58],
  [-1.96, -4.16], [2.08, -4.2],
  [-2.22, 0.24], [2.18, 0.05],
  [-3.99, -1.34], [3.75, -1.06],
  [-3.79, -4.31], [0.43, -4.1], [3.7, -4.23],
]

function ClubShot() {
  const crowd = useMemo(() => {
    const r = seeded(77)
    const out: { a: Avatar; at: [number, number, number]; yaw: number; dance: Dance; face?: boolean }[] = []
    for (const [i, [x, z]] of DANCE_FLOOR.entries()) {
      if (LOW_POWER && i >= 9) break
      out.push({ a: someone(200 + i, r() < 0.5 ? 'man' : 'woman'), at: [x, 0, z], yaw: Math.PI + (r() - 0.5) * 0.7, dance: { style: Math.floor(r() * 3), ph: r() * 6 } })
    }
    // Two friends right in front of you, turned round, grinning.
    out.push({ a: someone(301, 'woman', { hair: 'ponytail', outfit: 'tee', top: '#ff4fa0' }), at: [-0.65, 0, 0.32], yaw: 0.35, dance: { style: 0, ph: 1 }, face: true })
    out.push({ a: someone(302, 'man', { outfit: 'hoodie' }), at: [0.68, 0, 0.17], yaw: -0.3, dance: { style: 2, ph: 2.5 }, face: true })
    return out
  }, [])
  const dj = useMemo(() => someone(404, 'man', { hat: 'cap', outfit: 'tee', top: '#111111' }), [])
  const led = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: LED.vertex, fragmentShader: LED.fragment, toneMapped: false }), [])
  const beam = useMemo(() => {
    const tex = paint(4, 128, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 128)
      g.addColorStop(0, 'rgba(255,255,255,0)')
      g.addColorStop(1, 'rgba(255,255,255,1)')
      c.fillStyle = g
      c.fillRect(0, 0, 4, 128)
    })
    return ['#ff2bd6', '#2bd0ff', '#8a5bff', '#ffffff'].map((c) => new THREE.MeshBasicMaterial({ color: c, map: tex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))
  }, [])
  const laser = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#38ff6a').multiplyScalar(3), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [])
  const m = useMemo(
    () => ({
      floor: new THREE.MeshStandardMaterial({ color: '#0b0b10', roughness: 0.25, metalness: 0.4 }),
      booth: new THREE.MeshStandardMaterial({ color: '#15151c', roughness: 0.5, metalness: 0.3 }),
      strip: glow('#ff3bd0', 3),
      deck: glow('#3bd6ff', 2.5),
      truss: new THREE.MeshStandardMaterial({ color: '#4a4a52', roughness: 0.4, metalness: 0.9 }),
    }),
    [],
  )
  const spots = useRef<THREE.Group[]>([])
  const lasers = useRef<THREE.Group>(null)
  const flash = useRef<THREE.PointLight>(null)
  useShot(50, (cam, t, u) => {
    glide(cam, u, V(-0.23, 1.35, 3.5), V(0.14, 1.23, 2.94), V(0, 2.06, -6), V(0, 1.92, -6))
    cam.position.x += Math.sin(t * 3.4) * 0.025
    cam.position.y += Math.abs(Math.sin(t * Math.PI * 1.6)) * 0.03
  }, 1.1)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    led.uniforms.uTime.value = t
    spots.current.forEach((g, i) => {
      if (!g) return
      g.rotation.z = Math.sin(t * (0.9 + i * 0.17) + i * 1.7) * 0.55
      g.rotation.x = Math.cos(t * (0.7 + i * 0.13) + i) * 0.35
    })
    if (lasers.current) lasers.current.rotation.y = Math.sin(t * 0.8) * 0.5
    if (flash.current) flash.current.intensity = Math.pow(1 - ((t * 1.6) % 1), 6) * 18
  })
  return (
    <>
      <color attach="background" args={['#030207']} />
      <fogExp2 attach="fog" args={['#120a1c', 0.075]} />
      <hemisphereLight args={['#af92ff', '#fd638a', 0.55]} />
      <directionalLight color="#93dfff" intensity={1.48} position={[2, 3, 2]} />
      <pointLight position={[0.8, 2.1, 1.8]} color="#ffc6db" intensity={2.8} distance={3.2} />
      <pointLight ref={flash} position={[0, 4, -2]} color="#ffffff" intensity={0} distance={14} />
      <pointLight position={[0, 2.5, -6.5]} color="#ff3bd0" intensity={6} distance={12} />
      <pointLight position={[-3, 2.5, -1]} color="#2bd0ff" intensity={3} distance={9} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={m.floor} receiveShadow>
        <planeGeometry args={[24, 24]} />
      </mesh>
      {/* LED wall behind the DJ. */}
      <mesh position={[0, 3, -8]} material={led}>
        <planeGeometry args={[12, 4.5]} />
      </mesh>
      {/* The booth: a dark riser, a glowing strip, the decks. */}
      <mesh position={[0, 0.45, -6]} material={m.booth}>
        <boxGeometry args={[3.6, 0.9, 1.4]} />
      </mesh>
      <mesh position={[0, 1.4, -5.5]} material={m.booth}>
        <boxGeometry args={[2.4, 1, 0.5]} />
      </mesh>
      <mesh position={[0, 1.15, -5.24]} material={m.strip}>
        <boxGeometry args={[2.4, 0.04, 0.02]} />
      </mesh>
      <mesh position={[0, 0.88, -5.29]} material={m.strip}>
        <boxGeometry args={[3.6, 0.04, 0.02]} />
      </mesh>
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} position={[x, 1.92, -5.6]} rotation={[-Math.PI / 2, 0, 0]} material={m.deck}>
          <ringGeometry args={[0.12, 0.17, 24]} />
        </mesh>
      ))}
      {/* Truss and moving heads overhead, beams cutting through the haze. */}
      <mesh position={[0, 4.6, -3]} rotation={[0, 0, Math.PI / 2]} material={m.truss}>
        <cylinderGeometry args={[0.06, 0.06, 12, 8]} />
      </mesh>
      {[-4, -2.2, -0.6, 1, 2.6, 4.2].map((x, i) => (
        <group key={x} position={[x, 4.5, -3 - (i % 2) * 2]} ref={(g) => void (g && (spots.current[i] = g))}>
          <mesh position={[0, -3.2, 0]} material={beam[i % beam.length]}>
            <coneGeometry args={[0.75, 6.4, 24, 1, true]} />
          </mesh>
        </group>
      ))}
      {!LOW_POWER && (
        <group ref={lasers} position={[0, 3.32, -5.6]}>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} rotation={[0.08, (i - 4) * 0.13, 0]} position={[0, 0, 0]} material={laser}>
              <boxGeometry args={[0.012, 0.012, 22]} />
            </mesh>
          ))}
        </group>
      )}
      <Who a={dj} at={[0, 0.9, -6.2]} dance={{ style: 3, ph: 0 }} expression="happy" />
      {crowd.map((p, i) => (
        <Who key={i} a={p.a} at={p.at} yaw={p.yaw} dance={p.dance} expression={p.face ? 'laughing' : 'happy'} />
      ))}
    </>
  )
}

// ─── 3. 学ぶ: a morning class at the language school ─────────────────────

function ClassShot() {
  const m = useMemo(() => {
    const board = paint(1024, 512, (c, w, h) => {
      c.fillStyle = '#fbfcfb'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#1f3f8a'
      c.font = `700 96px ${GOTHIC}`
      c.fillText('はじめまして！', 60, 140)
      c.fillStyle = '#c0322a'
      c.font = `500 58px ${GOTHIC}`
      c.fillText('わたしは ＿＿ です。', 64, 250)
      c.fillStyle = '#222'
      c.font = `500 30px ${GOTHIC}`
      c.fillText('Hajimemashite! — Nice to meet you!', 66, 310)
      const kana = 'あいうえおかきくけこさしすせそ'
      c.font = `600 54px ${GOTHIC}`
      ;[...kana].forEach((k, i) => {
        c.fillStyle = i % 5 === 0 ? '#1f3f8a' : '#333'
        c.fillText(k, 660 + (i % 5) * 66, 380 + Math.floor(i / 5) * 62 - 120)
      })
      c.strokeStyle = '#1f3f8a'
      c.lineWidth = 4
      c.strokeRect(640, 190, 340, 210)
      c.fillStyle = '#2a7a3a'
      c.font = `500 40px ${GOTHIC}`
      c.fillText('〜です  〜ですか？', 64, 420)
      c.strokeStyle = '#85929b'
      c.lineWidth = 14
      c.strokeRect(0, 0, w, h)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ['#284984', '#d54b38', '#38a68d', '#e5b242'][i]
        c.beginPath()
        c.arc(810 + 39 * i, 42, 13, 0, 2 * Math.PI)
        c.fill()
      }
    })
    const floor = paint(256, 256, (c, w, h) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? '#b98f62' : '#c49a6c'
        c.fillRect(0, (i * h) / 8, w, h / 8 - 2)
      }
    }, true)
    floor.repeat.set(4, 4)
    const sky = paint(256, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#a9d4ff')
      g.addColorStop(0.7, '#e8f4ff')
      g.addColorStop(1, '#cfd8c6')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#9db3c2'
      for (let i = 0; i < 9; i++) c.fillRect(i * 30, h * 0.55 - (i % 3) * 22, 26, h)
    })
    return {
      board: new THREE.MeshStandardMaterial({ map: board, roughness: 0.25 }),
      frame: new THREE.MeshStandardMaterial({ color: '#b8bcc2', metalness: 0.6, roughness: 0.4 }),
      wall: new THREE.MeshStandardMaterial({ color: '#f2ece2', roughness: 0.9 }),
      floor: new THREE.MeshStandardMaterial({ map: floor, roughness: 0.6 }),
      desk: new THREE.MeshStandardMaterial({ color: '#e8dcc6', roughness: 0.5 }),
      leg: new THREE.MeshStandardMaterial({ color: '#4a4f57', metalness: 0.7, roughness: 0.4 }),
      book: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }),
      cover: new THREE.MeshStandardMaterial({ color: '#d9573f', roughness: 0.6 }),
      window: new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color('#ffffff').multiplyScalar(1.4), toneMapped: false }),
      plant: new THREE.MeshStandardMaterial({ color: '#3f7a3a', roughness: 0.8 }),
      pot: new THREE.MeshStandardMaterial({ color: '#c46a3c', roughness: 0.8 }),
    }
  }, [])
  const [sensei, ...kids] = useMemo(() => [someone(51, 'woman', { hair: 'bun', outfit: 'shirt', top: '#ffffff', glasses: 'round' }), someone(52, 'man'), someone(53, 'woman', { hair: 'ponytail' }), someone(54, 'man', { hair: 'spiky' }), someone(55, 'woman', { outfit: 'shirt' }), someone(56, 'man', { glasses: 'square' })], [])
  useShot(44, (cam, _t, u) => glide(cam, u, V(1.46, 1.51, 2.52), V(0.92, 1.48, 2.03), V(-0.7, 1.34, -2.6), V(-0.8, 1.42, -2.8)))
  const desks: [number, number][] = [[-1.4, -0.6], [0, -0.6], [1.4, -0.6], [-1.4, 0.8], [0, 0.8]]
  return (
    <>
      <color attach="background" args={['#e9e4da']} />
      <ambientLight intensity={0.55} color="#fff6e8" />
      <hemisphereLight args={['#ffffff', '#c9a982', 0.6]} />
      <directionalLight position={[-6, 4, 1]} intensity={2.6} color="#fff0d2" castShadow={!LOW_POWER} shadow-mapSize={[1024, 1024]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={m.floor} receiveShadow>
        <planeGeometry args={[9, 9]} />
      </mesh>
      <mesh position={[0, 1.6, -3.4]} material={m.wall}>
        <planeGeometry args={[9, 3.2]} />
      </mesh>
      <mesh position={[3.4, 1.6, 0]} rotation={[0, -Math.PI / 2, 0]} material={m.wall}>
        <planeGeometry args={[9, 3.2]} />
      </mesh>
      {/* Windows down the left wall, the sun pouring in. */}
      {[-2.4, -0.6, 1.2].map((z) => (
        <group key={z}>
          <mesh position={[-3.4, 1.65, z]} rotation={[0, Math.PI / 2, 0]} material={m.window}>
            <planeGeometry args={[1.5, 1.7]} />
          </mesh>
          <mesh position={[-3.38, 1.65, z]} rotation={[0, Math.PI / 2, 0]} material={m.frame}>
            <boxGeometry args={[0.05, 1.75, 0.02]} />
          </mesh>
        </group>
      ))}
      <mesh position={[-3.38, 0.4, 0]} material={m.wall}>
        <boxGeometry args={[0.04, 0.8, 9]} />
      </mesh>
      {/* Wall clock and the marker tray beside the lesson. */}
      <group position={[-2.39, 2.3, -3.34]}>
        <mesh material={m.leg} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.235, 0.235, 0.06, 36]} />
        </mesh>
        <mesh material={m.book} position-z={0.031}>
          <circleGeometry args={[0.216, 36]} />
        </mesh>
        {[0.52, 2.31].map((a, i) => (
          <group key={a} rotation-z={a} position-z={0.037}>
            <mesh material={m.leg} position-y={i ? 0.057 : 0.085}>
              <boxGeometry args={[0.019, i ? 0.114 : 0.17, 0.009]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* Whiteboard with today's lesson. */}
      <mesh position={[-0.2, 1.6, -3.36]} material={m.board}>
        <planeGeometry args={[3.2, 1.6]} />
      </mesh>
      <mesh position={[-0.2, 0.78, -3.3]} material={m.frame}>
        <boxGeometry args={[3.2, 0.04, 0.12]} />
      </mesh>
      {[-1, -0.82, -0.64].map((x) => (
        <mesh key={x} position={[x, 0.82, -3.28]} rotation-z={Math.PI / 2} material={m.leg}>
          <cylinderGeometry args={[0.016, 0.016, 0.14, 8]} />
        </mesh>
      ))}
      {desks.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.41, 0.13]} material={m.desk}>
            <boxGeometry args={[0.406, 0.045, 0.43]} />
          </mesh>
          <mesh position={[0, 0.79, 0.34]} material={m.desk} rotation-x={0.1}>
            <boxGeometry args={[0.46, 0.205, 0.045]} />
          </mesh>
          {[-0.18, 0.18].map((x) => (
            <mesh key={x} position={[x, 0.4, 0.3]} material={m.leg}>
              <boxGeometry args={[0.027, 0.8, 0.028]} />
            </mesh>
          ))}
          <mesh position={[0, 0.72, -0.54]} material={m.desk} castShadow receiveShadow>
            <boxGeometry args={[1.1, 0.04, 0.5]} />
          </mesh>
          {[-0.5, 0.5].map((dx) => (
            <mesh key={dx} position={[dx, 0.36, -0.54]} material={m.leg}>
              <boxGeometry args={[0.03, 0.72, 0.4]} />
            </mesh>
          ))}
          <mesh position={[0.15, 0.745, -0.47]} rotation={[0, 0.2, 0]} material={m.book}>
            <boxGeometry args={[0.34, 0.01, 0.24]} />
          </mesh>
          <mesh position={[-0.2, 0.753, -0.52]} rotation={[0, -0.3, 0]} material={m.cover}>
            <boxGeometry args={[0.2, 0.025, 0.28]} />
          </mesh>
        </group>
      ))}
      <mesh position={[2.8, 0.25, -2.8]} material={m.pot}>
        <cylinderGeometry args={[0.2, 0.15, 0.5, 16]} />
      </mesh>
      <mesh position={[2.8, 0.9, -2.8]} material={m.plant}>
        <icosahedronGeometry args={[0.45, 1]} />
      </mesh>
      <Who a={sensei} at={[-1.5, 0, -2.6]} yaw={0.35} expression="happy" talking gesture="Wave" every={2.4} />
      {desks.map(([x, z], i) => (
        <Who key={i} a={kids[i]} at={[x, i === 1 ? 0.038 : 0.041, z + 0.12]} yaw={Math.PI + (i === 1 ? 0.14 : 0)} sit expression={i === 1 ? 'laughing' : 'happy'} gesture={i === 2 ? 'Nod' : undefined} every={1.4} />
      ))}
    </>
  )
}

// ─── 4. 話す: friends laughing in a lantern-lit alley ─────────────────────

const SIGNS = [
  { t: 'やきとり', bg: '#1d1410', fg: '#ff9a3c' },
  { t: 'カラオケ', bg: '#160a24', fg: '#ff4fd8' },
  { t: '居酒屋', bg: '#0e1a24', fg: '#5fe0ff' },
  { t: 'スナック', bg: '#22100c', fg: '#ffd84a' },
  { t: 'ラーメン', bg: '#1a0d0d', fg: '#ff5050' },
]

function alleyFriends() {
  return [someone(61, 'woman', { hair: 'long', outfit: 'jacket' }), someone(62, 'man', { outfit: 'hoodie', hair: 'buzz', hat: 'cap' }), someone(63, 'woman', { hair: 'bob', outfit: 'dress' })]
}

function FriendsShot() {
  const m = useMemo(() => {
    const signs = SIGNS.map((s) =>
      paint(96, 384, (c, w, h) => {
        c.fillStyle = s.bg
        c.fillRect(0, 0, w, h)
        c.strokeStyle = s.fg
        c.lineWidth = 4
        c.strokeRect(6, 6, w - 12, h - 12)
        c.fillStyle = s.fg
        c.shadowColor = s.fg
        c.shadowBlur = 14
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        const ch = [...s.t]
        const size = Math.min(70, 330 / ch.length)
        c.font = `900 ${size}px ${GOTHIC}`
        ch.forEach((k, i) => c.fillText(k, w / 2, h / 2 + (i - (ch.length - 1) / 2) * size * 1.05))
      }),
    )
    const vend = paint(256, 512, (c, w, h) => {
      c.fillStyle = '#f4f6f8'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#1a5fd0'
      c.fillRect(0, 0, w, 50)
      paintDrinks(c, 10, 58, 236)
      c.fillStyle = '#233149'
      c.fillRect(150, 309, 95, 84)
      c.fillStyle = '#78dcff'
      c.fillRect(159, 320, 50, 13)
      c.fillStyle = '#929ca8'
      c.fillRect(162, 350, 68, 12)
      c.fillStyle = '#1952ab'
      c.font = 'bold 24px sans-serif'
      c.fillText('つめたい', 15, 354)
      c.fillStyle = '#222'
      c.fillRect(30, 420, 196, 60)
    })
    const ground = paint(256, 256, (c, w, h) => {
      c.fillStyle = '#1b1b1f'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 1500; i++) {
        c.fillStyle = `rgba(${140 + (i % 40)},${140 + (i % 40)},${150 + (i % 40)},0.08)`
        c.fillRect((i * 97) % w, (i * 57) % h, 2, 2)
      }
    }, true)
    ground.repeat.set(4, 8)
    const wall = paint(256, 256, (c, w, h) => {
      c.fillStyle = '#2a2620'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#332e27'
      for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 2)
    }, true)
    wall.repeat.set(4, 2)
    // A timber lattice over amber glass, split noren and handwritten
    // menu strips. Share the three painted fronts down the whole lane.
    const shops = ['やきとり', 'おでん', '酒処'].map((name, i) => {
      const map = paint(512, 384, (c, w, h) => {
        c.fillStyle = '#4c2a21'
        c.fillRect(0, 0, w, h)
        const light = c.createLinearGradient(0, 90, 0, 345)
        light.addColorStop(0, '#ffd99a')
        light.addColorStop(1, '#9b4e25')
        c.fillStyle = light
        c.fillRect(20, 50, w - 40, 230)
        c.fillStyle = '#321c1b'
        for (let x = 20; x < w; x += 24) c.fillRect(x, 55, 7, h)
        for (const y of [160, 271, 361]) c.fillRect(0, y, w, 13)
        for (let k = 0; k < 4; k++) {
          c.fillStyle = ['#8c2423', '#1f3546', '#623145'][i]
          c.fillRect(14 + k * 122, 14, 118, 117 - (k % 2) * 5)
        }
        c.font = `bold 76px ${MINCHO}`
        c.fillStyle = '#ffe5ba'
        c.textAlign = 'center'
        c.fillText(name, 256, 99)
        ;['生ビール', '枝豆', '冷奴', '日本酒'].forEach((s, k) => {
          c.fillStyle = '#ffe4b1'
          c.fillRect(336 + k * 33, 150, 29, 106)
          c.font = `bold 22px ${MINCHO}`
          c.fillStyle = '#4a2420'
          ;[...s].forEach((ch, j) => c.fillText(ch, 350 + k * 33, 177 + 23 * j))
        })
      })
      return new THREE.MeshBasicMaterial({ map, color: '#e4ced4' })
    })
    return {
      shops,
      signs: signs.map((s) => new THREE.MeshBasicMaterial({ map: s, color: new THREE.Color('#ffffff').multiplyScalar(1.8), toneMapped: false })),
      lantern: new THREE.MeshBasicMaterial({ map: lanternTex('酒処'), color: new THREE.Color('#ffffff').multiplyScalar(1.7), toneMapped: false }),
      lantern2: new THREE.MeshBasicMaterial({ map: lanternTex('串焼'), color: new THREE.Color('#ffffff').multiplyScalar(1.7), toneMapped: false }),
      vend: new THREE.MeshBasicMaterial({ map: vend, color: new THREE.Color('#ffffff').multiplyScalar(1.5), toneMapped: false }),
      body: new THREE.MeshStandardMaterial({ color: '#d8dde4', roughness: 0.4, metalness: 0.3 }),
      ground: new THREE.MeshStandardMaterial({ map: ground, roughness: 0.22, metalness: 0.35 }),
      wall: new THREE.MeshStandardMaterial({ map: wall, roughness: 0.9 }),
      wire: new THREE.MeshBasicMaterial({ color: '#0a0a0a' }),
      bulb: glow('#ffd59a', 3),
    }
  }, [])
  const friends = useMemo(() => alleyFriends(), [])
  const passers = useMemo(() => [someone(71, 'man'), someone(72, 'woman'), someone(73, 'man')], [])
  useShot(42, (cam, t) => {
    const a = 0.06 + t * 0.105
    cam.position.set(Math.sin(a) * 3.2, 1.38, Math.cos(a) * 3.2 - 0.32)
    cam.lookAt(-0.06, 1.17, -0.3)
  })
  const lanterns = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: i % 2 ? 1.85 : -1.85, z: 1 - i * 1.6 })), [])
  return (
    <>
      <color attach="background" args={['#05060c']} />
      <fog attach="fog" args={['#0c0a14', 4, 16]} />
      <ambientLight intensity={0.12} color="#6a7aff" />
      <hemisphereLight args={['#97acf2', '#c2775b', 0.53]} />
      <directionalLight position={[2, 3, 4]} color="#ffe3d0" intensity={1.23} />
      {[-1, 1].flatMap((s) => [-1.98, -5.4, -8.82, -12.24].map((z, i) => (
        <group key={s + ':' + z} position={[s * 2.12, 1.2, z]} rotation-y={-s * Math.PI / 2}>
          <mesh material={m.shops[(i + s + 1) % 3]}>
            <planeGeometry args={[3.15, 2.4]} />
          </mesh>
          <mesh position={[0, 1.17, 0.14]} material={m.wall} rotation-x={0.2}>
            <boxGeometry args={[3.36, 0.12, 0.61]} />
          </mesh>
        </group>
      )))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -6]} material={m.ground} receiveShadow>
        <planeGeometry args={[4.4, 22]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 2.2, 3, -6]} rotation={[0, -s * Math.PI / 2, 0]} material={m.wall}>
          <planeGeometry args={[22, 6]} />
        </mesh>
      ))}
      {SIGNS.map((_, i) => (
        <group key={i} position={[(i % 2 ? 1 : -1) * 2.0, 2.6 + (i % 3) * 0.3, -0.5 - i * 2.4]}>
          <mesh rotation={[0, (i % 2 ? -1 : 1) * Math.PI / 2, 0]} material={m.signs[i]}>
            <planeGeometry args={[0.45, 1.8]} />
          </mesh>
          <pointLight color={SIGNS[i].fg} intensity={1.6} distance={4} />
        </group>
      ))}
      {lanterns.map((l, i) => (
        <group key={i} position={[l.x, 2.05, l.z]}>
          <mesh material={i % 2 ? m.lantern2 : m.lantern}>
            <cylinderGeometry args={[0.2, 0.2, 0.5, 20]} />
          </mesh>
          {[-0.26, 0.26].map((y) => (
            <mesh key={y} position-y={y} material={m.wire}>
              <cylinderGeometry args={[0.156, 0.156, 0.054, 14]} />
            </mesh>
          ))}
          {i < 4 && <pointLight color="#ff5a3a" intensity={1.8} distance={3.2} decay={1.5} castShadow={!LOW_POWER && i === 1} />}
        </group>
      ))}
      {/* Strings of bulbs across the alley. */}
      {[-1.5, -4.5, -7.5].map((z) => (
        <group key={z} position={[0, 3.4, z]}>
          {Array.from({ length: 9 }, (_, i) => {
            const x = -2 + i * 0.5
            return (
              <mesh key={i} position={[x, -0.22 * (1 - Math.pow(x / 2, 2)), 0]} material={m.bulb}>
                <sphereGeometry args={[0.035, 8, 6]} />
              </mesh>
            )
          })}
        </group>
      ))}
      {/* A vending machine, the brightest thing in any Tokyo alley. */}
      <group position={[-1.75, 0, 0.6]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.9, 0]} material={m.body}>
          <boxGeometry args={[0.95, 1.8, 0.7]} />
        </mesh>
        <mesh position={[0, 0.95, 0.36]} material={m.vend}>
          <planeGeometry args={[0.85, 1.6]} />
        </mesh>
        <pointLight position={[0, 1, 0.8]} color="#dfeaff" intensity={2.2} distance={3.5} />
      </group>
      <Who a={friends[0]} at={[-0.66, 0.048, 0]} yaw={0.9} expression="laughing" gesture="Laugh" every={1.4} />
      <Who a={friends[1]} at={[0.68, 0, -0.1]} yaw={-0.9} expression="happy" talking />
      <Who a={friends[2]} at={[0, -0.028, -1.05]} yaw={0.1} expression="laughing" gesture="Laugh" every={1.9} />
      {passers.map((p, i) => (
        <Who key={i} a={p} at={[(i - 1) * 0.9, 0, -6 - i * 2.2]} yaw={i % 2 ? Math.PI : 0.2} expression="neutral" />
      ))}
    </>
  )
}

// ─── 追い出される: the bouncer throws you out of Kamasutra ────────────────
// Through your own eyes on the 4th floor: a huge bouncer shoves you back
// into the lift, you land on your backside, he waves bye-bye and the
// doors slide shut on him.

function ThrownShot() {
  const m = useMemo(() => {
    const steel = paint(256, 256, (c, w, h) => {
      c.fillStyle = '#8d9097'
      c.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y++) {
        c.fillStyle = `rgba(${y % 3 ? 255 : 0},${y % 3 ? 255 : 0},${y % 3 ? 255 : 0},${0.03 + (Math.sin(y * 12.9) * 0.5 + 0.5) * 0.05})`
        c.fillRect(0, y, w, 1)
      }
    }, true)
    const sign = paint(1024, 192, (c, w, h) => {
      c.fillStyle = '#0a0410'
      c.fillRect(0, 0, w, h)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = `italic 900 120px ${GOTHIC}`
      c.shadowColor = '#ff2fb4'
      c.shadowBlur = 30
      c.fillStyle = '#ffb3e6'
      c.fillText('KAMASUTRA', w / 2, h / 2 + 6)
      c.shadowBlur = 0
      c.strokeStyle = '#ff2fb4'
      c.lineWidth = 5
      c.strokeRect(14, 14, w - 28, h - 28)
    })
    const floorNo = paint(128, 64, (c) => {
      c.fillStyle = '#050505'
      c.fillRect(0, 0, 128, 64)
      c.fillStyle = '#ff5a2a'
      c.font = `700 44px ${GOTHIC}`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('4F', 64, 34)
    })
    const carpet = paint(256, 256, (c, w, h) => {
      c.fillStyle = '#2a0a18'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = 'rgba(200,150,60,0.35)'
      c.lineWidth = 3
      for (let i = 0; i < 6; i++) {
        c.beginPath()
        c.arc((i % 3) * 100 + 30, Math.floor(i / 3) * 128 + 64, 40, 0, Math.PI * 2)
        c.stroke()
      }
    }, true)
    carpet.repeat.set(3, 3)
    return {
      steel: new THREE.MeshStandardMaterial({ map: steel, roughness: 0.35, metalness: 0.85 }),
      door: new THREE.MeshStandardMaterial({ map: steel, color: '#c9ccd2', roughness: 0.25, metalness: 0.9 }),
      floor: new THREE.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.6 }),
      rail: new THREE.MeshStandardMaterial({ color: '#e2e2e6', roughness: 0.15, metalness: 1 }),
      panel: glow('#fff4e0', 1.3),
      button: glow('#ffb24a', 2.5),
      sign: new THREE.MeshBasicMaterial({ map: sign, color: new THREE.Color('#ffffff').multiplyScalar(1.8), toneMapped: false }),
      floorNo: new THREE.MeshBasicMaterial({ map: floorNo, color: new THREE.Color('#ffffff').multiplyScalar(1.6), toneMapped: false }),
      hall: new THREE.MeshStandardMaterial({ color: '#1a0c14', roughness: 0.8 }),
      carpet: new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.9 }),
      clubDoor: new THREE.MeshStandardMaterial({ color: '#3a0a12', roughness: 0.5, metalness: 0.2 }),
      velvet: glow('#ff2a4a', 1.6),
      rope: new THREE.MeshStandardMaterial({ color: '#8a0f1e', roughness: 0.7 }),
      brass: new THREE.MeshStandardMaterial({ color: '#c9a04a', roughness: 0.25, metalness: 1 }),
    }
  }, [])
  const bouncer = useMemo(() => someone(611, 'man', { body: 'muscular-hero', build: 'sturdy', height: 'tall', hair: 'buzz', hairColor: '#141010', outfit: 'tee', top: '#141418', bottom: '#101012', accent: '#141418', glasses: 'square' }), [])
  const bigG = useRef<THREE.Group>(null)
  const doors = useRef<THREE.Mesh[]>([])
  const state = useRef({ t: 0, down: false, wave: false })
  const [wave, setWave] = useState(0)
  // Through your own eyes: face to face with him, then shoved backwards
  // across the car, down onto the floor, looking up as the doors close.
  useShot(52, (cam, t) => {
    const fly = ease(clamp01((t - 0.45) / 0.5))
    const drop = ease(clamp01((t - 0.95) / 0.3))
    const hit = t > 0.95 && t < 1.35 ? Math.sin(((t - 0.95) / 0.4) * Math.PI * 4) * 0.025 * (1.35 - t) * 2.5 : 0
    const sway = t < 0.45 ? Math.sin(t * 9) * 0.01 : 0
    cam.position.set(0.05 + sway + fly * 0.1, 1.42 - drop * 0.8 + hit + fly * 0.05, 0.1 + fly * 1.25)
    cam.lookAt(0.05, 2.0 - fly * 0.45 - drop * 0.1, -1.4)
    cam.rotateZ(0.18 * fly * (1 - drop * 0.6) + hit * 2)
  })
  useFrame((_, dt) => {
    const s = state.current
    s.t = devT(s.t + Math.min(dt, 0.1))
    const t = s.t
    const b = bigG.current
    s.down = t > 1.05
    if (b) {
      // The shove: he steps in with it, then stands back in the doorway.
      const push = t < 0.45 ? 0 : t < 0.75 ? ease((t - 0.45) / 0.3) : 1 - ease(clamp01((t - 0.9) / 0.5)) * 0.6
      b.position.z = -1.3 + push * 0.45
      const lean = ease(clamp01((t - 0.45) / 0.14)) - ease(clamp01((t - 0.82) / 0.18))
      b.rotation.x = 0.12 * lean
      if (t > 1.25 && !s.wave) {
        s.wave = true
        setWave(1)
      }
    }
    // The doors slide shut on him.
    const shut = ease(clamp01((t - 1.55) / 0.6))
    doors.current.forEach((d, i) => d && (d.position.x = (i ? 1 : -1) * (0.75 - shut * 0.5)))
  })
  return (
    <>
      <color attach="background" args={['#050206']} />
      <hemisphereLight args={['#ffdeee', '#b493b7', 0.53]} />
      <directionalLight position={[-2, 2, 3]} color="#ffbbce" intensity={1.17} />
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.495, 1.05, 0.036]} material={m.button}>
          <boxGeometry args={[0.009, 2.08, 0.01]} />
        </mesh>
      ))}
      <mesh position={[0, 2.25, 0.033]} material={m.floorNo}>
        <planeGeometry args={[0.25, 0.125]} />
      </mesh>
      {/* The car's ceiling light, cold and bright; the hall, pink and red. */}
      <mesh position={[0, 2.38, 0.85]} rotation={[Math.PI / 2, 0, 0]} material={m.panel}>
        <planeGeometry args={[1.1, 1.1]} />
      </mesh>
      <pointLight position={[0, 2.2, 0.85]} color="#fff2e0" intensity={3.2} distance={4} decay={1.4} castShadow={!LOW_POWER} />
      <pointLight position={[0, 2.4, -0.7]} color="#ff3aa8" intensity={3.5} distance={5} decay={1.4} />
      <pointLight position={[0.2, 1.2, -2.7]} color="#ff2a3a" intensity={2.5} distance={4} />
      <pointLight position={[1.2, 2.2, -2.6]} color="#ffd2b0" intensity={1.2} distance={5} />
      {/* The car: floor, steel walls, a rail, the button panel. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.85]} material={m.floor} receiveShadow>
        <planeGeometry args={[1.6, 1.7]} />
      </mesh>
      <mesh position={[0, 2.4, 0.85]} rotation={[Math.PI / 2, 0, 0]} material={m.steel}>
        <planeGeometry args={[1.6, 1.7]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.8, 1.2, 0.85]} rotation={[0, -k * Math.PI / 2, 0]} material={m.steel}>
          <planeGeometry args={[1.7, 2.4]} />
        </mesh>
      ))}
      <mesh position={[0, 1.2, 1.7]} rotation={[0, Math.PI, 0]} material={m.steel}>
        <planeGeometry args={[1.6, 2.4]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.65, 1.2, 0]} material={m.steel}>
          <boxGeometry args={[0.3, 2.4, 0.06]} />
        </mesh>
      ))}
      <mesh position={[0, 2.25, 0]} material={m.steel}>
        <boxGeometry args={[1.6, 0.3, 0.06]} />
      </mesh>
      <mesh position={[-0.78, 0.9, 0.85]} rotation={[Math.PI / 2, 0, 0]} material={m.rail}>
        <cylinderGeometry args={[0.018, 0.018, 1.5, 10]} />
      </mesh>
      <group position={[0.62, 1.1, 0.04]}>
        <mesh material={m.door}>
          <boxGeometry args={[0.14, 0.42, 0.02]} />
        </mesh>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[(i % 2 ? 0.03 : -0.03), 0.14 - Math.floor(i / 2) * 0.07, 0.012]} rotation={[Math.PI / 2, 0, 0]} material={i === 0 ? m.button : m.rail}>
            <cylinderGeometry args={[0.014, 0.014, 0.006, 12]} />
          </mesh>
        ))}
      </group>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(d) => void (d && (doors.current[i] = d))} position={[(i ? 1 : -1) * 0.75, 1.05, -0.02]} material={m.door}>
          <boxGeometry args={[0.5, 2.1, 0.03]} />
        </mesh>
      ))}
      {/* The 4th-floor hall: carpet, the wall round the lift with the club's
          sign over it, the club's door to the side behind a velvet rope. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2.5]} material={m.carpet}>
        <planeGeometry args={[5, 5]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 1.65, 1.5, -0.08]} material={m.hall}>
          <boxGeometry args={[1.7, 3, 0.06]} />
        </mesh>
      ))}
      <mesh position={[0, 2.7, -0.08]} material={m.hall}>
        <boxGeometry args={[1.6, 0.6, 0.06]} />
      </mesh>
      <mesh position={[0, 2.7, -0.12]} rotation={[0, Math.PI, 0]} material={m.sign}>
        <planeGeometry args={[1.5, 0.28]} />
      </mesh>
      <mesh position={[0.62, 2.32, -0.12]} rotation={[0, Math.PI, 0]} material={m.floorNo}>
        <planeGeometry args={[0.2, 0.1]} />
      </mesh>
      <mesh position={[0, 1.5, -3.3]} material={m.hall}>
        <planeGeometry args={[5, 3]} />
      </mesh>
      <mesh position={[0.2, 1.1, -3.29]} material={m.velvet}>
        <planeGeometry args={[1.22, 2.32]} />
      </mesh>
      <mesh position={[0.2, 1.1, -3.28]} material={m.clubDoor}>
        <planeGeometry args={[1.1, 2.2]} />
      </mesh>
      <mesh position={[0.2, 2.55, -3.27]} material={m.sign}>
        <planeGeometry args={[1.7, 0.32]} />
      </mesh>
      {[-1.6, 1.6].map((x) => (
        <mesh key={x} position={[x, 1.5, -1.7]} rotation={[0, -Math.sign(x) * Math.PI / 2, 0]} material={m.hall}>
          <planeGeometry args={[3.2, 3]} />
        </mesh>
      ))}
      {[-0.55, 0.95].map((x) => (
        <group key={x} position={[x, 0, -2.75]}>
          <mesh position={[0, 0.45, 0]} material={m.brass}>
            <cylinderGeometry args={[0.03, 0.03, 0.9, 10]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} material={m.brass}>
            <cylinderGeometry args={[0.14, 0.16, 0.04, 16]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0.2, 0.8, -2.75]} rotation={[0, 0, Math.PI / 2]} material={m.rope}>
        <cylinderGeometry args={[0.025, 0.025, 1.45, 8]} />
      </mesh>
      <group ref={bigG} position={[0, 0.026, -1.3]} scale={1.18}>
        <Person3D avatar={bouncer} castShadow={!LOW_POWER} expression={wave ? 'happy' : 'angry'} gesture={wave ? 'Wave' : null} gestureKey={wave} />
      </group>
    </>
  )
}

// ─── 6. 食べる: a late supper with friends ───────────────────────────────────────────

function RamenShot() {
  const friends = useMemo(() => {
    const cast = alleyFriends()
    cast[1].hat = 'none'
    cast[1].hair = 'short'
    return cast
  }, [])
  useShot(40, (cam, _t, u) => glide(cam, u, V(0.25, 2.05, 3.24), V(-0.21, 1.91, 2.91), V(0, 1.08, -0.12), V(0, 1.1, -0.1)), 1.36)
  return <RamenTable friends={friends} />
}

// ─── 7. 眺める: the city from high up at blue hour ───────────────────────

function ViewShot() {
  const sky = useMemo(() => {
    const tex = paint(4, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512)
      g.addColorStop(0, '#0a1430')
      g.addColorStop(0.42, '#22336a')
      g.addColorStop(0.47, '#6a4a7a')
      g.addColorStop(0.5, '#e07a52')
      g.addColorStop(0.52, '#ffb070')
      g.addColorStop(0.56, '#2a1a28')
      g.addColorStop(1, '#05040a')
      c.fillStyle = g
      c.fillRect(0, 0, 4, 512)
    })
    return new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false })
  }, [])
  const blocks = useMemo(() => {
    const r = seeded(19)
    const out: Block[] = []
    for (let i = 0; i < (LOW_POWER ? 140 : 300); i++) {
      const a = (r() - 0.5) * 2.2
      const d = 180 + Math.pow(r(), 0.7) * 2600
      out.push({ x: Math.sin(a) * d, z: -Math.cos(a) * d, w: 20 + r() * 50, d: 20 + r() * 50, h: 20 + Math.pow(r(), 2.2) * (d < 900 ? 200 : 160) })
    }
    return out
  }, [])
  const m = useMemo(
    () => ({
      mullion: new THREE.MeshStandardMaterial({ color: '#0b0b0e', roughness: 0.6, metalness: 0.4 }),
      floor: new THREE.MeshStandardMaterial({ color: '#241e31', roughness: 0.53, metalness: 0.15 }),
      rail: new THREE.MeshStandardMaterial({ color: '#2a2422', roughness: 0.4, metalness: 0.7 }),
      wine: new THREE.MeshPhysicalMaterial({ color: '#7a0f1e', roughness: 0.1, transmission: 0.3, emissive: '#2a0008', emissiveIntensity: 0.5 }),
    }),
    [],
  )
  const you = useMemo(() => someone(91, 'woman', {
    body: 'slim-model', height: 'short', hair: 'long', outfit: 'dress', top: '#372944',
    armSize: 0.92, handSize: 0.9, headSize: 0.94,
  }), [])
  const mate = useMemo(() => someone(92, 'man', {
    body: 'lean', height: 'average', hair: 'buzz', outfit: 'hoodie', top: '#456a7e', bottom: '#303548',
    hairColor: '#32282a', handSize: 0.85, headSize: 0.94,
  }), [])
  useShot(48, (cam, _t, u) => glide(cam, u, V(-0.07, 1.44, 3.14), V(0.03, 1.59, 2.41), V(0, -0.5, -40), V(0, -1.2, -40)))
  return (
    <>
      <color attach="background" args={['#05040a']} />
      <fog attach="fog" args={['#3a2a48', 600, 4200]} />
      <ambientLight intensity={0.25} color="#8a7aff" />
      <hemisphereLight args={['#ffb37b', '#4b3155', 0.51]} />
      <directionalLight position={[1.2, 3, -4]} color="#ffaf79" intensity={2.05} />
      <directionalLight color="#ffdec6" intensity={0.75} position={[-2, 1, 2]} />
      <mesh material={sky} rotation={[0, 0, 0]} position={[0, 0, 0]}>
        <sphereGeometry args={[9000, 64, 40]} />
      </mesh>
      {/* The city, 230 m down: streets of light, towers, the two towers. */}
      <group position={[0, -230, 0]}>
        <group position={[0, 0, -3000]} rotation={[0, Math.PI / 2, 0]}>
          <CityLights seed={23} count={LOW_POWER ? 8000 : 16000} x0={-3000} x1={3000} tile={2400} dot={5} />
        </group>
        <CityBlocks blocks={blocks} base={0} seed={4} />
        <TokyoTowerLit position={[-52, 0, -972]} />
        <Skytree position={[1900, 0, -7800]} />
      </group>
      {/* The lounge: dark floor, window frames, a rail. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]} material={m.floor}>
        <planeGeometry args={[8, 6]} />
      </mesh>
      {[-3, -1.48, 1.48, 3].map((x) => (
        <mesh key={x} position={[x, 1.6, -1]} material={m.mullion}>
          <boxGeometry args={[0.07, 3.2, 0.1]} />
        </mesh>
      ))}
      <mesh position={[0, 3.15, -1]} material={m.mullion}>
        <boxGeometry args={[8, 0.12, 0.2]} />
      </mesh>
      <mesh position={[0, 0.9, -0.85]} material={m.rail}>
        <boxGeometry args={[8, 0.04, 0.06]} />
      </mesh>
      <mesh position={[-0.25, 0.96, -0.85]} material={m.wine}>
        <cylinderGeometry args={[0.035, 0.02, 0.08, 14]} />
      </mesh>
      <group position={[-0.69, 0, -0.45]} rotation-y={Math.PI + 0.25}>
        <FootShadow height={0.012} />
        <Person3D avatar={you} expression="happy" />
      </group>
      <group position={[0.34, 0, -0.4]} rotation-y={Math.PI - 0.3}>
        <FootShadow height={0.012} />
        <Person3D avatar={mate} taperBuzz expression="happy" />
      </group>
    </>
  )
}

const SHOTS = [BarShot, ClubShot, ClassShot, FriendsShot, ThrownShot, RamenShot, ViewShot]

// ─── Music: a short lo-fi beat, one chord a shot ────────────────────────

const CHORDS = [
  [53, 57, 60, 64], // Fmaj7
  [52, 55, 59, 62], // Em7
  [50, 53, 57, 60], // Dm7
  [55, 59, 62, 65], // G7
  [52, 56, 59, 62], // E7: trouble
  [53, 57, 60, 64], // Fmaj7
  [48, 55, 59, 62, 64], // Cmaj9
]
const ROOTS = [41, 40, 38, 43, 40, 41, 36]
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

function useMusic(on: boolean) {
  useEffect(() => {
    if (!on) return
    let ctx = tappedAudio()
    let own = false
    if (!ctx) {
      try {
        ctx = new AudioContext()
        own = true
      } catch {
        return
      }
    }
    void ctx.resume().catch(() => {})
    const c = ctx
    const beat = SHOT_S / 4
    const t0 = c.currentTime + 0.08
    const end = t0 + MONTAGE.length * SHOT_S
    const master = c.createGain()
    master.gain.setValueAtTime(0, c.currentTime)
    master.gain.linearRampToValueAtTime(0.5, t0 + 0.25)
    master.gain.setValueAtTime(0.5, end - 0.3)
    master.gain.linearRampToValueAtTime(0, end + 1.2)
    const comp = c.createDynamicsCompressor()
    master.connect(comp).connect(c.destination)
    const noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const nd = noise.getChannelData(0)
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1
    const env = (g: GainNode, at: number, peak: number, decay: number) => {
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(peak, at + 0.005)
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    }
    const kick = (at: number) => {
      const o = c.createOscillator()
      const g = c.createGain()
      o.frequency.setValueAtTime(140, at)
      o.frequency.exponentialRampToValueAtTime(42, at + 0.14)
      env(g, at, 0.9, 0.4)
      o.connect(g).connect(master)
      o.start(at)
      o.stop(at + 0.45)
    }
    const hit = (at: number, freq: number, type: BiquadFilterType, peak: number, decay: number) => {
      const s = c.createBufferSource()
      s.buffer = noise
      const f = c.createBiquadFilter()
      f.type = type
      f.frequency.value = freq
      const g = c.createGain()
      env(g, at, peak, decay)
      s.connect(f).connect(g).connect(master)
      s.start(at, Math.random() * 0.5)
      s.stop(at + decay + 0.05)
    }
    const tone = (at: number, n: number, dur: number, type: OscillatorType, peak: number, cut = 2400) => {
      const o = c.createOscillator()
      o.type = type
      o.frequency.value = hz(n)
      const f = c.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = cut
      const g = c.createGain()
      g.gain.setValueAtTime(0.0001, at)
      g.gain.linearRampToValueAtTime(peak, at + Math.min(0.25, dur * 0.3))
      g.gain.setValueAtTime(peak, at + dur * 0.7)
      g.gain.linearRampToValueAtTime(0.0001, at + dur)
      o.connect(f).connect(g).connect(master)
      o.start(at)
      o.stop(at + dur + 0.05)
    }
    MONTAGE.forEach((id, k) => {
      const at = t0 + k * SHOT_S
      const club = id === 'club'
      const soft = id === 'class' || id === 'view'
      const last = k === MONTAGE.length - 1
      // A warm pad: the chord on detuned saws, softly filtered.
      for (const n of CHORDS[k]) for (const d of [-6, 6]) {
        const o = c.createOscillator()
        o.type = 'sawtooth'
        o.frequency.value = hz(n)
        o.detune.value = d
        const f = c.createBiquadFilter()
        f.type = 'lowpass'
        f.frequency.value = club ? 1400 : 900
        const g = c.createGain()
        const len = last ? SHOT_S + 1.6 : SHOT_S + 0.15
        g.gain.setValueAtTime(0.0001, at)
        g.gain.linearRampToValueAtTime(0.022, at + 0.2)
        g.gain.setValueAtTime(0.022, at + len - 0.3)
        g.gain.linearRampToValueAtTime(0.0001, at + len)
        o.connect(f).connect(g).connect(master)
        o.start(at)
        o.stop(at + len + 0.05)
      }
      for (let b = 0; b < 4; b++) {
        const tb = at + b * beat
        if (last && b > 1) break
        if (club || b % 2 === 0) kick(tb)
        if (b % 2 === 1 && !soft) hit(tb, 1800, 'bandpass', club ? 0.5 : 0.35, 0.18)
        hit(tb + beat / 2, 8000, 'highpass', club ? 0.22 : 0.12, 0.05)
        if (club) hit(tb, 8000, 'highpass', 0.1, 0.04)
        // Bass on the one and the and-of-two.
        if (b === 0 || b === 2) tone(tb + (b === 2 ? beat / 2 : 0), ROOTS[k], beat * 1.2, 'triangle', 0.32, 600)
        // A plucked arpeggio up the chord.
        const ch = CHORDS[k]
        tone(tb, ch[b % ch.length] + 12, beat * 0.45, 'triangle', 0.07, 3200)
        tone(tb + beat / 2, ch[(b + 2) % ch.length] + 12, beat * 0.4, 'triangle', 0.05, 3200)
      }
    })
    return () => {
      const now = c.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(0, now + 0.25)
      window.setTimeout(() => {
        master.disconnect()
        if (own) void c.close()
      }, 400)
    }
  }, [on])
}

// ─── The montage itself ─────────────────────────────────────────────────

/** DEV: ?shot=N holds one shot on screen (for screenshots). */
const HOLD = import.meta.env.DEV ? new URLSearchParams(location.search).get('shot') : null

export function Montage({ onEnd, muted }: { onEnd: () => void; muted: boolean }) {
  const [at, setAt] = useState(HOLD ? Number(HOLD) : 0)
  const [rendered, setRendered] = useState(-1)
  const started = rendered >= 0
  const [black, setBlack] = useState(false)
  const [out, setOut] = useState(false)
  const onEndRef = useRef(onEnd)
  useEffect(() => {
    onEndRef.current = onEnd
  }, [onEnd])
  useMusic(started && !muted)
  // Each shot gets its full time on screen from its first drawn frame (a
  // slow phone compiling a shot's shaders used to lose the shot to black,
  // since the cuts ran on a fixed clock). A shot that hasn't drawn within
  // SHOT_WAIT_MS is skipped, so the montage can never hang on black.
  useEffect(() => {
    if (HOLD) return
    const last = at === MONTAGE.length - 1
    const next = () => {
      if (last) {
        setOut(true)
        window.setTimeout(() => onEndRef.current(), MONTAGE_MS - MONTAGE.length * SHOT_S * 1000)
      } else {
        setAt(at + 1)
        setBlack(false)
      }
    }
    if (rendered !== at) {
      const t = window.setTimeout(next, at === 0 ? SHOT_WAIT_MS * 2 : SHOT_WAIT_MS)
      return () => window.clearTimeout(t)
    }
    const ms = SHOT_S * 1000
    const ts = [window.setTimeout(() => setBlack(true), ms - DIP_MS), window.setTimeout(next, ms)]
    return () => ts.forEach((t) => window.clearTimeout(t))
  }, [at, rendered])
  const Shot = SHOTS[at]
  return (
    <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-700" style={{ opacity: out ? 0 : 1 }}>
      <Canvas shadows={LOW_POWER ? false : 'percentage'} dpr={[1, 1.75]} camera={{ fov: 45, near: 0.02, far: 20000 }} gl={{ antialias: true }}>
        <Suspense key={MONTAGE[at]} fallback={null}>
          <Shot />
          <FirstFrame onReady={() => setRendered(at)} />
        </Suspense>
        {!/[?&]fx=0/.test(location.search) && (
          <EffectComposer multisampling={LOW_POWER ? 0 : 4}>
            <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.29} intensity={LOW_POWER ? 0.48 : 0.72} radius={0.54} />
            <Vignette offset={0.25} darkness={0.7} />
            <Noise opacity={0.04} premultiply />
          </EffectComposer>
        )}
      </Canvas>
      <div className={cn('absolute inset-0 bg-black transition-opacity ease-in-out')} style={{ opacity: black || rendered !== at ? 1 : 0, transitionDuration: `${DIP_MS}ms` }} />
    </div>
  )
}
