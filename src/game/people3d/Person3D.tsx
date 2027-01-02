import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { HEIGHT_SCALE, LEGACY_HAIR, tuneBones, type Avatar } from '../avatar'
import { MODEL_FOR, STREET_LOOK, bodyTypeOf, type AnimeLook, type Shading } from './styles'
import { faceNumbers, faceShape } from './faces'
import { HairSpring, pocketMaterial, type PocketPerson } from './pocket'
import { buildQueued, hookLod } from './meshLod'
import { makeHeld, stepSmoke, type Hold } from './hold'
import { EXPRESSIONS, MOUTH_KEYS, VISEMES, type Clip, type Expression, type FaceKey } from './expressions'

// A modeled person: one rigged body from public/characters/base.glb with
// the hair, clothes and extras from an Avatar switched on and painted, a
// face that blends between expressions, blinks and moves its lips, and
// animation clips (idle, walk, talk and gestures). Every person shares
// the same geometry and clips; each one only owns its skeleton, its
// materials and its animation mixer.

export const MODEL_URL = '/characters/base.glb'
export { MODEL_FOR } from './styles'

/** Drawn a little bigger than life, like the toys (character.ts TOY_SCALE). */
export const PERSON_SCALE = 1.1

// Start both people models downloading as soon as this code loads, side by
// side. Otherwise each waits until its first person mounts, after the map,
// and the second one only starts once the first has arrived.
if (typeof window !== 'undefined') for (const url of Object.values(MODEL_FOR)) useGLTF.preload(url)
/** About how tall a person stands, in meters, and how many pixels tall
 *  they must be on screen to get every triangle (meshLod.ts). */
const PERSON_HEIGHT = 1.6
const FULL_PX = 180
const lodV = new THREE.Vector3()

export interface PersonProps {
  avatar: Avatar
  /** Blend the buzz cut into the nape for rear close-ups of the chibi model. */
  taperBuzz?: boolean
  expression?: Expression
  /** Lips move while true. `say` (kana) shapes the vowels, if given. */
  talking?: boolean
  say?: string
  /** Walking speed in m/s (0 = standing). */
  speed?: number
  /** A one-shot gesture. Change `gestureKey` to play the same one again. */
  gesture?: Clip | null
  gestureKey?: number
  /** Idle body loop while standing: plain idle or talking hands. */
  stance?: Clip
  castShadow?: boolean
  /** Playground overrides (src/characters/): another model file, exact
   *  parts and paint, hand-set face keys and body shapes, bone sizes,
   *  animation speed. */
  url?: string
  parts?: string[]
  paint?: Record<string, string>
  face?: Partial<Record<FaceKey, number>>
  shape?: { feminine: number; sturdy: number; slim: number }
  /** Bone sizes: one number scales the bone (and what hangs from it);
   *  [x, y, z] scales along the bone's own axes (y runs along the bone). */
  bones?: Record<string, number | [number, number, number]>
  timeScale?: number
  /** How it is drawn (styles.ts): shading and an ink outline in meters. */
  shading?: Shading
  outline?: number
  /** Settings for shading 'anime' (styles.ts MATERIAL_LOOKS). */
  anime?: AnimeLook
  /** Told what the loaded model has (clip names, face keys, parts). */
  onInfo?: (info: { clips: string[]; faceKeys: string[]; parts: string[]; bones: string[] }) => void
  /** Read every frame instead of the props above, for people the game
   *  moves without re-rendering (speed, talking, stance, expression). */
  /** Hold one frame of a clip (0..1 through it), for stills. */
  freeze?: { clip: Clip; t: number }
  /** Sitting on a chair (seat about 0.45 m up): thighs forward, shins
   *  down, hips lowered onto the seat. Laid over whatever clip plays. */
  sit?: boolean
  /** Additive seated acting over the idle clip in the opening scenes.
   *  Turn the upper body independently so knees keep pointing forward. */
  seatedRole?: 'driver' | 'seatmate' | 'passenger'
  /** How far the diner has raised the chopsticks, from bowl to mouth. */
  bite?: React.RefObject<number>
  glance?: number
  /** Signed turn, tilt and gaze for staging a conversation at close range. */
  portrait?: { yaw: number; tilt: number; pitch: number; gaze: number; lean: number; stride?: boolean }
  /** Dancing, laid over the idle clip: `style` picks the moves (0 hands
   *  up, 1 fist pump, 2 groove, 3 the DJ: a hand on the headphones, one on
   *  the decks, 4 and 5 salsa in hold leading and following, 6 salsa
   *  alone), `ph` puts each dancer a little off the others. */
  dance?: Dance | null
  drive?: () => Partial<Pick<PersonProps, 'speed' | 'talking' | 'stance' | 'expression' | 'sit' | 'dance' | 'glance'>>
  /** Earrings and a necklace in this color (dressed up for a night's work). */
  jewelry?: string
  /** Flirting (a hostess at work): leaning in with her head tilted, now
   *  and then playing with her hair, reaching out to touch your arm, or
   *  laughing. Laid over whatever clip plays, like `sit`. */
  flirt?: boolean
  /** Something in the right hand (hold.ts): a cigar, smoking it now and
   *  then, or a drink to sip. Not while dancing. */
  hold?: Hold
  /** False: holds it, but never lifts it (talking shots in a scene). */
  sip?: boolean
  /** Holds the drink out over the table: kanpai. */
  raise?: boolean
}

export interface Dance {
  style: number
  ph: number
}

const shade = (c: string, k: number) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString()
const mix = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()

/** Cuts with no version of their own under a hat, and the nearest that has. */
const UNDER_HAT: Partial<Record<Avatar['hair'], Avatar['hair']>> = {
  bun: 'ponytail', hime: 'long', curls: 'waves', twin: 'ponytail', braid: 'ponytail', lob: 'bob', okappa: 'bob',
}

function hairPart(a: Avatar, has: (part: string) => boolean) {
  // (Older models lack the newer cuts: a plain one of theirs.)
  const hair = [a.hair, LEGACY_HAIR[a.hair], a.gender === 'man' ? 'short' : 'long'].find((h) => h && has('Hair_' + h)) as Avatar['hair'] | undefined ?? a.hair
  if (a.hat === 'none') return 'Hair_' + hair
  const style = UNDER_HAT[hair] ?? hair
  if (has('Hair_tucked_bob') || has('Hair_tucked_wolf')) {
    const tucked = 'Hair_tucked_' + style
    return has(tucked) ? tucked : 'Hair_buzz'
  }
  return 'Hair_' + (style === 'spiky' ? 'short' : style)
}

/** Which meshes in the model to show for an avatar. */
function partsFor(a: Avatar, has: (part: string) => boolean = () => false): Set<string> {
  const typed = a.body && has('Body_' + a.body) ? a.body : null
  if (typed) return dressedParts(a, typed, has)
  const on = new Set(['Body', 'HeadMesh', 'Face', 'Shoes'])
  const hatted = a.hat !== 'none'
  on.add(hairPart(a, has))
  switch (a.outfit) {
    case 'tee':
      on.add('Top_tee').add('Pants')
      break
    case 'hoodie':
      on.add('Top_long').add('Hood').add('Strings').add('Pants')
      break
    case 'shirt':
      on.add('Top_long').add('Collar').add('Pants')
      break
    case 'jacket':
      on.add('Top_jacket').add('Lapels').add('Pants')
      break
    case 'dress':
      on.add('Top_tee').add('Dress_skirt')
      break
    case 'skirt':
      on.add('Top_tee').add('Skirt')
      break
  }
  if (a.glasses !== 'none') on.add('Glasses_' + a.glasses)
  if (hatted) on.add('Hat_' + a.hat)
  if (a.backpack) on.add('Backpack')
  return on
}

/** Parts for a body type: its own body (clothes painted on, see WEAR),
 *  its own skirt or dress, and the small extras. */
function dressedParts(a: Avatar, id: string, has: (part: string) => boolean): Set<string> {
  const on = new Set(['Body_' + id, 'HeadMesh', 'Face', 'Shoes'])
  const hatted = a.hat !== 'none'
  on.add(hairPart(a, has))
  if (a.outfit === 'hoodie') on.add('Hood').add('Strings')
  if (a.outfit === 'shirt') on.add('Collar')
  if (a.outfit === 'jacket') on.add(has('Coat_' + id) ? 'Coat_' + id : 'Lapels')
  if (a.outfit === 'dress' || a.outfit === 'skirt' || a.outfit === 'tee') {
    if (!a.longSleeves || a.outfit === 'tee') on.add('Cuffs_' + id)
  }
  if (a.outfit === 'skirt') on.add('Skirt_' + id)
  if (a.outfit === 'dress') on.add('Dress_' + id)
  if (a.beard && a.beard !== 'none') on.add('Beard_' + a.beard)
  if (a.glasses !== 'none') on.add('Glasses_' + a.glasses)
  if (hatted) on.add('Hat_' + a.hat)
  // The backpack fitted to this body, when the model has one.
  if (a.backpack) on.add(has('Backpack_' + id) ? 'Backpack_' + id : 'Backpack')
  return on
}

