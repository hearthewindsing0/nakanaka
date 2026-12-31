import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Panel, Slider, UiRoot, cn } from '../ui'
import { FACES } from '../game/people3d/faces'
import { BEARDS, CLOTH_COLORS, GENDERS, GLASSES, HAIR_COLORS, HATS, HEIGHTS, OUTFITS, SKIN_TONES, TUNES, hairChoices, presetFor, randomAvatar, type Avatar, type Choice, type Swatch, type TuneKey } from '../game/avatar'
import { EXPRESSIONS, EXPRESSION_NAMES, GESTURE_FOR, type Clip, type Expression, type FaceKey } from '../game/people3d/expressions'
import { BODY_TYPES } from '../game/people3d/styles'
import { kanaReading, kanaRomaji, nameToKatakana, romajiToKatakana } from '../game/kana'
import type { Settings } from '../characters/Characters'
import { registerTools } from '../characters/webmcp'
import { Turntable, type Shot, type StageLook } from './Turntable'

// The character creator, built on the character playground (/characters/):
// the same modeled Pocket Cinema person on a turntable, the playground's body
// types and size sliders, face previews, and its WebMCP tools so an AI
// agent in the browser can design the character too. Then the name. Every
// choice is labelled in Japanese with its reading and English. Built to be
// reused (a clothes shop could open it on the clothes tab later).
// The dev-only parts of the playground (model files, art styles,
// materials, animation scrubbing) stay on /characters/.

type Tab = 'body' | 'face' | 'hair' | 'clothes'
const TABS: { v: Tab; ja: string; yomi: string; en: string; shot: Shot }[] = [
  { v: 'body', ja: '体', yomi: 'からだ', en: 'Body', shot: 'full' },
  { v: 'face', ja: '顔', yomi: 'かお', en: 'Face', shot: 'face' },
  { v: 'hair', ja: '髪', yomi: 'かみ', en: 'Hair', shot: 'face' },
  { v: 'clothes', ja: '服', yomi: 'ふく', en: 'Clothes', shot: 'full' },
]

/** Japanese with its reading over it (ruby), when it has one. */
function Ja({ ja, yomi, className }: { ja: string; yomi?: string; className?: string }) {
  return (
    <span lang="ja" className={className}>
      {yomi ? (
        <ruby>
          {ja}
          <rt>{yomi}</rt>
        </ruby>
      ) : (
        ja
      )}
    </span>
  )
}

function Section({ ja, yomi, en, children }: { ja: string; yomi?: string; en: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-baseline gap-2 leading-none">
        <Ja ja={ja} yomi={yomi} className="shrink-0 text-lg font-bold whitespace-nowrap" />
        <span className="text-sm text-paper-dim">{en}</span>
      </h3>
      {children}
    </section>
  )
}

/** Equal-width choice buttons, Japanese over English. */
function Choices<T extends string>({ items, value, onPick, cols = 3 }: { items: Choice<T>[]; value: T; onPick: (v: T) => void; cols?: number }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {items.map((c) => (
        <button
          key={c.v}
          type="button"
          aria-pressed={c.v === value}
          onClick={() => onPick(c.v)}
          className={cn(
            'corner-sm flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center leading-tight transition-colors',
            c.v === value ? 'bg-coral/10 text-paper border border-accent [&_rt]:text-paper' : 'bg-ink-2 text-paper border border-paper/20 hover:border-paper/60',
          )}
        >
          <Ja ja={c.ja} yomi={c.yomi} className={cn('font-bold whitespace-nowrap', c.ja.length > 5 && cols >= 4 ? 'text-xs' : c.ja.length > 5 ? 'text-sm' : 'text-base')} />
          <span className={cn('text-xs', c.v === value ? 'text-accent' : 'text-paper-dim')}>{c.en}</span>
        </button>
      ))}
    </div>
  )
}

/** Round color swatches in an even grid; the picked one's name below. */
function Swatches({ items, value, onPick, cols = 8 }: { items: Swatch[]; value: string; onPick: (c: string) => void; cols?: number }) {
  const picked = items.find((s) => s.c === value)
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid justify-items-center gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {items.map((s) => (
          <button
            key={s.c}
            type="button"
            aria-label={s.en}
            title={s.en}
            aria-pressed={s.c === value}
            onClick={() => onPick(s.c)}
            className={cn(
              'aspect-square w-full max-w-10 rounded-full transition-transform hover:scale-110',
              s.c === value ? 'shadow-[0_0_0_3px_var(--color-ink),0_0_0_5px_var(--color-coral)]' : 'shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.25)]',
            )}
            style={{ background: s.c }}
          />
        ))}
      </div>
      {picked && picked.ja !== 'はだ' && (
        <div className="text-sm text-paper-dim">
          <span lang="ja" className="text-paper">
            {picked.ja}
          </span>{' '}
          · {picked.en}
        </div>
      )}
    </div>
  )
}

