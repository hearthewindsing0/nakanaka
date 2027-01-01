import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { flag, hint, keptIn, type Field } from './local'

// The player's settings and one-time hints, kept in this browser.
// Components read them with usePrefs(s => s.muted); the setters below work
// anywhere, React or not.

export type Reading = 'off' | 'kana' | 'romaji'
const READINGS: Reading[] = ['off', 'kana', 'romaji']

/** Where the camera sits: high above (the diorama view) or low behind
 *  you, turning as you turn (G switches; ?camera=behind|above). */
export type CameraMode = 'above' | 'behind'
const CAMERAS: CameraMode[] = ['above', 'behind']

export const HUD_SIZES = [1, 1.25, 1.5, 2, 3, 4]

interface Prefs {
  /** The controls list is open (H). */
  help: boolean
  /** English under what people say. */
  english: boolean
  /** Slow mode: everyone you talk to speaks slowly and keeps it simple,
   *  from their first line (L, or yes to the offer after a "Huh?"). */
  slow: boolean
  /** Times the player said "not now" to the slow / English mode offers
   *  after a "Huh?"; past OFFER_LIMIT we stop asking. */
  slowNo: number
  englishNo: number
  /** How Japanese is read: plain, with ふりがな over kanji, or with a
   *  romaji line under it (F cycles). */
  reading: Reading
  /** Background sound off. */
  muted: boolean
  /** The word card tip, until the first word card. */
  wordHint: boolean
  /** The talking tip, until the first conversation. */
  talkHint: boolean
  /** HUD size the player picked with A−/A+ (null: fit the screen). */
  hudSize: number | null
  camera: CameraMode
  /** Conversations are sent to the server when they end, to judge and
   *  improve the talk (src/analytics/chatlog.ts). On unless switched off. */
  saveChats: boolean
  /** The one-line note that chats are saved, until the first chat ends. */
  chatsNotice: boolean
}

const hudSize: Field<number | null> = {
  key: 'japango.hudSize',
  read: (r) => (HUD_SIZES.includes(Number(r)) ? Number(r) : undefined),
  write: (v) => (v == null ? null : String(v)),
}

const count = (key: string): Field<number> => ({ key, read: (r) => (Number.isFinite(Number(r)) ? Number(r) : undefined), write: (v) => (v ? String(v) : null) })

export const usePrefs = create<Prefs>()(
  persist(
    () => ({ help: false, english: false, slow: false, slowNo: 0, englishNo: 0, reading: 'off' as Reading, muted: false, wordHint: true, talkHint: true, hudSize: null, camera: 'above' as CameraMode, saveChats: true, chatsNotice: true }),
    keptIn<Prefs>({
      help: flag('japango.help'),
      english: flag('japango.english'),
      slow: flag('nakanaka.slow'),
      slowNo: count('nakanaka.slowNo'),
      englishNo: count('nakanaka.englishNo'),
      reading: { key: 'nakanaka.reading', read: (r) => (READINGS.includes(r as Reading) ? (r as Reading) : undefined), write: (v) => v },
      muted: flag('japango.muted'),
      wordHint: hint('japango.wordHint'),
      talkHint: hint('japango.talkHint'),
      hudSize,
      saveChats: { key: 'nakanaka.saveChats', read: (r) => r !== 'off', write: (v) => (v ? null : 'off') },
      chatsNotice: hint('nakanaka.chatsNotice'),
      camera: { key: 'nakanaka.camera', read: (r) => (CAMERAS.includes(r as CameraMode) ? (r as CameraMode) : undefined), write: (v) => v },
    }),
  ),
)

type Next<V> = V | ((now: V) => V)
const setter =
  <K extends keyof Prefs>(k: K) =>
  (v: Next<Prefs[K]>) =>
    usePrefs.setState((s) => ({ [k]: typeof v === 'function' ? (v as (now: Prefs[K]) => Prefs[K])(s[k]) : v }) as Pick<Prefs, K>)

export const setHelp = setter('help')
export const setEnglish = setter('english')
export const setSlow = setter('slow')
/** After this many "not now"s, the mode offers stop (the menu still has both). */
export const OFFER_LIMIT = 3
/** Should a "Huh?" offer this mode (it's off, and they haven't kept saying no)? */
export const offerMode = (mode: 'slow' | 'english') => {
  const s = usePrefs.getState()
  return !s[mode] && s[mode === 'slow' ? 'slowNo' : 'englishNo'] < OFFER_LIMIT
}
export const declineMode = (mode: 'slow' | 'english') => usePrefs.setState((s) => (mode === 'slow' ? { slowNo: s.slowNo + 1 } : { englishNo: s.englishNo + 1 }))
export const setMuted = setter('muted')
/** Off → ふりがな → romaji → off. */
export const nextReading = () => usePrefs.setState((s) => ({ reading: READINGS[(READINGS.indexOf(s.reading) + 1) % READINGS.length] }))
export const setHudSize = setter('hudSize')
export const wordHintSeen = () => usePrefs.getState().wordHint && usePrefs.setState({ wordHint: false })
export const talkHintSeen = () => usePrefs.getState().talkHint && usePrefs.setState({ talkHint: false })
export const setCamera = setter('camera')
export const setSaveChats = setter('saveChats')
export const chatsNoticeSeen = () => usePrefs.getState().chatsNotice && usePrefs.setState({ chatsNotice: false })
/** Above ↔ behind. */
export const nextCamera = () => usePrefs.setState((s) => ({ camera: s.camera === 'behind' ? 'above' : 'behind' }))
/** Behind the player, turning with them: up/down walk, left/right turn. */
export const behind = () => usePrefs.getState().camera === 'behind'

if (typeof location !== 'undefined') {
  const c = new URLSearchParams(location.search).get('camera')
  if (CAMERAS.includes(c as CameraMode)) usePrefs.setState({ camera: c as CameraMode })
}
