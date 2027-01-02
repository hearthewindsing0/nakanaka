import * as THREE from 'three'
import type { Avatar } from '../avatar'
import type { Wear } from './Person3D'

// Bind-space coordinates keep the fabric and the painted cheeks attached to
// the model as it walks. Suppress fine patterns beyond conversation range.
const facePaint = `
  vec3 p = vRest - vec3(0., 1.5, 0.);
  vec2 q = vec2(abs(p.x), p.y);
  float front = smoothstep(.035, .115, p.z);
  vec2 cheek = (q - vec2(.079,-.044)) / vec2(.052,.033);
  vec2 socket = (q - vec2(.051,-.003)) / vec2(.044,.021);
  vec2 nose = (q - vec2(0.,-.057)) / vec2(.023,.018);
  float warmth = exp(-dot(cheek,cheek)) + .35 * exp(-dot(nose,nose));
  diffuseColor.rgb *= 1. - front * (
    warmth * vec3(.0,.192,.155) + exp(-dot(socket,socket)) * vec3(.34,.48,.54)
    + smoothstep(.022,.105,p.y) * .27);
  // Soft shadows in the smile creases and under the lower lip.
  vec2 dimple = (q-vec2(.05,-.085))/vec2(.010,.010);
  vec2 chin = (q-vec2(0.,-.119))/vec2(.029,.011);
  diffuseColor.rgb *= 1. - front * (.39*exp(-dot(dimple,dimple)) + .26*exp(-dot(chin,chin)));
  vec2 concha = (q-vec2(.140,-.021))/vec2(.016,.024);
  diffuseColor.rgb *= 1. - vec3(.41,.57,.62) * exp(-dot(concha,concha));
  diffuseColor.rgb *= 1. - .14 * smoothstep(.125,.155,q.x);
`

// The jaw shadow follows the chin and fades out before the cheekbones.
// Keep the grain in rest space so it moves with the face.
const jawShadow = `
  float beardLine = -.111 + .061*smoothstep(.047,.123,q.x);
  float jaw = (1.-smoothstep(beardLine-.023,beardLine+.027,p.y))*smoothstep(-.036,.042,p.z);
  vec2 upperLip = (q-vec2(.017,-.084))/vec2(.023,.008);
  float shave = jaw + .45*front*exp(-dot(upperLip,upperLip));
  outgoingLight *= 1.-min(vec3(.62),uShave*shave*(vec3(.197,.139,.124)+.221*grain*nearView));
  vec2 cleft = (q-vec2(.002,-.152))/vec2(.004,.011);
  outgoingLight *= 1.-.135*front*exp(-dot(cleft,cleft));
`

const eyeShadow = `
  vec2 corner = (q-vec2(.078,.001+(.074-q.x)*-.22))/vec2(.025,.011);
  vec2 lidFold = (q-vec2(.051,.004))/vec2(.034,.009);
  float shadow = .76*exp(-dot(corner,corner)) + .41*exp(-dot(lidFold,lidFold));
  outgoingLight *= 1.-front*shadow*vec3(.36,.52,.45);
  outgoingLight *= 1.-front*warmth*vec3(.0,.161,.103);
`