/** Clothes painted on a body type, by zone of its rest pose: 0 skin,
 *  1 chest, 2 belly, 3 hips, 4 upper arm (short sleeve), 5 rest of the
 *  arm to the wrist, 6 thigh, 7 shin. 1 = top color, 2 = bottom. */
const WEAR: Record<Avatar['outfit'], number[]> = {
  tee: [0, 1, 1, 2, 1, 0, 2, 2],
  hoodie: [0, 1, 1, 2, 1, 1, 2, 2],
  shirt: [0, 1, 1, 2, 1, 1, 2, 2],
  jacket: [0, 1, 1, 1, 1, 1, 2, 2],
  skirt: [0, 1, 1, 2, 1, 0, 0, 0],
  dress: [0, 1, 1, 1, 1, 0, 0, 0],
}

/** The zones for an avatar: long sleeves and tights as they wear them
 *  (3 = tights color). */
function zonesOf(a: Avatar) {
  const z = [...(WEAR[a.outfit] ?? WEAR.tee)]
  if (a.outfit !== 'dress' && a.outfit !== 'skirt') return z
  if (a.longSleeves) z[5] = 1
  if (a.tights) z[6] = z[7] = 3
  return z
}

export interface Wear {
  outfit: Avatar['outfit']
  top: string
  bottom: string
  zones: number[]
  /** Tights. */
  legs?: string
  /** Shoulder joint, from the middle (build_base.py SHOULDER_X). */
  shoulder: number
}

/** Paint for each material slot in the model. */
function paintFor(a: Avatar, pocket: boolean): Record<string, string> {
  const lipstick = pocket && a.gender === 'woman'
  const canvas = pocket && a.outfit === 'jacket' && a.gender === 'man'
  const skirted = a.outfit === 'dress' || a.outfit === 'skirt'
  const accent = a.outfit === 'jacket' ? (a.top === '#f4f1e8' ? '#2b3445' : '#f4f1e8') : a.accent
  return {
    skin: a.skin,
    hair: a.hairColor,
    brow: mix(a.hairColor, '#58342a', 0.32),
    top: canvas && a.top === '#2b3445' ? '#403d53' : pocket && a.outfit === 'dress' && a.top === '#e5484d' ? '#cc4434' : a.top,
    bottom: canvas && a.bottom === '#1b1b1f' ? '#3e3849' : a.bottom,
    accent,
    visor: shade(accent, 0.68),
    bag: canvas && a.accent === '#f2c94c' ? '#d98e2e' : a.accent,
    trim: mix(a.top, '#ffffff', 0.7),
    shoes: canvas ? '#e6d8bc' : a.outfit === 'tee' || a.outfit === 'hoodie' ? '#ece8df' : skirted && a.bottom !== a.top ? shade(a.bottom, 0.6) : '#3a3330',
    laces: '#f3e6d3',
    sole: canvas ? '#c39b6d' : '#332a29',
    gold: '#eca530',
    button: '#daaf75',
    frame: '#2a2320',
    eye: '#120d0b',
    iris: a.iris ? a.iris : pocket ? '#775038' : '#6a4330',
    pupil: '#1c120d',
    sclera: '#fbf8f2',
    teeth: '#ece6d8',
    lid: shade(a.skin, 0.46),
    lips: a.lips ? mix(shade(a.skin, 0.28), a.lips, 0.8) : mix(shade(a.skin, 0.28), lipstick ? '#a23f32' : '#9d4436', a.gender === 'woman' ? 0.76 : 0.39),
    lowerLip: a.lips ? mix(shade(a.skin, 0.53), '#' + new THREE.Color(a.lips).lerp(new THREE.Color('#ffb59a'), 0.25).getHexString(), 0.75) : mix(shade(a.skin, 0.53), lipstick ? '#df6949' : '#ed7863', a.gender === 'woman' ? 0.7 : 0.35),
    eyeShine: '#ffffff',
    mouth: '#6e3434',
    tongue: '#e27b7b',
    blush: '#ff8f9a',
    sweat: '#9fd8ff',
  }
}

/** Face features are unlit decals; the rest takes light like the diorama. */
const DECALS = new Set(['eye', 'sclera', 'iris', 'pupil', 'eyeShine', 'brow', 'mouth', 'tongue', 'blush', 'sweat'])

/** Three flat tones for cel shading. */
let toonRamp: THREE.DataTexture | null = null
function ramp() {
  if (!toonRamp) {
    toonRamp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat)
    toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter
    toonRamp.needsUpdate = true
  }
  return toonRamp
}

const EYES = new Set(['sclera', 'iris', 'pupil', 'teeth'])

const WARM = new Set(['skin', 'lips'])

/** The shadow tone a part is multiplied by: warm pink on skin, cool violet
 *  on cloth and hair, as anime paints them. */
function shadowTint(name: string, a: AnimeLook) {
  const d = a.depth
  const gray = new THREE.Color(1 - d * 0.8, 1 - d * 0.8, 1 - d * 0.8)
  const hued = WARM.has(name) ? new THREE.Color(1 - d * 0.45, 1 - d * 0.95, 1 - d * 0.85) : new THREE.Color(1 - d * 0.95, 1 - d * 0.9, 1 - d * 0.6)
  return gray.lerp(hued, a.hue)
}

/** Anime shading: shadow shapes from the key light (the first directional
 *  light) with a set edge and softness, hue-shifted shadow tones, a light
 *  rim around the silhouette and a cel shine. */
