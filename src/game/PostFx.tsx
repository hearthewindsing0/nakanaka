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
      <N8AO aoRadius={1.5} distanceFalloff={0.8} intensity={1.75} color="#403449" halfRes quality="medium" />
      <Bloom intensity={0.08 + 0.38 * night} luminanceThreshold={0.91} luminanceSmoothing={0.32} mipmapBlur />
    </EffectComposer>
  )
}
