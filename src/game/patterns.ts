import * as THREE from 'three'
import { STREET_GLSL, type StreetLights } from './streetLights'

export type Pattern = 'slabs' | 'bricks' | 'pavers' | 'asphalt' | 'grass' | 'gravel'

// Each pattern darkens or lightens the base color a little, based on world
// position, so flat ground reads as paving, asphalt or grass up close.
const PATTERNS: Record<Pattern, string> = {
  slabs: `
    vec2 q = p / vec2(0.9, 0.9);
    vec2 g = abs(fract(q) - 0.5);
    float line = step(0.47, max(g.x, g.y));
    shade = (hash2(floor(q)) - 0.5) * 0.11 - line * 0.16;`,
  bricks: `
    vec2 q = p / vec2(0.6, 0.3);
    q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
    vec2 g = abs(fract(q) - 0.5);
    float line = step(0.45, g.x) + step(0.42, g.y);
    shade = (hash2(floor(q)) - 0.5) * 0.14 - min(line, 1.0) * 0.16;`,
  pavers: `
    vec2 q = p / vec2(0.4, 0.2);
    q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
    vec2 g = abs(fract(q) - 0.5);
    float line = step(0.44, g.x) + step(0.4, g.y);
    shade = (hash2(floor(q)) - 0.5) * 0.15 - min(line, 1.0) * 0.14;`,
  asphalt: `
    shade = (hash2(floor(p * 9.0)) - 0.5) * 0.15;
    vec2 asphaltCell = p / vec2(3.8, 5.2);
    asphaltCell.x += 0.31 * floor(asphaltCell.y);
    shade -= 0.09 * step(0.81, hash2(floor(asphaltCell)));
    shade += sin(dot(p, vec2(1.3, 0.82))) * 0.025;`,
  grass: `
    float tufts = hash2(floor(p * 7.0)) - 0.5;
    float swath = sin(p.x * 1.4 + sin(p.y * 1.5)) * cos(p.y + p.x * 0.3);
    shade = tufts * 0.14 + swath * 0.08;`,
  gravel: `
    shade = (hash2(floor(p * 6.0)) - 0.5) * 0.12;`,
}

// All patterns live in one shader and each material picks its own by a
// uniform: every distinct shader is compiled while the game waits, which
// phones feel as a freeze at startup.
const PATTERN_IDS = Object.keys(PATTERNS) as Pattern[]
const PATTERN_GLSL = PATTERN_IDS.map((id, i) => `if (uPattern == ${i}) {${PATTERNS[id]}\n}`).join(' else ')

/** A tile's water as a texture (1 = water), for cutting the ground open
 *  over sunken rivers and ponds (Water.tsx). */
export interface GroundHole {
  tex: THREE.Texture
  /** World x, z of the texture's corner, and its size in meters. */
  x0: number
  z0: number
  w: number
  h: number
}

/** A Lambert material with a procedural world-space ground pattern. */
export function patternedMaterial(color: string, pattern: Pattern, clip?: THREE.Plane[], hole?: GroundHole | null, wet?: { value: number }, lights?: StreetLights) {
  const m = new THREE.MeshLambertMaterial({ color, clippingPlanes: clip ?? null })
  const paved = pattern !== 'grass' && pattern !== 'gravel'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPattern = { value: PATTERN_IDS.indexOf(pattern) }
    if (wet && lights) {
      Object.assign(shader.uniforms, lights.uniforms)
      shader.uniforms.uWet = paved ? wet : { value: 0 }
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uWet; ${STREET_GLSL}`)
        .replace('#include <opaque_fragment>', `
          vec4 spill = streetLight(vGroundPos);
          outgoingLight *= 1.0 - spill.a * 0.8;
          outgoingLight += spill.rgb * (0.075 + diffuseColor.rgb * 0.44);
          if (uWet > 0.0) {
            // Rain collects in irregular patches. A cool sky sheen builds
            // at grazing angles without a reflection pass.
            vec2 q = vGroundPos * vec2(0.63, 1.17);
            float wave = sin(q.x + sin(q.y * 0.57)) + sin(q.y * 0.7 - q.x * 0.6 + sin(q.x * 0.4));
            float pool = smoothstep(0.25, 1.55, wave);
            float grazing = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
            outgoingLight *= 1.0 - uWet * (0.15 + 0.16 * pool);
            outgoingLight += uWet * vec3(0.028, 0.046, 0.078) * (0.14 + pool) * (0.24 + grazing);
            // Draw broken strips of reflected shop light toward the viewer.
            vec2 dir = inverseTransformDirection(normalize(vViewPosition), viewMatrix).xz;
            float ripple = sin(q.x * 18.0 + 1.7 * wave) * sin(q.y * 33.0 + wave);
            float fleck = 0.44 + 0.28 * ripple + 0.15 * hash2(floor(vGroundPos * 38.0));
            vec2 delta = dir * (2.7 + fleck * 1.2);
            vec3 reflected = streetLight(vGroundPos - delta).rgb * 0.65
                           + streetLight(vGroundPos - delta * 2.1).rgb * 0.35;
            outgoingLight += uWet * reflected * (0.1 + grazing) * (0.23 + pool) * (0.22 + fleck);
          }
          #include <opaque_fragment>`)
    }
    if (hole) {
      shader.uniforms.uHole = { value: hole.tex }
      shader.uniforms.uHoleRect = { value: new THREE.Vector4(hole.x0, hole.z0, hole.w, hole.h) }
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uHole; uniform vec4 uHoleRect;')
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          {
            vec2 hu = (vGroundPos - uHoleRect.xy) / uHoleRect.zw;
            // The coping stones (Water.tsx) cover the cut's rough edge.
            if (hu.x > 0.0 && hu.y > 0.0 && hu.x < 1.0 && hu.y < 1.0 && texture2D(uHole, hu).r > 0.5) discard;
          }`,
        )
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGroundPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGroundPos = (modelMatrix * vec4(transformed, 1.0)).xz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGroundPos;
        uniform int uPattern;
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 p = vGroundPos;
          float shade = 0.0;
          ${PATTERN_GLSL}
          // Fade fine joints before they start aliasing.
          float fade = 1.0 - smoothstep(0.06, 0.32, length(fwidth(p)));
          diffuseColor.rgb *= 1.0 + shade * 0.85 * fade;
        }`,
      )
  }
  m.customProgramCacheKey = () => `pattern${hole ? '-hole' : ''}${wet && lights ? '-street' : ''}`
  return m
}