function animeMaterial(name: string, color: string, a: AnimeLook, head: Avatar['gender'] | false = false, wear?: Wear, nape?: string): THREE.Material {
  if (a.id === 'pocket') return pocketMaterial(name, color, head, WEAR_GLSL, wear, nape)
  const m = new THREE.MeshLambertMaterial({ color })
  // Faces stay lit (anime keeps shadow off the face but at its very edge),
  // and soft-edged so the low-poly head shows no blotches.
  const u = {
    uEdge: { value: head ? a.edge - 0.45 : a.edge + 0.12 },
    uSoft: { value: Math.max(a.soft, head ? 0.12 : 0.05) },
    uHair: { value: name === 'hair' ? 1 : 0 },
    uWear: { value: wear ? wear.zones : [0, 0, 0, 0, 0, 0, 0, 0] },
    uWearTop: { value: new THREE.Color(wear?.top ?? color) },
    uWearBottom: { value: new THREE.Color(wear?.bottom ?? color) },
    uShX: { value: wear?.shoulder ?? 0.15 },
    uShadowCloth: { value: shadowTint('cloth', a) },
    uShadow: { value: shadowTint(name, a) },
    uRim: { value: a.rim },
    uSpec: { value: name === 'hair' ? a.spec : WARM.has(name) ? a.spec * 0.35 : a.spec * 0.15 },
    uSpecPow: { value: name === 'hair' ? 24 : 60 },
  }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    if (wear || nape) {
      sh.vertexShader = sh.vertexShader
        .replace('void main() {', 'varying vec3 vRest;\nvoid main() {')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
    }
    if (nape) sh.uniforms.uNape = { value: new THREE.Color(nape) }
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uEdge, uSoft, uRim, uSpec, uSpecPow, uHair;\nuniform vec3 uShadow, uShadowCloth;\n' + (wear ? WEAR_GLSL : nape ? 'varying vec3 vRest; uniform vec3 uNape;\n' : '') + 'void main() {')
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        wear
          ? `vec4 diffuseColor = vec4( diffuse, opacity );
        float aW = uWear[int(wearZone(vRest) + 0.5)];
        diffuseColor.rgb = aW > 1.5 ? uWearBottom : aW > 0.5 ? uWearTop : diffuse;
        float aCloth = step(0.5, aW);`
          : `vec4 diffuseColor = vec4( diffuse, opacity );
        float aCloth = 0.0;
        ${nape ? `
        // Chibi head in bind pose, metres. Curve the fade up towards the ears.
        float back = 1.0 - smoothstep(-0.04, 0.01, vRest.z);
        float fade = smoothstep(1.352, 1.413, vRest.y - 1.55 * vRest.x * vRest.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, uNape, back * fade);` : ''}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#if NUM_DIR_LIGHTS > 0
        vec3 aL = directionalLights[0].direction;
        vec3 aC = directionalLights[0].color;
        #else
        vec3 aL = normalize(vec3(0.3, 0.8, 0.5));
        vec3 aC = vec3(1.0);
        #endif
        vec3 aN = normalize(normal);
        vec3 aV = normalize(vViewPosition);
        float aT = smoothstep(uEdge - uSoft, uEdge + uSoft, dot(aN, aL));
        // A touch more saturation: tone mapping washes flat colors out.
        vec3 aBase = max(mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, 1.2), 0.0);
        vec3 aCol = mix(aBase * mix(uShadow, uShadowCloth, aCloth), aBase, aT);
        // A soft form under the cel band. Use world up so the light stays
        // on the crown as the camera drops from overhead to eye level.
        float up = inverseTransformDirection(aN, viewMatrix).y;
        float facing = max(dot(aN, aV), 0.0);
        aCol *= 0.93 + 0.09 * up + 0.09 * dot(aN, aL);
        float aRim = (1.0 - smoothstep(0.12, 0.52, facing)) * uRim * (0.45 + 0.55 * aT);
        aCol += mix(aBase, vec3(0.83, 0.87, 1.0), 0.55) * aRim * 0.48;
        vec3 aH = normalize(aL + aV);
        float aS = smoothstep(0.28, 0.86, pow(max(dot(aN, aH), 0.0), uSpecPow)) * uSpec * aT * (1.0 - uHair);
        aCol += vec3(1.0, 0.97, 0.92) * aS * 0.3;
        // Hair: the anime "angel ring", a band of shine around the crown.
        float aRing = (1.0 - smoothstep(0.045, 0.24, abs(up - 0.5))) * smoothstep(0.2, 0.6, facing);
        aCol += mix(aBase, vec3(0.99, 0.83, 0.76), 0.47) * aRing * uSpec * uHair * (0.22 + 0.46 * aT);
        // Keep the scene's light level (day, night) without its shading:
        // sun plus sky, where the playground's lights (2.3 + 1.6) are 1.
        // 0.74 matches the matte look's brightness after tone mapping.
        float aSky = 1.6;
        #if NUM_HEMI_LIGHTS > 0
        aSky = max(max(hemisphereLights[0].skyColor.r, hemisphereLights[0].skyColor.g), hemisphereLights[0].skyColor.b);
        #endif
        float aLevel = 0.74 * clamp((max(max(aC.r, aC.g), aC.b) + aSky) / 3.9, 0.3, 1.2);
        // Pick up local lanterns and coloured club lights without losing
        // the painted tones or letting a nearby bulb bleach the face.
        vec3 bounce = min(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, aBase * 1.35);
        outgoingLight = aCol * (aLevel + 0.07) + 0.14 * (bounce - aBase * aLevel);
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => (wear ? 'anime-wear' : nape ? 'anime-nape' : 'anime')
  return m
}

/** Which clothing zone a point of a body type is in, from its rest
 *  position (glTF y-up: Blender z is y). Arms by distance to the arm's
 *  axis in the A pose (48 degrees), the rest by height. */
const WEAR_GLSL = `uniform float uWear[8];
uniform vec3 uWearTop, uWearBottom;
uniform float uShX;
varying vec3 vRest;
float wearZone(vec3 g) {
  vec3 p = vec3(g.x, -g.z, g.y);
  float s = p.x < 0.0 ? -1.0 : 1.0;
  vec3 d = p - vec3(uShX * s, 0.005, 1.262);
  vec3 up = vec3(0.7431 * s, 0.0, -0.6691);
  float t = dot(d, up);
  if (p.z < 1.32 && t > -0.03 && length(d - up * t) < 0.095) return t < 0.14 ? 4.0 : t < 0.475 ? 5.0 : 0.0;
  // A crew neckline: skin inside the neck's own width, cloth over the shoulders.
  if (p.z > 1.275 && length(vec2(p.x, p.y - 0.01)) < 0.086) return 0.0;
  if (p.z > 1.36) return 0.0;
  if (p.z >= 1.07) return 1.0;
  if (p.z >= 0.97) return 2.0;
  if (p.z >= 0.84) return 3.0;
  if (p.z >= 0.6) return 6.0;
  if (p.z >= 0.1) return 7.0;
  return 0.0;
}
`

/** A part's own darker color, for colored line art. */
function lineTone(name: string, color: string) {
  const c = new THREE.Color(color).multiplyScalar(0.42)
  return WARM.has(name) ? c.lerp(new THREE.Color('#7a3030'), 0.35) : c
}

function makeMaterial(name: string, color: string, shading: Shading = 'lambert', anime?: AnimeLook, head: Avatar['gender'] | false = false, wear?: Wear, spring?: HairSpring, person?: PocketPerson): THREE.Material {
  // Body types wear painted clothes, which only the anime shading draws.
  if (wear) return animeMaterial(name, color, anime ?? STREET_LOOK, false, wear)
  if (shading === 'anime' && anime?.id === 'pocket' && name !== 'sweat') return pocketMaterial(name, color, head, WEAR_GLSL, undefined, undefined, spring, person)
  if (shading === 'anime' && anime && !DECALS.has(name) && !EYES.has(name)) return animeMaterial(name, color, anime, head)
  const lit = shading === 'standard' || shading === 'physical'
  if (lit && EYES.has(name)) return new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 })
  if (DECALS.has(name)) {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    if (name === 'blush') Object.assign(m, { transparent: true, opacity: 0.75, depthWrite: false })
    if (name === 'sweat') Object.assign(m, { transparent: true, opacity: 0.9 })
    return m
  }
  if (shading === 'toon') return new THREE.MeshToonMaterial({ color, gradientMap: ramp() })
  if (shading === 'standard') return new THREE.MeshStandardMaterial({ color, roughness: name === 'hair' ? 0.55 : 0.75 })
  if (shading === 'physical') {
    if (name === 'skin' || name === 'lips') return new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ff9a7a') })
    if (name === 'hair') return new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, sheen: 0.6, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4) })
    return new THREE.MeshPhysicalMaterial({ color, roughness: 0.85, sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25) })
  }
  return new THREE.MeshLambertMaterial({ color })
}

/** Ink outline: the mesh again, pushed out along its normals and drawn
 *  back faces only (the inverted hull trick). Shares skeleton and morphs. */
function outlineOf(mesh: THREE.Mesh, thickness: number, colors: string[] = ['#241c18']): THREE.Mesh {
  const ink = (color: string) => {
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position) + normalize(normal) * ${thickness.toFixed(5)};`)
    }
    mat.customProgramCacheKey = () => 'outline' + thickness
    return mat
  }
  const mat = colors.length > 1 ? colors.map(ink) : ink(colors[0])
  const sk = mesh as THREE.SkinnedMesh
  const o = sk.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, mat) : new THREE.Mesh(mesh.geometry, mat)
  if (sk.isSkinnedMesh) (o as unknown as THREE.SkinnedMesh).bind(sk.skeleton, sk.bindMatrix)
  o.position.copy(mesh.position)
  o.quaternion.copy(mesh.quaternion)
  o.scale.copy(mesh.scale)
  o.morphTargetInfluences = mesh.morphTargetInfluences
  o.morphTargetDictionary = mesh.morphTargetDictionary
  o.frustumCulled = false
  o.name = mesh.name + '_ink'
  return o
}

/** Vowels of a kana line, for lip shapes. */
const VOWEL: Record<string, FaceKey> = { a: 'aa', i: 'ih', u: 'ou', e: 'ee', o: 'oh' }
function vowelsOf(kana: string): FaceKey[] {
  const rows: [string, string][] = [
    ['あかさたなはまやらわがざだばぱぁゃ', 'a'],
    ['いきしちにひみりぎじぢびぴぃ', 'i'],
    ['うくすつぬふむゆるぐずづぶぷぅゅ', 'u'],
    ['えけせてねへめれげぜでべぺぇ', 'e'],
    ['おこそとのほもよろをごぞどぼぽぉょ', 'o'],
  ]
  const out: FaceKey[] = []
  for (const ch of kana) {
    const c = ch.charCodeAt(0) >= 0x30a1 && ch.charCodeAt(0) <= 0x30f6 ? String.fromCharCode(ch.charCodeAt(0) - 0x60) : ch
    const row = rows.find(([s]) => s.includes(c))
    if (row) out.push(VOWEL[row[1]])
    else if (c === 'ん' || c === 'っ') out.push('ou')
  }
  return out
}

