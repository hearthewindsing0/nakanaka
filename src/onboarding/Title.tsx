import { useState, type ReactNode } from 'react'
import { Button, TitleScreen, UiRoot, Window } from '../ui'
import type { Avatar } from '../game/avatar'

/** An account used on this device before (game/account.ts). */
export interface TitleAccount {
  email: string
  /** How it signs in, in words: "Google", "a passkey"... */
  via: string
}

/** The title over the slowly turning diorama.
 *
 *  - Signed in, or a guest with a character: Continue as them.
 *  - Signed out on a device that has played with an account before:
 *    Continue as that account (signing in the way it did last time), or
 *    switch to another account, or start a new character.
 *  - Nobody yet: Start, or "I have an account".
 *
 *  `signIn`: the account window, for "I have an account" and "Use another
 *  account" (once signed in, the character shows up under Continue). */
export function Title({
  saved,
  time,
  scale,
  width,
  height,
  onStart,
  onContinue,
  signIn,
  accounts = [],
  onResume,
}: {
  time: string
  saved: Avatar | null
  scale: number
  width: number
  height: number
  onStart: () => void
  onContinue: () => void
  signIn?: ReactNode
  accounts?: TitleAccount[]
  /** Sign back in as one of `accounts`; resolves to a note to show (an
   *  email sent, an error), or null. */
  onResume?: (email: string) => Promise<string | null>
}) {
  const [account, setAccount] = useState(false)
  // Starting over replaces the saved character: say so first.
  const [confirm, setConfirm] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const resume = async (email: string) => {
    if (!onResume) return
    setBusy(true)
    setNote(null)
    setNote(await onResume(email).catch((e: unknown) => (e instanceof Error ? e.message : String(e))))
    setBusy(false)
  }
  const [last, ...others] = accounts
  return (
    <UiRoot scale={scale} className="absolute top-0 left-0" style={{ width, height }}>
      <TitleScreen time={time}>
        {saved ? (
          <>
            <Button size="lg" variant="primary" className="h-16 w-full min-w-0 flex-col gap-1" onClick={onContinue} autoFocus>
              <span className="text-xl">つづける · Continue</span>
              <span className="max-w-full truncate text-sm font-normal text-sumi/85">
                as <span lang="ja">{saved.kana}</span> ({saved.name})
              </span>
            </Button>
            <Button size="lg" variant="outline" className="w-full" onClick={() => setConfirm(true)}>
              New game
            </Button>
          </>
        ) : last ? (
          <>
            <Button size="lg" variant="primary" className="h-16 w-full min-w-0 flex-col gap-1" disabled={busy} onClick={() => void resume(last.email)} autoFocus>
              <span className="text-xl">つづける · Continue</span>
              <span className="max-w-full truncate text-sm font-normal text-sumi/85">
                as {last.email} · {last.via}
              </span>
            </Button>
            {others.map((a) => (
              <Button key={a.email} variant="secondary" className="w-full truncate" disabled={busy} onClick={() => void resume(a.email)}>
                {a.email}
              </Button>
            ))}
            {note && <p className="corner-sm bg-ink/85 px-3 py-2 text-sm text-paper">{note}</p>}
            <div className="flex flex-wrap gap-3">
              {signIn && (
                <Button variant="outline" className="flex-1" onClick={() => setAccount(true)}>
                  Switch account
                </Button>
              )}
              <Button variant="outline" className="flex-1" onClick={onStart}>
                New character
              </Button>
            </div>
          </>
        ) : (
          <>
            <Button size="lg" variant="primary" className="w-full justify-between" onClick={onStart} autoFocus>
              <span>はじめる</span>
              <span className="ml-auto text-base" lang="en">Start</span>
              <span aria-hidden>→</span>
            </Button>
            {signIn && (
              <Button size="lg" variant="outline" className="w-full justify-between" onClick={() => setAccount(true)}>
                ログイン <span className="text-base" lang="en">I have an account</span>
              </Button>
            )}
          </>
        )}
      </TitleScreen>
      {saved && (
        <Window open={confirm} onOpenChange={setConfirm} width={460} title="新しいゲーム" subtitle="Start a new game?">
          <div className="flex flex-col gap-4">
            <p>
              You'll play the opening again and make a new character, who replaces <span lang="ja">{saved.kana}</span> ({saved.name}).
            </p>
            <p className="text-paper-dim">Your KAERU card, the places you've found and the people you've met stay with you.</p>
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)} autoFocus>
                Keep {saved.name}
              </Button>
              <Button variant="primary" className="flex-1" onClick={onStart}>
                Start a new game
              </Button>
            </div>
          </div>
        </Window>
      )}
      {signIn && (
        <Window open={account && !saved} onOpenChange={setAccount} width={460} title="ログイン" subtitle="Sign in to pick up your game">
          {signIn}
        </Window>
      )}
    </UiRoot>
  )
}