// Parameter space is shared by all expressions. Shade inside the lid
// and around the iris rather than painting highlights onto the skull.
const relief: Record<string, string> = {
  sclera: `
    float lid = smoothstep(0.,.60,vPatch.y);
    outgoingLight *= vec3(.75,.535,.38);
    outgoingLight *= (.30 + .70*lid) * (1.-.52*pow(abs(vPatch.x*2.-1.),3.));
    outgoingLight += vec3(.093,.071,.054)*pow(gloss,21.)*lid;`,
  iris: `
    vec2 eye = vPatch * 2. - 1.;
    float edgeFade = (1.-pow(abs(eye.x),4.))*(1.-pow(abs(eye.y),6.));
    float fibres = sin(27.*atan(eye.y,eye.x+.0001));
    outgoingLight *= .10 + (3.30+.31*fibres)*vPatch.y*edgeFade;
    outgoingLight += vec3(.027,.020,.014)*smoothstep(.42,.87,vPatch.y)*edgeFade;
    outgoingLight += vec3(.06,.041,.034)*pow(gloss,24.);`,
  pupil: 'outgoingLight *= .46;',
  eyeShine: 'outgoingLight = vec3(1.45,1.23,.97);',
  lid: 'outgoingLight *= vec3(.69,.46,.34);',
  blush: `
    vec2 rosy = vPatch*2.-1.;
    diffuseColor.a *= pow(max(0.,1.-dot(rosy,rosy)),2.);`,
  teeth: `
    float cuts = pow(abs(cos((vPatch.x-.5)*18.85)),10.);
    outgoingLight *= vec3(1.,.81,.66)*(.49+.55*smoothstep(0.,.88,vPatch.y));
    outgoingLight *= 1.-.47*cuts*vPatch.y-.45*pow(abs(vPatch.x*2.-1.),3.);`,
  mouth: `
    outgoingLight *= vec3(.36,.25,.22) + vec3(.29,.17,.10)*vPatch.y;
    outgoingLight *= .43+.57*sin(3.14*vPatch.x);`,
  tongue: 'outgoingLight *= vec3(.73,.57,.42);',
  brow: `
    float comb = sin(vPatch.x*122. - vPatch.y*9.*sign(vRest.x));
    outgoingLight *= (.92+.82*wrap)*(.97+.086*comb);
    outgoingLight += vec3(.026,.018,.015)*pow(gloss,8.);`,
  lips: `
    outgoingLight *= vec3(1.79,1.43,1.19)*(1.-.39*vPatch.y);
    outgoingLight *= .67+.43*sin(3.14*vPatch.x);`,
  lowerLip: `
    // Broken highlights follow the volume of the moving lower lip.
    vec2 shine = (vPatch-vec2(.46,.47))/vec2(.13,.159);
    float glossBand = exp(-dot(shine,shine))*(.72+.28*cos(vPatch.x*123.));
    outgoingLight *= vec3(1.10,.79,.64)*(.57+.62*sin(vPatch.y*2.49));
    outgoingLight += vec3(.235,.14,.12)*glossBand*(.44+.56*wrap);`,
}

// Differentiate the yarn before bending the rows. The derivative of
// an already curved stitch can vanish at the edge and produce moiré.
const weave = `
  float arm = smoothstep(.15,.19,abs(vRest.x))*smoothstep(.92,1.,vRest.y);
  vec2 yarn = mix(vec2(vRest.x+.17*vRest.z,vRest.y),
                  vec2(abs(vRest.x)*.67+vRest.y*.74+.42*vRest.z,
                       abs(vRest.x)*.74-vRest.y*.67),arm);
  float footprint = max(length(dFdx(vRest)),length(dFdy(vRest)));
  float detail = 1.-smoothstep(.0015,.0031,footprint);
  // The columns follow the waist and gently splay toward the hem.
  float rib = yarn.x*865. / (1.+.27*(1.-smoothstep(.54,.96,vRest.y)));
  float row = yarn.y*1610.;
  float ribs = detail*(1.-smoothstep(1.26,2.86,fwidth(rib)));
  float stitches = ribs*(1.-smoothstep(1.1,2.6,fwidth(row)));
  float knit = ribs*(.18*cos(rib)+.053*cos(rib*2.)) + stitches*.13*sin(row+1.65*sin(rib));
  // Fine diagonal weft in the canvas and denim.
  float bias = dot(yarn,vec2(1790.,-1230.));
  float twill = .115*cos(bias)*detail*(1.-smoothstep(1.,2.8,fwidth(bias)));
  diffuseColor.rgb *= 1. + cloth*mix(twill,knit,ribbed);
`

/** Small angular displacement in the head's local space. Head turns
 *  move the roots immediately. The free ends catch up on a damped spring. */
export class HairSpring {
  readonly angle = new THREE.Vector3()
  private readonly velocity = new THREE.Vector3()
  private readonly turn = new THREE.Vector3()
  private readonly oldVelocity = new THREE.Vector3()
  private readonly previous = new THREE.Quaternion()
  private readonly current = new THREE.Quaternion()
  private readonly delta = new THREE.Quaternion()
  private ready = false

  step(head: THREE.Object3D, dt: number) {
    head.getWorldQuaternion(this.current)
    if (!this.ready || dt <= 0 || dt > .15) {
      this.angle.set(0, 0, 0)
      this.velocity.set(0, 0, 0)
    } else {
      const q = this.delta.copy(this.current).invert().multiply(this.previous)
      // Treat each frame as a constant-rate turn. Skip teleports and
      // take the short arc even when the quaternion changes sign.
      const rate = Math.abs(q.w) > .94 ? Math.sign(q.w) * 1.5 / dt : 0
      this.turn.set(q.x, q.y, q.z).multiplyScalar(rate)

      // Integrate the driven spring analytically, including the turn
      // throughout the frame so a low refresh rate keeps the same lag.
      const damping = 12, frequency = 17
      const stiffness = damping ** 2 + frequency ** 2
      const decay = Math.exp(-damping * dt)
      const c = decay * Math.cos(frequency * dt)
      const s = decay * Math.sin(frequency * dt) / frequency
      const rest = 1 - (c + damping * s)
      this.oldVelocity.copy(this.velocity)
      this.velocity.multiplyScalar(c - damping * s)
        .addScaledVector(this.angle, -stiffness * s)
        .addScaledVector(this.turn, -rest)
      this.angle.multiplyScalar(c + damping * s)
        .addScaledVector(this.oldVelocity, s)
        .addScaledVector(this.turn, s + 2 * damping * rest / stiffness)
        .clampLength(0, .118)
    }
    this.previous.copy(this.current)
    this.ready = true
  }
}