/** Top-level parts in the model (Blender object names). */
const PART = /^(Hoops|Coat_[\w-]+|Cuffs_[\w-]+|Body|Body_[\w-]+|Skirt_[\w-]+|Dress_[\w-]+|HeadMesh|Face|Shoes|Hair_\w+|Beard_\w+|Top_\w+|Pants|Shorts|Skirt|Dress_skirt|Hood|Collar|Lapels|Strings|Glasses_\w+|Hat_\w+|Backpack|Backpack_[\w-]+)$/

/** Props in hand are drawn bigger than life, like the chibi hands. */
const PROP_SCALE = 1.7
const holdV = { hp: new THREE.Vector3(), fp: new THREE.Vector3(), s: new THREE.Vector3(), tip: new THREE.Vector3() }
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
/** The model's side-to-side axis (it faces +z), and a chair's seat height. */
const SIDE = new THREE.Vector3(1, 0, 0)
const FWD = new THREE.Vector3(0, 0, 1)
const UP = new THREE.Vector3(0, 1, 0)

/** How far into each flirting move at time t (s): a 14 s loop of leaning
 *  in, playing with her hair, reaching out to touch, and a laugh, each
 *  eased in and out. */
function flirtWeights(t: number) {
  const p = ((t % 14) + 14) % 14
  const bump = (a: number, b: number) => {
    if (p < a || p > b) return 0
    const e = Math.min(1, (p - a) / 0.7, (b - p) / 0.7)
    return e * e * (3 - 2 * e)
  }
  return { hair: bump(3, 6.5), touch: bump(7.5, 10.5), laugh: bump(11.5, 13.3) }
}
const SEAT_H = 0.47
/** 128 beats a minute, in radians a second for sin(): one bounce a beat. */
const BEAT = Math.PI * (128 / 60)

