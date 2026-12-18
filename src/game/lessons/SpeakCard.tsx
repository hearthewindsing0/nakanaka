import { useEffect, useState } from 'react'
import { Furigana, cn } from '../../ui'
import { jaSegments, pickWord, type WordPick } from '../JaText'
import type { Dict } from '../dict'
import { hush, useListen } from '../speech'
import { grade, type Grade } from './grade'
import type { Line } from '.'

// Your turn to say it, out loud: the line is up, you hold Space (or the
// mic) and say it, let go, and it's heard and checked. Close enough counts;
// a miss gets one more go, then the class moves on (no one's stuck). With
// no microphone you say it anyway and carry on.

const MARK: Record<Grade, { label: string; color: string }> = {
  great: { label: '◎ よくできました Spot on', color: 'text-[#9ef0b0]' },
  close: { label: '○ おしい Nearly', color: 'text-[#ffd27a]' },
  off: { label: '△ もう一回 Not quite', color: 'text-[#ffb3a3]' },
}

export function SpeakCard({ line, also, name, nameEn, dict, furigana, english, onWord, onDone }: { line: Line; also?: string[]; name: string; nameEn: string; dict: Dict | null; furigana: boolean; english: boolean; onWord: (w: WordPick) => void; onDone: (ok: boolean, skipped?: boolean) => void }) {
  const [tries, setTries] = useState(0)
  const [heard, setHeard] = useState<{ text: string; grade: Grade } | null>(null)
  const target = name ? line.ja.replaceAll('{name}', name) : line.ja.replaceAll('{name}', 'わたし')
  const mic = useListen((text) => {
    const g = text.trim() ? grade(text, target, also, dict).grade : 'off'
    setHeard({ text: text.trim() || '…', grade: g })
    setTries((t) => t + 1)
  })
  // Hold Space (or V) to speak; let go to be heard.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.code === 'Space' || e.code === 'KeyV'
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
    const down = (e: KeyboardEvent) => {
      if (!key(e) || typing(e) || !mic.supported) return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat || mic.hearing) return
      hush()
      mic.start()
    }
    const up = (e: KeyboardEvent) => {
      if (key(e) && !typing(e)) mic.stop()
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
    }
  })
  const done = heard && (heard.grade !== 'off' || tries >= 2)
  // The mic didn't work (blocked, none, nothing heard): keep the reason up
  // and let them say it aloud anyway, instead of only Skip.
  const [trouble, setTrouble] = useState<string | null>(null)
  useEffect(() => {
    if (mic.error) setTrouble(mic.error)
  }, [mic.error])
  return (
    <div className="corner pointer-events-auto flex w-[min(34rem,100%)] flex-col items-center gap-1.5 bg-ink/80 px-4 py-3 text-paper elevation-sm">
      <div className="eyebrow">YOUR TURN · say it out loud</div>
      <p className="text-center text-[1.45em] leading-[1.75]" lang="ja">
        <Furigana text={jaSegments(target, dict)} furigana={furigana} onWord={pickWord(onWord)} />
      </p>
      {english && <p className="translation -mt-1 text-center">{name ? line.en.replaceAll('{nameEn}', nameEn || name) : line.en}</p>}
      {(mic.listening || mic.hearing) && (
        <p className="text-[0.95em] text-white/80" lang="ja">
          {mic.listening ? '🎤 ' : '… '}
          {mic.interim || (mic.listening ? 'Listening…' : 'Hearing you…')}
        </p>
      )}
      {heard && !mic.listening && !mic.hearing && (
        <div className="flex flex-col items-center">
          <p className="text-[0.95em] text-white/80">
            You said: <span lang="ja">{heard.text}</span>
          </p>
          <p className={cn('text-[1em] font-semibold', MARK[heard.grade].color)}>{MARK[heard.grade].label}</p>
        </div>
      )}
      {trouble && !mic.listening && !mic.hearing && !heard && <p className="text-center text-[0.85em] text-[#ffb3a3]">🎤 {trouble}</p>}
      <div className="mt-1 flex flex-wrap justify-center gap-2 max-sm:self-start">
        {done ? (
          <button type="button" autoFocus onClick={() => onDone(heard.grade !== 'off')} className="corner-sm bg-coral px-3 py-2 text-[0.9em] text-ink hover:bg-white">
            Go on ▸
          </button>
        ) : mic.supported ? (
          <button
            type="button"
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              hush()
              mic.start()
            }}
            onPointerUp={() => mic.stop()}
            onPointerCancel={() => mic.stop()}
            onContextMenu={(e) => e.preventDefault()}
            className={cn('corner-sm px-3 py-1 text-[0.9em]', mic.listening ? 'bg-shu text-white' : 'bg-coral text-sumi hover:bg-paper')}
          >
            🎤 {heard ? 'Try again' : 'Hold to speak'} <span className="hidden text-ink/60 sm:inline">(hold Space)</span>
          </button>
        ) : (
          <button type="button" autoFocus onClick={() => onDone(true)} className="corner-sm bg-coral px-3 py-2 text-[0.9em] text-ink hover:bg-white">
            I said it out loud ▸
          </button>
        )}
        {!done && trouble && mic.supported && (
          <button type="button" onClick={() => onDone(true)} className="corner-sm bg-white/10 px-3 py-1 text-[0.9em] text-paper hover:bg-white/20">
            I said it out loud ▸
          </button>
        )}
        {!done && (
          <button type="button" onClick={() => onDone(false, true)} className="corner-sm bg-white/10 px-3 py-1 text-[0.9em] text-paper hover:bg-white/20">
            Skip
          </button>
        )}
      </div>
    </div>
  )
}
