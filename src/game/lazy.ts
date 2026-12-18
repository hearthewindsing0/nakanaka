import { lazy, type ComponentType } from 'react'

/**
 * A component from a module that loads only when it's first drawn (its own
 * chunk, out of the game's first download). Wrap it in <Suspense>.
 * `preload()` starts the download early (near a door, on the title), so
 * it's there by the time it's needed.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPart<M extends Record<K, ComponentType<any>>, K extends keyof M>(load: () => Promise<M>, name: K) {
  let started: Promise<M> | null = null
  const preload = () =>
    (started ??= load().catch((e) => {
      started = null
      throw e
    }))
  return Object.assign(
    lazy(() => preload().then((m) => ({ default: m[name] }))),
    { preload },
  )
}