// Build a shoulder-relative pose once from this rig's first idle frame.
// The bag and the shoulder follow the chest, even as the walk twists it.
function strapPose(idle: THREE.AnimationClip) {
  const targets = new Map<string, THREE.Quaternion>()
  const parent = new THREE.Quaternion()
  for (const name of ['Hips', 'Spine', 'Spine1', 'Spine2', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']) {
    const track = idle.tracks.find((t) => t.name === name + '.quaternion')
    if (!track) continue
    const local = new THREE.Quaternion().fromArray(track.values)
    const rotate = (axis: THREE.Vector3, angle: number) => {
      const inParent = axis.clone().applyQuaternion(parent.clone().invert())
      local.premultiply(new THREE.Quaternion().setFromAxisAngle(inParent, angle))
    }
    if (name === 'RightArm') {
      rotate(SIDE, .044)
      rotate(FWD, -.23)
    } else if (name === 'RightForeArm') {
      rotate(SIDE, -1.756)
      rotate(UP, .966)
    } else if (name === 'RightHand') {
      // Close the palm around the webbing at (-.128, 1.16, .18).
      rotate(SIDE, -.361)
      rotate(FWD, .068)
      rotate(UP, .681)
    }
    if (name.startsWith('Right')) targets.set(name, local)
    parent.multiply(local)
  }
  return targets
}

export function Person3D({ avatar, taperBuzz = false, expression: expressionProp = 'neutral', talking: talkingProp = false, say, speed: speedProp = 0, gesture = null, gestureKey = 0, stance: stanceProp = 'Idle', castShadow = true, drive, freeze, portrait, url, parts, paint: paintOver, face: faceOver, shape, bones: bonesProp, timeScale = 1, shading = 'anime', outline = 0, anime = STREET_LOOK, onInfo, sit: sitProp = false, seatedRole, bite, dance: danceProp = null, jewelry, flirt = false, hold, sip = true, raise = false }: PersonProps) {
  const gltf = useGLTF(url ?? MODEL_FOR[avatar.gender] ?? MODEL_URL)
  // Each person gets its own skeleton and materials over shared geometry.
  const { root, faces, built, meshes, mixer, actions, boneMap } = useMemo(() => {
    const root = cloneSkinned(gltf.scene) as THREE.Group
    const faces: THREE.Mesh[] = []
    const built: THREE.Mesh[] = []
    // Each mesh with its part name (the Blender object) and material names.
    const meshes: { mesh: THREE.Mesh; part: string; mats: string[] }[] = []
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.frustumCulled = false
      hookLod(m)
      const part = (PART.test(m.name) ? m.name : m.parent?.name ?? m.name).replace(/\.\d+$/, '').replace(/_\d+$/, '')
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x.name.replace(/\.\d+$/, ''))
      meshes.push({ mesh: m, part, mats })
      if (part === 'Face') faces.push(m)
      if (m.morphTargetDictionary && 'sturdy' in m.morphTargetDictionary) built.push(m)
    })
    const mixer = new THREE.AnimationMixer(root)
    const boneMap = new Map<string, THREE.Object3D>()
    root.traverse((o) => void ((o as THREE.Bone).isBone && boneMap.set(o.name, o)))
    const actions = Object.fromEntries(gltf.animations.map((c) => [c.name, mixer.clipAction(c)])) as Record<Clip, THREE.AnimationAction>
    return { root, faces, built, meshes, mixer, actions, boneMap }
  }, [gltf])

  // Bone sizes: as given (playground), else the avatar's own tune.
  const { headSize, handSize, armSize, legSize } = avatar
  const bones = useMemo(() => bonesProp ?? tuneBones({ headSize, handSize, armSize, legSize }), [bonesProp, headSize, handSize, armSize, legSize])
  // A body type's leg length, under any bone sizes given.
  const typed = avatar.body && meshes.some((m) => m.part === 'Body_' + avatar.body) ? bodyTypeOf(avatar.gender, avatar.body) : undefined
  const legs = typed?.legs ?? 1
  const allBones = useMemo(() => {
    // Scale around the neck in the rig so hair, glasses and facial keys
    // stay aligned and material details retain their bind-space positions.
    const pocket = !url || url.split('?')[0] === MODEL_FOR[avatar.gender]
    if (legs === 1 && !pocket) return bones
    const out = { ...bones }
    if (pocket) {
      const scale = avatar.gender === 'woman' ? .69 : .72
      const head = out.Head ?? 1
      out.Head = typeof head === 'number' ? head * scale : [head[0] * scale, head[1] * scale, head[2] * scale]
    }
    for (const n of ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg']) {
      const b = out[n] ?? 1
      out[n] = typeof b === 'number' ? [b, b * legs, b] : [b[0], b[1] * legs, b[2]]
    }
    return out
  }, [legs, bones, url, avatar.gender])

  useEffect(() => {
    onInfo?.({
      clips: gltf.animations.map((c) => c.name),
      faceKeys: Object.keys(faces[0]?.morphTargetDictionary ?? {}),
      parts: [...new Set(meshes.map((m) => m.part))].sort(),
      bones: [...boneMap.keys()],
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf])

  const frozen = !!freeze
  const spring = useMemo(() => {
    const loose = avatar.hair === 'bob' || avatar.hair === 'short'
    return !frozen && anime?.id === 'pocket' && shading === 'anime' && loose && avatar.hat === 'none'
      ? new HairSpring() : undefined
  }, [anime?.id, shading, avatar.hair, avatar.hat, frozen])

  // The GLB starts with every body and hairstyle visible. Select and
  // paint the avatar before Three can draw the newly mounted clone.
  const look = JSON.stringify({ ...avatar, name: '', kana: '' })
  useLayoutEffect(() => {
    const has = (p: string) => meshes.some((m) => m.part === p)
    const on = parts ? new Set(parts) : partsFor(avatar, has)
    if (!parts && !jewelry && avatar.gender === 'woman' && (avatar.outfit === 'dress' || seatedRole === 'seatmate')) on.add('Hoops')
    const paint = { ...paintFor(avatar, anime?.id === 'pocket'), ...paintOver }
    const wear: Wear = { outfit: avatar.outfit, top: paint.top, bottom: paint.bottom, zones: zonesOf(avatar), legs: avatar.tights, shoulder: avatar.gender === 'woman' ? 0.142 : 0.152 }
    const person: PocketPerson = { face: faceNumbers(faceShape(avatar.gender, avatar.face), avatar.gender === 'woman' ? 1.35 : 1.1), shave: avatar.gender === 'man' && avatar.beard && avatar.beard !== 'none' ? 2.3 : 1, hem: 1 }
    const made = new Map<string, THREE.Material>()
    const mat = (name: string, head = false, dressed = false, beard = false, skirt = false) => {
      const key = (head ? name + '@head' : name) + (dressed ? '@dressed' : '') + (beard ? '@beard' : '') + (skirt ? '@skirt' : '')
      if (!made.has(key)) {
        const surface = anime?.id === 'pocket' && avatar.outfit === 'jacket' && name === 'top' ? 'coat' : name
        const material = head && taperBuzz && avatar.hair === 'buzz' && shading === 'anime'
          ? animeMaterial(name, paint.skin, anime, avatar.gender, undefined, paint.hair)
          : makeMaterial(surface, paint[name] ?? '#ff00ff', shading, anime, head ? avatar.gender : false, dressed ? wear : undefined, beard ? undefined : spring, skirt ? { ...person, hem: avatar.hem ?? 1 } : person)
        material.userData.character = true
        made.set(key, material)
      }
      return made.get(key)!
    }
    for (const { mesh, part, mats } of meshes) {
      mesh.visible = on.has(part)
      const head = part === 'HeadMesh'
      const dressed = part.startsWith('Body_')
      const beard = part.startsWith('Beard_')
      const skirt = part.startsWith('Skirt_') || part.startsWith('Dress_')
      mesh.material = mats.length > 1 ? mats.map((n) => mat(n, head, dressed, beard, skirt)) : mat(mats[0], head, dressed, beard, skirt)
      mesh.castShadow = castShadow && part !== 'Face'
    }
    // Ink outlines on everything shown but the face decals.
    const inks: THREE.Mesh[] = []
    if (outline > 0) {
      for (const { mesh, part, mats } of meshes) {
        if (!mesh.visible || part === 'Face' || mats.every((n) => DECALS.has(n) || EYES.has(n))) continue
        const inkColors = anime?.toneLine ? mats.map((n) => '#' + lineTone(n, paint[n] ?? '#888888').getHexString()) : undefined
        const o = outlineOf(mesh, outline / PERSON_SCALE, inkColors)
        mesh.parent?.add(o)
        inks.push(o)
      }
    }
    // Build: body shape keys on the body and the clothes over it.
    const fem = avatar.gender === 'woman' ? 1 : 0
    for (const m of built) {
      const d = m.morphTargetDictionary!
      const w = m.morphTargetInfluences!
      if (d.feminine !== undefined) w[d.feminine] = shape?.feminine ?? fem
      if (d.sturdy !== undefined) w[d.sturdy] = shape?.sturdy ?? (avatar.build === 'sturdy' ? 1 : 0)
      if (d.slim !== undefined) w[d.slim] = shape?.slim ?? (avatar.build === 'slim' ? 1 : 0)
    }
    return () => {
      made.forEach((m) => m.dispose())
      for (const o of inks) {
        o.removeFromParent()
        ;(o.material as THREE.Material).dispose()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look, meshes, spring, jewelry, seatedRole, taperBuzz, castShadow, parts?.join(), JSON.stringify(paintOver), shape?.feminine, shape?.sturdy, shape?.slim, shading, outline, anime?.id])

  // Only the single-strap backpack has this finger pose.
  const sling = useMemo(() => {
    const body = meshes.find(({ part }) => part === 'Body_' + avatar.body)?.mesh
    const grip = body?.morphTargetDictionary?.strapGrip
    if (!body?.morphTargetInfluences || grip === undefined || !actions.Idle) return null
    return { fingers: body.morphTargetInfluences, grip, targets: strapPose(actions.Idle.getClip()) }
  }, [actions, meshes, avatar.body])
  const carrying = useRef(0)

  // Body animation: idle/talk/walk loops, one-shot gestures on top.
  const state = useRef({ base: '' as Clip | '', gesture: null as THREE.AnimationAction | null })
  useEffect(() => {
    if (!gesture) return
    const a = actions[gesture]
    if (!a) return
    const s = state.current
    a.reset().setLoop(THREE.LoopOnce, 1)
    a.clampWhenFinished = false
    a.fadeIn(0.25).play()
    if (s.base) actions[s.base as Clip].fadeOut(0.25)
    s.gesture = a
    const done = (e: { action: THREE.AnimationAction }) => {
      if (e.action !== a) return
      s.gesture = null
      if (s.base) actions[s.base as Clip].reset().fadeIn(0.3).play()
      a.fadeOut(0.3)
    }
    mixer.addEventListener('finished', done)
    return () => mixer.removeEventListener('finished', done)
  }, [gesture, gestureKey, actions, mixer])

  const k = PERSON_SCALE * HEIGHT_SCALE[avatar.height]
  const seatDrop = 0.79 * legs * k - SEAT_H
  // Actors already seated when mounted should never fall into their
  // chairs. Later sit/stand transitions still ease from the current pose.
  const seated = useRef({ drop: sitProp ? seatDrop : 0, q0: new THREE.Quaternion(), q1: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion(), bent: new Map<THREE.Object3D, { base: THREE.Quaternion; out: THREE.Quaternion }>() })
  const face_ = useRef({ w: {} as Partial<Record<FaceKey, number>>, blinkAt: 0, blinkT: -1, gazeAt: 1, gaze: [0, 0] as [number, number], vowelT: 0, vowelI: 0, vowel: 'aa' as FaceKey, open: 0 })
  const vowels = useMemo(() => (say ? vowelsOf(say) : []), [say])
  // Each flirt starts at her own point in the loop.
  const flirtSeed = useMemo(() => Math.random() * 14, [])
  // The cigar or drink, and when they lift it.
  const held = useMemo(() => (hold ? makeHeld(hold) : null), [hold])
  const sipSeed = useMemo(() => Math.random() * 20, [])
  const sipW = useRef(0)
  const raiseW = useRef(0)
  const tilt = useRef(0)
  useLayoutEffect(() => {
    if (!held) return
    root.add(held.group)
    root.add(held.smoke)
    return () => held.dispose()
  }, [held, root])

  // Small on screen: draw the light version of every part (meshLod.ts).
  const farRef = useRef(false)
  useFrame(({ camera, size, clock }) => {
    buildQueued(clock.elapsedTime)
    const cam = camera as THREE.PerspectiveCamera
    root.getWorldPosition(lodV)
    const d = Math.max(0.1, cam.position.distanceTo(lodV))
    const px = cam.isPerspectiveCamera ? (PERSON_HEIGHT * size.height) / (2 * d * Math.tan((cam.fov * Math.PI) / 360)) : Infinity
    const far = px < (farRef.current ? FULL_PX : FULL_PX - 20)
    if (far === farRef.current) return
    farRef.current = far
    for (const { mesh } of meshes) mesh.userData.far = far
  })

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1)
    const t = clock.elapsedTime
    const d = drive?.() ?? {}
    const speed = d.speed ?? speedProp
    const talking = d.talking ?? talkingProp
    const stance = d.stance ?? stanceProp
    const expression = d.expression ?? expressionProp
    const sit = d.sit ?? sitProp
    const dance = d.dance === undefined ? danceProp : d.dance
    if (freeze && actions[freeze.clip]) {
      const a = actions[freeze.clip]
      if (state.current.base !== freeze.clip) {
        mixer.stopAllAction()
        a.reset().play()
        a.paused = true
        state.current.base = freeze.clip
      }
      a.time = freeze.t * a.getClip().duration
      mixer.update(0)
    } else {
    // Pick the loop.
    const want: Clip = speed > 0.15 ? 'Walk' : stance
    const s = state.current
    if (s.base !== want) {
      const next = actions[want]
      if (next) {
        next.reset().play()
        if (s.gesture) next.weight = 0
        else next.fadeIn(s.base ? 0.25 : 0)
        if (s.base) actions[s.base as Clip].fadeOut(0.25)
      }
      s.base = want
    }
    if (actions.Walk) actions.Walk.timeScale = want === 'Walk' ? Math.max(0.6, speed / 1.35) : 1
    mixer.update(dt * timeScale)
    }

    // Bone sizes (playground, body type leg length): after the clips,
    // which don't key scale.
    if (allBones) {
      for (const [name, k] of Object.entries(allBones)) {
        const b = boneMap.get(name)
        if (b) {
          if (typeof k === 'number') b.scale.setScalar(k)
          else b.scale.set(k[0], k[1], k[2])
        }
      }
    }

    // Sitting: bend the hips and knees over the clip, and sit down. A clip
    // that doesn't move the legs leaves last frame's bend on them, so put
    // the clip's pose back first (or the bends pile up).
    const seat = seated.current
    for (const [b, q] of seat.bent) if (b.quaternion.equals(q.out)) b.quaternion.copy(q.base)
    const acting = anime?.id === 'pocket' && !sit && !flirt && !dance && !held && !freeze && !gesture && !faceOver && speed < .15
    const carry = sling && avatar.backpack && !parts && !sit && !flirt && !held && !dance && !state.current.gesture
      && (portrait?.stride || (!portrait && (state.current.base === 'Idle' || state.current.base === 'Walk')))
    carrying.current = freeze ? (carry ? 1 : 0) : damp(carrying.current, carry ? 1 : 0, 14, dt)
    const gripping = !!sling && carrying.current > .001
    const bending = sit || flirt || !!dance || !!held || acting || !!portrait || gripping
    if (!bending) seat.bent.clear()
    let inv: THREE.Quaternion | null = null
    // Turn a bone by `angle` about an axis of the model's own (SIDE bends
    // forward and back, FWD tips to the side, UP twists).
    const turn = (b: THREE.Object3D | undefined, angle: number, axis: THREE.Vector3 = SIDE) => {
      if (!b?.parent || !angle) return
      if (!inv) {
        root.updateMatrixWorld(true)
        inv = root.getWorldQuaternion(seat.q0).invert()
      }
      let q = seat.bent.get(b)
      if (!q) seat.bent.set(b, (q = { base: new THREE.Quaternion(), out: new THREE.Quaternion() }))
      if (!b.quaternion.equals(q.out)) q.base.copy(b.quaternion)
      const pq = b.parent.getWorldQuaternion(seat.q1).premultiply(inv)
      const r = seat.q2.setFromAxisAngle(axis, angle)
      b.quaternion.premultiply(seat.q3.copy(pq).invert().multiply(r).multiply(pq))
      q.out.copy(b.quaternion)
      b.updateMatrixWorld(true)
    }
    if (sling) {
      const weight = gripping ? carrying.current : 0
      sling.fingers[sling.grip] = weight
      if (gripping) {
        for (const [name, target] of sling.targets) {
          const bone = boneMap.get(name)
          if (!bone) continue
          let pose = seat.bent.get(bone)
          if (!pose) seat.bent.set(bone, (pose = { base: new THREE.Quaternion(), out: new THREE.Quaternion() }))
          pose.base.copy(bone.quaternion)
          bone.quaternion.slerp(target, weight)
          pose.out.copy(bone.quaternion)
        }
      }
    }
    const attitude = expression === 'thinking' || expression === 'confused' ? .15 : expression === 'happy' ? -.09 : expression === 'annoyed' ? -.13 : 0
    tilt.current = damp(tilt.current, acting ? attitude : 0, 6, dt)
    if (portrait) {
      turn(boneMap.get('Spine1'), portrait.lean, FWD)
      const head = boneMap.get('Head')
      turn(head, portrait.yaw, UP)
      turn(head, portrait.tilt, FWD)
      turn(head, portrait.pitch)
      if (portrait.stride) {
        const man = avatar.gender === 'man'
        // Opposite shoulder and hip lead, with the back foot lifted off the ground.
        turn(boneMap.get('LeftUpLeg'), -.34)
        turn(boneMap.get('LeftUpLeg'), man ? -.121 : -.196, FWD)
        turn(boneMap.get('LeftLeg'), .14)
        turn(boneMap.get('LeftFoot'), .19)
        turn(boneMap.get('RightUpLeg'), .14)
        turn(boneMap.get('RightUpLeg'), man ? .079 : .151, FWD)
        turn(boneMap.get('RightLeg'), .34)
        turn(boneMap.get('RightFoot'), -.18)
        turn(boneMap.get('LeftArm'), man ? .27 : .13)
        turn(boneMap.get('LeftArm'), man ? .021 : .023, FWD)
        if (!gripping) {
          turn(boneMap.get('RightArm'), -.16)
          turn(boneMap.get('RightArm'), .063, FWD)
          turn(boneMap.get('LeftForeArm'), .103, FWD)
          turn(boneMap.get('LeftHand'), -.116, FWD)
          turn(boneMap.get('RightHand'), .101, FWD)
        }
        if (man) {
          turn(boneMap.get('LeftForeArm'), -.405)
          turn(boneMap.get('LeftForeArm'), -.627, FWD)
        }
      }
    } else if (acting && Math.abs(tilt.current) > .001) turn(boneMap.get('Head'), tilt.current, FWD)
    // Sitting bends the hips and knees over the clip.
    if (sit) {
      for (const s of ['Left', 'Right']) {
        turn(boneMap.get(`${s}UpLeg`), -Math.PI / 2)
        turn(boneMap.get(`${s}Leg`), Math.PI / 2)
      }
      if (bite) {
        const lift = bite.current
        turn(boneMap.get('Spine'), 0.08 + lift * 0.09)
        turn(boneMap.get('Head'), 0.16 + lift * 0.04)
        turn(boneMap.get('RightArm'), -0.68 - lift * 0.26)
        turn(boneMap.get('RightArm'), -0.16, FWD)
        turn(boneMap.get('RightForeArm'), -1.15 - lift * 0.74)
        turn(boneMap.get('RightForeArm'), -0.31, FWD)
        turn(boneMap.get('RightForeArm'), 0.28, UP)
        turn(boneMap.get('RightHand'), 0.53)
        turn(boneMap.get('LeftArm'), -1.04)
        turn(boneMap.get('LeftForeArm'), -0.56)
        turn(boneMap.get('LeftHand'), 0.2)
      } else if (seatedRole === 'driver') {
        // Left and right hands at nine and three. Bend the elbows
        // first, then lift the arms toward the steering wheel.
        for (const side of ['Left', 'Right']) {
          turn(boneMap.get(side + 'Arm'), -0.52)
          turn(boneMap.get(side + 'Arm'), side === 'Left' ? -0.25 : 0.25, FWD)
          turn(boneMap.get(side + 'ForeArm'), -1.29)
        }
        turn(boneMap.get('Head'), 0.28 * (d.glance ?? 0), UP)
      } else if (seatedRole === 'passenger') {
        // Keep forearms over the lap, clear of the shared armrests.
        for (const side of ['Left', 'Right']) {
          turn(boneMap.get(side + 'Arm'), -0.24)
          turn(boneMap.get(side + 'Arm'), side === 'Left' ? -0.24 : 0.24, FWD)
          turn(boneMap.get(side + 'ForeArm'), -.84)
          turn(boneMap.get(side + 'ForeArm'), side === 'Left' ? -0.64 : 0.64, UP)
        }
      } else if (seatedRole === 'seatmate') {
        const glance = d.glance ?? 0
        turn(boneMap.get('Spine'), 0.38 * glance, UP)
        turn(boneMap.get('Spine1'), 0.3 * glance, UP)
        turn(boneMap.get('Head'), 0.735 * glance, UP)
        // Let the eyes complete the turn. Tilt about her own sightline
        // as she leans in, with a small nod during speech.
        const yaw = 1.415 * glance
        const pitch = -.045 * glance + (talking ? .024 : .01) * Math.sin(t * 2.1)
        const roll = (.145 + .016 * Math.sin(t * 1.3)) * glance
        turn(boneMap.get('Head'), pitch * Math.cos(yaw) + roll * Math.sin(yaw), SIDE)
        turn(boneMap.get('Head'), roll * Math.cos(yaw) - pitch * Math.sin(yaw), FWD)
        for (const side of ['Left', 'Right']) {
          turn(boneMap.get(side + 'Arm'), -0.27)
          turn(boneMap.get(side + 'Arm'), side === 'Left' ? -0.18 : 0.18, FWD)
          turn(boneMap.get(side + 'ForeArm'), -.89)
          turn(boneMap.get(side + 'ForeArm'), side === 'Left' ? -.45 : .45, UP)
        }
      }
      // Hips down to the seat (hip to ankle is 0.79 m in the model).
      seat.drop = damp(seat.drop, seatDrop, 10, dt)
    } else seat.drop = damp(seat.drop, 0, 10, dt)
    if (flirt) {
      const w = flirtWeights(t + flirtSeed)
      const deg = Math.PI / 180
      const bone = (n: string) => boneMap.get(n)
      // Leaning in, head on one side; back for a laugh.
      turn(bone('Spine'), (7 - 9 * w.laugh) * deg)
      turn(bone('Spine1'), (6 - 6 * w.laugh) * deg)
      turn(bone('Head'), (14 * (1 - w.laugh) * (1 - 0.5 * w.hair)) * deg, FWD)
      turn(bone('Head'), (-4 - 12 * w.laugh) * deg)
      turn(bone('Spine'), 5 * Math.sin((t + flirtSeed) * 0.9) * deg, FWD)
      // Playing with her hair: the left hand up by her ear.
      if (w.hair > 0.001) {
        turn(bone('LeftArm'), 68 * w.hair * deg, FWD)
        turn(bone('LeftArm'), -35 * w.hair * deg)
        turn(bone('LeftForeArm'), 140 * w.hair * deg, FWD)
      }
      // Reaching out to touch your arm.
      if (w.touch > 0.001) {
        turn(bone('RightArm'), -55 * w.touch * deg)
        turn(bone('RightArm'), 12 * w.touch * deg, UP)
        turn(bone('RightForeArm'), -25 * w.touch * deg)
      }
      // A laugh: a hand to her chest.
      if (w.laugh > 0.001) {
        turn(bone('RightArm'), 20 * w.laugh * deg, FWD)
        turn(bone('RightArm'), -30 * w.laugh * deg)
        turn(bone('RightForeArm'), -90 * w.laugh * deg)
        turn(bone('RightForeArm'), 60 * w.laugh * deg, UP)
      }
    }
    if (dance && !flirt && !sit && speed <= 0.15) {
      const beat = t * BEAT + dance.ph
      const pump = Math.max(0, Math.sin(beat))
      const sway = Math.sin(beat * 0.5)
      const bone = (n: string) => boneMap.get(n)
      if (dance.style < 4) {
        turn(bone('Spine'), 0.08 * sway, FWD)
        turn(bone('Spine1'), 0.06 * pump)
        turn(bone('Head'), 0.12 * pump)
      }
      if (dance.style === 0) {
        // Both hands in the air, pumping on the beat.
        turn(bone('LeftArm'), 2.4 + 0.3 * pump, FWD)
        turn(bone('RightArm'), -2.4 - 0.3 * pump, FWD)
        turn(bone('LeftForeArm'), -0.4 * pump, FWD)
        turn(bone('RightForeArm'), 0.4 * pump, FWD)
      } else if (dance.style === 1) {
        // One fist punching the air, the other hand loose.
        turn(bone('RightArm'), -1.7 - 1.0 * pump, FWD)
        turn(bone('RightForeArm'), 0.5 - 0.5 * pump, FWD)
        turn(bone('LeftArm'), 0.25 + 0.15 * sway, FWD)
        turn(bone('LeftArm'), -0.5)
      } else if (dance.style === 2) {
        // Elbows in, forearms up, rocking side to side.
        for (const [s, k] of [['Left', 1], ['Right', -1]] as const) {
          turn(bone(`${s}Arm`), -0.7 - 0.25 * pump)
          turn(bone(`${s}Arm`), k * (0.35 + 0.15 * sway), FWD)
          turn(bone(`${s}ForeArm`), -1.1)
        }
        turn(bone('Hips'), 0.12 * sway, FWD)
      } else if (dance.style === 4 || dance.style === 5) {
        // Salsa with a partner, face to face in closed hold: quick, quick,
        // slow (steps on 1 2 3, 5 6 7) as a hip sway and a small bounce.
        // 4 leads (left hand up holding hers, right hand on her back), 5
        // follows (right hand up in his, left on his shoulder) and every
        // eight bars or so spins under his arm.
        const bar = t * (180 / 60 / 8) + dance.ph * 0.37
        const q = (bar % 1) * 8
        const step = q < 3 ? Math.sin((q % 1) * Math.PI) : q < 4 ? 0 : q < 7 ? Math.sin((q % 1) * Math.PI) : 0
        const side = q < 4 ? 1 : -1
        turn(bone('Hips'), 0.14 * side * step, FWD)
        turn(bone('Spine'), -0.1 * side * step, FWD)
        const lead = dance.style === 4
        const up = lead ? 'Left' : 'Right'
        const low = lead ? 'Right' : 'Left'
        const k = lead ? 1 : -1
        const cycle = (bar / 8) % 1
        const spin = !lead && cycle < 0.06 ? cycle / 0.06 : 0
        const e = spin * spin * (3 - 2 * spin)
        if (e > 0) turn(bone('Hips'), e * Math.PI * 2, UP)
        turn(bone(`${up}Arm`), -0.8 - 0.9 * Math.sin(e * Math.PI))
        turn(bone(`${up}Arm`), k * (0.55 + 0.8 * Math.sin(e * Math.PI)), FWD)
        turn(bone(`${up}ForeArm`), -1.2 + 0.8 * Math.sin(e * Math.PI))
        turn(bone(`${low}Arm`), -1.0 + 0.6 * Math.sin(e * Math.PI))
        turn(bone(`${low}Arm`), -k * 0.25, FWD)
        turn(bone(`${low}ForeArm`), lead ? -0.7 : -0.45)
      } else if (dance.style === 6) {
        // Salsa on your own (a shine, or the lesson's lines): the basic
        // step as a hip sway, elbows bent, hands loose.
        const q = ((t * (180 / 60) + dance.ph) % 8 + 8) % 8
        const step = q % 4 < 3 ? Math.sin((q % 1) * Math.PI) : 0
        const side = q < 4 ? 1 : -1
        turn(bone('Hips'), 0.16 * side * step, FWD)
        turn(bone('Spine'), -0.12 * side * step, FWD)
        for (const [s, k] of [['Left', 1], ['Right', -1]] as const) {
          turn(bone(`${s}Arm`), -0.3 - 0.1 * step)
          turn(bone(`${s}Arm`), -k * 0.15, FWD)
          turn(bone(`${s}ForeArm`), -0.9)
        }
      } else {
        // The DJ: a hand holding the headphones to one ear, the other on
        // the mixer, nodding hard.
        turn(bone('LeftArm'), 2.0, FWD)
        turn(bone('LeftForeArm'), -2.0, FWD)
        turn(bone('RightArm'), -0.9 - 0.15 * pump)
        turn(bone('RightForeArm'), -0.5)
        turn(bone('Head'), 0.12 * pump)
      }
    }
    // Holding a cigar or a drink: forearm up, hand by the chest; now and
    // then a puff or a sip, the hand to the mouth (not mid-sentence).
    const holding = !!held && !dance && !flirt && (speed <= 0.15 || hold === 'coffee' || hold === 'coffees')
    if (held) held.group.visible = held.smoke.visible = holding
    if (holding && held) {
      const P = 10 + (sipSeed % 6)
      const u = (t + sipSeed) % P
      const ease = (x: number) => x * x * (3 - 2 * x)
      const lift = u < 0.7 ? ease(u / 0.7) : u < 2.2 ? 1 : u < 2.9 ? 1 - ease((u - 2.2) / 0.7) : 0
      sipW.current = damp(sipW.current, talking || speed > 0.15 || !sip ? 0 : lift, 14, dt)
      const w = sipW.current
      raiseW.current = damp(raiseW.current, raise ? 1 : 0, 6, dt)
      const r = raiseW.current
      const bone = (n: string) => boneMap.get(n)
      turn(bone('RightArm'), -0.35 - 0.55 * w - 0.75 * r)
      turn(bone('RightArm'), 0.12 + 0.3 * w, FWD)
      turn(bone('RightForeArm'), -1.35 - 0.85 * w + 0.7 * r)
      if (held.tip === null) turn(bone('Head'), -0.18 * w)
      // Into the palm, upright whatever the hand's doing.
      root.updateMatrixWorld(true)
      const hand = bone('RightHand')
      const fore = bone('RightForeArm')
      if (hand && fore) {
        const v = holdV
        const hp = hand.getWorldPosition(v.hp)
        const dir = fore.getWorldPosition(v.fp).sub(hp).negate().normalize()
        const s = root.getWorldScale(v.s).x
        hp.addScaledVector(dir, 0.045 * PERSON_SCALE)
        held.group.position.copy(root.worldToLocal(hp))
        held.group.scale.setScalar((PROP_SCALE * PERSON_SCALE) / s)
        held.group.quaternion.identity()
        if (held.tip) {
          held.group.updateMatrixWorld(true)
          held.tip.getWorldPosition(v.tip)
          stepSmoke(held, root.worldToLocal(v.tip), 1 / s, dt, t)
        }
      }
    }
    root.position.y = 0.79 * (legs - 1) * k - seat.drop

    if (spring) {
      const head = boneMap.get('Head')
      if (head) spring.step(head, dtRaw)
    }

    // Face.
    if (!faces.length) return
    const f = face_.current
    const target: Partial<Record<FaceKey, number>> = { ...(faceOver ?? EXPRESSIONS[expression]) }
    // Keep eye contact through a spoken smile. A laugh still closes
    // the eyes fully, and natural blinks run over both expressions.
    if (bite) {
      target.happy = 0.2 + bite.current * 0.7
      target.mouthO = Math.max(0, bite.current * 4 - 3) * 0.8
    }
    if (!bite && !faceOver && anime?.id === 'pocket' && expression === 'happy') {
      // Let the smile lift the cheeks a little while keeping the eyes open.
      target.happy = .085
      target.smile = .78
      target.laugh = .22
      target.browUp = .21
      if (portrait && avatar.gender === 'man') {
        target.browUp = .18
        target.browAngry = .21
      }
    }
    if (seatedRole === 'seatmate' && expression === 'happy') {
      target.happy = .135
      target.browUp = .18
      target.smile = .93
      target.laugh = .07
    } else if (seatedRole && expression === 'happy') {
      target.happy = 0.06
      target.browUp = 0.2
    }
    // Blink every few seconds (not while eyes are already closed in a smile).
    if (!f.blinkAt) f.blinkAt = t + 1.5 + Math.random() * 2
    if (t > f.blinkAt && f.blinkT < 0) {
      f.blinkT = 0
      f.blinkAt = t + 2 + Math.random() * 3.5
    }
    if (f.blinkT >= 0) {
      f.blinkT += dt
      const b = f.blinkT < 0.07 ? f.blinkT / 0.07 : Math.max(0, 1 - (f.blinkT - 0.07) / 0.09)
      if (f.blinkT > 0.16) f.blinkT = -1
      const happy = target.happy ?? 0
      target.blink = Math.max(target.blink ?? 0, b * (1 - happy) * (1 - 0.6 * (target.halfLid ?? 0)))
    }
    // Small glances.
    if (t > f.gazeAt) {
      f.gazeAt = t + 1.2 + Math.random() * 3
      f.gaze = Math.random() < 0.55 ? [0, 0] : [(Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4]
    }
    const contact = seatedRole === 'seatmate' ? d.glance ?? 0 : 0
    const gx = portrait ? portrait.gaze + f.gaze[0] * .14 : f.gaze[0] * (1 - .78 * contact) + .86 * contact
    const gy = portrait ? f.gaze[1] * .12 : f.gaze[1] * (1 - .78 * contact) + .085 * contact
    target.lookLeft = (target.lookLeft ?? 0) + Math.max(0, gx)
    target.lookRight = (target.lookRight ?? 0) + Math.max(0, -gx)
    target.lookUp = (target.lookUp ?? 0) + Math.max(0, gy)
    target.lookDown = (target.lookDown ?? 0) + Math.max(0, -gy)
    // Gaze keys move the iris within the open lids. Fade them out on
    // closure so a blink or laugh cannot push the iris past the lash.
    if (anime?.id === 'pocket') {
      const open = Math.max(0, 1 - (target.blink ?? 0) - (target.happy ?? 0) - 0.6 * (target.halfLid ?? 0))
      for (const key of ['lookLeft', 'lookRight', 'lookUp', 'lookDown'] as const) target[key] = Math.min(1, target[key] ?? 0) * open
    }
    // Lips: one vowel per mora, about 8 a second.
    f.open = damp(f.open, talking ? 1 : 0, 12, dt)
    if (talking) {
      f.vowelT -= dt
      if (f.vowelT <= 0) {
        f.vowelT = 0.1 + Math.random() * 0.06
        f.vowel = vowels.length ? vowels[f.vowelI++ % vowels.length] : VISEMES[Math.floor(Math.random() * VISEMES.length)]
        // Now and then the mouth closes between words.
        if (Math.random() < 0.15) f.vowel = 'blink'
      }
    }
    if (f.open > 0.01) {
      for (const k of MOUTH_KEYS) if (target[k]) target[k] = target[k]! * (1 - 0.65 * f.open)
      if (f.vowel !== 'blink') target[f.vowel] = (target[f.vowel] ?? 0) + 0.85 * f.open
    }
    // The face is split by material; every piece has the same keys.
    const cur = f.w
    for (const key of Object.keys(faces[0].morphTargetDictionary ?? {}) as FaceKey[]) {
      const goal = Math.min(1, target[key] ?? 0)
      const speedK = key === 'blink' || VISEMES.includes(key) ? 40 : 9
      cur[key] = damp(cur[key] ?? goal, goal, speedK, dt)
    }
    for (const m of faces) {
      const d = m.morphTargetDictionary!
      const w = m.morphTargetInfluences!
      for (const k in d) w[d[k]] = cur[k as FaceKey] ?? 0
    }
  })

  // Jewelry: hung on the head and neck bones once the person is in the
  // scene, placed from the head's size in its rest pose.
  const jewels = useRef<{ done: boolean; wait: number; made: THREE.Object3D[] }>({ done: false, wait: 0, made: [] })
  useEffect(() => {
    const j = jewels.current
    j.done = false
    j.wait = 0
    return () => {
      for (const o of j.made) {
        o.parent?.remove(o)
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        ;(m.material as THREE.Material | undefined)?.dispose()
      }
      j.made = []
    }
  }, [jewelry, root])
  useFrame(() => {
    const j = jewels.current
    if (!jewelry || j.done || !root.parent) return
    // The head's skinned bounds are only right once the skeleton has been
    // drawn in its pose, so wait a few frames.
    if (++j.wait < 3) return
    j.done = true
    const head = boneMap.get('Head')
    const neck = boneMap.get('Neck') ?? head
    const headMesh = meshes.find((m) => m.part === 'HeadMesh')?.mesh
    if (!head || !neck || !headMesh) return
    root.updateWorldMatrix(true, true)
    // Measured square to the person, not to the room: a box square to the
    // room is too wide round a head turned in it, and the earrings floated.
    const skinned = headMesh as THREE.SkinnedMesh
    if (skinned.isSkinnedMesh) skinned.computeBoundingBox()
    else headMesh.geometry.computeBoundingBox()
    const own = (skinned.isSkinnedMesh ? skinned.boundingBox : headMesh.geometry.boundingBox)!
    const box = own.clone().applyMatrix4(root.matrixWorld.clone().invert().multiply(headMesh.matrixWorld))
    const size = box.getSize(new THREE.Vector3()).multiply(root.getWorldScale(new THREE.Vector3()))
    const c = root.localToWorld(box.getCenter(new THREE.Vector3()))
    const rootQ = root.getWorldQuaternion(new THREE.Quaternion())
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(rootQ)
    const gold = new THREE.MeshStandardMaterial({ color: jewelry, roughness: 0.2, metalness: 1 })
    const hang = (bone: THREE.Object3D, mesh: THREE.Mesh, at: THREE.Vector3, worldQ = new THREE.Quaternion()) => {
      bone.updateWorldMatrix(true, false)
      const bq = bone.getWorldQuaternion(new THREE.Quaternion())
      const bs = bone.getWorldScale(new THREE.Vector3())
      mesh.position.copy(bone.worldToLocal(at.clone()))
      mesh.quaternion.copy(bq.invert().multiply(worldQ))
      mesh.scale.set(1 / bs.x, 1 / bs.y, 1 / bs.z)
      bone.add(mesh)
      j.made.push(mesh)
    }
    const r = size.y * 0.035
    for (const s of [-1, 1]) {
      const ear = c.clone().addScaledVector(right, (s * size.x) / 2 * 0.93).add(new THREE.Vector3(0, -size.y * 0.18, 0))
      hang(head, new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), gold), ear)
    }
    const throat = new THREE.Vector3(c.x, c.y - size.y * 0.76, c.z)
    hang(neck, new THREE.Mesh(new THREE.TorusGeometry(size.x * 0.2, r * 0.45, 6, 24), gold), throat, rootQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(SIDE, Math.PI / 2 - 0.35)))
  })

  // Longer or shorter legs move the feet; the person is lifted back onto
  // the floor (hip to ankle is 0.79 m in the model) in the frame loop.
  return <primitive object={root} scale={k} />
}
