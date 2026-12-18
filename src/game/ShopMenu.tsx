import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Badge, Button, Furigana, Panel, PanelTitle, cn } from '../ui'
import { JaText, jaSegments, type WordPick } from './JaText'
import type { Dict } from './dict'
import { payAtShop } from './card'
import { readingLine } from './kana'
import { MENUS, type MenuItem, type OrderHow } from './menus'

// Ordering at a walk-in with a real menu (menus.ts): pick what you want,
// say it, pay with the KAERU card. How it goes depends on the place: a
// ticket machine (buy the ticket, hand it over), a register, the bar, or
// your table. Every line shows the Japanese, its reading and what it means,
// like the bar menu at Ant 'n Bee (BarMenu.tsx).

interface Line {
  who: 'you' | 'staff' | 'machine'
  ja: string
  kana?: string
  en: string
}

type Phrase = { ja: string; kana: string; en: string }

/** What's said at each kind of place. {item} is the dish, {total} the sum. */
const SAY: Record<OrderHow, { hello: Phrase; ask: Phrase; ok: Phrase; pay: Phrase; done: Phrase; icon: string; button: string }> = {
  ticket: {
    hello: { ja: '食券をお買い求めください。', kana: 'しょっけんを おかいもとめ ください', en: 'Please buy a meal ticket first.' },
    ask: { ja: '{item}', kana: '', en: 'You press the button for {item}.' },
    ok: { ja: 'ピッ', kana: '', en: 'Beep: {item} is in.' },
    pay: { ja: 'カードをタッチしてください。', kana: 'かーどを たっちして ください', en: 'Touch your card (the machine).' },
    done: { ja: '食券お預かりします。少々お待ちください！', kana: 'しょっけん おあずかり します。 しょうしょう おまち ください', en: 'I’ll take your ticket. Just a moment!' },
    icon: '🎫',
    button: '券売機',
  },
  register: {
    hello: { ja: 'いらっしゃいませ！', kana: 'いらっしゃいませ', en: 'Welcome!' },
    ask: { ja: '{item}をください。', kana: '', en: '{item}, please.' },
    ok: { ja: 'はい、{item}ですね。', kana: '', en: 'Sure, {item}.' },
    pay: { ja: 'こちらにタッチをお願いします。', kana: 'こちらに たっちを おねがいします', en: 'Please touch your card here.' },
    done: { ja: 'ありがとうございました！', kana: 'ありがとう ございました', en: 'Thank you very much!' },
    icon: '🧾',
    button: 'レジ',
  },
  bar: {
    hello: { ja: 'いらっしゃいませ。何にしますか？', kana: 'いらっしゃいませ。 なんに しますか', en: 'Hi there. What can I get you?' },
    ask: { ja: '{item}をお願いします。', kana: '', en: '{item}, please.' },
    ok: { ja: '{item}ですね。', kana: '', en: '{item}, coming up.' },
    pay: { ja: 'カードはこちらへどうぞ。', kana: 'かーどは こちらへ どうぞ', en: 'Card here, please.' },
    done: { ja: 'お待たせしました。どうぞ！', kana: 'おまたせ しました。 どうぞ', en: 'Here you go. Enjoy!' },
    icon: '🍺',
    button: 'メニュー',
  },
  table: {
    hello: { ja: 'ご注文はお決まりですか？', kana: 'ごちゅうもんは おきまりですか', en: 'Are you ready to order?' },
    ask: { ja: '{item}をお願いします。', kana: '', en: '{item}, please.' },
    ok: { ja: 'かしこまりました。', kana: 'かしこまりました', en: 'Certainly.' },
    pay: { ja: 'お会計はカードですね。こちらにタッチしてください。', kana: 'おかいけいは かーど ですね。 こちらに たっちして ください', en: 'Paying by card? Touch it here, please.' },
    done: { ja: 'ありがとうございました。ごゆっくりどうぞ！', kana: 'ありがとう ございました。 ごゆっくり どうぞ', en: 'Thank you. Take your time!' },
    icon: '🍔',
    button: 'メニュー',
  },
}

const YOU = {
  pay: { ja: 'カードでお願いします。', kana: 'かーどで おねがいします', en: 'By card, please.' },
  low: { ja: '残高が足りないようです…', kana: 'ざんだかが たりない ようです', en: 'Looks like there isn’t enough on the card…' },
}

const sub = (p: { ja: string; kana?: string; en: string }, item: MenuItem): Line => ({
  who: 'staff',
  ja: p.ja.replace('{item}', item.ja),
  kana: p.kana ? p.kana : item.kana && p.ja.includes('{item}') ? p.ja.replace('{item}', item.kana) : undefined,
  en: p.en.replace('{item}', item.en.split(' (')[0]),
})

