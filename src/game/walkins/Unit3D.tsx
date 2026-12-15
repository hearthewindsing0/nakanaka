// UNIT, outside and in. Outside: the black entrance with the white UNIT
// sign, tonight's posters, and the lit stairs going down. Inside: black
// walls, the light oak floor, the low wide stage with the black curtain,
// speakers either side, trusses of colored lights, the drink counter, the
// lockers and the door desk (see unit.ts).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Interior } from '../interior'
import type { GameMap, MapTile } from '../map'
import type { Focus } from '../World'
import { STAGE_H, UNIT, UNIT_H, unitFront, unitPlan, unitTime } from './unit'
import type { Front } from './kit'
import { Blk, Floor, GOTHIC, Plaques, RoomWalls, noise, paint, planks, useFront, useMats, useTextures, type FrontKit } from './Kit3D'

function signTex() {
  return paint(512, 160, (c) => {
    c.fillStyle = '#0d0d0f'
    c.fillRect(0, 0, 512, 160)
    c.fillStyle = '#ffffff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = `900 104px "Helvetica Neue", Arial, sans-serif`
    c.fillText('UNIT', 256, 72)
    c.font = `600 20px ${GOTHIC}`
    c.fillText('B1 UNICE ・ B2 UNIT ・ B3 SALOON', 256, 136)
  })
}

/** Gig posters on the wall by the stairs. */
function postersTex() {
  return paint(512, 256, (c) => {
    c.fillStyle = '#18181b'
    c.fillRect(0, 0, 512, 256)
    const cols = ['#e63946', '#f1faee', '#a8dadc', '#ffb703', '#8338ec', '#06d6a0']
    for (let i = 0; i < 5; i++) {
      const x = 12 + i * 100
      c.fillStyle = cols[i % cols.length]
      c.fillRect(x, 16, 88, 224)
      c.fillStyle = i % 2 ? '#111' : '#fff'
      c.font = `800 18px ${GOTHIC}`
      c.save()
      c.translate(x + 44, 128)
      c.rotate(-Math.PI / 2)
      c.textAlign = 'center'
      c.fillText(['LIVE', 'TOUR 2019', '当日券あり', 'CLUB NIGHT', 'SOLD OUT'][i], 0, 6)
      c.restore()
    }
  })
}

function drawFront(_f: Front, k: FrontKit) {
  const black = k.bin.add(new THREE.MeshLambertMaterial({ color: '#111113' }))
  k.put(new THREE.BoxGeometry(4.6, 3.2, 0.1), black, 0, -0.08, 1.6)
  const st = k.bin.add(signTex())
  const sm = k.bin.add(new THREE.MeshLambertMaterial({ map: st, emissive: '#ffffff', emissiveMap: st, emissiveIntensity: 0 }))
  k.glow.push(sm)
  k.put(new THREE.PlaneGeometry(2.6, 0.81), sm, 0, -0.15, 2.7, Math.PI)
  // The stairs going down: a lit opening with steps fading into it.
  const mouth = k.bin.add(
    paint(128, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256)
      g.addColorStop(0, '#3a3046')
      g.addColorStop(1, '#0a0a0c')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 256)
      for (let y = 60; y < 256; y += 22) {
        c.fillStyle = `rgba(200,190,230,${0.35 - y / 900})`
        c.fillRect(8, y, 112, 3)
      }
    }),
  )
  const mm = k.bin.add(new THREE.MeshLambertMaterial({ map: mouth, emissive: '#ffffff', emissiveMap: mouth, emissiveIntensity: 0 }))
  k.glow.push(mm)
  k.put(new THREE.PlaneGeometry(1.6, 2.2), mm, 0, -0.14, 1.1, Math.PI)
  const pt = k.bin.add(postersTex())
  const pm = k.bin.add(new THREE.MeshLambertMaterial({ map: pt, emissive: '#ffffff', emissiveMap: pt, emissiveIntensity: 0 }))
  k.glow.push(pm)
  k.put(new THREE.PlaneGeometry(1.6, 0.8), pm, -1.55, -0.14, 1.45, Math.PI)
  k.put(new THREE.PlaneGeometry(1.6, 0.8), pm, 1.55, -0.14, 1.45, Math.PI)
}

export function UnitFront({ map, tiles, focus, night }: { map: GameMap; tiles: MapTile[]; focus: React.RefObject<Focus>; night: number }) {
  const obj = useFront(map, tiles, focus, night, unitFront, drawFront)
  return obj ? <primitive object={obj} /> : null
}

const LIGHT_COLORS = ['#ff3d7f', '#3d8bff', '#9d4dff', '#ffd23d', '#3dffd2']

