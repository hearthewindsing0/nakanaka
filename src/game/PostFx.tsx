import { Bloom, EffectComposer, N8AO } from '@react-three/postprocessing'
import { QUALITY } from './quality'

// Screen effects that make the city look lit rather than flat:
// - soft ambient occlusion (N8AO), the gentle dark where things meet: under
//   cars and people, at the foot of walls, inside hedges and tree crowns,
//   in the corners of balconies;
// - after dark, a soft bloom so lit windows, signs and street lamps glow.
// Desktop only (QUALITY.post); ?fx=0 turns them off.

const off = typeof location !== 'undefined' && new URLSearchParams(location.search).get('fx') === '0'

/** Whether the screen effects run. The composer then does the
 *  anti-aliasing (multisampling), so the canvas itself doesn't need to. */
export const POST_ON = QUALITY.post && !off

/** `ao` off drops the ambient occlusion, the costliest effect (App.tsx
 *  steps it down first when frames sag). */
export function PostFx({ night, ao = true }: { night: number; ao?: boolean }) {
  if (!POST_ON) return null
  return (
    // A new composer when the occlusion goes: taken out of a running one, it
    // leaves the buffers with depth formats that don't match, every copy to
    // the screen fails, and the picture stands still.
    <EffectComposer key={ao ? 'ao' : 'plain'} multisampling={4} enableNormalPass={false}>
      {ao && <N8AO aoRadius={1.5} distanceFalloff={0.8} intensity={2.1} color="#1c273b" halfRes quality="medium" />}
      <Bloom intensity={0.055 + 0.52 * night} luminanceThreshold={0.8} luminanceSmoothing={0.32} mipmapBlur />
    </EffectComposer>
  )
}