function YesNo({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Choices
      items={[
        { v: 'yes', ja: 'あり', en: 'Yes' },
        { v: 'no', ja: 'なし', en: 'No' },
      ]}
      value={value ? 'yes' : 'no'}
      onPick={(v) => onChange(v === 'yes')}
      cols={2}
    />
  )
}

/** A size slider, 1 = normal in the middle of the bar's feel. */
function Size({ k, a, set }: { k: TuneKey; a: Avatar; set: (p: Partial<Avatar>) => void }) {
  const t = TUNES.find((x) => x.k === k)!
  const v = a[k] ?? 1
  return (
    <div className="grid grid-cols-[minmax(0,7.5rem)_1fr_2.5rem] items-center gap-3">
      <span className="flex flex-col leading-tight">
        <Ja ja={t.ja} yomi={t.yomi} className="text-sm font-bold" />
        <span className="text-xs text-paper-dim">{t.en}</span>
      </span>
      <Slider min={t.min} max={t.max} step={0.05} value={[v]} onValueChange={([x]) => set({ [k]: Math.round(x * 100) / 100 })} aria-label={t.en} />
      <span className="text-right text-sm tabular-nums text-paper-dim">{Math.round(v * 100)}%</span>
    </div>
  )
}

function LookTab({ tab, a, set, face }: { tab: Tab; a: Avatar; set: (p: Partial<Avatar>) => void; face: { expression: Expression; pick: (e: Expression) => void } }) {
  switch (tab) {
    case 'body':
      return (
        <>
          <Section ja="性別" yomi="せいべつ" en="Gender">
            <Choices items={GENDERS} value={a.gender} onPick={(g) => g !== a.gender && set(presetFor(g, a))} cols={2} />
          </Section>
          <Section ja="体型" yomi="たいけい" en="Body type">
            <Choices items={BODY_TYPES[a.gender].map((b) => ({ v: b.id, ja: b.ja, en: b.en }))} value={a.body ?? ''} onPick={(body) => set({ body })} cols={4} />
          </Section>
          <Section ja="身長" yomi="しんちょう" en="Height">
            <Choices items={HEIGHTS} value={a.height} onPick={(height) => set({ height })} />
          </Section>
          <Section ja="肌の色" yomi="はだのいろ" en="Skin tone">
            <Swatches items={SKIN_TONES} value={a.skin} onPick={(skin) => set({ skin })} />
          </Section>
          <Section ja="大きさ" yomi="おおきさ" en="Sizes">
            <div className="flex flex-col gap-2">
              {TUNES.map((t) => (
                <Size key={t.k} k={t.k} a={a} set={set} />
              ))}
              {TUNES.some((t) => (a[t.k] ?? 1) !== 1) && (
                <button type="button" onClick={() => set({ headSize: 1, handSize: 1, armSize: 1, legSize: 1 })} className="self-start text-sm text-paper-dim underline hover:text-paper">
                  Back to normal sizes
                </button>
              )}
            </div>
          </Section>
        </>
      )
    case 'face':
      return (
        <>
          <Section ja="顔の形" yomi="かおのかたち" en="Face">
            <Choices items={FACES[a.gender].map(({ shape: _, ...f }) => f)} value={a.face ?? 'classic'} onPick={(v) => set({ face: v })} cols={4} />
          </Section>
          {a.gender === 'man' && (
            <Section ja="ひげ" en="Beard">
              <Choices items={BEARDS} value={a.beard ?? 'none'} onPick={(beard) => set({ beard })} cols={3} />
            </Section>
          )}
          <Section ja="表情" yomi="ひょうじょう" en="Try a face (just to see it)">
            <Choices items={(Object.keys(EXPRESSIONS) as Expression[]).map((e) => ({ v: e, ...EXPRESSION_NAMES[e], ...(e === 'embarrassed' ? { en: 'Shy' } : {}) }))} value={face.expression} onPick={face.pick} cols={5} />
          </Section>
          <Section ja="めがね" en="Glasses">
            <Choices items={GLASSES} value={a.glasses} onPick={(glasses) => set({ glasses })} />
          </Section>
        </>
      )
    case 'hair':
      return (
        <>
          <Section ja="髪型" yomi="かみがた" en="Hairstyle">
            <Choices items={hairChoices(a)} value={a.hair} onPick={(hair) => set({ hair })} cols={3} />
          </Section>
          <Section ja="髪の色" yomi="かみのいろ" en="Hair color">
            <Swatches items={HAIR_COLORS} value={a.hairColor} onPick={(hairColor) => set({ hairColor })} cols={5} />
          </Section>
          <Section ja="ぼうし" en="Hat">
            <Choices items={HATS} value={a.hat} onPick={(hat) => set({ hat })} />
          </Section>
        </>
      )
    case 'clothes':
      return (
        <>
          <Section ja="服" yomi="ふく" en="Outfit">
            <Choices items={OUTFITS} value={a.outfit} onPick={(outfit) => set({ outfit })} />
          </Section>
          <Section ja="上の色" yomi="うえのいろ" en="Top color">
            <Swatches items={CLOTH_COLORS} value={a.top} onPick={(top) => set({ top })} />
          </Section>
          {a.outfit !== 'dress' && (
            <Section ja="下の色" yomi="したのいろ" en={a.outfit === 'skirt' ? 'Skirt color' : 'Pants color'}>
              <Swatches items={CLOTH_COLORS} value={a.bottom} onPick={(bottom) => set({ bottom })} />
            </Section>
          )}
          <Section ja="リュック" en="Backpack">
            <YesNo value={a.backpack} onChange={(backpack) => set({ backpack })} />
          </Section>
          {(a.backpack || a.hat !== 'none' || a.hair === 'ponytail') && (
            <Section ja="小物の色" yomi="こもののいろ" en="Bag, hat and hair tie color">
              <Swatches items={CLOTH_COLORS} value={a.accent} onPick={(accent) => set({ accent })} />
            </Section>
          )}
        </>
      )
  }
}