export function UnitRoom({ it, now }: { it: Interior; now: Date }) {
  const plan = useMemo(() => unitPlan(it.place), [it.place])
  const { room, stage, side } = plan
  const D = room.b1
  const sm = (stage.a0 + stage.a1) / 2
  const show = unitTime(now) !== 'dark'
  const tex = useTextures(
    () => ({
      floor: paint(128, 128, (c) => planks(c, 128, 128, [176, 140, 98], 8), true),
      curtain: paint(
        128,
        64,
        (c) => {
          for (let x = 0; x < 128; x += 8) {
            c.fillStyle = (x / 8) % 2 ? '#141416' : '#0b0b0d'
            c.fillRect(x, 0, 8, 64)
          }
        },
        true,
      ),
      lockers: paint(
        128,
        128,
        (c) => {
          c.fillStyle = '#9aa1a8'
          c.fillRect(0, 0, 128, 128)
          for (let y = 0; y < 128; y += 32)
            for (let x = 0; x < 128; x += 32) {
              c.strokeStyle = '#5b6168'
              c.lineWidth = 2
              c.strokeRect(x + 2, y + 2, 28, 28)
              c.fillStyle = '#e8b04a'
              c.fillRect(x + 22, y + 12, 4, 6)
            }
        },
        true,
      ),
    }),
    [],
  )
  const mats = useMats(
    () => ({
      black: new THREE.MeshLambertMaterial({ color: '#141416' }),
      stage: new THREE.MeshLambertMaterial({ color: '#1d1d20' }),
      cab: new THREE.MeshLambertMaterial({ color: '#0c0c0d' }),
      grille: new THREE.MeshLambertMaterial({ color: '#2a2a2e' }),
      truss: new THREE.MeshLambertMaterial({ color: '#3a3a3e' }),
      bar: new THREE.MeshLambertMaterial({ color: '#232326' }),
      top: new THREE.MeshLambertMaterial({ color: '#6b4a2b' }),
      shelf: new THREE.MeshLambertMaterial({ color: '#2a2018', emissive: '#ffb45a', emissiveIntensity: 0.35 }),
      bottle: new THREE.MeshLambertMaterial({ color: '#4c7a3a', emissive: '#284a18', emissiveIntensity: 0.4 }),
      curtain: new THREE.MeshLambertMaterial({ map: tex.curtain }),
      lockers: new THREE.MeshLambertMaterial({ map: tex.lockers }),
      amp: new THREE.MeshLambertMaterial({ color: '#2b2b2b' }),
      drum: new THREE.MeshLambertMaterial({ color: '#b8b8c0' }),
      desk: new THREE.MeshLambertMaterial({ color: '#202024' }),
      screen: new THREE.MeshBasicMaterial({ color: '#7fd1ff', toneMapped: false }),
    }),
    [tex],
  )
  const lamps = useMats(() => Object.fromEntries(LIGHT_COLORS.map((c, i) => [`l${i}`, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })])) as Record<string, THREE.Material>, [])
  // Colored stage lights sweep slowly when there's a show.
  const spots = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!spots.current || !show) return
    spots.current.children.forEach((ch, i) => {
      ch.rotation.x = 0.6 + Math.sin(clock.elapsedTime * 0.8 + i) * 0.35
      ch.rotation.z = Math.cos(clock.elapsedTime * 0.6 + i * 1.7) * 0.4
    })
  })
  return (
    <group>
      <Floor r={room} tex={tex.floor} per={2} />
      <RoomWalls r={room} h={UNIT_H} door={plan.door} color="#121214" />
      {/* The curtain behind the stage. */}
      <mesh position={[sm, UNIT_H / 2 + 0.2, D - 0.12]} rotation-y={Math.PI} material={mats.curtain}>
        <planeGeometry args={[stage.a1 - stage.a0, UNIT_H - 0.4]} />
      </mesh>
      {plan.boxes.map((s, i) => {
        const y = s.y ?? 0
        switch (s.kind) {
          case 'stage':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.stage} cast={false} />
          case 'edge':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.black} cast={false} />
          case 'speaker':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.cab} />
                {[0.4, 1.0, 1.6].map((h) => (
                  <mesh key={h} position={[s.a, y + h, s.b - s.hb - 0.01]} rotation-y={Math.PI} material={mats.grille}>
                    <circleGeometry args={[0.24, 16]} />
                  </mesh>
                ))}
                {/* The line array hung above. */}
                {[0, 1, 2, 3].map((k) => (
                  <Blk key={k} a={s.a} b={s.b} ha={0.45} hb={0.35} h={0.22} y={UNIT_H - 0.3 - k * 0.25} mat={mats.cab} cast={false} />
                ))}
              </group>
            )
          case 'monitor':
            return (
              <group key={i}>
                {[-1.2, 0, 1.2].map((d) => (
                  <Blk key={d} a={s.a + d} b={s.b} ha={0.3} hb={0.2} h={0.3} y={y} mat={mats.cab} cast={false} />
                ))}
                {/* Amps, drum kit and mic stands for the band. */}
                {show && (
                  <group>
                    <Blk a={sm - 2.6} b={D - 0.8} ha={0.4} hb={0.3} h={0.8} y={STAGE_H} mat={mats.amp} />
                    <Blk a={sm + 2.6} b={D - 0.8} ha={0.4} hb={0.3} h={0.8} y={STAGE_H} mat={mats.amp} />
                    <mesh position={[sm + 0.2, STAGE_H + 0.35, D - 1.0]} rotation-x={Math.PI / 2} material={mats.drum}>
                      <cylinderGeometry args={[0.32, 0.32, 0.45, 16]} />
                    </mesh>
                    {[-0.6, 0.6].map((d) => (
                      <mesh key={d} position={[sm + 0.2 + d, STAGE_H + 0.75, D - 1.3]} material={mats.drum}>
                        <cylinderGeometry args={[0.2, 0.2, 0.18, 14]} />
                      </mesh>
                    ))}
                    {[-2.6, 0, 2.6].map((d) => (
                      <mesh key={d} position={[sm + d, STAGE_H + 0.75, stage.b0 + 0.75]} material={mats.truss}>
                        <cylinderGeometry args={[0.015, 0.015, 1.5, 4]} />
                      </mesh>
                    ))}
                  </group>
                )}
              </group>
            )
          case 'bar':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h - 0.05} y={y} mat={mats.bar} />
                <Blk a={s.a} b={s.b} ha={s.ha + 0.06} hb={s.hb} h={0.05} y={y + s.h - 0.05} mat={mats.top} />
              </group>
            )
          case 'backbar':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.shelf} />
                {Array.from({ length: Math.floor(s.hb * 5) }, (_, k) => (
                  <mesh key={k} position={[s.a - side * 0.27, y + 1.35 + (k % 2) * 0.35, s.b - s.hb + 0.2 + k * 0.2]} material={mats.bottle}>
                    <cylinderGeometry args={[0.035, 0.035, 0.28, 6]} />
                  </mesh>
                ))}
              </group>
            )
          case 'desk':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.desk} />
          case 'lockers':
            return <Blk key={i} a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.lockers} />
          case 'pa':
            return (
              <group key={i}>
                <Blk a={s.a} b={s.b} ha={s.ha} hb={s.hb} h={s.h} y={y} mat={mats.desk} />
                <mesh position={[s.a, y + s.h + 0.02, s.b]} rotation-x={-Math.PI / 2} material={mats.screen}>
                  <planeGeometry args={[s.ha * 1.6, s.hb * 1.2]} />
                </mesh>
              </group>
            )
          default:
            return null
        }
      })}
      {/* Lighting truss over the stage (the one over the floor hid the crowd). */}
      {[stage.b0 + 0.6].map((b) => (
        <group key={b}>
          <Blk a={sm} b={b} ha={(stage.a1 - stage.a0) / 2} hb={0.15} h={0.25} y={UNIT_H - 0.05} mat={mats.truss} cast={false} />
        </group>
      ))}
      <group ref={spots}>
        {Array.from({ length: 6 }, (_, k) => {
          const a = stage.a0 + 0.8 + (k * (stage.a1 - stage.a0 - 1.6)) / 5
          return (
            <group key={k} position={[a, UNIT_H - 0.15, stage.b0 + 0.6]}>
              <mesh position={[0, -0.18, 0]} material={show ? lamps[`l${k % LIGHT_COLORS.length}`] : mats.cab}>
                <cylinderGeometry args={[0.1, 0.14, 0.28, 10]} />
              </mesh>
            </group>
          )
        })}
      </group>
      <Plaques plan={plan} data={UNIT.signs} h={UNIT_H - 0.9} colors={['#0d0d0f', '#ffffff', '#ff3d7f']} />
      {show &&
        LIGHT_COLORS.slice(0, 3).map((c, k) => (
          <pointLight key={c} position={[stage.a0 + ((k + 0.5) * (stage.a1 - stage.a0)) / 3, UNIT_H - 0.6, stage.b0 + 1.2]} intensity={6 + noise(k) * 3} distance={14} decay={1.3} color={c} />
        ))}
      <pointLight position={[sm, UNIT_H - 0.4, D * 0.35]} intensity={show ? 2.5 : 5} distance={18} decay={1.2} color="#e8e2ff" />
      <ambientLight intensity={show ? 0.22 : 0.35} />
    </group>
  )
}
