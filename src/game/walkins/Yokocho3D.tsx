// Ebisu Yokocho, outside and in. Outside: the entrance with the big
// 恵比寿横丁 sign lit up in red and yellow, red lanterns, posters, and a
// glimpse of the crowded alley. Inside: the alley under lanterns and bare
// bulbs, each shop's counter and signboard, crates everywhere (see
// yokocho.ts).
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { YOKOCHO, YOKO_H, yokochoFront, yokochoPlan } from './yokocho'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, MINCHO, Plaques, RoomWalls, lanternTex, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

function gateTex() {
  return paint(1024, 192, (c) => {
    c.fillStyle = '#b5261e'
    c.fillRect(0, 0, 1024, 192)
    c.strokeStyle = '#f6c945'
    c.lineWidth = 10
    c.strokeRect(10, 10, 1004, 172)
    c.fillStyle = '#fff6d8'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `900 120px ${MINCHO}`
    c.fillText('恵比寿横丁', 512, 92)
    c.font = `700 22px ${GOTHIC}`
    c.fillStyle = '#f6c945'
    c.fillText('EBISU YOKOCHO', 512, 166)
  })
}

/** Old posters and enamel signs on the walls. */
function postersTex() {
  return paint(
    512,
    256,
    (c) => {
      c.fillStyle = '#3a2a20'
      c.fillRect(0, 0, 512, 256)
      const words = ['ビール', '酒', 'ホッピー', '大衆酒場', 'もつ焼', '昭和', 'サワー', '焼鳥', '映画']
      for (let i = 0; i < 14; i++) {
        const x = (i * 83) % 480
        const y = ((i * 57) % 180) + 6
        const n = noise(i + 4)
        c.fillStyle = ['#e9dcb5', '#c7362b', '#2f5d8a', '#f2c230', '#ffffff'][i % 5]
        c.fillRect(x, y, 60 + n * 30, 70)
        c.fillStyle = i % 5 === 1 || i % 5 === 2 ? '#fff' : '#1a1a1a'
        c.font = `800 ${18 + n * 6}px ${MINCHO}`
        c.fillText(words[i % words.length], x + 6, y + 40)
      }
    },
    true,
  )
}

function drawFront(_f: Front, k: FrontKit) {
  const glowMat = (t: THREE.Texture, extra: THREE.MeshLambertMaterialParameters = {}) => {
    const m = k.bin.add(new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, ...extra }))
    k.glow.push(m)
    return m
  }
  const gate = glowMat(k.bin.add(gateTex()))
  k.put(new THREE.BoxGeometry(5.2, 1.0, 0.12), k.bin.add(new THREE.MeshLambertMaterial({ color: '#7a1a14' })), 0, -0.2, 3.1)
  k.put(new THREE.PlaneGeometry(5.2, 0.98), gate, 0, -0.27, 3.1, Math.PI)
  // The open entrance: a dark, warm alley mouth.
  const mouth = glowMat(
    k.bin.add(
      paint(256, 256, (c) => {
        c.fillStyle = '#3b1f10'
        c.fillRect(0, 0, 256, 256)
        for (let i = 0; i < 30; i++) {
          c.fillStyle = i % 3 ? '#ffb347' : '#ff6a3d'
          c.beginPath()
          c.arc(20 + ((i * 47) % 220), 20 + ((i * 29) % 80), 6, 0, Math.PI * 2)
          c.fill()
        }
        c.fillStyle = 'rgba(30,15,8,0.8)'
        for (let x = 10; x < 256; x += 26) c.fillRect(x, 150 + ((x * 3) % 30), 16, 106)
      }),
    ),
  )
  k.put(new THREE.PlaneGeometry(2.2, 2.6), mouth, 0, -0.06, 1.3, Math.PI)
  // Posters either side.
  const post = k.bin.add(postersTex())
  const pm = k.bin.add(new THREE.MeshLambertMaterial({ map: post }))
  for (const s of [-1, 1]) k.put(new THREE.PlaneGeometry(2.4, 1.5), pm, s * 2.6, -0.07, 1.4, Math.PI)
  // Red lanterns in a row under the sign.
  const lt = k.bin.add(lanternTex('横丁'))
  const lm = glowMat(lt)
  for (const a of [-2.2, -1.1, 1.1, 2.2]) k.put(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 14, 1, true), lm, a, -0.55, 2.35)
}

export function YokochoFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, yokochoFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

function shopSignTex(ja: string, food: string, color: string) {
  return paint(512, 128, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#fff8e6'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `900 ${ja.length > 4 ? 56 : 70}px ${MINCHO}`
    c.fillText(ja, 256, 54)
    c.font = `700 24px ${GOTHIC}`
    c.fillText(food, 256, 108)
  })
}