// Bends the one head into this person's face (faces.ts). Everything on
// the head goes through the same bend, so the eyes stay in their sockets.
const faceWarp = `
  {
    vec3 p = transformed - vec3(0.,1.5,0.);
    float s = p.x < 0. ? -1. : 1.;
    float up = smoothstep(-.21,-.165,p.y);
    float front = smoothstep(.0,.08,p.z) * up;
    vec2 e = vec2(abs(p.x)-.051, p.y+.003);
    vec2 eg = e/vec2(.043,.034);
    float eye = exp(-dot(eg,eg)) * front * uFaceOn;
    vec2 bg = (vec2(abs(p.x)-.055, p.y-.042))/vec2(.05,.02);
    float brow = exp(-dot(bg,bg)) * front * uFaceOn;
    vec2 ng = vec2(p.x, p.y+.056)/vec2(.026,.026);
    float nose = exp(-dot(ng,ng)) * front;
    vec2 mg = vec2(p.x, p.y+.093)/vec2(.05,.019);
    float mouth = exp(-dot(mg,mg)) * front;
    vec2 cg = vec2(abs(p.x)-.086, p.y+.062)/vec2(.042,.042);
    float cheek = exp(-dot(cg,cg)) * front;
    float jaw = (1.-smoothstep(-.125,-.03,p.y)) * up * smoothstep(-.09,.0,p.z);
    float chin = (1.-smoothstep(-.15,-.075,p.y)) * front;
    vec3 d = vec3(0.);
    d.x += p.x*(uFaceA.w*.055*up + uFaceA.x*.12*jaw);
    d.y -= uFaceA.y*.017*chin;
    d += vec3(s*.010,0.,.006)*uFaceA.z*cheek;
    d.xy += e*vec2(s,1.)*vec2(.20*uFaceB.x, .20*uFaceB.x+.30*uFaceB.w)*eye;
    d.y += e.x*uFaceB.y*.24*eye;
    d.x += s*uFaceB.z*.0065*eye;
    d.y += uFaceC.x*.0075*brow + (abs(p.x)-.055)*uFaceB.y*.12*brow;
    d.x += p.x*uFaceC.y*.30*nose;
    d.z += uFaceC.y*.007*nose;
    d.x += p.x*uFaceC.z*.20*mouth;
    d.y += (p.y+.093)*uFaceC.w*.55*mouth;
    transformed += d;
  }
`

const hairBend = `
  vec3 local = position - vec3(0.,1.5,0.);
  float ends = 1.-smoothstep(-.176,-.037,local.y);
  float fringe = smoothstep(.143,.183,local.z)*(1.-smoothstep(.04,.15,local.y));
  float wave = smoothstep(.158,.205,length(local))*smoothstep(.04,.14,local.y);
  float freedom = max(ends,max(.33*fringe,.22*wave));
  transformed += freedom * cross(uHairLag,local);
`

// Let neighbouring locks share the broad highlight on the crown. Keep
// the original normals on the underside of curls and behind the ears.
const hairNormal = `
  #include <beginnormal_vertex>
  vec3 fromHead = position - vec3(0.,1.5,0.);
  fromHead.y = max(-.033,fromHead.y);
  vec3 shell = normalize(fromHead);
  float outer = smoothstep(-.63,.31,dot(shell,objectNormal));
  float blend = uv.x > 9. ? .61 : .70;
  objectNormal = normalize(mix(objectNormal,shell,blend*outer));
`

