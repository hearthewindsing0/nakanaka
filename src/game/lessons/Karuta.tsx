import { useEffect, useRef, useState } from 'react'
import { cn } from '../../ui'
import type { Karuta as Game, Line } from '.'

// Karuta (かるた) at the desk: the word cards are laid out, the teacher
// reads a sentence, and the first to slap the card it's about takes it.
// You play against a classmate who gets quicker each round. Click or tap a
// card, or press its number. A wrong slap and you're out for that round.

type Say = (who: string, line: Line, done: () => void) => () => void

/** How long the rival takes, after the sentence has been read. */
const rivalMs = (round: number) => Math.max(650, 2300 - round * 170 + Math.random() * 900)

export function Karuta({ game, rivalName, say, english, onDone }: { game: Game; rivalName: string; say: Say; english: boolean; onDone: () => void }) {
  const [round, setRound] = useState(0)
  /** Card → who took it. */
  const [taken, setTaken] = useState<Record<number, 'me' | 'rival'>>({})
  /** 'read': the teacher's reading; 'open': anyone can slap; 'call': the
   *  round's been won (or you slapped wrong) and someone's saying so. */
  const [phase, setPhase] = useState<'read' | 'open' | 'call' | 'over'>('read')
  const [out, setOut] = useState(false)
  const [flash, setFlash] = useState<{ card: number; ok: boolean } | null>(null)
  const won = useRef(false)
  const n = useRef(0)
  const r = game.rounds[round]
  const mine = Object.values(taken).filter((w) => w === 'me').length
  const theirs = Object.values(taken).filter((w) => w === 'rival').length

  const pick = <T,>(list: T[]) => list[n.current++ % list.length]

  const nextRound = () => {
    won.current = false
    setOut(false)
    setFlash(null)
    if (round + 1 >= game.rounds.length) setPhase('over')
    else {
      setRound(round + 1)
      setPhase('read')
    }
  }

  // The teacher reads; then it's open.
  useEffect(() => {
    if (phase !== 'read' || !r) return
    return say('teacher', r, () => setPhase((p) => (p === 'read' ? 'open' : p)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round])

  // The rival slaps, unless you got there first.
  useEffect(() => {
    if (phase !== 'open' || !r) return
    const t = window.setTimeout(() => {
      if (won.current) return
      won.current = true
      setTaken((t) => ({ ...t, [r.card]: 'rival' }))
      setFlash({ card: r.card, ok: false })
      setPhase('call')
    }, rivalMs(round) * (out ? 0.5 : 1))
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round, out])

  // Whoever won says so (the rival cheers, the teacher calls yours).
  useEffect(() => {
    if (phase !== 'call' || !r) return
    const mineNow = taken[r.card] === 'me'
    return mineNow ? say('teacher', pick(game.youWin), nextRound) : say(game.rival, pick(game.rivalWins), nextRound)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // The end: who took more.
  useEffect(() => {
    if (phase !== 'over') return
    return say('teacher', mine > theirs ? game.won : mine < theirs ? game.lost : game.tied, onDone)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const slap = (card: number) => {
    if (!r || won.current || out || taken[card] || (phase !== 'read' && phase !== 'open')) return
    if (card === r.card) {
      won.current = true
      setTaken((t) => ({ ...t, [card]: 'me' }))
      setFlash({ card, ok: true })
      setPhase('call')
    } else {
      // おてつき: a wrong slap, and you sit out the round.
      setOut(true)
      setFlash({ card, ok: false })
      say('teacher', pick(game.wrongCard), () => {})
      if (phase === 'read') setPhase('open')
    }
  }

  // Number keys slap a card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = Number(e.key)
      if (!e.repeat && k >= 1 && k <= game.cards.length) slap(k - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="pointer-events-auto flex w-[min(40rem,100%)] flex-col items-center gap-2">
      <div className="flex items-center gap-3 rounded-full bg-black/45 px-3 py-0.5 text-[0.85em] text-white backdrop-blur-sm">
        <span lang="ja">かるた</span>
        <span className="text-white/60">
          Round {Math.min(round + 1, game.rounds.length)}/{game.rounds.length}
        </span>
        <span className="text-[#9ef0b0]">You {mine}</span>
        <span className="text-[#ffb3a3]" lang="ja">
          {rivalName} {theirs}
        </span>
        {out && phase !== 'call' && <span className="text-[#ffd27a]">おてつき! Wrong card: out this round</span>}
      </div>
      <div className="grid w-full grid-cols-4 gap-2">
        {game.cards.map((c, i) => {
          const who = taken[i]
          const hit = flash?.card === i
          return (
            <button
              key={c.ja}
              type="button"
              onPointerDown={() => slap(i)}
              disabled={!!who}
              className={cn(
                'corner-sm relative flex flex-col items-center gap-0.5 border-2 bg-[#fbf6e9] px-1 py-2 text-ink shadow-[0_3px_0_rgba(0,0,0,0.35)] transition-transform',
                who ? 'opacity-35' : 'hover:-translate-y-0.5 active:translate-y-0.5',
                hit && flash?.ok && 'border-[#2f9e57]',
                hit && !flash?.ok && 'border-[#d0563f]',
                !hit && 'border-[#c9b98f]',
              )}
            >
              <span className="absolute top-0.5 left-1.5 text-[0.7em] text-ink/50">{i + 1}</span>
              <span className="text-[1.8em] leading-none">{c.icon}</span>
              <span className="text-[1.05em] font-semibold" lang="ja">
                {c.ja}
              </span>
              {english && <span className="text-[0.75em] text-ink/60">{c.en}</span>}
              {who && <span className={cn('absolute right-1 bottom-0.5 text-[0.7em] font-bold', who === 'me' ? 'text-[#2f9e57]' : 'text-[#d0563f]')}>{who === 'me' ? 'YOU' : rivalName}</span>}
            </button>
          )
        })}
      </div>
      <p className="rounded-full bg-black/45 px-3 py-0.5 text-[0.8em] text-white/85 backdrop-blur-sm">Listen, then slap the card the sentence is about before {rivalName} does (click, tap, or its number).</p>
    </div>
  )
}
