import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { buildNetwork, Traffic as Sim, type Network } from './traffic'
import { KINDS, vehicleGeometries, type VehicleKind } from './vehicles'
import { groundAt, type GameMap, type MapTile } from './map'
import type { Focus } from './World'
import { rideView } from './input'
import { taxiLive } from './taxi/ride'

// Cars, taxis, vans, trucks and buses driving the streets around the player
// (see traffic.ts). Each kind is three instanced meshes sharing one set of
// instance matrices: painted body, trim, and lamps that glow.

interface KindMeshes {
  body: THREE.InstancedMesh
  trim: THREE.InstancedMesh
  lamps: THREE.InstancedMesh
  /** Slot each instance was last painted for, to repaint only on change. */
  painted: (string | null)[]
  used: number
}

const hidden = new THREE.Matrix4().makeScale(0, 0, 0)
/** Meters past the screen edge a car is still drawn (its shadow, the low
 *  sun's especially, can fall on screen). */
const SCREEN_MARGIN = 12

// A single translucent pass for the contact shadow, twin headlight pools
// and red tail spill of nearby cars. Premultiplied blending lets bright
// and dark areas share a quad without washing a rectangle over the road.
function roadLightMesh() {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const lengths = new THREE.InstancedBufferAttribute(new Float32Array(128), 1).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('aHalfLength', lengths)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: { night: { value: 0 } },
    vertexShader: `
      attribute float aHalfLength;
      varying vec2 local;
      varying float halfLength;
      void main() {
        halfLength = aHalfLength;
        local = vec2(position.x * 5.4, position.z * (2. * halfLength + 8.) + 2.);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(local.x, 0., local.y, 1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      varying float halfLength;
      uniform float night;
      void main() {
        float x = abs(local.x);
        float z = local.y;
        float shadow = (1. - smoothstep(0.62, 1.22, x)) * (1. - smoothstep(halfLength - 0.5, halfLength + 0.4, abs(z)));
        float d = max(0., z - halfLength);
        float beam = 1. - smoothstep(0.0, 0.52 + d * 0.32, abs(x - 0.61));
        beam *= smoothstep(-0.18, 0.47, z - halfLength) * (1. - smoothstep(0.3, 5.9, d));
        float tail = 1. - smoothstep(0.0, 0.8, abs(x - 0.62));
        tail *= 1. - smoothstep(0.0, 1.65, abs(z + halfLength + 0.22));
        vec3 spill = beam * vec3(0.23, 0.186, 0.122) + tail * vec3(0.27, 0.024, 0.009);
        gl_FragColor = vec4(night * spill, 0.58 * shadow);
      }`,
  })
  const mesh = new THREE.InstancedMesh(geo, mat, lengths.count)
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  return {
    mesh,
    add(m: THREE.Matrix4, length: number) {
      if (mesh.count === lengths.count) return
      mesh.setMatrixAt(mesh.count, m)
      lengths.setX(mesh.count++, length / 2)
    },
    begin(night: number) {
      mat.uniforms.night.value = night
      mesh.count = 0
    },
    finish() {
      mesh.instanceMatrix.needsUpdate = true
      lengths.needsUpdate = true
    },
    dispose() {
      geo.dispose()
      mat.dispose()
      mesh.dispose()
    },
  }
}

/** Incline the local forward and lateral axes with the draped asphalt. */
function followSlope(matrix: THREE.Matrix4, map: GameMap, x: number, y: number) {
  const dx = (groundAt(map, x + 1, y) - groundAt(map, x - 1, y)) / 2
  const dz = (groundAt(map, x, y + 1) - groundAt(map, x, y - 1)) / 2
  const a = matrix.elements
  a[1] = dx * a[0] + dz * a[2]
  a[9] = dx * a[8] + dz * a[10]
}