// The derivative along a line of constant U follows the hair after skinning.
const brushedHair = `
  vec3 along = dFdx(vViewPosition)*dFdy(vPatch.x) - dFdy(vViewPosition)*dFdx(vPatch.x);
  float lengthSq = dot(along,along);
  along *= inversesqrt(max(lengthSq,1.e-18));
  vec3 halfVector = normalize(key+V);
  float tilt = dot(along,halfVector);
  float visibility;
  float fineStrand = 1.-step(-.5,vPatch.x);
  float fibre = vPatch.x*6.283185;
  float spacing = fwidth(fibre);
  float coarse = 1.-smoothstep(.18,.42,spacing);
  float floss;
  vec3 reflection;
  // Broad warm reflection along the fibres and a narrower, cool sky glint.
  float band = pow(max(0.,1.-tilt*tilt),9.)*step(1.e-18,lengthSq);
  float sky = dot(along,normalize(vec3(-.32,.82,.48)));
  float glint = pow(max(0.,1.-sky*sky),22.)*step(1.e-18,lengthSq);
  // swept_cut in build_pocket.py uses U = 10 to 16 for the main waves
  // and 20 to 26 for raised strands. Filter detail at street camera scale.
  bool swept = vPatch.x > 9.;
  if (swept) {
    float strand = fibre + .018*sin(9.*fibre) + .04*cos(3.*fibre);
    floss = (.25*sin(16.*strand)+.19*cos(21.*strand))*(1.-smoothstep(.05,.14,spacing))
          + (.14*cos(9.*strand)+.10*sin(7.*strand))*(1.-smoothstep(.14,.32,spacing))
          + .074*sin(3.*strand)*coarse;
    float sheen = pow(max(0.,dot(N,normalize(vec3(.35,.75,.64)))),6.);
    reflection = vec3(1.,.72,.56)*(.058*pow(gloss,9.)+.025*band)*(.25+.75*wrap)
               + vec3(.089,.077,.09)*sheen + vec3(.012,.012,.017)*glint
               + vec3(.084,.092,.13)*edge + vec3(.12,.12,.16)*rim;
    float bounce = pow(max(0.,dot(N,normalize(vec3(.48,.28,.83)))),12.);
    reflection += vec3(.036,.021,.012)*bounce;
    // Fine, raised strands pick up light from the neighbouring hair.
    visibility = mix(vPatch.x > 19. ? .48 : .21,1.,clamp(vPatch.y,0.,1.));
  } else {
    visibility = .245+.755*clamp(vPatch.y,0.,1.);
    float fine = 1.-smoothstep(.027,.066,spacing);
    float medium = 1.-smoothstep(.073,.16,spacing);
    float comb = fibre+.037*sin(4.*fibre)+.022*cos(7.*fibre);
    floss = (.16*sin(35.*comb)+.113*sin(43.*comb))*fine
                + (.116*sin(17.*comb)+.082*cos(12.*comb))*medium
                + (.082*cos(6.*comb)+.071*sin(5.*comb))*coarse;
    reflection = vec3(1.,.69,.49)*(.033*band + .044*pow(gloss,9.))*(.13+.87*wrap);
    reflection += vec3(.86,.84,1.)*(.037*glint+.016)*smoothstep(.32,.92,N.y-.33*N.x);
    reflection += vec3(.095,.094,.133)*edge + vec3(.17,.18,.24)*rim;
  }
  // Keep the thin strands translucent in appearance without alpha sorting.
  // Strong grazing reflections on subpixel hair otherwise flicker like wire.
  float thin = max(fineStrand,smoothstep(.52,1.36,spacing));
  reflection *= 1.-(swept ? .49 : .88)*thin;
  outgoingLight = (outgoingLight*1.38 + lightLevel*(reflection + vec3(.009,.005,.004)*wrap))
                  *visibility*(1.+floss);
  outgoingLight = mix(outgoingLight,(albedo*1.49+vec3(.019,.011,.007))
                       *lightLevel*(.45+.55*wrap),.68*fineStrand);
`

/** Face parts and garments share one shader each and pick their own
 *  touches by a uniform, so a crowd compiles a handful of programs, not one
 *  per part (each compile freezes phones for a moment at startup). */
const FACE_PARTS = Object.keys(relief)
const FACE_RELIEF = FACE_PARTS.map((part, i) => `if (uPart == ${i + 1}) {${relief[part]}
}`).join(' else ')
const GARMENTS = ['top', 'coat', 'shoes', 'bag']

/** What makes one person's head and clothes theirs. */
export interface PocketPerson {
  face: [number[], number[], number[]]
  /** Shadow of a beard on the jaw: 1 = shaved this morning. */
  shave: number
  /** Skirt length (1 = as modeled). */
  hem: number
}
const NO_FACE: PocketPerson['face'] = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]

// Lengthens a skirt from below the hips, easing the flare as it drops.
const skirtHem = `
  if (uHem != 1.) {
    float drop = max(0.,.84-transformed.y);
    transformed.y -= drop*(uHem-1.);
    transformed.xz *= 1.-.10*(uHem-1.)*smoothstep(0.,.3,drop);
  }
`

/** Soft resin, brushed hair, and diffuse fabric. Keep real scene lights
 *  and add a controlled studio fill so eyes remain legible after dark. */
