// Shadows only from the small things near you.
//
// The sun's shadow map covers a box about 70 m to each side of the player
// (World.tsx Sun), but an instanced mesh draws all its instances into it:
// every tree, street prop, passer-by and car on the loaded tiles, most of
// which land outside the box. On a phone that was about 1.3M of the 5M
// triangles in a frame, and 2.5M on a desktop.
//
// So every instanced mesh that casts shadows gets a shadow-only copy (its
// "twin"): a child mesh on SHADOW_LAYER, which only the sun's shadow camera
// sees, holding just the instances that can cast into the box. The mesh
// itself stops casting. The twin shares the geometry's vertex buffers and
// the material; it keeps its own copies of the per-instance data (the
// matrices and any instanced attributes, like a walker's pose), refreshed
// when the mesh changes or the player has moved on (lod.ts `near`).
//
// The mesh's own instance order is never touched, so components keep
// writing their instances by index as before. Set
// `mesh.userData.noShadowTwin = true` to keep a mesh's own shadows.
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { inShadow, near, SHADOW_LAYER } from './lod'

/** Fewer instances than this: not worth a copy. */
const MIN_INSTANCES = 6

type Twin = {
  mesh: THREE.InstancedMesh
  /** Per-instance attributes of the source geometry, by name. */
  attrs: string[]
  /** What the copy was made from, to refresh only on change. */
  stamp: string
}

const v = new THREE.Vector3()

function makeTwin(src: THREE.InstancedMesh): Twin {
  const g = new THREE.BufferGeometry()
  const attrs: string[] = []
  for (const [name, a] of Object.entries(src.geometry.attributes)) {
    if ((a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) {
      const ia = a as THREE.InstancedBufferAttribute
      g.setAttribute(name, new THREE.InstancedBufferAttribute(new (ia.array.constructor as Float32ArrayConstructor)(ia.array.length), ia.itemSize, ia.normalized, ia.meshPerAttribute))
      attrs.push(name)
    } else g.setAttribute(name, a)
  }
  for (const [name, list] of Object.entries(src.geometry.morphAttributes)) (g.morphAttributes as Record<string, THREE.BufferAttribute[]>)[name] = list as THREE.BufferAttribute[]
  g.morphTargetsRelative = src.geometry.morphTargetsRelative
  g.setIndex(src.geometry.index)
  g.drawRange = src.geometry.drawRange
  for (const grp of src.geometry.groups) g.addGroup(grp.start, grp.count, grp.materialIndex)

  const mesh = new THREE.InstancedMesh(g, src.material, src.instanceMatrix.count)
  mesh.name = (src.name || 'instances') + '_shadow'
  mesh.layers.set(SHADOW_LAYER)
  mesh.castShadow = true
  mesh.receiveShadow = false
  mesh.frustumCulled = false
  mesh.count = 0
  mesh.customDepthMaterial = src.customDepthMaterial
  mesh.customDistanceMaterial = src.customDistanceMaterial
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.userData.isShadowTwin = true
  mesh.raycast = () => {}
  src.add(mesh)
  // Free the copies with the mesh (the shared buffers belong to it).
  // A mesh can be disposed and still be drawn again (its component comes
  // back with the same one): it gets a new twin then.
  const free = () => {
    src.removeEventListener('dispose', free)
    for (const name of attrs) g.deleteAttribute(name)
    mesh.dispose()
    src.remove(mesh)
    delete src.userData.shadowTwin
    src.castShadow = true
  }
  src.addEventListener('dispose', free)
  return { mesh, attrs, stamp: '' }
}

function stampOf(src: THREE.InstancedMesh, attrs: string[]) {
  let s = `${near.version}:${src.count}:${src.instanceMatrix.version}`
  for (const name of attrs) s += ':' + (src.geometry.attributes[name] as THREE.BufferAttribute).version
  return s
}

function refresh(src: THREE.InstancedMesh, twin: Twin) {
  const stamp = stampOf(src, twin.attrs)
  if (stamp === twin.stamp) return
  twin.stamp = stamp
  // Keep the material in step (some components swap it).
  twin.mesh.material = src.material
  twin.mesh.customDepthMaterial = src.customDepthMaterial
  const S = src.instanceMatrix.array as Float32Array
  const T = twin.mesh.instanceMatrix.array as Float32Array
  const srcAttrs = twin.attrs.map((n) => src.geometry.attributes[n] as THREE.InstancedBufferAttribute)
  const dstAttrs = twin.attrs.map((n) => twin.mesh.geometry.attributes[n] as THREE.InstancedBufferAttribute)
  src.updateWorldMatrix(true, false)
  const w = src.matrixWorld
  // Room for the instance's own size: a crown or a car is a few meters.
  const sphere = src.geometry.boundingSphere ?? (src.geometry.computeBoundingSphere(), src.geometry.boundingSphere!)
  let k = 0
  for (let i = 0; i < src.count; i++) {
    v.set(S[i * 16 + 12], S[i * 16 + 13], S[i * 16 + 14]).applyMatrix4(w)
    const scale = Math.max(Math.abs(S[i * 16]), Math.abs(S[i * 16 + 5]), Math.abs(S[i * 16 + 10]), 1)
    if (!inShadow(v.x, v.y, v.z, sphere.radius * scale)) continue
    T.set(S.subarray(i * 16, i * 16 + 16), k * 16)
    for (let a = 0; a < srcAttrs.length; a++) {
      const n = srcAttrs[a].itemSize
      ;(dstAttrs[a].array as Float32Array).set((srcAttrs[a].array as Float32Array).subarray(i * n, i * n + n), k * n)
    }
    k++
  }
  twin.mesh.count = k
  for (const a of [twin.mesh.instanceMatrix, ...dstAttrs]) {
    a.clearUpdateRanges()
    a.addUpdateRange(0, k * a.itemSize)
    a.needsUpdate = true
  }
}

/** Run once inside the Canvas (World). Finds every shadow-casting instanced
 *  mesh, gives it a twin, and keeps the twins current. */
export function useShadowTwins() {
  const scene = useThree((s) => s.scene)
  useFrame(() => {
    scene.traverseVisible((o) => {
      const m = o as THREE.InstancedMesh
      if (!m.isInstancedMesh || m.userData.isShadowTwin || m.userData.noShadowTwin) return
      let twin = m.userData.shadowTwin as Twin | undefined
      if (!twin) {
        if (!m.castShadow || m.instanceMatrix.count < MIN_INSTANCES) return
        twin = m.userData.shadowTwin = makeTwin(m)
        m.castShadow = false
      }
      refresh(m, twin)
    })
  })
}
