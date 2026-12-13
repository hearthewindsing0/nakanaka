import { Bloom, EffectComposer, N8AO } from '@react-three/postprocessing'
import { QUALITY } from './quality'

// Screen effects that make the diorama look lit rather than flat:
// - soft ambient occlusion (N8AO), the gentle dark where things meet: under
//   cars and people, at the foot of walls, inside hedges and tree crowns,
//   in the corners of balconies;
// - after dark, a soft bloom so lit windows, signs and street lamps glow.
// Desktop only (QUALITY.post); ?fx=0 turns them off.

const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('fx') === '0'

export function PostFx({ night }: { night: number }) {
  if (!QUALITY.post || off) return null
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <N8AO aoRadius={2.2} distanceFalloff={0.9} intensity={2.2} color="#3a2e2a" halfRes quality="medium" />
      <Bloom intensity={0.55 * night} luminanceThreshold={0.82} luminanceSmoothing={0.25} mipmapBlur />
    </EffectComposer>
  )
}
