import { useState } from 'react'
import { Button, ChoiceList, Furigana } from '../ui'
import { give, useBag } from '../state/bag'
import { payAtShop } from './card'
import type { Dict } from './dict'
import { jaSegments, pickWord, type WordPick } from './JaText'
import { speak } from './speech'
import { PHONE_YEN, SIM_YEN } from './shop'

// Buying a Japanese phone at a carrier shop (ソフトバンク, ドコモ, au...):
// the first mini story. Until you have one, the Talk app has no number to
// text from and nobody can swap numbers with you. The clerk walks you
// through it in shop Japanese, a little English if you ask, and you pay
// with the KAERU card.

export { PHONE_SHOP } from './phone-shop-names'

/** What you came for: a phone with a SIM in it, or just the SIM. */
export type Want = 'phone' | 'sim'

export type Text = { ja: string; en: string }

export interface Choice {
  ja: string
  en: string
  /** The step it leads to; a line is the clerk's gentle redirect. */
  to: number | 'pay' | Text
  /** Sets what you're buying. */
  want?: Want
}

export interface Step {
  /** The clerk's line, which can depend on what you're buying and the
   *  counter you're called to. */
  say: Text | ((w: Want, counter: number) => Text)
  choices: Choice[]
  /** Only asked when buying this. */
  only?: Want
}

