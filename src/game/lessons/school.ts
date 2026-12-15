// What the school remembers about you, kept in this browser: where you got
// to in each lesson (stand up any time, and sitting back down picks up at
// that chapter), which homework you were set, and which you've done.
//
// Homework is done out in the city: the teacher asks you to use today's
// grammar with someone (invite someone with 〜ませんか), and the next time
// you're in class they ask how it went. A chat counts when what you said in
// it matches the homework's pattern; chats with the class itself (a
// role-play with a classmate, a question to the teacher) don't count.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useChat } from '../../state/chat'

export interface Homework {
  id: string
  /** What to do, in English, for the notebook. */
  en: string
  /** A RegExp source: something the player says that does it. */
  check: string
}

interface School {
  /** Lesson id → the step you got to. */
  at: Record<string, number>
  /** Lessons you've sat through to the end. */
  finished: string[]
  /** Homework set (id → when, ms). */
  set: Record<string, number>
  /** Homework done (id → when, ms). */
  done: Record<string, number>
  /** The homework itself, for checking chats against. */
  tasks: Record<string, Homework>
}

export const useSchool = create<School>()(
  persist(() => ({ at: {}, finished: [], set: {}, done: {}, tasks: {} }) as School, {
    name: 'japango.school',
  }),
)

export const saveAt = (lesson: string, step: number) => useSchool.setState((s) => ({ at: { ...s.at, [lesson]: step } }))

export const finish = (lesson: string) =>
  useSchool.setState((s) => {
    const at = { ...s.at }
    delete at[lesson]
    return { at, finished: s.finished.includes(lesson) ? s.finished : [...s.finished, lesson] }
  })

export const setHomework = (h: Homework) => useSchool.setState((s) => ({ set: { ...s.set, [h.id]: s.set[h.id] ?? Date.now() }, tasks: { ...s.tasks, [h.id]: h } }))

/** Homework you were set and haven't done yet. */
export const openHomework = () => {
  const s = useSchool.getState()
  return Object.values(s.tasks).filter((h) => s.set[h.id] && !s.done[h.id])
}

/** Does what you said in a chat do any open homework? */
export function checkSaid(lines: string[]) {
  const open = openHomework()
  if (!open.length) return
  const done: Record<string, number> = {}
  for (const h of open) {
    let re: RegExp
    try {
      re = new RegExp(h.check)
    } catch {
      continue
    }
    if (lines.some((l) => re.test(l))) done[h.id] = Date.now()
  }
  if (Object.keys(done).length) useSchool.setState((s) => ({ done: { ...s.done, ...done } }))
}

/** A condition on a lesson step: `set:<id>` (you were given that
 *  homework), `did:<id>` (and did it), `finished:<lesson>`; `!` in front
 *  for not, `&` between for all of them. Steps without one always play. */
export function holds(cond: string | undefined): boolean {
  if (!cond) return true
  const s = useSchool.getState()
  return cond.split('&').every((c) => {
    const not = c.startsWith('!')
    const [kind, id] = (not ? c.slice(1) : c).split(':')
    const yes = kind === 'set' ? !!s.set[id] : kind === 'did' ? !!s.done[id] : kind === 'finished' ? s.finished.includes(id) : true
    return not ? !yes : yes
  })
}

// When a chat ends, what you said in it goes against your homework (not a
// chat with someone at school: that's class, not homework).
if (typeof window !== 'undefined')
  useChat.subscribe((s, prev) => {
    const was = prev.chat
    if (!was || s.chat) return
    if (was.person.id.startsWith('room:ujs')) return
    checkSaid(was.log.filter((t) => t.who === 'player').map((t) => t.ja))
  })