export function YokochoRoom({ it }: { it: Interior }) {
  const plan = useMemo(() => yokochoPlan(it.place), [it.place])
  const { room, alley, stalls } = plan
  const D = room.b1
  const midB = (alley.b0 + alley.b1) / 2
  const tex = useTextures(
    () => ({
      floor: paint(
        128,
        128,
        (c) => {
          c.fillStyle = '#5a554e'
          c.fillRect(0, 0, 128, 128)
          for (let i = 0; i < 60; i++) {
            c.fillStyle = `rgba(${30 + noise(i) * 40},${28 + noise(i) * 30},25,0.5)`
            c.fillRect(noise(i * 3) * 128, noise(i * 7) * 128, 6, 3)
          }
        },
        true,
      ),
      posters: postersTex(),
      wood: paint(128, 128, (c) => planks(c, 128, 128, [96, 62, 36], 6, true), true),
      lantern: lanternTex('酒'),
      lantern2: lanternTex('焼鳥'),
      signs: YOKOCHO.shops.map((s) => shopSignTex(s.ja, s.food, s.color)),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      counter: new THREE.MeshLambertMaterial({ color: '#7a5434' }),
      top: new THREE.MeshLambertMaterial({ color: '#a77d52' }),
      kitchen: new THREE.MeshLambertMaterial({ color: '#9aa0a4' }),
      partition: new THREE.MeshLambertMaterial({ color: '#4a3324' }),
      crateY: new THREE.MeshLambertMaterial({ color: '#e6b422' }),
      crateB: new THREE.MeshLambertMaterial({ color: '#2a5caa' }),
      crateR: new THREE.MeshLambertMaterial({ color: '#b8322a' }),
      fish: new THREE.MeshLambertMaterial({ color: '#2f7fbf' }),
      plank: new THREE.MeshLambertMaterial({ color: '#c9a06a' }),
      bulb: new THREE.MeshBasicMaterial({ color: '#ffcc7a', toneMapped: false }),
      lantern: new THREE.MeshLambertMaterial({ map: tex.lantern, emissive: '#ffffff', emissiveMap: tex.lantern, emissiveIntensity: 0.7 }),
      lantern2: new THREE.MeshLambertMaterial({ map: tex.lantern2, emissive: '#ffffff', emissiveMap: tex.lantern2, emissiveIntensity: 0.7 }),
      beer: new THREE.MeshLambertMaterial({ color: '#e0a23a', emissive: '#6a3a0c', emissiveIntensity: 0.3 }),
      ceiling: new THREE.MeshLambertMaterial({ color: '#2b211b', side: THREE.DoubleSide }),
    }),
    [tex],
  )
  const signMats = useMemo(() => tex.signs.map((t) => new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.45 })), [tex])
  useEffect(() => () => signMats.forEach((m) => m.dispose()), [signMats])
  const crates = [mats.crateY, mats.crateB, mats.crateR]
  return (
    <group>
      <Floor r={room} tex={tex.floor} per={1.5} />
      <RoomWalls r={room} h={YOKO_H} door={plan.door} tex={tex.posters} per={3.2} />
      {/* A low dark ceiling over the alley. */}
      <mesh position={[(room.a0 + room.a1) / 2, YOKO_H, D / 2]} rotation-x={Math.PI / 2} material={mats.ceiling}>
        <planeGeometry args={[room.a1 - room.a0, D]} />
      </mesh>
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'counter':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.05} y={y} mat={mats.counter} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.03} hb={s.hb + 0.05} h={0.05} y={y + s.h - 0.05} mat={mats.top} />
                {/* Glasses and small plates. */}
                {Array.from({ length: Math.max(1, Math.floor(s.ha / 0.5)) }, (_, k) => (
                  <mesh key={k} position={[s.a - s.ha + 0.35 + k * 0.9, y + s.h + 0.07, s.b]} material={mats.beer}>
                    <cylinderGeometry args={[0.04, 0.035, 0.13, 8]} />
                  </mesh>
                ))}
                {/* The shop's signboard over the counter, facing the alley. */}
                <mesh position={[s.a, YOKO_H - 0.45, s.b - (s.face ?? 1) * 0.3]} rotation-y={(s.face ?? 1) > 0 ? Math.PI : 0} material={signMats[s.v ?? 0]}>
                  <planeGeometry args={[Math.min(2.4, s.ha * 2), 0.6]} />
                </mesh>
              </group>
            )
          case 'kitchen':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.kitchen} />
          case 'partition':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.partition} />
          case 'crate':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={crates[(s.v ?? 0) % 3]} />
          case 'table':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.04} y={y} mat={mats.fish} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.08} hb={s.hb + 0.08} h={0.04} y={y + s.h - 0.04} mat={mats.plank} />
                {[-0.12, 0.14].map((d) => (
                  <mesh key={d} position={[s.a + d, y + s.h + 0.07, s.b + d * 0.5]} material={mats.beer}>
                    <cylinderGeometry args={[0.045, 0.04, 0.14, 8]} />
                  </mesh>
                ))}
              </group>
            )
          default:
            return null
        }
      })}
      {/* Lanterns and bulbs strung down the alley. */}
      {Array.from({ length: Math.floor((room.a1 - room.a0) / 1.3) }, (_, k) => {
        const a = room.a0 + 0.7 + k * 1.3
        return (
          <group key={k}>
            <mesh position={[a, YOKO_H - 0.55, midB + (k % 2 ? 0.5 : -0.5)]} material={k % 3 ? mats.lantern : mats.lantern2}>
              <cylinderGeometry args={[0.18, 0.18, 0.45, 12, 1, true]} />
            </mesh>
            <mesh position={[a + 0.65, YOKO_H - 0.25, midB]} material={mats.bulb}>
              <sphereGeometry args={[0.05, 8, 6]} />
            </mesh>
          </group>
        )
      })}
      {/* Wires the lanterns hang from. */}
      {[-0.5, 0.5].map((d) => (
        <mesh key={d} position={[(room.a0 + room.a1) / 2, YOKO_H - 0.3, midB + d]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.006, 0.006, room.a1 - room.a0, 4]} />
          <meshLambertMaterial color="#111" />
        </mesh>
      ))}
      <Plaques plan={plan} data={YOKOCHO.signs} h={YOKO_H - 0.7} colors={['#2a1a10', '#fff2d0', '#f6c945']} />
      {stalls
        .filter((_, i) => i % 2 === 0)
        .map((s, i) => (
          <pointLight key={i} position={[(s.a0 + s.a1) / 2, YOKO_H - 0.3, midB]} intensity={2.4} distance={6} decay={1.4} color="#ffb060" />
        ))}
      <ambientLight intensity={0.3} />
    </group>
  )
}
