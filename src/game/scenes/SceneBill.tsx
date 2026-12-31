import { useEffect, useRef, useState } from 'react'
import { payAtShop, useCard } from '../card'
import type { LifePerson } from '../life'
import { priceOf, yen } from '../shop'
import { speak } from '../speech'
import { setBill } from './director'
import { ON_TAB } from './steer'

/** The bill at the end of a night out: touch your KAERU card. If it can't
 *  cover it, Tako-san puts it on your tab at the bar and the story goes on. */
export function SceneBill({ items, voice, muted, onDone }: { items: string[]; voice: LifePerson; muted: boolean; onDone: () => void }) {
  const card = useCard()
  const [status, setStatus] = useState<'ready' | 'paying' | 'low' | 'offline' | 'done' | 'tab'>('ready')
  const busy = useRef(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const total = items.reduce((n, i) => n + (priceOf(i)?.yen ?? 0), 0)

  const pay = async () => {
    if (busy.current) return
    busy.current = true
    setStatus('paying')
    setBill('paid')
    const r = await payAtShop(items).catch(() => ({ ok: false, reason: 'offline' }) as const)
    if (r.ok) {
      setStatus('done')
      // A moment with what's left on the card.
      timer.current = window.setTimeout(onDone, 1900)
    } else {
      busy.current = false
      setBill('open')
      setStatus(r.reason)
    }
  }
  const tab = () => {
    if (busy.current) return
    busy.current = true
    setStatus('tab')
    setBill('tab')
    if (!muted) void speak(ON_TAB.ja, voice, undefined, { huh: true })
    timer.current = window.setTimeout(onDone, 3200)
  }
  const key = useRef(() => {})
  key.current = () => void (status === 'ready' ? pay() : status === 'low' || status === 'offline' ? tab() : undefined)
  useEffect(() => {
    // Not the tail of tapping through the lines: this one costs you.
    const from = performance.now()
    const on = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return
      e.preventDefault()
      if (performance.now() - from < 1200) return
      key.current()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const stuck = status === 'low' || status === 'offline'
  const big = 'corner-sm min-h-12 bg-coral px-6 py-1.5 font-semibold text-ink disabled:opacity-60'
  return (
    <div className="corner pointer-events-auto flex max-w-[min(26rem,92vw)] flex-col items-center gap-2 bg-ink/90 p-3 text-center text-paper" role="status">
      {status === 'low' && <span>Not enough on your KAERU card for {yen(total)}.</span>}
      {status === 'offline' && <span>The card reader isn’t working right now.</span>}
      {status === 'tab' ? (
        <span className="px-3 py-1">
          <span lang="ja" className="block text-[1.15em]">
            {ON_TAB.ja}
          </span>
          <span className="block text-[0.85em] text-paper-dim">{ON_TAB.en}</span>
        </span>
      ) : stuck ? (
        <button type="button" onClick={tab} className={big}>
          <span lang="ja" className="block">すみません、今度払います。</span>
          <span className="block text-[0.85em] font-normal">Sorry, I’ll pay next time.</span>
        </button>
      ) : (
        <button type="button" disabled={status !== 'ready'} onClick={pay} className={big}>
          🐸 <span lang="ja">{status === 'ready' ? 'カードでお願いします' : '…'}</span>
          {status === 'ready' && <span className="block text-[0.85em] font-normal">By card, please · {yen(total)}</span>}
        </button>
      )}
      {status === 'ready' && card.status === 'ready' && (
        <span className="text-[0.85em] text-paper-dim">
          <span lang="ja">残額</span> · on your card {yen(card.card.balance)}
        </span>
      )}
    </div>
  )
}
