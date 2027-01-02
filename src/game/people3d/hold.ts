// Something in a person's right hand: a cigar or cigarette (smoking) or a drink. Built
// in meters, upright, and set into the hand every frame by Person3D; the
// cigar's smoke rises from wherever its tip has been.
import * as THREE from 'three'

export type Hold = 'cigar' | 'cigarette' | 'shot' | 'rocks' | 'beer' | 'cocktail' | 'wine' | 'coffee' | 'coffees' | 'mug'

export const HOLDS: Hold[] = ['cigar', 'cigarette', 'shot', 'rocks', 'beer', 'cocktail', 'wine', 'coffee', 'coffees', 'mug']

export interface Held {
  /** Set at the palm, upright, facing the way the person does. */
  group: THREE.Group
  /** The cigar's or cigarette's lit end, in the group (null for drinks). */
  tip: THREE.Object3D | null
  /** Smoke puffs, hung on the person's root, not the hand. */
  smoke: THREE.Group
  puffs: { mesh: THREE.Mesh; age: number; from: THREE.Vector3; drift: number }[]
  dispose: () => void
}

const SMOKE = 7

export function makeHeld(hold: Hold): Held {
  const group = new THREE.Group()
  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number] = [0, 0, 0], into: THREE.Object3D = group) => {
    geos.push(geo)
    if (!mats.includes(mat)) mats.push(mat)
    const m = new THREE.Mesh(geo, mat)
    m.position.set(...at)
    into.add(m)
    return m
  }
  const glass = new THREE.MeshStandardMaterial({ color: '#e8f4f4', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0, depthWrite: false })
  let tip: THREE.Object3D | null = null
  if (hold === 'cigar') {
    // Held between the fingers, pointing out and a little up.
    const c = new THREE.Group()
    c.rotation.set(-Math.PI / 2 + 0.25, 0, 0.5)
    group.add(c)
    const leaf = new THREE.MeshLambertMaterial({ color: '#4f3019' })
    mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.15, 10), leaf, [0, 0.03, 0], c)
    mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.014, 10), new THREE.MeshLambertMaterial({ color: '#c8a03a' }), [0, -0.02, 0], c)
    const ember = mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.008, 10), new THREE.MeshBasicMaterial({ color: '#ff6a1a' }), [0, 0.108, 0], c)
    mesh(new THREE.CylinderGeometry(0.0115, 0.011, 0.01, 10), new THREE.MeshLambertMaterial({ color: '#9a9a96' }), [0, 0.1, 0], c)
    tip = ember
  } else if (hold === 'cigarette') {
    // Thin and white with a tan filter, between two fingers.
    const c = new THREE.Group()
    c.rotation.set(-Math.PI / 2 + 0.2, 0, 0.45)
    group.add(c)
    mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.062, 8), new THREE.MeshLambertMaterial({ color: '#f4f1ea' }), [0, 0.035, 0], c)
    mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.022, 8), new THREE.MeshLambertMaterial({ color: '#c98a46' }), [0, -0.007, 0], c)
    tip = mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.005, 8), new THREE.MeshBasicMaterial({ color: '#ff5a12' }), [0, 0.068, 0], c)
  } else if (hold === 'shot') {
    // A tall tequila caballito.
    mesh(new THREE.CylinderGeometry(0.024, 0.019, 0.085, 12, 1, true), glass, [0, 0.01, 0])
    mesh(new THREE.CylinderGeometry(0.02, 0.019, 0.012, 12), glass, [0, -0.026, 0])
    mesh(new THREE.CylinderGeometry(0.022, 0.019, 0.05, 12), new THREE.MeshStandardMaterial({ color: '#e0a640', transparent: true, opacity: 0.85, roughness: 0.2 }), [0, 0.0, 0])
  } else if (hold === 'rocks') {
    mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.08, 14, 1, true), glass, [0, 0.0, 0])
    mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 14), glass, [0, -0.036, 0])
    mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.04, 14), new THREE.MeshStandardMaterial({ color: '#b86a22', transparent: true, opacity: 0.85, roughness: 0.2 }), [0, -0.01, 0])
    mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), new THREE.MeshStandardMaterial({ color: '#f4ffff', transparent: true, opacity: 0.6, roughness: 0.1 }), [0.004, 0.012, 0])
  } else if (hold === 'beer') {
    // A brown bottle (Corona-clear would read as glass; brown reads).
    const b = new THREE.MeshStandardMaterial({ color: '#5a2e0c', roughness: 0.25 })
    mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 12), b, [0, 0.0, 0])
    mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.05, 12), b, [0, 0.09, 0])
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 10), b, [0, 0.135, 0])
    mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.05, 12), new THREE.MeshLambertMaterial({ color: '#f2e6c8' }), [0, 0.0, 0])
  } else if (hold === 'cocktail') {
    // A mojito: tall glass, pale and minty, a lime on the rim.
    mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.15, 14, 1, true), glass, [0, 0.03, 0])
    mesh(new THREE.CylinderGeometry(0.031, 0.03, 0.12, 14), new THREE.MeshStandardMaterial({ color: '#dff0c4', transparent: true, opacity: 0.75, roughness: 0.2 }), [0, 0.01, 0])
    const mint = new THREE.MeshLambertMaterial({ color: '#2f8f3a' })
    mesh(new THREE.SphereGeometry(0.014, 8, 6), mint, [0.01, 0.07, 0.008])
    mesh(new THREE.SphereGeometry(0.012, 8, 6), mint, [-0.012, 0.065, -0.004])
    const lime = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 12), new THREE.MeshLambertMaterial({ color: '#8ccf3a' }), [0.03, 0.1, 0])
    lime.rotation.z = Math.PI / 2
    mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 6), new THREE.MeshLambertMaterial({ color: '#111' }), [-0.01, 0.12, 0])
  } else if (hold === 'coffee' || hold === 'coffees') {
    // Convenience store coffee: a white paper cup, brown band, black lid;
    // or two of them in a cardboard carrier.
    const paper = new THREE.MeshLambertMaterial({ color: '#f6f2ea' })
    const band = new THREE.MeshLambertMaterial({ color: '#7a4a2a' })
    const lid = new THREE.MeshLambertMaterial({ color: '#2a2422' })
    const two = hold === 'coffees'
    for (const x of two ? [-0.055, 0.055] : [0]) {
      const y = two ? 0.045 : 0
      mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.11, 18), paper, [x, 0.02 + y, 0])
      mesh(new THREE.CylinderGeometry(0.0385, 0.0345, 0.042, 18), band, [x, 0.022 + y, 0])
      mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.014, 18), lid, [x, 0.081 + y, 0])
    }
    if (two) mesh(new THREE.BoxGeometry(0.22, 0.045, 0.11), new THREE.MeshLambertMaterial({ color: '#b08a5c' }), [0, 0.02, 0])
    // (Props are drawn bigger than life for the overhead view; these are
    // seen close up.)
    for (const m of group.children) {
      m.scale.multiplyScalar(0.72)
      m.position.multiplyScalar(0.72)
    }
  } else if (hold === 'mug') {
    // An izakaya draft beer (生ビール): a heavy handled mug with a head.
    const ale = new THREE.MeshBasicMaterial({ color: '#d98a12' })
    const foam = new THREE.MeshLambertMaterial({ color: '#fff8e8' })
    const thick = glass.clone()
    thick.opacity = 0.08
    mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.085, 18), ale, [0, 0.005, 0])
    mesh(new THREE.CylinderGeometry(0.0355, 0.034, 0.024, 18), foam, [0, 0.058, 0])
    mesh(new THREE.CylinderGeometry(0.039, 0.037, 0.125, 18, 1, true), thick, [0, 0.014, 0])
    mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.01, 18), glass, [0, -0.045, 0])
    mesh(new THREE.TorusGeometry(0.032, 0.0065, 8, 18, Math.PI), glass, [-0.037, 0.012, 0]).rotation.z = Math.PI / 2
    for (const m of group.children) {
      m.scale.multiplyScalar(0.72)
      m.position.multiplyScalar(0.72)
    }
  } else {
    // Red wine (or sangria).
    mesh(new THREE.SphereGeometry(0.035, 14, 10, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.75), glass, [0, 0.04, 0])
    mesh(new THREE.SphereGeometry(0.032, 14, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), new THREE.MeshStandardMaterial({ color: '#6e0f1e', roughness: 0.2 }), [0, 0.04, 0])
    mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 6), glass, [0, -0.02, 0])
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.004, 12), glass, [0, -0.05, 0])
  }
  const smoke = new THREE.Group()
  const puffs: Held['puffs'] = []
  if (tip) {
    const geo = new THREE.SphereGeometry(1, 8, 6)
    geos.push(geo)
    for (let i = 0; i < SMOKE; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#eeeeee', transparent: true, opacity: 0, depthWrite: false })
      mats.push(mat)
      const m = new THREE.Mesh(geo, mat)
      m.visible = false
      smoke.add(m)
      puffs.push({ mesh: m, age: (i / SMOKE) * 3, from: new THREE.Vector3(), drift: Math.random() * 6 })
    }
  }
  return {
    group,
    tip,
    smoke,
    puffs,
    dispose: () => {
      group.parent?.remove(group)
      smoke.parent?.remove(smoke)
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}

const tmp = new THREE.Vector3()

/** Move the smoke on: each puff rises from where the tip was when it left,
 *  grows and fades over three seconds. `at` is the tip in root space;
 *  `up` is how far 1 m up is in root space. */
export function stepSmoke(h: Held, at: THREE.Vector3, up: number, dt: number, t: number) {
  for (const p of h.puffs) {
    p.age += dt
    if (p.age >= 3) {
      p.age -= 3
      p.from.copy(at)
    }
    const a = p.age / 3
    const m = p.mesh
    if (p.from.lengthSq() === 0) {
      m.visible = false
      continue
    }
    m.visible = true
    const r = (0.01 + 0.035 * a) * up
    m.scale.setScalar(r)
    tmp.set(Math.sin(t * 0.9 + p.drift) * 0.05 * a * up, 0.35 * a * up, Math.cos(t * 0.7 + p.drift) * 0.04 * a * up)
    m.position.copy(p.from).add(tmp)
    ;(m.material as THREE.MeshBasicMaterial).opacity = 0.26 * Math.sin(Math.PI * Math.min(1, a * 1.15)) * (1 - a)
  }
}