export const STEPS: Step[] = [
  // 0. At the reception.
  {
    say: { ja: 'いらっしゃいませ。本日はどのようなご用件でしょうか？', en: 'Welcome. How can I help you today?' },
    choices: [
      { ja: '携帯を買いたいんですが。', en: 'I’d like to buy a phone.', to: 1, want: 'phone' },
      { ja: 'SIMカードがほしいです。', en: 'I want a SIM card (for my own phone).', to: 1, want: 'sim' },
      {
        ja: 'Phone, please. English OK?',
        en: '(in English)',
        to: {
          ja: 'あ、えっと… Phone? はい、ケータイですね。少々お待ちください。',
          en: 'Ah, um… Phone? Yes, a mobile. One moment, please.',
        },
      },
    ],
  },
  // 1. The number ticket.
  {
    say: {
      ja: 'かしこまりました。こちらの番号札をお持ちになって、おかけになってお待ちください。',
      en: 'Certainly. Please take this number ticket, have a seat and wait.',
    },
    choices: [
      { ja: 'はい、わかりました。', en: 'OK, I understand.', to: 2 },
      {
        ja: 'どのくらい待ちますか？',
        en: 'How long is the wait?',
        to: { ja: '今日は空いていますので、五分ほどです。', en: 'It’s quiet today, so about five minutes.' },
      },
    ],
  },
  // 2. Called to a counter.
  {
    say: (_, n) => ({
      ja: `大変お待たせいたしました。12番の番号札でお待ちのお客様、${n}番カウンターへどうぞ。`,
      en: `Sorry for the wait. Customer with ticket number 12, please come to counter ${n}.`,
    }),
    choices: [
      { ja: 'はい！（12番です）', en: 'Yes! (That’s me, number 12.)', to: 3 },
      {
        ja: '12番…わたしですか？',
        en: 'Number 12… is that me?',
        to: { ja: 'はい、お客様の番号札が12番ですね。あちらのカウンターへどうぞ。', en: 'Yes, your ticket is number 12. Please go to that counter over there.' },
      },
    ],
  },
  // 3. Contract or prepaid.
  {
    say: { ja: 'お待たせいたしました。ご契約ですか？それともプリペイドですか？', en: 'Thanks for waiting. A contract, or prepaid?' },
    choices: [
      { ja: 'プリペイドでお願いします。', en: 'Prepaid, please.', to: 4 },
      {
        ja: '契約でお願いします。',
        en: 'A contract, please.',
        to: {
          ja: 'ご契約には在留カードが必要です。お持ちでなければ、プリペイドがおすすめですよ。',
          en: 'A contract needs a residence card. If you don’t have one, I’d recommend prepaid.',
        },
      },
      {
        ja: 'どう違いますか？',
        en: 'What’s the difference?',
        to: {
          ja: '契約は毎月お支払い、プリペイドは先にお支払いです。旅行の方はプリペイドが多いですね。',
          en: 'With a contract you pay monthly; prepaid you pay up front. Visitors usually go prepaid.',
        },
      },
    ],
  },
  // 4. SIM only: is your phone unlocked?
  {
    only: 'sim',
    say: { ja: 'お持ちの携帯は、SIMフリーですか？', en: 'Is your phone SIM-free (unlocked)?' },
    choices: [
      { ja: 'はい、SIMフリーです。', en: 'Yes, it’s SIM-free.', to: 5 },
      {
        ja: 'SIMフリーって何ですか？',
        en: 'What’s SIM-free?',
        to: {
          ja: 'ほかの会社のSIMも使える携帯のことです。わからなければ、携帯ごとのプリペイドもありますよ。',
          en: 'A phone that works with other companies’ SIMs. If you’re not sure, there’s also prepaid with a phone included.',
        },
      },
      { ja: 'じゃあ、携帯ごとお願いします。', en: 'Then the phone too, please.', to: 5, want: 'phone' },
    ],
  },
  // 5. ID.
  {
    say: { ja: '身分証明書を見せていただけますか？', en: 'May I see some ID?' },
    choices: [
      { ja: 'はい、パスポートです。', en: 'Yes, here’s my passport.', to: 6 },
      {
        ja: '身分証明書って何ですか？',
        en: 'What’s 身分証明書?',
        to: {
          ja: 'パスポートなど、お名前がわかるものです。',
          en: 'Something with your name on it, like a passport.',
        },
      },
    ],
  },
  // 6. The price.
  {
    say: (w) =>
      w === 'sim'
        ? {
            ja: `ありがとうございます。今キャンペーン中で、通話とデータのSIMカードが${SIM_YEN}円です。`,
            en: `Thank you. There’s a campaign on: a calls-and-data SIM card is ¥${SIM_YEN}.`,
          }
        : {
            ja: `ありがとうございます。今キャンペーン中で、携帯と通話・データのプランで${PHONE_YEN}円です。`,
            en: `Thank you. There’s a campaign on: a phone with a calls-and-data plan is ¥${PHONE_YEN}.`,
          },
    choices: [
      {
        ja: 'それでお願いします。カードで。',
        en: 'That one, please. By card.',
        to: 'pay',
      },
      {
        ja: '安いですね！',
        en: 'That’s cheap!',
        to: {
          ja: 'はい、今だけなんです。いかがですか？',
          en: 'Yes, only for now. Shall we?',
        },
      },
    ],
  },
]

export const sayOf = (st: Step, w: Want, counter = 3) => (typeof st.say === 'function' ? st.say(w, counter) : st.say)

/** The next step for what you're buying (skipping the SIM questions when
 *  buying a phone). */
export const stepFor = (n: number, w: Want) => (STEPS[n].only && STEPS[n].only !== w ? n + 1 : n)

export function number() {
  const d = () => Math.floor(Math.random() * 10)
  return `080-${d()}${d()}${d()}${d()}-${d()}${d()}${d()}${d()}`
}

/** Pays with the KAERU card and hands over the phone (or SIM): the number,
 *  or null when the card is short. Offline (no card here): on the house. */
export async function buyPhone(w: Want): Promise<string | null> {
  const r = await payAtShop([w === 'sim' ? 'phone:sim' : 'phone:prepaid'])
  if (!r.ok && r.reason === 'low') return null
  const n = number()
  give({
    id: 'phone',
    ja: w === 'sim' ? 'プリペイドSIM' : 'プリペイド携帯',
    en: w === 'sim' ? 'Prepaid Japanese SIM (in your own phone)' : 'Prepaid Japanese phone',
    note: n,
  })
  return n
}