export function ShopMenu({
  place,
  dict,
  furigana,
  onWord,
  onCharge,
}: {
  /** A key of MENUS (give the component that as its key too: a new place, a new menu). */
  place: string
  dict: Dict | null
  furigana: boolean
  onWord: (w: WordPick) => void
  /** Open the IC card, to charge it. */
  onCharge: () => void
}) {
  const menu = MENUS[place]
  const say = SAY[menu.how]
  const staff: Line['who'] = menu.how === 'ticket' ? 'machine' : 'staff'
  const [lines, setLines] = useState<Line[]>(() => [{ ...say.hello, who: 'staff' }])
  /** What you've picked and not paid for yet (item numbers). */
  const [open, onOpenChange] = useState(false)
  const [basket, setBasket] = useState<number[]>([])
  const [paying, setPaying] = useState<false | true | 'low'>(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  const add = (...ls: Line[]) => setLines((old) => [...old, ...ls].slice(-4))
  const pick = (n: number) => {
    const item = menu.items[n]
    const you = sub(say.ask, item)
    add({ ...you, who: 'you' }, { ...sub(say.ok, item), who: staff })
    setBasket((b) => [...b, n].slice(-12))
    if (paying === 'low') setPaying(false)
  }
  const drop = (i: number) => setBasket((b) => b.filter((_, k) => k !== i))
  const total = basket.reduce((s, n) => s + menu.items[n].yen, 0)
  const pay = async () => {
    if (!basket.length || paying === true) return
    setPaying(true)
    add({ who: 'you', ...YOU.pay }, { who: staff, ...say.pay })
    const r = await payAtShop(basket.map((n) => `menu:${place}:${n}`))
    if (!r.ok && r.reason === 'low') {
      add({ who: staff, ...YOU.low })
      setPaying('low')
      return
    }
    // Paid (or no card reader, offline: on the house).
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      add({ who: 'staff', ...say.done })
      setBasket([])
      setPaying(false)
    }, 1200)
  }

  const ja = (t: string) => <JaText text={t} dict={dict} furigana={furigana} onWord={onWord} />
  const label = (t: string) => <Furigana text={jaSegments(t, dict)} furigana={furigana} />
  const section = (title: ReactNode, aside?: ReactNode) => (
    <div className="mt-4 mb-1.5 flex flex-wrap items-baseline gap-x-2 border-b border-paper/15 pb-1">
      <span className="font-sans text-lg text-accent">{title}</span>
      {aside && <span className="text-xs text-paper-dim">{aside}</span>}
    </div>
  )
  const who = (w: Line['who']) => (w === 'you' ? 'あなた' : w === 'machine' ? '券売機' : '店員')

  return (
    <div
      className="pointer-events-none absolute bottom-[76px] left-3 z-[2] flex w-[min(26rem,calc(100%-24px))] flex-col-reverse gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <Button variant={open ? 'gold' : 'secondary'} className="pointer-events-auto self-start" onClick={() => onOpenChange(!open)}>
        {say.icon} {say.button} <span className="text-sm font-normal opacity-75">{open ? '✕ close' : menu.how === 'ticket' ? 'ticket machine' : 'order'}</span>
        {basket.length > 0 && <Badge variant="shu">¥{total.toLocaleString('en-US')}</Badge>}
      </Button>
      {open && (
        <Panel tone="gold" size="sm" className="hud-scroll pointer-events-auto max-h-[calc(var(--hud-h)-250px)] overflow-y-auto px-3 py-3 leading-snug">
          <PanelTitle>{menu.title}</PanelTitle>
          <div className="flex flex-col gap-1.5">
            {lines.map((l, i) => (
              <div key={i} className={cn('corner-sm flex gap-2.5 px-2.5 py-1.5', l.who === 'you' ? 'bg-coral/15' : 'bg-white/5')}>
                <span className="w-10 shrink-0 pt-1 font-sans text-xs text-accent">{who(l.who)}</span>
                <div className="min-w-0">
                  <div className="text-base font-bold">{ja(l.ja)}</div>
                  {l.kana && <div className="text-xs text-paper-dim">{readingLine(l.ja, l.kana)}</div>}
                  <div className="text-xs text-paper-dim/80 italic">{l.en}</div>
                </div>
              </div>
            ))}
          </div>

          {menu.groups.map((g) => (
            <div key={g.ja}>
              {section(ja(g.ja), g.en)}
              {menu.items.slice(g.from, g.to).map((it, k) => {
                const n = g.from + k
                return (
                  <button
                    key={n}
                    className="corner-sm my-0.5 grid w-full grid-cols-[1fr_auto] items-center gap-x-2.5 px-2 py-1 text-left hover:bg-white/5"
                    onClick={() => pick(n)}
                  >
                    <span className="text-sm font-bold">
                      {it.star && '★ '}
                      {label(it.ja)}
                    </span>
                    <span className="row-span-2 font-mono font-bold text-[12px] text-accent">¥{it.yen.toLocaleString('en-US')}</span>
                    <span className="text-xs text-paper-dim">{it.en}</span>
                  </button>
                )
              })}
            </div>
          ))}
          {menu.note && <div className="mt-1 text-xs text-paper-dim">{menu.note}</div>}

          {basket.length > 0 && (
            <div className="corner-sm mt-3 bg-coral/15 px-2.5 py-2 [box-shadow:inset_0_0_0_1.5px_var(--color-coral)]">
              <div className="flex flex-wrap gap-1">
                {basket.map((n, i) => (
                  <button key={i} className="corner-sm bg-white/10 px-1.5 py-0.5 text-xs hover:bg-white/20" title="Take it off" onClick={() => drop(i)}>
                    {menu.items[n].ja} ✕
                  </button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-sm text-accent">¥{total.toLocaleString('en-US')}</span>
                <Button variant="primary" size="sm" disabled={paying === true} onClick={pay}>
                  🐸 {label(YOU.pay.ja)}
                </Button>
                {paying === 'low' && (
                  <Button size="sm" onClick={onCharge}>
                    チャージ · charge the card
                  </Button>
                )}
              </div>
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}