export function pocketMaterial(name: string, color: string, head: Avatar['gender'] | false, zones: string, wear?: Wear, nape?: string, spring?: HairSpring, person?: PocketPerson) {
  const metal = name === 'gold' || name === 'button'
  const hair = name === 'hair'
  const textile = ['bag', 'bottom', 'coat', 'top', 'trim', 'accent', 'visor'].includes(name)
  const face = ['blush', 'sclera', 'iris', 'pupil', 'eye', 'eyeShine', 'brow', 'mouth', 'teeth', 'lips', 'lowerLip', 'lid', 'tongue'].includes(name)
  const plain = !face && !metal && !hair
  const material = new THREE.MeshLambertMaterial({ color, side: face ? THREE.DoubleSide : THREE.FrontSide })
  if (name === 'blush') Object.assign(material, { transparent: true, opacity: .34, depthWrite: false })
  const part = face ? FACE_PARTS.indexOf(name) + 1 : GARMENTS.indexOf(name) + 1
  material.onBeforeCompile = (shader) => {
    const u = shader.uniforms
    u.uPart = { value: part }
    if (wear) {
      u.uJacket = { value: wear.outfit === 'jacket' }
      u.uShirt = { value: wear.outfit === 'shirt' }
      u.uDress = { value: wear.outfit === 'dress' }
      u.uWear = { value: wear.zones }
      u.uWearTop = { value: new THREE.Color(wear.top) }
      u.uWearLegs = { value: new THREE.Color(wear.legs ?? wear.bottom) }
      u.uWearBottom = { value: new THREE.Color(wear.bottom) }
      u.uShX = { value: wear.shoulder }
    }
    const [a, b, c] = person?.face ?? NO_FACE
    u.uFaceA = { value: new THREE.Vector4(...a) }
    u.uFaceB = { value: new THREE.Vector4(...b) }
    u.uFaceC = { value: new THREE.Vector4(...c) }
    // The fringe hangs in front of the eyes and brows, and stays put.
    u.uFaceOn = { value: hair ? 0 : 1 }
    u.uShave = { value: person?.shave ?? 1 }
    u.uHem = { value: person?.hem ?? 1 }
    if (nape) u.uNape = { value: new THREE.Color(nape) }
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vRest; varying vec2 vPatch;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vPatch = vec2(uv.x,1.-uv.y);')
    if (!wear) {
      shader.vertexShader = 'uniform vec4 uFaceA, uFaceB, uFaceC;\nuniform float uFaceOn, uHem;\n' + shader.vertexShader
        .replace('#include <skinning_vertex>', faceWarp + (plain && !head ? skirtHem : '') + '\n#include <skinning_vertex>')
    }
    if (hair) {
      u.uHairLag = { value: spring?.angle ?? new THREE.Vector3() }
      shader.vertexShader = 'uniform vec3 uHairLag;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', hairNormal)
        .replace('#include <skinning_vertex>', hairBend + '\n#include <skinning_vertex>')
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', (wear ? zones + 'uniform vec3 uWearLegs;\nuniform bool uJacket, uShirt, uDress;\n' : 'varying vec3 vRest;\n') + (nape ? 'uniform vec3 uNape;\n' : '') + 'uniform int uPart;\nuniform float uShave;\nvarying vec2 vPatch; void main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${wear ? `
          float zone = uWear[int(wearZone(vRest) + .5)];
          float cloth = step(.5, zone);
          diffuseColor.rgb = zone > 2.5 ? uWearLegs : zone > 1.5 ? uWearBottom : zone > .5 ? uWearTop : diffuse;
          float x = abs(vRest.x), y = vRest.y;
          if (uJacket && x > .36 && y > .915) {
            diffuseColor.rgb = diffuse;
            cloth = 0.;
          }
          if (vRest.z > .035 && y > .901 && y < 1.29) {
            // The undershirt and seams follow the chest on every build.
            float opening = .068 + .049 * (1.-smoothstep(.882,1.064,y));
            if (uJacket && x < opening && y < 1.263) {
              diffuseColor.rgb = vec3(.92,.84,.73);
            }
            if (uShirt && zone > .5) {
              if (x < .006) diffuseColor.rgb *= .72;
              float dx = vRest.x;
              float button = length(vec2(dx,mod(y-.01,.067)-.0335));
              if (button < .006 && y < 1.24) diffuseColor.rgb = vec3(.65,.5,.32);
            }
          }
          if (uJacket && y < .901 && x < .195) {
            diffuseColor.rgb = uWearBottom;
            cloth = 1.;
          }
          // Close the painted shoulders beneath the folded collar.
          if ((uJacket || uShirt) && y > 1.255 && y < 1.32 && x > .054) {
            diffuseColor.rgb = uWearTop;
            cloth = 1.;
          }
          if (uDress && y > 1.19 && x < .123 && vRest.z > .006) {
            // Round the corners of the square neck and finish the bound edge.
            vec2 d = vec2(x-.086, 1.215-y);
            float corner = max(.029 - abs(d.x-d.y),0.);
            float seam = max(d.x,d.y) + corner*corner / (.029*4.);
            float fabric = smoothstep(-.0008,.0008,seam);
            cloth = fabric;
            diffuseColor.rgb = mix(diffuse, uWearTop, fabric);
            diffuseColor.rgb *= 1. - .22*exp(-pow(abs(seam+.001)*220.,2.))
                                   + .13*exp(-pow(abs(seam-.003)*320.,2.));
          }
          if (uJacket && vRest.z > .015 && x < .078 && y > 1.211 && y < 1.315) {
            float neck = smoothstep(1.244,1.246,y-4.15*x*x);
            float shoulder = smoothstep(.048,.056,x);
            diffuseColor.rgb = mix(vec3(.92,.84,.73),mix(diffuse,uWearTop,shoulder),neck);
            cloth = 1.-neck*(1.-shoulder);
          }
          if (zone > .5 && x < .19) {
            float waist = y - (uDress ? .968 : uJacket ? .901 : .972);
            diffuseColor.rgb *= 1.-.24*exp(-abs(waist)*185.);
          }
        ` : `float cloth = ${textile ? '1.' : '0.'};`}
        ${head ? facePaint : ''}
        ${nape ? `diffuseColor.rgb = mix(diffuseColor.rgb, uNape, (1. - smoothstep(-.04,.01,vRest.z))
                    * smoothstep(1.352,1.413,vRest.y - 1.55*vRest.x*vRest.x));` : ''}
        ${wear || textile ? `
          float ribbed = ${wear ? 'uDress || (!uJacket && !uShirt && zone < 1.5) ? 1. : 0.' : 'uPart == 1 ? 1. : 0.'};
          ${weave}
        ` : ''}
      `)
      .replace('#include <opaque_fragment>', `
        vec3 V = normalize(vViewPosition);
        // Mid-blink an eye can be squashed flat, with no normal at all: one
        // such pixel, spread by the bloom, flashed white over the whole eye.
        float whole = dot(normal,normal);
        vec3 N = whole > .2 && whole < 5. ? normalize(normal) : V;
        vec3 key = normalize(vec3(-.52,.63,.76));
        float lightLevel = 1.;
        #if NUM_DIR_LIGHTS > 0
          vec3 power = directionalLights[0].color;
          lightLevel = clamp(max(max(power.r,power.g),power.b)*.32+.3, .36, 1.1);
          key = normalize(key + directionalLights[0].direction * .26);
        #endif
        float facing = clamp(dot(N,V),0.,1.);
        float wrap = smoothstep(-.65,1., dot(N,key));
        vec3 warm = mix(vec3(.93,.48,.32),vec3(1.,.80,.65),wrap);
        vec3 albedo = diffuseColor.rgb;
        vec3 studio = albedo * mix(warm, vec3(1.,.94,.92),cloth) * (.28 + .86 * wrap);
        studio *= mix(vec3(1.,.76,.61),vec3(.76,.66,.61),cloth);
        vec3 direct = min(outgoingLight,albedo*1.6);
        outgoingLight = .36 * direct + .76 * studio * lightLevel;
        float edge = pow(1.-facing,2.6) * smoothstep(-.41,.87,N.y-N.x*.72);
        float rim = pow(1.-facing,4.) * smoothstep(-.2,.65,N.y-N.x*.72);
        float gloss = max(dot(N,normalize(key+V)),0.);
        ${metal ? `
          float band = pow(max(0.,1.-abs(N.y+.24)),8.);
          outgoingLight = albedo * (.043+.69*wrap+.39*band)
                        + vec3(1.,.79,.43)*(pow(gloss,35.)*2.3 + edge*.42 + .18*band);
        ` : hair ? `
          ${brushedHair}
        ` : face ? `
          outgoingLight = albedo * (.26 + lightLevel * (.25 + .38 * wrap));
          ${FACE_RELIEF}
        ` : `
          outgoingLight += vec3(.069,.076,.118)*edge*lightLevel;
          outgoingLight += cloth*vec3(.071,.084,.149)*rim*lightLevel;
          outgoingLight += .024 * pow(gloss,22.) * lightLevel * (1.-cloth);
        `}
        ${wear || textile ? `
          // Soft pile picks up the backlight along the silhouette.
          float fuzz = pow(1.-facing,3.4)*(.24+.76*wrap);
          outgoingLight += cloth*lightLevel*fuzz*(.042+.16*albedo);
        ` : ''}
        ${plain ? `
        if (uPart == 1) {
          // Radial folds in the hanging skirt stay attached through a step.
          if (vRest.y < .95 && abs(vRest.x)<.26) {
            float drop = smoothstep(.0,.38,.954-vRest.y);
            float flare = atan(vRest.x,vRest.z+.0001)*9.+drop*.86;
            outgoingLight *= 1. + drop*(.19*sin(flare)+.11*cos(2.*flare));
            float tuck = vRest.y-.774-.47*vRest.x;
            outgoingLight *= 1.+.09*sin(107.*tuck+12.*vRest.x)*exp(-201.*tuck*tuck)*smoothstep(.045,.126,vRest.z);
          }
        }
        ` : ''}
        ${plain ? `
        if (uPart == 2) {
          // Turn the facing back along the opening, below the collar.
          if (vRest.z > .04 && vRest.y < 1.215) {
            float border = .056 + .009*smoothstep(1.05,1.24,vRest.y)
                         + .041*(1.-smoothstep(.84,1.05,vRest.y));
            float welt = abs(vRest.x)-border-.023;
            outgoingLight *= 1.-.34*exp(-abs(welt)*366.)+.12*exp(-abs(welt+.004)*290.);
          }
        }
        ` : ''}
        ${plain ? `
        if (uPart == 3) {
          // A broad reflection wraps the leather over the instep.
          float leather = 1.-smoothstep(.12,.4,albedo.r);
          float trim = vRest.y-.173;
          outgoingLight += leather*lightLevel*(vec3(.018,.011,.008)
                         + vec3(.11,.09,.082)*pow(gloss,12.)+.051*exp(-abs(trim)*340.));
        }
        ` : ''}
        ${plain ? `
        if (uPart == 4) {
          // Stitched webbing and darkened edges on the two shoulder straps.
          if (vRest.z > .055 && vRest.y > 1.1) {
            float centre = mix(.108,.123,smoothstep(.129,.155,vRest.z));
            centre += .016*(1.-smoothstep(1.10,1.19,vRest.y));
            float offset = abs(abs(vRest.x)-centre);
            float line = smoothstep(.014,.016,offset)*(1.-smoothstep(.016,.018,offset));
            outgoingLight *= 1.-.23*smoothstep(.012,.022,offset)-.24*line*(.7+.3*sin(1000.*vRest.y));
          }
        }
        ` : ''}
        ${wear ? `
          // Shape the knit from the shoulder seam into the gathered waist.
          if (uDress) {
            float seam = (abs(vRest.x)-.123+.16*(vRest.y-1.2))/.013;
            outgoingLight *= 1.-.38*exp(-seam*seam)*smoothstep(1.11,1.21,vRest.y);
            float gather = vRest.y - 1.003 - .21*abs(vRest.x);
            outgoingLight *= 1.+.17*sin(gather*211.)*exp(-950.*gather*gather)*cloth;
            float tuck = (vRest.y-1.09-.17*abs(vRest.x))/.028;
            outgoingLight *= 1.-.21*exp(-tuck*tuck)*smoothstep(.046,.095,vRest.z);
          } else if (zone > 1.5 && vRest.y < .86) {
            float x = abs(vRest.x) - .093;
            float crease = vRest.y-.49 + x*sign(vRest.x)*.38;
            float bend = exp(-125.*crease*crease);
            outgoingLight *= 1. + bend*(.21*sin(124.*crease) + .13*sin(179.*(crease-.61*x)));
            outgoingLight *= 1.-.35*exp(-abs(vRest.y-.14)*220.);
            if (uJacket && vRest.z > .032) {
              float fly = abs(vRest.x-.014) + max(.808-vRest.y,0.);
              float pocket = abs(vRest.y-.777-.68*abs(vRest.x));
              float seam = min(fly,pocket+.8*max(.09-abs(vRest.x),0.));
              outgoingLight += vec3(.061,.026,.009)*exp(-seam*310.)*lightLevel;
              outgoingLight *= 1.-.43*exp(-pocket*110.)*smoothstep(.088,.113,abs(vRest.x));
            }
          }
          if (uJacket && vRest.z > .052 && abs(vRest.x) < .105) {
            // Diagonal folds from the tucked side of the undershirt.
            float fold = vRest.y - .925 - .44*vRest.x;
            float crease = sin(144.*fold + 2.*sin(23.*vRest.x));
            outgoingLight *= 1. + .22*crease*exp(-pow(abs(fold-.044)*14.,2.));
            outgoingLight *= 1.-.33*exp(-abs(vRest.y-.915)*300.);
          }
          // Keep the exposed arms and legs warm in the fill light.
          outgoingLight *= mix(vec3(.98,.856,.773),vec3(1.),cloth);
          float hand = smoothstep(.475,.526,abs(vRest.x));
          outgoingLight *= 1.-hand*vec3(.048,.12,.14);
          float underChin = smoothstep(1.225,1.366,vRest.y)*(1.-smoothstep(.036,.136,abs(vRest.x)));
          outgoingLight *= 1.-underChin*vec3(.60,.71,.77);
          float collar = (vRest.y - 1.242 - .32*abs(vRest.x))/.008;
          outgoingLight *= 1.-.23*(1.-cloth)*exp(-collar*collar)*smoothstep(.025,.075,vRest.z);
          float tendon = (abs(vRest.x)-.011-(vRest.y-1.245)*.31)/.009;
          outgoingLight *= 1.-.13*exp(-tendon*tendon)*(1.-cloth)*smoothstep(1.235,1.285,vRest.y);
          if (uJacket && vRest.z > .035 && abs(vRest.x) < .075 && vRest.y > 1.211) {
            float hem = vRest.y-1.233-4.15*vRest.x*vRest.x;
            outgoingLight *= 1.-.34*exp(-abs(hem)*320.)+.13*exp(-abs(hem-.003)*330.);
          }
          if (uJacket && vRest.z > .035 && vRest.y > .901 && vRest.y < 1.26) {
            float border = .068 + .049*(1.-smoothstep(.882,1.064,vRest.y));
            outgoingLight *= 1.-.44*smoothstep(border-.035,border,abs(vRest.x))*(1.-smoothstep(border,border+.013,abs(vRest.x)));
          }
        ` : ''}
        // Fine matte surface and cool sky reflection, most visible in portraits.
        ${head || wear || hair || textile ? `
          vec3 cell = fract(floor(vRest * 1160.) * vec3(.1031,.11369,.13787));
          cell += dot(cell,cell.yzx+19.19);
          float grain = fract((cell.x+cell.y)*cell.z)-.5;
          float nearView = 1.-smoothstep(.002,.007,length(fwidth(vRest)));
          outgoingLight *= 1. + (.152 + .15*cloth)*grain*nearView;
        ` : ''}
        ${head ? `
          // The lid casts a narrow shadow across the near side of the nose.
          vec2 bridge = (q-vec2(.019,-.021))/vec2(.011,.024);
          outgoingLight *= 1.-front*vec3(.16,.22,.24)*exp(-dot(bridge,bridge));
          vec2 nostril = (q - vec2(.012,-.064)) / vec2(.0052,.0024);
          outgoingLight *= 1.-.68*front*exp(-dot(nostril,nostril));
          vec2 tip = (q-vec2(.004,-.052))/vec2(.011,.006);
          outgoingLight += vec3(.094,.067,.048)*front*exp(-dot(tip,tip));
          float temple = smoothstep(.074,.126,q.x);
          float hairline = smoothstep(.004,.072,p.y+.041*temple);
          outgoingLight *= 1.-.52*front*hairline;
          outgoingLight *= vec3(1.,.91,.86);
          outgoingLight += vec3(.022,.03,.054)*edge;
          ${head === 'man' ? jawShadow : eyeShadow}
          // Diffuse amber bounce under the cheeks and through the pinna.
          float bounce = pow(1.-facing,2.) * (1.-wrap);
          outgoingLight += lightLevel*albedo*vec3(.195,.078,.046)*bounce;
          outgoingLight += albedo*vec3(.1,.075,.056)*pow(gloss,15.)*lightLevel;
          // Soften the reflected light where the cheek turns into the jaw.
          vec2 mandible = (q-vec2(.092,-.092))/vec2(.042,.024);
          outgoingLight *= 1.-.135*exp(-dot(mandible,mandible));
          // Soft cheekbone sheen and falloff towards the temples.
          vec2 cheekbone = (q-vec2(.078,-.031))/vec2(.032,.012);
          outgoingLight += vec3(.057,.033,.024)*front*exp(-dot(cheekbone,cheekbone))*wrap;
          outgoingLight *= 1.-.17*smoothstep(.094,.142,q.x)*(1.-smoothstep(.115,.142,p.z));
        ` : ''}
        // Nobody glows: nothing unbounded gets through to the bloom.
        float bright = max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
        outgoingLight = bright >= 0. && bright < 8. ? outgoingLight : diffuseColor.rgb*.5;
        #include <opaque_fragment>
      `)
  }
  material.customProgramCacheKey = () => 'pocket-' + [head, metal, hair, face, textile, !!wear, !!nape].join('-')
  return material
}