function NameStep({ a, set }: { a: Avatar; set: (p: Partial<Avatar>) => void }) {
  // The katakana follows the name until the player types their own sound.
  const [sound, setSound] = useState('')
  const reading = useMemo(() => kanaReading(a.kana), [a.kana])
  return (
    <>
      <Section ja="お名前は？" yomi="おなまえは" en="What's your name?">
        <input
          autoFocus
          value={a.name}
          maxLength={40}
          placeholder="Your name"
          onChange={(e) => {
            const name = e.target.value
            set({ name, kana: sound ? a.kana : nameToKatakana(name) })
          }}
          className="corner-sm h-14 w-full bg-paper px-4 text-2xl text-ink outline-none placeholder:text-ink/40 focus-visible:shadow-[0_0_0_3px_var(--color-coral)]"
        />
      </Section>
      <div className="corner flex flex-col items-center gap-3 bg-ink-2 px-3 py-4 frame">
        <div className="eyebrow">In Japanese</div>
        {/* Smaller for long names, broken only between words (・ and ＝). */}
        <div lang="ja" className={cn('min-h-12 text-center font-sans leading-tight text-paper', a.kana.length > 14 ? 'text-2xl' : a.kana.length > 6 ? 'text-4xl' : 'text-5xl leading-none')}>
          {a.kana ? a.kana.split(/(?<=[・＝])/).map((w, i) => <span key={i} className="inline-block">{w}</span>) : '…'}
        </div>
        {reading.length > 0 && (
          <>
            <div className="flex flex-wrap justify-center gap-1.5">
              {reading.map((p, i) => (
                <div key={i} className="corner-sm flex min-w-11 flex-col items-center bg-ink-3 px-2 py-1">
                  <span lang="ja" className="text-xl leading-tight">
                    {p.kana}
                  </span>
                  <span className="text-sm text-accent">{p.romaji}</span>
                </div>
              ))}
            </div>
            <div className="text-paper-dim">
              Said <span className="font-semibold text-paper">{kanaRomaji(a.kana)}</span>
            </div>
          </>
        )}
      </div>
      <Section ja="ちがう？" en="Doesn't sound right? Type how it sounds">
        <input
          value={sound}
          placeholder={a.name ? 'e.g. henri-' : 'e.g. henri- (- makes a long sound)'}
          onChange={(e) => {
            const v = e.target.value
            setSound(v)
            set({ kana: v.trim() ? romajiToKatakana(v.trim()) : nameToKatakana(a.name) })
          }}
          className="corner-sm h-12 w-full bg-ink-3 px-4 text-lg text-paper outline-none placeholder:text-paper-dim/70 focus-visible:shadow-[0_0_0_3px_var(--color-coral)]"
        />
      </Section>
      <p className="text-sm leading-relaxed text-paper-dim">
        Names from other languages are written in <Ja ja="カタカナ" className="text-paper" /> (katakana), one of Japan's three scripts. A dash (ー) makes a sound long; a small ッ is a short pause.
      </p>
    </>
  )
}