export function Cars({
  map,
  tiles,
  focus,
  hour,
  night,
  distance,
}: {
  map: GameMap
  tiles: MapTile[]
  focus: React.RefObject<Focus>
  hour: number
  night: number
  distance: number
}) {
  const sim = useMemo(() => new Sim(), [])
  // The taxi rides use the same traffic (taxi/ride.ts).
  taxiLive.sim = sim
  taxiLive.map = map
  if (import.meta.env.DEV)
    Object.assign(window, {
      traffic: sim,
      // Fast-forward the traffic, for testing: n steps of 0.1 s.
      trafficRun: (n: number) => {
        for (let i = 0; i < n; i++) sim.step(0.1, map, focus.current.x, focus.current.y, !focus.current.under, hour, 200)
      },
    })
  useEffect(() => {
    sim.setNetwork(buildNetwork(tiles, sim.net as Network | null))
  }, [sim, tiles])

  const pools = useMemo(() => roadLightMesh(), [])
  const bodyMat = useMemo(() => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: '#727d8a' }), [])
  const trimMat = useMemo(() => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 38, specular: '#526278' }), [])
  const lampMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), [])
  // Lamps glow at night and are just colored glass by day.
  useEffect(() => {
    lampMat.color.setScalar(0.54 + 1.84 * night)
  }, [lampMat, night])

  const meshes = useMemo(() => {
    const out = {} as Record<VehicleKind, KindMeshes>
    for (const kind of KINDS) {
      const g = vehicleGeometries(kind)
      const body = new THREE.InstancedMesh(g.body, bodyMat, Sim.slots)
      const trim = new THREE.InstancedMesh(g.trim, trimMat, Sim.slots)
      const lamps = new THREE.InstancedMesh(g.lamps, lampMat, Sim.slots)
      // One set of matrices drives all three.
      trim.instanceMatrix = body.instanceMatrix
      lamps.instanceMatrix = body.instanceMatrix
      body.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      for (let i = 0; i < Sim.slots; i++) {
        body.setMatrixAt(i, hidden)
        body.setColorAt(i, new THREE.Color('#ffffff'))
      }
      for (const m of [body, trim, lamps]) {
        m.count = 0
        m.frustumCulled = false
      }
      body.castShadow = true
      trim.castShadow = true
      body.receiveShadow = true
      out[kind] = { body, trim, lamps, painted: new Array(Sim.slots).fill(null), used: 0 }
    }
    return out
  }, [bodyMat, trimMat, lampMat])
  useEffect(
    () => () => {
      for (const k of KINDS) {
        const m = meshes[k]
        m.body.geometry.dispose()
        m.trim.geometry.dispose()
        m.lamps.geometry.dispose()
        m.body.dispose()
      }
      pools.dispose()
      bodyMat.dispose()
      trimMat.dispose()
      lampMat.dispose()
    },
    [meshes, bodyMat, trimMat, lampMat, pools],
  )

  const camera = useThree((s) => s.camera)
  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), up: new THREE.Vector3(0, 1, 0), c: new THREE.Color(), pv: new THREE.Matrix4(), frustum: new THREE.Frustum(), sphere: new THREE.Sphere() }),
    [],
  )

  useFrame((_, dt) => {
    const f = focus.current
    // Simulate a bit past the fog, and further when zoomed out.
    const radius = Math.min(420, Math.max(200, distance * 3.2))
    // Riding in a taxi, the player isn't someone in the road to stop for.
    sim.step(dt, map, f.x, f.y, !f.under && !rideView.on, hour, radius)
    // Only the cars on screen are drawn, packed to the front of each kind's
    // buffers (instance n is the n-th car drawn, not the car's slot). A
    // margin keeps a car just off the edge drawn, for its shadow.
    tmp.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    tmp.frustum.setFromProjectionMatrix(tmp.pv)
    const drawn = new Map<VehicleKind, number>()
    for (const k of KINDS) drawn.set(k, 0)
    // Cars up on the Shuto in front of the player are hidden with the deck
    // there (see the viaducts' see-through in World).
    const ground = groundAt(map, f.x, f.y)
    const vx = camera.position.x - f.x
    const vz = camera.position.z - f.y
    pools.begin(night)
    for (const c of sim.cars) {
      const m = meshes[c.kind]
      // The player's taxi is drawn by TaxiCab, inside and out.
      if (c.ours) continue
      if (c.z - ground > 4 && (c.x - f.x) * vx + (c.y - f.y) * vz > 0) continue
      // Tilt nearby vehicles and their light footprints with the road.
      const near = (c.x - f.x) ** 2 + (c.y - f.y) ** 2 < 64 ** 2 && !c.way.z
      tmp.p.set(c.x, c.z + 0.065, c.y)
      tmp.sphere.set(tmp.p, c.len / 2 + SCREEN_MARGIN)
      const onScreen = tmp.frustum.intersectsSphere(tmp.sphere)
      if (!onScreen && !near) continue
      tmp.q.setFromAxisAngle(tmp.up, c.heading)
      tmp.m.compose(tmp.p, tmp.q, tmp.s)
      if (near) followSlope(tmp.m, map, c.x, c.y)
      if (onScreen) {
        const n = drawn.get(c.kind)!
        m.body.setMatrixAt(n, tmp.m)
        if (m.painted[n] !== c.color) {
          m.painted[n] = c.color
          m.body.setColorAt(n, tmp.c.set(c.color))
          m.body.instanceColor!.needsUpdate = true
        }
        drawn.set(c.kind, n + 1)
      }
      // Headlight spill reaches onto the screen from cars just off it.
      if (near) pools.add(tmp.m.setPosition(c.x, c.z + 0.115, c.y), c.len)
    }
    pools.finish()
    for (const k of KINDS) {
      const m = meshes[k]
      const used = drawn.get(k)!
      m.used = used
      m.body.count = used
      m.trim.count = used
      m.lamps.count = used
      m.body.instanceMatrix.clearUpdateRanges()
      m.body.instanceMatrix.addUpdateRange(0, used * 16)
      m.body.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <>
      <primitive object={pools.mesh} />
      {KINDS.map((k) => (
        <group key={k}>
          <primitive object={meshes[k].body} />
          <primitive object={meshes[k].trim} />
          <primitive object={meshes[k].lamps} />
        </group>
      ))}
    </>
  )
}
