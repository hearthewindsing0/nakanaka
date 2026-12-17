import * as THREE from 'three'
import type { Wear } from './Person3D'

// Bind-space coordinates keep the fabric and the painted cheeks attached to
// the model as it walks. Suppress fine patterns beyond conversation range.
const facePaint = `
  vec3 p = vRest - vec3(0., 1.5, 0.);
  vec2 q = vec2(abs(p.x), p.y);
  float front = smoothstep(.035, .115, p.z);
  vec2 cheek = (q - vec2(.078,-.052)) / vec2(.045,.031);
  vec2 socket = (q - vec2(.054,-.007)) / vec2(.041,.024);
  vec2 nose = (q - vec2(0.,-.057)) / vec2(.023,.018);
  float warmth = exp(-dot(cheek,cheek)) + .35 * exp(-dot(nose,nose));
  diffuseColor.rgb *= 1. - front * (
    warmth * vec3(.00,.17,.14) + exp(-dot(socket,socket)) * vec3(.18,.28,.30)
    + smoothstep(.022,.105,p.y) * .27);
  // Soft shadows in the smile creases and under the lower lip.
  vec2 dimple = (q-vec2(.041,-.091))/vec2(.008,.009);
  vec2 chin = (q-vec2(0.,-.115))/vec2(.026,.009);
  diffuseColor.rgb *= 1. - front * (.22*exp(-dot(dimple,dimple)) + .20*exp(-dot(chin,chin)));
  vec2 concha = (q-vec2(.141,-.021))/vec2(.016,.024);
  diffuseColor.rgb *= 1. - vec3(.41,.57,.62) * exp(-dot(concha,concha));
  diffuseColor.rgb *= 1. - .14 * smoothstep(.125,.155,q.x);
`

// Parameter space is shared by all expressions. Shade inside the lid
// and around the iris rather than painting highlights onto the skull.
const relief: Record<string,string> = {
  sclera: `
    float lid = smoothstep(0.,.49,vPatch.y);
    outgoingLight *= vec3(.84,.60,.46);
    outgoingLight *= (.35 + .65*lid) * (1.-.4*pow(abs(vPatch.x*2.-1.),2.));
    outgoingLight += vec3(.13,.089,.063)*pow(gloss,21.)*lid;`,
  iris: `
    vec2 eye = vPatch * 2. - 1.;
    float glow = (1.-pow(abs(eye.x),3.))*(1.-pow(abs(eye.y),5.));
    outgoingLight *= (.35 + 2.3 * vPatch.y * glow);
    outgoingLight += vec3(.08,.057,.046)*pow(gloss,28.);`,
  pupil: 'outgoingLight *= .43;',
  eyeShine: 'outgoingLight = vec3(1.35);',
  teeth: 'outgoingLight *= .82 + .17*sin(vPatch.y*2.8) - .12*pow(abs(cos(vPatch.x*22.)),18.);',
  brow: 'outgoingLight *= .74 + .58*wrap;',
  lips: 'outgoingLight *= .76 + .4*wrap;',
  lowerLip: 'outgoingLight += .093*pow(max(0.,sin(3.14*vPatch.y)*sin(3.14*vPatch.x)),5.);',
}

const knit = `
  float thread = vRest.x * 1100. + vRest.z * 270.;
  float closeUp = 1. - smoothstep(1., 3.1, fwidth(thread));
  float rib = .085 * cos(thread) + .04 * sin(vRest.y * 1550.);
  diffuseColor.rgb *= 1. + cloth * rib * closeUp;
`

/** Soft resin, brushed hair, and diffuse fabric. Keep real scene lights
 *  and add a controlled studio fill so eyes remain legible after dark. */