const clampTo = (k: TuneKey, v: number) => {
  const t = TUNES.find((x) => x.k === k)!
  return Math.min(t.max, Math.max(t.min, v))
}

/** Full-screen character creator. `onDone` gets the finished character. */
export function Creator({ initial, scale, width, height, onDone, onBack }: { initial: Avatar; scale: number; width: number; height: number; onDone: (a: Avatar) => void; onBack: () => void }) {
  const [a, setA] = useState(initial)
  const [tab, setTab] = useState<Tab>('body')
  const [step, setStep] = useState<'look' | 'name'>('look')
  const set = (p: Partial<Avatar>) => setA((old) => ({ ...old, ...p }))
  // The face on the stage: tried on, not saved with the character.
  const [pose, setPose] = useState<StageLook>({ expression: 'neutral', gesture: null, gestureKey: 0 })
  const tryFace = (expression: Expression) => {
    const g = GESTURE_FOR[expression] ?? null
    setPose((p) => ({ ...p, expression, face: null, gesture: g, gestureKey: g ? p.gestureKey + 1 : p.gestureKey }))
  }
  const play = (clip: Clip) => setPose((p) => ({ ...p, gesture: clip, gestureKey: p.gestureKey + 1 }))
  // An agent can ask for a close-up or the whole body.
  const [shotOver, setShotOver] = useState<Shot | null>(null)
  // Side by side on wide screens; the figure on top on tall ones.
  const wide = width >= 720 && width > height * 0.9
  const panelW = wide ? Math.min(440, width * 0.48) : width
  // On a phone the options get the room: the figure takes under a third.
  const stageH = wide ? height : Math.max(170, height * 0.3)
  const tabInfo = TABS.find((t) => t.v === tab)!
  const shot: Shot = step === 'name' ? 'full' : shotOver ?? tabInfo.shot
  const done = () => onDone({ ...a, name: a.name.trim(), kana: a.kana || nameToKatakana(a.name) })

  // The playground's WebMCP tools (characters/webmcp.ts), pointed at this
  // creator: agents read and write the character as playground settings.
  const live = useRef({ a, pose, shot })
  live.current = { a, pose, shot }
  useEffect(
    () =>
      registerTools({
        get: (): Settings => {
          const { a, pose, shot } = live.current
          return {
            avatar: a,
            shape: null,
            head: a.headSize ?? 1,
            hands: a.handSize ?? 1,
            arms: a.armSize ?? 1,
            legs: a.legSize ?? 1,
            expression: pose.expression,
            face: (pose.face as Record<string, number>) ?? null,
            talking: !!pose.talking,
            say: pose.say ?? '',
            clip: 'Idle',
            speed: 1,
            scrub: null,
            shot,
            material: 'style',
            modelStyle: 'pocket',
            spin: true,
          }
        },
        set: (p) => {
          const next: Partial<Avatar> = { ...(p.avatar ?? {}) }
          if (p.head !== undefined) next.headSize = clampTo('headSize', p.head)
          if (p.hands !== undefined) next.handSize = clampTo('handSize', p.hands)
          if (p.arms !== undefined) next.armSize = clampTo('armSize', p.arms)
          if (p.legs !== undefined) next.legSize = clampTo('legSize', p.legs)
          // The creator has only the body types (no classic body).
          if ('body' in next && !next.body) delete next.body
          // Kept in `live` at once too, so tools called back to back see it.
          const L = live.current
          if (Object.keys(next).length) {
            L.a = { ...L.a, ...next }
            setA(L.a)
          }
          if (p.expression || p.face !== undefined || p.talking !== undefined || p.say !== undefined) {
            L.pose = {
              ...L.pose,
              ...(p.expression ? { expression: p.expression } : {}),
              ...(p.face !== undefined ? { face: p.face as Partial<Record<FaceKey, number>> | null } : {}),
              ...(p.talking !== undefined ? { talking: p.talking } : {}),
              ...(p.say !== undefined ? { say: p.say } : {}),
            }
            setPose(L.pose)
          }
          if (p.shot === 'face' || p.shot === 'full') setShotOver(p.shot)
          else if (p.shot === 'torso') setShotOver('face')
        },
        reset: () => setA((old) => ({ ...presetFor(old.gender), name: old.name, kana: old.kana })),
        play,
        info: () => ({ clips: ['Idle', 'Walk', 'Talk', 'Nod', 'Bow', 'Wave', 'Laugh', 'Think', 'Scratch', 'Shrug'], faceKeys: [], parts: [], bones: [] }),
        snapshot: (size) => {
          const c = document.querySelector<HTMLCanvasElement>('[data-creator-stage] canvas')
          if (!c) return null
          const k = Math.min(1, size / c.width)
          const out = document.createElement('canvas')
          out.width = Math.round(c.width * k)
          out.height = Math.round(c.height * k)
          out.getContext('2d')?.drawImage(c, 0, 0, out.width, out.height)
          return out.toDataURL('image/png')
        },
      }),
    [],
  )

  return (
    <div className="absolute inset-0 overflow-hidden bg-ink">
      {/* The stage, in real pixels (outside the zoomed UI). */}
      <div data-creator-stage className="absolute top-0 left-0 bg-[radial-gradient(ellipse_at_50%_48%,#56667b_0%,#243043_42%,var(--color-ink)_75%)]" style={{ width: wide ? `calc(100% - ${panelW * scale}px)` : '100%', height: wide ? '100%' : stageH * scale }}>
        <Turntable avatar={a} shot={shot} wave={step === 'name'} look={pose} />
      </div>
      <UiRoot scale={scale} className="pointer-events-none absolute top-0 left-0" style={{ width, height }}>
        {step === 'look' && !wide && (
          <button type="button" onClick={onBack} className="pointer-events-auto absolute top-4 right-4 py-1 text-sm text-paper-dim underline underline-offset-4 hover:text-accent">
            Back to title
          </button>
        )}
        <div className="absolute top-5 left-5">
          <div className="eyebrow">{step === 'look' ? '01 / 02' : '02 / 02'}</div>
          <h1 className={cn('font-serif font-normal tracking-tight', wide ? 'text-4xl' : 'text-xl')} lang="en">
            {step === 'look' ? 'Your look' : 'Your name'}
          </h1>
        </div>
        <div className="pointer-events-auto absolute right-0 bottom-0 flex flex-col p-3" style={{ width: panelW, height: wide ? height : height - stageH }}>
          <div className="min-h-0 flex-1 [&>[data-slot=panel]]:h-full">
            <Panel className="flex h-full min-h-0 flex-col gap-0 p-0">
              {step === 'look' && (
                <div className="grid grid-cols-4 border-b border-paper/20 bg-ink-2">
                  {TABS.map((t) => (
                    <button
                      key={t.v}
                      type="button"
                      aria-pressed={t.v === tab}
                      onClick={() => {
                        setTab(t.v)
                        setShotOver(null)
                      }}
                      className={cn(
                        'flex flex-col items-center justify-center border-b-2 px-1 leading-tight',
                        wide ? 'gap-1 py-3' : 'gap-0.5 py-1.5',
                        t.v === tab ? 'border-accent text-accent' : 'border-transparent text-paper-dim hover:bg-white/10 hover:text-paper',
                      )}
                    >
                      <Ja ja={t.ja} yomi={t.yomi} className={cn('font-bold', wide ? 'text-lg' : 'text-base')} />
                      <span className="font-mono text-xs">{t.en}</span>
                    </button>
                  ))}
                </div>
              )}
              <div key={step === 'look' ? tab : step} className={cn('hud-scroll flex min-h-0 flex-1 flex-col overflow-y-auto [&>*]:shrink-0', wide ? 'gap-5 p-4' : 'gap-4 p-3')}>{step === 'look' ? <LookTab tab={tab} a={a} set={set} face={{ expression: pose.expression, pick: tryFace }} /> : <NameStep a={a} set={set} />}</div>
              <div className={cn('grid grid-cols-2 gap-2 border-t border-paper/15', wide ? 'p-3' : 'p-2')}>
                {step === 'look' ? (
                  <>
                    <Button size={wide ? 'lg' : 'md'} variant="secondary" onClick={() => setA((old) => randomAvatar(old))}>
                      Random
                    </Button>
                    <Button size={wide ? 'lg' : 'md'} variant="primary" onClick={() => setStep('name')}>
                      Next →
                    </Button>
                  </>
                ) : (
                  <>
                    <Button size={wide ? 'lg' : 'md'} variant="secondary" onClick={() => setStep('look')}>
                      ← Back
                    </Button>
                    <Button size={wide ? 'lg' : 'md'} variant="primary" disabled={!a.name.trim()} onClick={done}>
                      Start →
                    </Button>
                  </>
                )}
              </div>
            </Panel>
          </div>
          {step === 'look' && wide && (
            <button type="button" onClick={onBack} className="mt-2 self-center py-1 text-sm text-paper-dim underline underline-offset-4 hover:text-accent">
              Back to title
            </button>
          )}
        </div>
      </UiRoot>
    </div>
  )
}