/** The clerk's thank-you with your new number. */
export const doneLine = (w: Want, n: string): Text =>
  w === 'sim'
    ? { ja: `ありがとうございます！SIMを入れておきました。お客様の番号は${n}です。`, en: `Thank you! I’ve put the SIM in for you. Your number is ${n}.` }
    : { ja: `ありがとうございます！お客様の番号は${n}です。`, en: `Thank you! Your number is ${n}.` }

export const LOW_LINE: Text = { ja: '申し訳ございません、カードの残高が足りないようです。', en: 'I’m sorry, the card doesn’t seem to have enough on it.' }

export function PhoneShopPanel({
  shop,
  dict,
  furigana,
  english,
  muted,
  onWord,
  onDone,
}: {
  shop: string
  dict: Dict | null
  furigana: boolean
  english: boolean
  muted: boolean
  onWord: (w: WordPick) => void
  onDone: () => void
}) {
  const phone = useBag((s) => s.items.phone)
  const [step, setStep] = useState(0)
  const [want, setWant] = useState<Want>('phone')
  const [line, setLine] = useState<Text>(sayOf(STEPS[0], 'phone'))
  const [said, setSaid] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)
  const [done, setDone] = useState<{ ja: string; en: string } | null>(null)
  const clerk = (l: { ja: string; en: string }) => {
    setLine(l)
    if (!muted) void speak(l.ja, null)
  }
  const ja = (t: string) => <Furigana text={jaSegments(t, dict)} furigana={furigana} onWord={pickWord(onWord)} />

  if (phone && !done)
    return (
      <div className="flex flex-col gap-2">
        <p>{ja('いつもありがとうございます。')}</p>
        <p className="text-paper-dim">You already have a Japanese phone: {phone.note}. Swap numbers with people you meet (番号交換).</p>
        <Button onClick={onDone}>OK</Button>
      </div>
    )

  const choose = async (c: Choice) => {
    setSaid(c.ja)
    const w = c.want ?? want
    if (c.want) setWant(c.want)
    if (c.to === 'pay') {
      setPaying(true)
      const n = await buyPhone(w)
      setPaying(false)
      if (!n) {
        clerk(LOW_LINE)
        return
      }
      const end = doneLine(w, n)
      clerk(end)
      setDone(end)
      return
    }
    if (typeof c.to === 'number') {
      const next = stepFor(c.to, w)
      setStep(next)
      clerk(sayOf(STEPS[next], w))
    } else clerk(c.to)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="text-[0.8em] text-paper-dim">{shop} · 店員 shop clerk</div>
      {said && <div className="corner-sm self-end max-w-[85%] bg-matcha px-3 py-1.5 text-sumi">{ja(said)}</div>}
      <div className="corner-sm bg-paper px-3 py-2 text-ink">
        <div className="text-[1.1em] leading-[1.8]">{ja(line.ja)}</div>
        {english && <div className="text-[0.85em] opacity-70">{line.en}</div>}
      </div>
      {done ? (
        <div className="flex flex-col gap-2">
          <p className="text-[0.9em] text-paper-dim">📱 {want === 'sim' ? 'Your phone has a Japanese number now' : 'You have a Japanese phone'}. Ask people you meet: 「番号交換しませんか？」. Texts show up in 💬 Talk on the menu.</p>
          <Button variant="primary" onClick={onDone}>
            {ja('ありがとうございました！')}
          </Button>
        </div>
      ) : (
        <ChoiceList
          key={`${step}:${line.ja}`}
          autoFocus
          numbered
          items={STEPS[step].choices.map((c) => ({
            label: c.ja,
            hint: english ? c.en : undefined,
            disabled: paying,
          }))}
          onChoose={(i) => void choose(STEPS[step].choices[i])}
        />
      )}
    </div>
  )
}