export function pocketMaterial(name: string, color: string, head: boolean, zones: string, wear?: Wear, nape?: string) {
  const metal = name === 'gold' || name === 'button'
  const hair = name === 'hair'
  const textile = ['bag', 'bottom', 'top', 'trim', 'accent', 'visor'].includes(name)
  const face = ['sclera', 'iris', 'pupil', 'eye', 'eyeShine', 'brow', 'mouth', 'teeth', 'lips', 'lowerLip', 'lid', 'tongue'].includes(name)
  const material = new THREE.MeshLambertMaterial({ color, side: face ? THREE.DoubleSide : THREE.FrontSide })
  material.onBeforeCompile = (shader) => {
    const u = shader.uniforms
    if (wear) {
      u.uJacket = { value: wear.outfit === 'jacket' }
      u.uShirt = { value: wear.outfit === 'shirt' }
      u.uDress = { value: wear.outfit === 'dress' }
      u.uWear = { value: wear.zones }
      u.uWearTop = { value: new THREE.Color(wear.top) }
      u.uWearBottom = { value: new THREE.Color(wear.bottom) }
      u.uShX = { value: wear.shoulder }
    }
    if (nape) u.uNape = { value: new THREE.Color(nape) }
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vRest; varying vec2 vPatch;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vPatch = vec2(uv.x,1.-uv.y);')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', (wear ? zones + 'uniform bool uJacket, uShirt, uDress;\n' : 'varying vec3 vRest;\n') + (nape ? 'uniform vec3 uNape;\n' : '') + 'varying vec2 vPatch; void main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${wear ? `
          float zone = uWear[int(wearZone(vRest) + .5)];
          float cloth = step(.5, zone);
          diffuseColor.rgb = zone > 1.5 ? uWearBottom : zone > .5 ? uWearTop : diffuse;
          float x = abs(vRest.x), y = vRest.y;
          if (uJacket && x > .36 && y > .915) {
            diffuseColor.rgb = diffuse;
            cloth = 0.;
          }
          if (vRest.z > .035 && y > .955 && y < 1.29) {
            // The undershirt and seams follow the chest on every build.
            float opening = .043 + .028 * smoothstep(1.03,1.25,y);
            if (uJacket && x < opening && y < 1.263) {
              diffuseColor.rgb = vec3(.92,.84,.73);
            }
            if (uDress && x < .084 && y > 1.226 + .009 * pow(x/.084, 6.)) {
              diffuseColor.rgb = diffuse;
              cloth = 0.;
            }
            if (uShirt) {
              if (x < .006) diffuseColor.rgb *= .72;
              float dx = vRest.x;
              float button = length(vec2(dx,mod(y-.01,.067)-.0335));
              if (button < .006 && y < 1.24) diffuseColor.rgb = vec3(.65,.5,.32);
            }
          }
          if (uDress && vRest.z > .012 && y > 1.24 && x < .084) {
            diffuseColor.rgb = diffuse;
            cloth = 0.;
          }
          if (uJacket && vRest.z > .026 && x < .071 && y > 1.227 && y < 1.265+x*x*2.) {
            diffuseColor.rgb = vec3(.92,.84,.73);
            cloth = 1.;
          }
          if (zone > .5 && abs(y-.972) < .006 && x < .19) diffuseColor.rgb *= .68;
        ` : `float cloth = ${textile ? '1.' : '0.'};`}
        ${head ? facePaint : ''}
        ${nape ? `diffuseColor.rgb = mix(diffuseColor.rgb, uNape, (1. - smoothstep(-.04,.01,vRest.z))
                    * smoothstep(1.352,1.413,vRest.y - 1.55*vRest.x*vRest.x));` : ''}
        ${wear || textile ? knit : ''}
      `)
      .replace('#include <opaque_fragment>', `
        vec3 N = normalize(normal);
        vec3 V = normalize(vViewPosition);
        vec3 key = normalize(vec3(-.79,.48,.56));
        float lightLevel = 1.;
        #if NUM_DIR_LIGHTS > 0
          vec3 power = directionalLights[0].color;
          lightLevel = clamp(max(max(power.r,power.g),power.b)*.32+.3, .36, 1.1);
          key = normalize(key + directionalLights[0].direction * .26);
        #endif
        float facing = clamp(dot(N,V),0.,1.);
        float wrap = smoothstep(-.65,1., dot(N,key));
        vec3 warm = mix(vec3(.88,.45,.32),vec3(1.,.79,.65),wrap);
        vec3 albedo = diffuseColor.rgb;
        vec3 studio = albedo * mix(warm, vec3(.95,.96,1.),cloth) * (.30 + .85 * wrap);
        if (cloth < .5) studio *= vec3(1.,.91,.86);
        vec3 direct = min(outgoingLight,albedo*1.6);
        outgoingLight = .36 * direct + .76 * studio * lightLevel;
        float edge = pow(1.-facing,3.) * smoothstep(-.6,.9,N.y-N.x*.6);
        float gloss = max(dot(N,normalize(key+V)),0.);
        ${metal ? `
          outgoingLight = albedo * (.11+.66*wrap) + vec3(1.,.74,.34)*(pow(gloss,32.)*1.75 + edge*.49);
        ` : hair ? `
          float fibre = vPatch.x*6.283185;
          float curve = smoothstep(0.,.42,vPatch.y) * (1.-smoothstep(.75,1.,vPatch.y));
          float detail = 1.-smoothstep(.09,.35,fwidth(fibre));
          float ridge = (.15*sin(29.*fibre)+.105*sin(53.*fibre)+.08*sin(13.*fibre)) * detail;
          outgoingLight += lightLevel * (.031 * vec3(1.,.69,.53) * pow(gloss,12.) + .005 * wrap);
          outgoingLight += vec3(.063,.15,.35)*edge;
          outgoingLight *= (.53 + .54*curve) * (1. + ridge);
        ` : face ? `
          outgoingLight = albedo * (.26 + lightLevel * (.25 + .38 * wrap));
          ${relief[name] ?? ''}
        ` : `
          outgoingLight += vec3(.10,.18,.41)*edge*lightLevel;
          outgoingLight += .024 * pow(gloss,22.) * lightLevel * (1.-cloth);
        `}
        ${wear ? `
          float underChin = smoothstep(1.225,1.366,vRest.y)*(1.-smoothstep(.036,.136,abs(vRest.x)));
          outgoingLight *= 1.-underChin*vec3(.60,.71,.77);
          float collar = (vRest.y - 1.249 - .23*abs(vRest.x))/.009;
          outgoingLight *= 1.-.20*(1.-cloth)*exp(-collar*collar)*smoothstep(.025,.075,vRest.z);
          if (uJacket && vRest.z > .035 && vRest.y > .955 && vRest.y < 1.26) {
            float border = .043 + .028*smoothstep(1.03,1.25,vRest.y);
            outgoingLight *= 1.-.44*smoothstep(border-.035,border,abs(vRest.x))*(1.-smoothstep(border,border+.013,abs(vRest.x)));
          }
        ` : ''}
        // Fine matte surface and cool sky reflection, most visible in portraits.
        ${head || wear || hair || textile ? `
          vec3 cell = fract(floor(vRest * 1160.) * vec3(.1031,.11369,.13787));
          cell += dot(cell,cell.yzx+19.19);
          float grain = fract((cell.x+cell.y)*cell.z)-.5;
          float nearView = 1.-smoothstep(.001,.004,length(fwidth(vRest)));
          outgoingLight *= 1. + .21*grain*nearView;
        ` : ''}
        ${head ? `
          vec2 nostril = (q - vec2(.011,-.063)) / vec2(.004,.0022);
          outgoingLight *= 1.-.43*front*exp(-dot(nostril,nostril));
          outgoingLight *= 1.-.42*front*smoothstep(.009,.074,p.y);
          outgoingLight *= vec3(1.,.86,.81);
          outgoingLight += vec3(.21,.29,.44)*edge;
        ` : ''}
        #include <opaque_fragment>
      `)
  }
  material.customProgramCacheKey = () => 'pocket-' + [head, metal, hair, face, relief[name] ? name : '', textile, !!wear, !!nape].join('-')
  return material
}
