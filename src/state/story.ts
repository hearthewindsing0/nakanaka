import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { json, keptIn } from './local'

// How far into the story you are: the scene to go to next (its star is on
// the map, scenes/trip.ts), kept so it's still there tomorrow.

export interface Story {
  /** The next scene, or null: not started, or the chapter's over. */
  next: string | null
  /** Been through chapter one. */
  done?: boolean
}

interface StoryState {
  story: Story | null
}

const check = (v: unknown): Story | undefined => {
  const s = v as Story
  if (!s || typeof s !== 'object') return undefined
  return { next: typeof s.next === 'string' ? s.next : null, done: !!s.done }
}

export const useStory = create<StoryState>()(persist(() => ({ story: null }), keptIn<StoryState>({ story: json('nakanaka.story', check) })))

export const storyNext = (next: string | null, done = useStory.getState().story?.done) => useStory.setState({ story: { next, done } })
