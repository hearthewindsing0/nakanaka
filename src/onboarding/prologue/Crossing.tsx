import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { AlmondCorner } from '../../game/Almond'
import { presetFor } from '../../game/avatar'
import { Person3D } from '../../game/people3d/Person3D'
import { GOTHIC, paint } from '../../game/walkins/Kit3D'
import { Blocks, blocksAlong, seeded } from './city'
import { Car } from './expressway'

/** Looking through the cab's left window at Roppongi Crossing. The
 *  montage covers the jump from the expressway to this street set. */
export function Crossing() {
  const traffic = useRef<THREE.Group>(null)
  const walkers = useRef<THREE.Group>(null)
  const time = useRef(0)
  const blocks = useMemo(() => [
    ...blocksAlong(39, -43, -290, 8, 80, 13, 66),
    // The last generated row can extend a full building past the limit.
    ...blocksAlong(43, 96, 4, 9, 70, 14, 49).filter((b) => b.z - b.d / 2 > 3),
    // Back the long sightlines down the avenue and cross street.
    { x: 1, z: -173, d: 19, w: 28, h: 29 },
    { x: -63, z: -9, d: 31, w: 15, h: 22 },
    { x: 69, z: -6, d: 28, w: 14, h: 27 },
    { x: -21, z: 14, d: 19, w: 21, h: 26 },
    { x: 21, z: -32, d: 24, w: 23, h: 31 },
    { x: -40, z: -31, d: 23, w: 20, h: 32 },
    { x: -20, z: -36, d: 11, w: 20, h: 28 },
  ], [])
  const tex = useMemo(() => {
    const road = paint(1536, 1536, (c, w, h) => {
      const rand = seeded(70)
      c.fillStyle = '#23263a'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 44000; i++) {
        c.fillStyle = i % 2 === 0 ? '#b3bcff15' : '#0a092226'
        c.fillRect(rand() * w, rand() * h, 1 + rand() * 4, 1.2)
      }
      c.translate(w / 2, h / 2)
      c.scale(16, 16)
      for (const [x, z, color] of [[-16, -17, '#ff589a64'], [-6, -14, '#ffb67336'], [6, -10, '#789cff24']] as const) {
        const pool = c.createRadialGradient(x, z, 0, x, z, 11)
        pool.addColorStop(0, color)
        pool.addColorStop(1, 'transparent')
        c.fillStyle = pool
        c.fillRect(x - 11, z - 11, 22, 22)
      }
      c.fillStyle = '#d9d8d8'
      for (let i = 0; i < 4; i++) {
        for (let x = -5.6; x < 6; x += 0.94) c.fillRect(x, -8.8, 0.5, 3.6)
        c.fillRect(-4.3, -9.9, 4.2, 0.31)
        for (let z = -42; z < -10; z += 5) c.fillRect(-0.075, z, 0.15, 2.6)
        c.rotate(Math.PI / 2)
      }
    })
    const name = paint(512, 160, (c, w, h) => {
      c.fillStyle = '#ecf6ff'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#1353ad'
      c.fillRect(5, 5, w - 10, h - 10)
      c.fillStyle = '#ffffff'
      c.textAlign = 'center'
      c.font = 'bold 76px ' + GOTHIC
      c.fillText('六本木', w / 2, 86)
      c.font = 'bold 41px sans-serif'
      c.fillText('Roppongi', w / 2, 135)
    })
    const directory = paint(256, 1024, (c, w) => {
      c.fillStyle = '#1d2131'
      c.fillRect(0, 0, w, 1024)
      c.textAlign = 'center'
      const shops = ['カラオケ', '焼肉', 'BAR', '居酒屋', '寿司', '喫茶', 'ラーメン', '薬']
      shops.forEach((label, i) => {
        c.fillStyle = ['#b32648', '#eee0bf', '#1c3654', '#e06534'][i % 4]
        c.fillRect(6, 128 * i + 6, w - 12, 116)
        c.fillStyle = i % 4 === 1 ? '#491f30' : '#fff7da'
        c.font = 'bold 68px ' + GOTHIC
        c.fillText(label, w / 2, i * 128 + 88, 214)
      })
    })
    return { road, name, directory }
  }, [])
  useEffect(() => () => {
    for (const map of Object.values(tex)) map.dispose()
  }, [tex])
  // The pair approaches the light and waits there if dialogue lingers.
  const pace = () => ({ speed: time.current < 16 ? 1.07 : 0 })
  useFrame((_, dt) => {
    time.current += Math.min(dt, 0.1)
    if (traffic.current) traffic.current.position.x = 27 - Math.min(time.current * 7.6, 79)
    if (walkers.current) walkers.current.position.x = -26 + Math.min(time.current, 16) * 1.07
  })
  return (
    <group>
      <Blocks blocks={blocks} seed={8} />
      {[[-31.2, -19.3], [10.7, -19.8], [-9.2, -43.6]].map(([x, z]) => (
        <mesh key={x} position={[x, 6.2, z]} rotation-y={x < 0 ? 0.43 : -0.42}>
          <boxGeometry args={[2.3, 9.2, 0.22]} />
          <meshBasicMaterial map={tex.directory} toneMapped={false} />
        </mesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-z={-12}>
        <planeGeometry args={[96, 96]} />
        <meshBasicMaterial map={tex.road} />
      </mesh>
      <group position={[-14, 0.15, -20]}>
        <AlmondCorner />
      </group>
      <mesh position={[-23, 0.065, -31]}>
        <boxGeometry args={[35, 0.15, 28]} />
        <meshStandardMaterial color="#b49b98" />
      </mesh>
      <mesh position={[-16, 0.149, -18.35]}>
        <boxGeometry args={[20.5, 0.016, 0.32]} />
        <meshStandardMaterial color="#f7af49" />
      </mesh>
      <group position={[-6.4, 0.13, -17.75]}>
        <mesh position-y={2.98}>
          <cylinderGeometry args={[0.081, 0.115, 6, 12]} />
          <meshStandardMaterial color="#58617a" />
        </mesh>
        <mesh position={[1.7, 5.6, 0]}>
          <boxGeometry args={[3.4, 0.105, 0.11]} />
          <meshStandardMaterial color="#687086" />
        </mesh>
        <mesh position={[2.57, 5.36, 0.12]}>
          <boxGeometry args={[1.54, 0.51, 0.26]} />
          <meshStandardMaterial color="#17121c" />
        </mesh>
        {[-1, 0, 1].map((n) => (
          <mesh key={n} position={[2.57 + n * 0.49, 5.36, 0.27]}>
            <circleGeometry args={[0.178, 24]} />
            <meshBasicMaterial color={n === 1 ? [3.8, 0.038, 0.011] : '#30303a'} toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[-1.45, 4.61, 0.18]} rotation-y={0.22}>
          <planeGeometry args={[3.22, 1.006]} />
          <meshBasicMaterial map={tex.name} toneMapped={false} />
        </mesh>
      </group>
      <group ref={traffic} rotation-y={Math.PI / 2} position-z={-10}>
        {[0, 9].map((z) => (
          <mesh key={z} position={[0, 0.015, z]} rotation-x={-Math.PI / 2} scale={[1.22, 2.73, 1]}>
            <circleGeometry args={[1, 24]} />
            <meshBasicMaterial color="#080715" transparent opacity={0.66} depthWrite={false} />
          </mesh>
        ))}
        <Car kind="sedan" color="#394065" />
        <group position-z={9}><Car kind="taxi" color="#111222" /></group>
      </group>
      <Suspense fallback={null}>
        <group ref={walkers} position={[-26, 0.166, -17.92]} rotation-y={Math.PI / 2}>
          <Person3D avatar={presetFor('man')} drive={pace} castShadow={false} />
          <group position={[1.03, 0.027, 1.16]}>
            <Person3D avatar={presetFor('woman')} drive={pace} castShadow={false} />
          </group>
        </group>
      </Suspense>
      <pointLight position={[-13, 4.4, -17.6]} color="#ff7896" intensity={9} distance={12} />
      <pointLight position={[-6.3, 5.5, -14]} color="#ffdc98" intensity={25} distance={18} />
    </group>
  )
}
