import * as THREE from 'three'

export type Pattern = 'slabs' | 'bricks' | 'pavers' | 'asphalt' | 'grass' | 'gravel'

// Each pattern darkens or lightens the base color a little, based on world
// position, so flat ground reads as paving, asphalt or grass up close.
const PATTERNS: Record<Pattern, string> = {
  slabs: `
    vec2 q = p / vec2(0.9, 0.9);
    vec2 g = abs(fract(q) - 0.5);
    float line = step(0.47, max(g.x, g.y));
    shade = (hash2(floor(q)) - 0.5) * 0.06 - line * 0.07;`,
  bricks: `
    vec2 q = p / vec2(0.6, 0.3);
    q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
    vec2 g = abs(fract(q) - 0.5);
    float line = step(0.45, g.x) + step(0.42, g.y);
    shade = (hash2(floor(q)) - 0.5) * 0.08 - min(line, 1.0) * 0.08;`,
  pavers: `
    vec2 q = p / vec2(0.4, 0.2);
    q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
    vec2 g = abs(fract(q) - 0.5);
    float line = step(0.44, g.x) + step(0.4, g.y);
    shade = (hash2(floor(q)) - 0.5) * 0.12 - min(line, 1.0) * 0.07;`,
  asphalt: `
    shade = (hash2(floor(p * 9.0)) - 0.5) * 0.05 + (hash2(floor(p * 0.5)) - 0.5) * 0.03;`,
  grass: `
    float n = hash2(floor(p * 1.3)) * 0.6 + hash2(floor(p * 4.0)) * 0.4;
    shade = (n - 0.5) * 0.14;`,
  gravel: `
    shade = (hash2(floor(p * 6.0)) - 0.5) * 0.12;`,
}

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
export function patternedMaterial(color: string, pattern: Pattern, clip?: THREE.Plane[], hole?: GroundHole | null, wet?: { value: number }) {
  const m = new THREE.MeshLambertMaterial({ color, clippingPlanes: clip ?? null })
  const paved = wet && pattern !== 'grass' && pattern !== 'gravel'
  m.onBeforeCompile = (shader) => {
    if (paved) {
      shader.uniforms.uWet = wet
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWet;')
        .replace('#include <opaque_fragment>', `
          if (uWet > 0.0) {
            // Rain collects in irregular patches. A cool sky sheen builds
            // at grazing angles without a reflection pass.
            vec2 q = vGroundPos * vec2(0.63, 1.17);
            float wave = sin(q.x + sin(q.y * 0.57)) + sin(q.y * 0.7 - q.x * 0.6 + sin(q.x * 0.4));
            float pool = smoothstep(0.25, 1.55, wave);
            float grazing = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
            outgoingLight *= 1.0 - uWet * (0.15 + 0.16 * pool);
            outgoingLight += uWet * vec3(0.036, 0.059, 0.093) * (0.14 + pool) * (0.24 + grazing);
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
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 p = vGroundPos;
          float shade = 0.0;
          ${PATTERNS[pattern]}
          // Diorama: patterns are a soft hint, not a texture.
          float fade = 1.0 - smoothstep(0.06, 0.32, length(fwidth(p)));
          diffuseColor.rgb *= 1.0 + shade * 0.85 * fade;
        }`,
      )
  }
  m.customProgramCacheKey = () => `pattern-${pattern}${hole ? '-hole' : ''}${paved ? '-wet' : ''}`
  return m
}
