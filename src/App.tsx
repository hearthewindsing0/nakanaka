import { isAloft } from './game/walkins/ritz'
import { PerformanceMonitor, SoftShadows } from '@react-three/drei'
import { PERF_ON, PerfOverlay } from './game/PerfOverlay'
import { QUALITY } from './game/quality'
import { Canvas } from '@react-three/fiber'
import { POST_ON, PostFx } from './game/PostFx'
import * as THREE from 'three'
import { Suspense, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { AREA_ID } from './game/area'
import { tokyoWeekMinute } from './game/hours'
import { autopilot, chatView, sceneView, view } from './game/input'
import { LabelLayerSync, Labels } from './game/Labels'
import { circleBlocked, discoveryNear, gameMap, nearestPoi, poisNear, slopeNear, streetNear, type GameMap } from './game/map'
import { Discoveries } from './game/Discoveries'
import { useAmbience, useSoundCredits } from './game/ambience'
import { ControlsHelp, ErrorScreen, FadeTip, PlaceTitle, DiscoveryCard, Panel, PanelTitle, SignCard, Toaster, UiRoot, Window, cn, toast } from './ui'
import { JaText, WordPopup, jaSegments, pickWord, type WordPick } from './game/JaText'
import { MapChip, Minimap } from './game/Minimap'
import { isHoliday } from './game/people-flow'
import { useHudScale } from './game/hud'
import { LENS, Player } from './game/Player'
import { DESTS_BY_AREA } from './game/taxi/lines'
import { hail, resumeRide, taxiLive } from './game/taxi/ride'
import { arrival, arrived, travel, NAKAMEGURO_EXIT, NAKAMEGURO_GATE, resumeIn } from './game/travel'
import { useKeepSpot } from './game/keepSpot'
import { forgetSpot, spotAt, useSpot, type Spot } from './state/spot'
import { gateClosedNote } from './game/closures'
import { useTaxi } from './game/taxi/ride'
import { SetPalette } from './game/SetPalette'
import { World, type Focus } from './game/World'
import { loadAround, useTileStream } from './game/stream'
import { discover, syncProgress, useProgress } from './game/progress'
import type { Dict } from './game/dict'
import { useQuery } from '@tanstack/react-query'
import { dictQuery, lifeQuery, manifestQuery, talkQuery, weatherQuery } from './query/queries'
import { syncBonds } from './game/bonds'
import { Underground, type Station } from './game/station'
import { Stations, boardRows, liveNote } from './game/Stations'
import { useLiveTrains, useTimetable, type Timetable } from './game/trains'
import { useRiders } from './game/riders'
import { buildInteriors, floorHere, type Interior, type InteriorPlace } from './game/interior'
import { donkiDoor } from './game/landmarks/DonQuijote'
import { nactDoor } from './game/landmarks/Nact'
import { starbucksDoor } from './game/landmarks/Midtown'
import { ujsDoor } from './game/landmarks/Ujs'
import { frijolesDoor } from './game/landmarks/Frijoles'
import { kamasutraDoor } from './game/landmarks/Kamasutra'
import { brewdogDoor } from './game/landmarks/BrewDog'
import { freysDoor } from './game/landmarks/Freys'
import { wanDoor } from './game/landmarks/Wan'
import { colorDoor } from './game/landmarks/Color'
import { feriaDoor } from './game/landmarks/Feria'
import { shamrockDoor } from './game/landmarks/Shamrock'
import { r2Door } from './game/landmarks/R2'
import { tsiteDoor } from './game/landmarks/TSite'
import { afuriDoor } from './game/landmarks/Afuri'
import { hardrockDoor } from './game/landmarks/HardRock'
import { RoomBackdrop } from './game/RoomBackdrop'
import { Interiors, type Glass } from './game/Interiors'
import { walkInDoors } from './game/walkins/places'
import { passLock, useHome } from './state/home'
import { BarMenu, BarTabWatch } from './game/BarMenu'
import { ShopMenu } from './game/ShopMenu'
import { MENUS } from './game/menus'
import { setClassFocus, useClassroom } from './game/lessons/classroom'
import { HumanCheck } from './game/HumanCheck'
import { CardPanel, TapReader } from './game/CardWindow'
import { chargeReturn, finishCharge, loadCard, tapGate, useCard } from './game/card'
import { STARTER_YEN, yen } from './game/shop'
import { atBar, DEPTH as BAR_DEPTH, servedAt, standable, toLocal, toMap } from './game/interiors/antnbee'
import { SPOTS } from './game/scenes/spots'
import { StoryStar } from './game/scenes/StoryStar'
import { TRIP_REACHED, useTrip } from './game/scenes/trip'
import { abandonScene, FADE_MS, sceneOf, startScene, useScene } from './game/scenes/director'
import { ScenePlayer } from './game/scenes/ScenePlayer'
import { SCENES, wayTo } from './game/scenes/steer'
import { OPENING } from './game/scenes/dinner'
import { storyNext, useStory } from './state/story'
import { Talkers } from './game/Talkers'
import { LifePeople } from './game/LifePeople'
import { streetLive, useApproachable, useLifeTalk } from './game/life'
import { obstacleHit, obstacleSets, overlaps } from './game/bodies'
import { Approach, startChat } from './game/Approach'
import { ApproachMarker } from './game/ApproachMarker'
import { SpeakerMarker } from './game/SpeakerMarker'
import { VOICES, credit } from './game/voices'
import { AiSettingsPanel } from './game/AiSettings'
import { AccountPanel, type SaveReason } from './game/AccountWindow'
import { accountState, knownAccounts, markAsked, refresh as refreshAccount, resumeAccount, saveAvatarEverywhere, shouldAsk, markAskedAfterTalk, shouldAskAfterTalk, useAccount } from './game/account'
import { finishSignIn } from './game/ai'
import { useTalkSettings } from './state/talk'
import { TalkCaption } from './game/TalkCaption'
import { useStill } from './game/clean'
import { GuideWatch } from './game/Compass'
import { openAt, tipById, tipsWorld } from './game/tips'
import { PhoneMenu } from './game/PhoneMenu'
import { PeoplePanel } from './game/PeopleWindow'
import { StoryPeople } from './game/story/StoryPeople'
import { PHONE_SHOP, PhoneShopPanel } from './game/PhoneShop'
import { SOFTBANK, atDesk, softbankOpen } from './game/walkins/softbank'
import { unreadTotal, usePhone } from './state/phone'
import { Thumbstick } from './game/Thumbstick'
import { talkLive, useTalk, type Talk } from './game/talk'
import { DEFAULT_AVATAR, loadAvatar, useAvatar, type Avatar } from './game/avatar'
import { useChat } from './state/chat'
import { setEnglish, setHelp, setMuted, setSlow, nextReading, nextCamera, behind, usePrefs, wordHintSeen } from './state/prefs'
import { Title } from './onboarding/Title'
import { GOALS } from './onboarding/prologue/script'
import { doneGoal, goalShown, prologueToPlay, setStart, useStart } from './state/start'
import { TitleCamera } from './onboarding/TitleCamera'
import { arrivalPath } from './onboarding/arrival'
import { RideFade, RideHud, useRideDirector } from './game/RideHud'
import { useRide } from './game/ride'
import { useShallow } from 'zustand/react/shallow'
import { HIBIYA, HIBIYA_COLOUR, NAKAMEGURO, terminus } from './game/hibiya'
import { WEATHER_WORDS, japaneseTime, skyState, tokyoClock, tokyoTimeToday, weatherKind, type Weather, type WeatherKind } from './game/sky'
import { lazyPart } from './game/lazy'

// Loaded when first needed (each its own chunk, out of the first download):
// rides, the school and flat panels, the intro and the character creator.
const TaxiCab = lazyPart(() => import('./game/taxi/TaxiCab'), 'TaxiCab')
const TaxiPanel = lazyPart(() => import('./game/taxi/TaxiPanel'), 'TaxiPanel')
const ClassPanel = lazyPart(() => import('./game/ClassPanel'), 'ClassPanel')
const RentPanel = lazyPart(() => import('./game/walkins/RentPanel'), 'RentPanel')
const SoftbankChat = lazyPart(() => import('./game/walkins/SoftbankChat'), 'SoftbankChat')
const Creator = lazyPart(() => import('./onboarding/Creator'), 'Creator')
const Prologue = lazyPart(() => import('./onboarding/prologue/Prologue'), 'Prologue')
const TrainRide = lazyPart(() => import('./game/TrainRide'), 'TrainRide')

const MIN_DIST = 10
/** Floating place-name tags over the city: off (Henry, 2026-12-16: they
 *  clutter the view; the map and the nearby-place line name places).
 *  ?labels=1 brings them back for testing. */
const SHOW_LABELS = typeof location !== 'undefined' && new URLSearchParams(location.search).get('labels') === '1'
const MAX_DIST = 160
/** Camera distance (for tiles and fog) while the title circles the city. */
const TITLE_DIST = 90
/** A new player is asked to save once the welcome (6 s) and the first goal
 *  (from 6.5 s, 9 s long) have been read. */
const ARRIVAL_ASK_MS = 20000

/** How an account on this device signs in, for the title. */
const VIA = { google: 'Google', apple: 'Apple', email: 'email link', passkey: 'passkey' } as const

const pinOf = (p?: { x: number; y: number }): [number, number] | undefined => p && [p.x, p.y]

/** Onboarding, then the game: the title over the turning city, the
 *  character creator, walking up out of the station, then playing. */
type CityPhase = 'title' | 'enter' | 'arrive' | 'play'
type Phase = CityPhase | 'prologue' | 'create'

/** No walk-in places (yet): one array, so it doesn't change each render. */
const NO_INTERIORS: Interior[] = []

/** When a closed line's gates last said so (not every step into them). */
let gateToastAt = 0

/** Where you start after coming from another area (like ?at=): at the
 *  taxi's destination (the cab picks you up there, already aboard), or out
 *  of Naka-meguro Station after the train. Arriving in Roppongi by train
 *  starts on the train itself (TrainRide.tsx). */
function arrivalAt(): string | null {
  const a = arrival()
  if (!a) return null
  if (a.how === 'taxi') {
    const d = DESTS_BY_AREA[AREA_ID]?.find((x) => x.id === a.taxi.dest)
    return d ? `${d.at[0]},${d.at[1]}` : null
  }
  if (AREA_ID !== 'roppongi') return `${NAKAMEGURO_EXIT.x},${NAKAMEGURO_EXIT.y}`
  return null
}

/** Continue sent you here (?resume, from another area's title): where you
 *  left off on this map, unless ?at= says somewhere else. */
function resumeSpot(): Spot | null {
  const q = new URLSearchParams(location.search)
  const s = useSpot.getState().spot
  return q.has('resume') && !q.has('at') && s?.area === AREA_ID ? s : null
}

/** A spot inside a building or a vending machine: out to the nearest open
 *  ground, so you aren't stuck. */
function openGround(m: GameMap, p: { x: number; y: number }): { x: number; y: number } {
  if (!circleBlocked(m, p.x, p.y, 0.35)) return { x: p.x, y: p.y }
  for (let r = 0.5; r <= 12; r += 0.5)
    for (let k = 0; k < 16; k++) {
      const x = p.x + Math.cos((k / 16) * Math.PI * 2) * r
      const y = p.y + Math.sin((k / 16) * Math.PI * 2) * r
      if (!circleBlocked(m, x, y, 0.35)) return { x, y }
    }
  return { x: p.x, y: p.y }
}

export default function App() {
  // ?play (or ?at=) skips the title, for testing and screenshots; with no
  // saved character the default one plays.
  const [phase, setPhase] = useState<Phase>(() => {
    const q = new URLSearchParams(location.search)
    // Back from paying for an IC card charge: straight back into play.
    return q.has('play') || q.has('at') || q.has('scene') || arrival() || (chargeReturn() != null && loadAvatar()) ? 'play' : 'title'
  })
  // The KAERU IC card window.
  const [cardOpen, setCardOpen] = useState(false)
  // At start: who's signed in, and what this player has saved elsewhere
  // (found places, who they've met). Signing in syncs them again.
  useEffect(() => {
    void refreshAccount()
    void syncProgress()
    void syncBonds()
  }, [])
  useEffect(() => {
    loadCard()
      .then(async (fresh) => {
        if (fresh) toast({ title: 'カエルカードをもらいました', body: `You got a KAERU IC card with ${yen(STARTER_YEN)} on it. Tap it at the station gates; C opens it.`, duration: 7000 })
        const r = await finishCharge()
        if (r === 'cancelled') toast({ title: 'チャージをキャンセルしました', body: 'Charge cancelled. Nothing was paid.' })
        else if (r === 'pending') toast({ title: 'チャージ中…', body: 'Your payment is still going through; the yen will show up on the card soon.' })
        else if (r) {
          toast({ kind: 'celebrate', title: 'チャージしました！', body: `${yen(r.added)} is on your card now.`, duration: 6000 })
          setCardOpen(true)
        }
      })
      .catch(() => {})
  }, [])
  useEffect(() => {
    finishSignIn().then((r) => {
      if (r === 'connected') toast({ title: 'Key connected', body: 'Walk up to anyone and talk: they’ll answer whatever you say.' })
      else if (r === 'failed') toast({ title: 'OpenRouter sign-in failed', body: 'Try again from Own key, or paste a key.' })
    })
  }, [])

  // The title needs the live city. The intro and character creator have
  // their own scenes, with no street simulation or audio running behind them.
  if (phase === 'prologue' || phase === 'create') return <NewGame phase={phase} setPhase={setPhase} />
  return <City phase={phase} setPhase={setPhase} cardOpen={cardOpen} setCardOpen={setCardOpen} />
}

function NewGame({ phase, setPhase }: { phase: 'prologue' | 'create'; setPhase: (phase: Phase) => void }) {
  const hud = useHudScale()
  const avatar = useAvatar((s) => s.avatar)
  const kind = prologueToPlay()
  const size = { scale: hud.scale, width: hud.width, height: hud.height }
  return (
    <div className="game" onContextMenu={(e) => e.preventDefault()}>
      <Suspense fallback={null}>
        {phase === 'prologue' ? (
          <Prologue
            kind={kind}
            {...size}
            onDone={(a) => {
              setStart({ prologue: kind, ...a })
              setPhase('create')
            }}
          />
        ) : (
          <Creator
            initial={avatar ?? DEFAULT_AVATAR}
            {...size}
            onDone={(a) => {
              saveAvatarEverywhere(a)
              // A new character starts at the start, not where the last left off.
              forgetSpot()
              setPhase('enter')
            }}
            onBack={() => setPhase('title')}
          />
        )}
      </Suspense>
    </div>
  )
}

function City({ phase, setPhase, cardOpen, setCardOpen }: {
  phase: CityPhase
  setPhase: (phase: Phase) => void
  cardOpen: boolean
  setCardOpen: React.Dispatch<React.SetStateAction<boolean>>
}) {
  const [map, setMap] = useState<GameMap | null>(null)
  // Device pixel ratio range for the 3D view (lowered on phones, and when
  // the frame rate drops).
  // When frames sag, step down one rung at a time (and back up when they
  // recover): ambient occlusion off, then the pixel ratio capped at 1.5,
  // then 1. Phones have no screen effects and start at 1.5, so for them
  // it's just the last rung. Soft shadows stay as they are: switching them
  // recompiles every shader, a longer freeze than the slow frames.
  const rungs = useMemo(() => {
    const out: { ao: boolean; dpr: number | [number, number] }[] = [{ ao: true, dpr: [1, QUALITY.maxDpr] }]
    if (POST_ON) out.push({ ao: false, dpr: [1, QUALITY.maxDpr] })
    if (QUALITY.maxDpr > 1.5) out.push({ ao: false, dpr: [1, 1.5] })
    out.push({ ao: false, dpr: 1 })
    return out
  }, [])
  const [rung, setRung] = useState(0)
  const { ao, dpr } = rungs[rung]
  const [tileError, setError] = useState<string | null>(null)
  // Bumped by the error screen's Try again, to load the start tiles anew.
  const [attempt, setAttempt] = useState(0)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  // Down in a station (off the street).
  const [under, setUnder] = useState(false)
  // ?dist=m sets the camera distance (handy for screenshots).
  const [playDistance, setDistance] = useState(() => {
    const d = Number(new URLSearchParams(location.search).get('dist'))
    return d >= MIN_DIST && d <= MAX_DIST ? d : 32
  })
  // The player's character, made in the creator and kept in this browser.
  const avatar = useAvatar((s) => s.avatar)
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const onTitle = phase === 'title'
  // Fetch the parts loaded on demand ahead of time: the intro and creator
  // while the title shows, the rides and panels once you're in the city.
  useEffect(() => {
    const parts = onTitle ? [Prologue, Creator] : [TrainRide, TaxiCab, TaxiPanel, ClassPanel, RentPanel, SoftbankChat]
    for (const p of parts) p.preload().catch(() => {})
  }, [onTitle])
  // Closer in for the walk up out of the station.
  const distance = phase === 'title' ? TITLE_DIST : phase === 'arrive' ? Math.min(playDistance, 22) : playDistance
  const focus = useRef<Focus>({ x: 0, y: 0 })
  // In development, expose where you are for testing (screenshots, scripts).
  if (import.meta.env.DEV) (window as unknown as { __focus: typeof focus }).__focus = focus
  // For poking at the player from the console while developing.
  if (import.meta.env.DEV) Object.assign(((window as unknown as { japango: object }).japango ??= {}), { focus, chatView, streetLive, view, overlaps, obstacleHit, obstacleSets })
  const [bigMap, setBigMap] = useState(false)
  // Small touch screens keep the street clear: the minimap waits folded
  // into a compass button until you tap it.
  const [mapShown, setMapShown] = useState(false)
  const labelLayer = useRef<HTMLDivElement>(null)

  // Places found (progress.ts).
  const found = useProgress((s) => s.found)
  // The account (account.ts): who's signed in, and after a sign-in, this
  // guest saved into it. Then the account's player and character come in
  // (state/player.ts, avatar.ts), and what's kept per player follows.
  const account = useAccount()
  // The first goal stays in the menu until the player says it's done.
  // (Off the plane. Out of the taxi it's the story's star.)
  const goal = useStart((s) => (s.start?.why && s.start.prologue === 'plane' && !s.start.goalDone ? GOALS[s.start.why] : null))
  const story = useStory((s) => s.story)
  const [accountOpen, setAccountOpen] = useState(false)
  const [saveReason, setSaveReason] = useState<SaveReason>(null)
  /** A new player who's just walked up into the city is asked, once, to
   *  save to an account (after the welcome has sunk in). */
  // Not over the welcome and the first goal (they'd play unseen behind the
  // window), and not while someone is talking: wait until the goal has had
  // its time on screen, then for a quiet moment.
  const busyRef = useRef(false)
  const askAfterArriving = () => {
    const tryAsk = () => {
      if (!shouldAsk('arrived')) return
      if (busyRef.current) return void setTimeout(tryAsk, 5000)
      markAsked('arrived')
      setSaveReason('arrived')
      setAccountOpen(true)
    }
    setTimeout(tryAsk, ARRIVAL_ASK_MS)
  }
  /** And after every conversation, until they have an account (a moment
   *  after it ends, once the camera has swung back). */
  const askTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const askAfterTalking = () => {
    clearTimeout(askTimer.current)
    askTimer.current = setTimeout(() => {
      if (!shouldAskAfterTalk()) return
      markAskedAfterTalk()
      setSaveReason('talked')
      setAccountOpen(true)
    }, 1200)
  }
  /** Charging the card needs an account: a guest signs in first. */
  const askSaveBeforeCharge = () => {
    if (accountState().status !== 'guest') return false
    setCardOpen(false)
    setSaveReason('topup')
    setAccountOpen(true)
    return true
  }
  const [peopleOpen, setPeopleOpen] = useState(false)
  // The phone shop's counter (buying a Japanese phone).
  const [shopOpen, setShopOpen] = useState(false)
  const shopRef = useRef(false)
  // Where the shop you open is: SoftBank's counter (a conversation) or a
  // carrier shop on the street (the window).
  const shopAtRef = useRef<'softbank' | 'street'>('street')
  const [shopAt, setShopAt] = useState<'softbank' | 'street'>('street')
  const unread = usePhone(unreadTotal)
  // The menu (pulled down from the top edge, or P), and the sign or
  // discovery you've chosen to read.
  const [phoneOpen, setPhoneOpen] = useState(false)
  // "The next day": the time card after the opening (night) as the city starts.
  const [timeCard, setTimeCard] = useState(false)
  const [reading, setReading] = useState<string | null>(null)
  // What's readable where you stand, and whether anyone's near to talk to
  // (Space talks first), for the key handler below.
  const readRef = useRef<{ key: string | null; near: boolean }>({ key: null, near: false })
  const [credits, setCredits] = useState(false)
  // Controls list, opened with the Controls button or H; remembered.
  const help = usePrefs((s) => s.help)
  // In a scripted conversation (the apartment viewing): no sign cards.
  const homeTalk = useHome((s) => s.talking)
  // Beers you've ordered at the bar, until you pay.
  const [glasses, setGlasses] = useState<Glass[]>([])
  // The bar's menu is open (it takes the bottom of the screen).
  const [barOpen, setBarOpen] = useState(false)
  // Dictionary for furigana and tap-for-meaning.
  const dict = useQuery(dictQuery(AREA_ID)).data ?? null
  // How Japanese is read (F): plain, ふりがな, or romaji (romaji.ts).
  const readMode = usePrefs((s) => s.reading)
  const furigana = readMode === 'kana'
  const [word, setWord] = useState<WordPick | null>(null)
  // A hint about word cards until the player opens their first one.
  const wordHint = usePrefs((s) => s.wordHint)
  const showWord = (w: WordPick) => {
    wordHintSeen()
    setWord(w)
  }
  // People talking at the talking spots, and English under what they say.
  const talk = useQuery(talkQuery(AREA_ID)).data ?? null
  // The people of the area going about their day.
  const life = useQuery(lifeQuery(AREA_ID)).data ?? null
  const english = usePrefs((s) => s.english)
  const slow = usePrefs((s) => s.slow)
  // Background sound, on unless the player turned it off.
  const muted = usePrefs((s) => s.muted)
  const cameraMode = usePrefs((s) => s.camera)
  const soundCredits = useSoundCredits()
  // Touch screens get the thumbstick instead of the keyboard list.
  const coarse = useMemo(() => matchMedia('(pointer: coarse)').matches, [])
  const hud = useHudScale()
  // Phones (and narrow windows) fold the minimap into a compass button; at
  // their size it would cover a third of the street.
  const foldMap = (coarse && Math.min(hud.width, hud.height) * hud.scale < 600) || hud.width * hud.scale < 480
  const hudStep = useRef(hud.step)
  hudStep.current = hud.step

  // Tokyo time and weather, live. ?time=21:30 and ?weather=rain (or a WMO
  // code) override them for testing.
  const params = useMemo(() => new URLSearchParams(location.search), [])
  const [now, setNow] = useState(() => new Date())
  // How far the game clock runs from the real one (0 unless ?time=).
  const clockOffset = useMemo(() => {
    const fixed = params.get('time')
    const start = fixed ? tokyoTimeToday(fixed) : null
    // ?day=sat (mon-sun) moves to that day of this week, as Tokyo counts
    // it: crowds, shop hours and trains follow, for watching a Saturday
    // night on a Tuesday.
    const want = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf((params.get('day') ?? '').slice(0, 3).toLowerCase())
    const days = want < 0 ? 0 : want - tokyoWeekMinute(start ?? new Date()).day
    return (start ? start.getTime() - Date.now() : 0) + days * 86_400_000
  }, [params])
  useEffect(() => {
    const offset = clockOffset
    const tick = () => setNow(new Date(Date.now() + offset))
    tick()
    const id = setInterval(tick, 30000)
    return () => clearInterval(id)
  }, [clockOffset])
  const forcedWeather = useMemo((): Weather | null => {
    const forced = params.get('weather')
    const kind = (forced && Number.isFinite(Number(forced)) ? weatherKind(Number(forced)) : forced) as WeatherKind | null
    return kind && WEATHER_WORDS[kind] ? { kind, cloud: kind === 'clear' ? 0.1 : 0.9 } : null
  }, [params])
  const liveWeather = useQuery({ ...weatherQuery(), enabled: !params.has('weather') }).data
  const weather = forcedWeather ?? liveWeather ?? CLEAR

  // The map's manifest; then the tiles around the start, before the
  // player appears.
  const manifest = useQuery(manifestQuery(AREA_ID))
  useEffect(() => {
    if (!manifest.data) return
    let alive = true
    Promise.resolve(gameMap(manifest.data))
      .then((m) => {
        // ?at=x,y starts somewhere else (map meters), handy for testing.
        // (Or wherever the player was before charging their IC card.)
        // (Or, after Continue sent you to another area, where you left off.)
        const resume = resumeSpot()
        // ?scene=chiemi-bar plays a story scene, starting where it's set.
        const script = SCENES[new URLSearchParams(location.search).get('scene') ?? '']
        const set = script && m.interiors?.find((i) => i.id === script.place)
        const spot = script && SPOTS[script.place]
        // (Out in the street, or down in Ant 'n Bee. A landmark's room is
        // only there once the tiles round it are.)
        const pin = spot?.pin ?? (spot?.street && m.places?.find((p) => p.id === script.place))
        const at = pin
          ? Array.isArray(pin) ? pin : [pin.x, pin.y]
          : set && spot
          ? [...toMap(set, ...spot.in), set.z - BAR_DEPTH]
          : (new URLSearchParams(location.search).get('at') ?? arrivalAt() ?? chargeReturn() ?? (resume && spotAt(resume)))?.split(',').map(Number)
        const start = at && at.length >= 2 && at.every(Number.isFinite) ? { x: at[0], y: at[1] } : m.spawn
        focus.current = { ...start }
        if (resume) view.yaw = view.target = resume.yaw
        // Roppongi starts on the pavement in front of ALMOND; turn the camera
        // round to the Roppongi-dori side so its storefront is the first
        // thing you see (Q/E or R turn it back to north-up).
        if (start === m.spawn && AREA_ID === 'roppongi') view.yaw = view.target = Math.PI
        // ?yaw=degrees turns the camera (0 = north-up), for screenshots.
        const yaw = Number(new URLSearchParams(location.search).get('yaw'))
        if (Number.isFinite(yaw) && new URLSearchParams(location.search).has('yaw')) view.yaw = view.target = (yaw * Math.PI) / 180
        // ?at=x,y,z starts underground at height z (in a station).
        if (at?.length === 3 && Number.isFinite(at[2])) {
          // Ant 'n Bee's room was laid out anew: an old spot in there can be
          // behind the counter now.
          const bar = m.interiors?.find((i) => i.id === 'antnbee')
          if (bar) [start.x, start.y] = standable(bar, start.x, start.y, at[2])
          focus.current = { ...start, z: at[2], under: true }
        }
        // The tiles around the start, before the player appears.
        return loadAround(m, start.x, start.y, 32).then(() => {
          if (!alive) return
          // A spot inside a building or a vending machine: out to the
          // nearest open ground, so you aren't stuck.
          if (at && !focus.current.under) {
            Object.assign(start, openGround(m, start))
            Object.assign(focus.current, start)
          }
          setMap(m)
          setPos({ ...start })
        })
      })
      .catch((e: Error) => alive && setError(e.message))
    return () => void (alive = false)
  }, [manifest.data, attempt])

  useEffect(() => {
    const zoomBy = (f: number) => setDistance((d) => Math.min(MAX_DIST, Math.max(MIN_DIST, d * f)))
    const onKey = (e: KeyboardEvent) => {
      // Typing into a field, or still on the title.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (phaseRef.current === 'title' || (sceneView.on && !chatView.on)) return
      // Ctrl/Cmd +/− would zoom the whole page (and shrink the map and info
      // boxes with it); zoom the camera instead.
      const zoomKey = ['+', '=', '-', '_', '0'].includes(e.key)
      if ((e.ctrlKey || e.metaKey) && zoomKey) e.preventDefault()
      if (e.key === '+' || e.key === '=') zoomBy(1 / 1.25)
      if (e.key === '-' || e.key === '_') zoomBy(1.25)
      if (e.ctrlKey || e.metaKey) return
      if (!e.repeat && (e.key === 'm' || e.key === 'M')) { setPhoneOpen(false); setBigMap((b) => !b) }
      // One-letter switches are easy to hit by accident: each says what it did.
      const told = (title: string, key: string) => !e.repeat && toast({ title, body: `${key} to switch back`, duration: 1800 })
      const p = () => usePrefs.getState()
      if (e.key === 'f' || e.key === 'F') { nextReading(); told({ off: 'Reading help off', kana: 'ふりがな on', romaji: 'Romaji on' }[p().reading], 'F') }
      if (e.key === 'n' || e.key === 'N') { setMuted((m) => !m); told(p().muted ? 'Sound off' : 'Sound on', 'N') }
      if (!e.repeat && (e.key === 'g' || e.key === 'G')) { nextCamera(); told(p().camera === 'behind' ? 'Camera: behind you' : 'Camera: from above', 'G') }
      if (e.key === 't' || e.key === 'T') { setEnglish((v) => !v); told(p().english ? 'English mode on' : 'English mode off', 'T') }
      if (e.key === 'l' || e.key === 'L') { setSlow((v) => !v); told(p().slow ? 'Slow mode on' : 'Slow mode off', 'L') }
      if (e.key === 'h' || e.key === 'H') setHelp((h) => !h)
      // (C swaps shoulders while talking: see input.ts.)
      if ((e.key === 'c' || e.key === 'C') && !chatView.on) setCardOpen((o) => !o)
      if (e.key === ']') hudStep.current(1)
      if (e.key === '[') hudStep.current(-1)
      if (e.key === 'Escape') { setWord(null); setBigMap(false) }
      if (!e.repeat && !e.shiftKey && (e.key === 'p' || e.key === 'P')) { setBigMap(false); setPhoneOpen((o) => !o) }
      // Clean screen: read the sign or discovery you're at (Enter, or Space
      // when there's nobody to talk to).
      const r = readRef.current
      if (r.key && !chatView.on && !e.repeat && (e.key === 'Enter' || (e.code === 'Space' && !r.near))) {
        e.preventDefault()
        const k = r.key
        setReading((cur) => (cur === k ? null : k))
      } else if (shopRef.current && !r.key && !chatView.on && !e.repeat && (e.key === 'Enter' || (e.code === 'Space' && !r.near))) {
        e.preventDefault()
        setShopAt(shopAtRef.current)
        setShopOpen(true)
      }
    }
    // Scrolling and trackpad pinches zoom the camera, never the page. A
    // pinch arrives as a wheel event with ctrlKey set; it has to be stopped
    // in a non-passive listener or the browser zooms the page out.
    const onWheel = (e: WheelEvent) => {
      if (phaseRef.current === 'title') {
        if (e.ctrlKey) e.preventDefault()
        return
      }
      if ((e.target as HTMLElement | null)?.closest?.('.hud-scroll, [role=dialog]')) {
        if (e.ctrlKey) e.preventDefault()
        else return
      }
      e.preventDefault()
      // Camera behind you: a sideways two-finger swipe (or Shift+wheel)
      // turns you.
      if (behind() && !e.ctrlKey && !chatView.on) {
        const side = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
        if (Math.abs(side) > Math.abs(e.deltaY) * 0.6 || e.shiftKey) {
          view.target -= side * 0.004
          view.yaw = view.target
          return
        }
      }
      zoomBy(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)))
    }
    // Safari's own pinch gesture.
    let gestureScale = 1
    const onGestureStart = (e: Event) => {
      e.preventDefault()
      gestureScale = 1
    }
    const onGestureChange = (e: Event) => {
      e.preventDefault()
      const scale = (e as unknown as { scale: number }).scale
      zoomBy(gestureScale / scale)
      gestureScale = scale
    }
    // Two fingers on touch screens: pinch to zoom, twist to turn the view
    // (the street turns with your fingers, like a map app).
    let pinch = 0
    let twist = 0
    const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const angle = (t: TouchList) => Math.atan2(t[1].clientY - t[0].clientY, t[1].clientX - t[0].clientX)
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinch = spread(e.touches)
        twist = angle(e.touches)
      }
    }
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinch) return
      e.preventDefault()
      const now = spread(e.touches)
      zoomBy(pinch / now)
      pinch = now
      const a = angle(e.touches)
      const d = Math.atan2(Math.sin(a - twist), Math.cos(a - twist))
      twist = a
      // Not while talking: the camera is framing a face then.
      if (!chatView.on) view.target += d
    }
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = 0
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('gesturestart', onGestureStart)
    window.addEventListener('gesturechange', onGestureChange)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('gesturestart', onGestureStart)
      window.removeEventListener('gesturechange', onGestureChange)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [setCardOpen])

  // On the street by a phone carrier's shop (ソフトバンク, ドコモ...).
  const phoneShop = useMemo(
    () => (!under && map && pos ? (poisNear(map, pos.x, pos.y, 9, 40).find((p) => p.kind === 'shop' && PHONE_SHOP.test(`${p.name} ${p.nameEn ?? ''}`)) ?? null) : null),
    // Re-checked as you move a meter, not every frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [map, under, pos && Math.round(pos.x), pos && Math.round(pos.y)],
  )
  // The discovery the player is standing at, if any (found as they walk up).
  const here = map && pos ? discoveryNear(map, pos.x, pos.y) : null

  const sky = useMemo(() => skyState(now, weather, map?.rotationDeg ?? 0), [now, weather, map])
  const tiles = useTileStream(map, focus, distance)
  const clock = tokyoClock(now)
  const hour = clock.h + clock.m / 60
  const week = tokyoWeekMinute(now)
  // Live delays only while the game clock is the real one.
  const live = useLiveTrains(map?.id, clockOffset === 0)
  const timetable = useTimetable(map?.id, live)
  const trainClock = useMemo(() => ({ timetable, offset: clockOffset }), [timetable, clockOffset])
  // ?month=4 shows another season (trees), for testing.
  const month = Number(new URLSearchParams(location.search).get('month')) || tokyoMonth(now)
  const holiday = isHoliday(now)
  const weekday = week.day
  const when = useMemo(() => ({ month, holiday, hour, weekday }), [month, holiday, hour, weekday])
  // Walk-in landmarks found in the loaded tiles (not the map build), such
  // as Don Quijote's ground floor. Kept as a string so the underground is
  // only rebuilt when one appears or changes.
  const landmarkDoors = useMemo(() => {
    return JSON.stringify([donkiDoor(map, tiles), nactDoor(map, tiles), starbucksDoor(map, tiles), ujsDoor(map, tiles), kamasutraDoor(map, tiles), brewdogDoor(map, tiles), colorDoor(map, tiles), tsiteDoor(map, tiles), afuriDoor(map, tiles), wanDoor(map, tiles), feriaDoor(map, tiles), shamrockDoor(map, tiles), r2Door(map, tiles), hardrockDoor(map, tiles), freysDoor(map, tiles), ...walkInDoors(map, tiles), frijolesDoor(map, tiles)].filter(Boolean))
  }, [map, tiles])
  const allDoors = useMemo(() => [...(map?.interiors ?? []), ...(JSON.parse(landmarkDoors) as InteriorPlace[])], [map, landmarkDoors])
  // Where the places people point you to are (tips.ts).
  useEffect(() => {
    tipsWorld.map = map
    tipsWorld.doors = allDoors
    tipsWorld.area = map?.id ?? AREA_ID
    tipsWorld.offset = clockOffset
  }, [map, allDoors, clockOffset])
  const ug = useMemo(() => {
    const interiors = buildInteriors(allDoors)
    const u = map?.stations?.length || interiors.length ? new Underground(map?.stations ?? [], interiors) : null
    // The ticket gates read the IC card (card.ts).
    if (u)
      u.onGate = (station, inward) => {
        // Locked doors (an autolock, your flat) ask whether you have the key.
        if (station.startsWith('residia:')) return passLock(station, inward)
        // A closed line's gates stay shut (closures.ts).
        const shut = inward ? gateClosedNote(station) : null
        if (shut) {
          const now = performance.now()
          if (now - gateToastAt > 4000) toast({ title: shut.ja, body: shut.en, duration: 5000 })
          gateToastAt = now
          return false
        }
        return tapGate(station, inward)
      }
    return u
  }, [map, allDoors])
  const ugRef = useRef(ug)
  ugRef.current = ug
  // A story scene going on somewhere that's still loading.
  const goNext = useRef<(() => void) | null>(null)
  const goTimer = useRef(0)
  useEffect(() => goNext.current?.(), [ug])
  // ?scene=: once the room's there. At the end you're out on the pavement.
  const sceneStarted = useRef(false)
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('scene') ?? ''
    if (phase !== 'play' || sceneStarted.current || !playScene(id)) return
    sceneStarted.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ug, map, phase, avatar])
  /** Puts the star up for the way to a story scene (`tell`: and says so). */
  const headTo = (scene: string, tell: boolean) => {
    const way = wayTo(scene)
    const to = SCENES[scene]?.place
    const at = to && (SPOTS[to]?.pin ?? pinOf(map?.places?.find((p) => p.id === to)))
    if (!way || !at) return
    useTrip.setState({ trip: { scene, id: to, ja: way.name?.ja ?? '夜の街', en: way.name?.en ?? 'Down the street', x: at[0], y: at[1] } })
    if (tell) window.setTimeout(() => toast({ kind: 'celebrate', title: `⭐ ${way.hint.ja}`, body: way.hint.en, duration: 9000 }), 1500)
  }
  // Back in the game part-way through the story: the star's still up.
  const storyBack = useRef(false)
  useEffect(() => {
    if (phase !== 'play' || storyBack.current || AREA_ID !== 'roppongi') return
    storyBack.current = true
    const next = useStory.getState().story?.next
    if (next && !new URLSearchParams(location.search).has('scene') && !useTrip.getState().trip) headTo(next, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])
  /** Plays a story scene where it's set; false if that isn't loaded yet. */
  const playScene = (id: string): boolean => {
    const spot = SPOTS[SCENES[id]?.place]
    const room = spot && ug?.interiors.find((i) => i.id === SCENES[id].place)
    if (!room || !map) return false
    const go = (to: 'in' | 'out', place: string) => {
      const spot = SPOTS[place]
      const room = ugRef.current?.interiors.find((i) => i.id === place)
      if (!room) {
        // Across town: go there first, behind the black, so that it loads;
        // then in (below). If it never does, you're left outside.
        const [x, y] = spot.pin ?? [focus.current.x, focus.current.y]
        focus.current = openGround(map, { x, y })
        setPos({ x: focus.current.x, y: focus.current.y })
        setUnder(false)
        window.clearTimeout(goTimer.current)
        goTimer.current = window.setTimeout(() => {
          if (goNext.current) abandonScene()
          goNext.current = null
        }, 30000)
        goNext.current = () => go(to, place)
        return
      }
      goNext.current = null
      const [x, y] = toMap(room.place, ...spot[to])
      focus.current = to === 'in' ? { x, y, z: room.z + spot.up, under: true } : openGround(map, { x, y })
      setPos({ x: focus.current.x, y: focus.current.y })
      setUnder(to === 'in')
    }
    // (In through the door once it's black.)
    if (spot.street) go('out', SCENES[id].place)
    else window.setTimeout(() => go('in', SCENES[id].place), FADE_MS + 50)
    startScene(id, avatar ?? DEFAULT_AVATAR, (finished) => {
      const last = sceneOf(useScene.getState().id) ?? SCENES[id]
      goNext.current = null
      if (ugRef.current?.interiors.some((i) => i.id === last.place)) go('out', last.place)
      const then = finished && last.walkTo
      // (Left early: it's still the next one, from the menu.)
      if (then) {
        storyNext(then.scene)
        return headTo(then.scene, true)
      }
      if (finished && last.end) storyNext(null, true)
      // Once the black has lifted.
      if (finished) window.setTimeout(() => toast({ title: last.end?.ja ?? 'つづく', body: last.end?.en ?? 'To be continued', duration: last.end ? 9000 : 5000 }), 1500)
    }, go)
    return true
  }
  // At the star: the story goes on.
  const trip = useTrip((t) => t.trip)
  useEffect(() => {
    if (!trip) return
    // The place's own door, once it's loaded.
    const door = ug?.interiors.find((i) => i.id === trip.id)
    if (door && SPOTS[trip.id]) {
      const [x, y] = toMap(door.place, ...SPOTS[trip.id].out)
      if (trip.x !== x || trip.y !== y) return useTrip.setState({ trip: { ...trip, x, y } })
    }
    if (under || !pos || inScene || Math.hypot(trip.x - pos.x, trip.y - pos.y) > TRIP_REACHED) return
    if (playScene(trip.scene)) useTrip.setState({ trip: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip, pos?.x, pos?.y, under, ug])
  // Just come from another area: out of Naka-meguro Station, or still in
  // the cab (it picks up the ride a few hundred meters out). The train into
  // Roppongi is TrainRide's.
  useEffect(() => {
    const a = map ? arrival() : null
    if (!map || !a) return
    if (a.how === 'hibiya') {
      if (AREA_ID === 'roppongi') return
      arrived()
      toast({ kind: 'celebrate', title: '中目黒に着きました', body: 'Naka-meguro. Out of the station onto Yamate-dori; the Meguro River is a block behind it.', duration: 7000 })
      return
    }
    let alive = true
    let tries = 0
    const go = () => {
      if (!alive) return
      // The traffic's roads come with the tiles.
      if (!taxiLive.sim?.net && tries++ < 60) return void window.setTimeout(go, 250)
      void resumeRide(map, a.taxi).then((ok) => {
        arrived()
        if (!ok && alive) toast({ title: '着きました', body: 'You got out of the taxi here (the cab couldn’t find the street).', duration: 6000 })
      })
    }
    window.setTimeout(go, 600)
    return () => void (alive = false)
  }, [map])
  // In development, the walk-in places and stations too (for test scripts).
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(((window as unknown as { japango: object }).japango ??= {}), { ug, map, tiles })
  }, [ug, map, tiles])
  // Walking up to someone to talk (Space), which pauses listening in.
  // A story scene (scenes/) has the screen to itself, like a chat.
  const inScene = useScene((s) => !!s.id)
  const chatting = useChat((s) => !!s.chat) || inScene
  // Bring-your-own-AI settings (ai.ts), and finishing an OpenRouter sign-in
  // when the page comes back from one.
  const [aiOpen, setAiOpen] = useState(false)
  // The KAERU card (card.ts): found or made at the start, and charged when
  // the page comes back from Stripe Checkout.
  const cardSt = useCard()
  const aiOn = useTalkSettings((s) => !!s.ownKey)
  // The title can show the crowd without starting conversations.
  const spotCaption = useTalk({ map: onTitle ? null : map, talk, focus, hour, month, rain: sky.rain, muted: muted || chatting || phoneOpen })
  // A group meeting nearby, when no talking spot is.
  const seated = useClassroom((s) => !!s.seated)
  // In a taxi's back seat (taxi/): nobody outside to walk up to, and the
  // street muffled by the car.
  const taxiPhase = useTaxi((s) => s.phase)
  const riding = taxiPhase === 'aboard'
  // In a seat in class: nobody to walk up to (raise your hand instead).
  const nearby = useApproachable(life, focus, chatting || seated)
  // (Not while the arrival walk has the controls: you can't act on it yet.)
  const approachable = seated || riding || phase !== 'play' ? null : nearby
  useEffect(() => setClassFocus(focus), [])
  // A tip about talking to people until the player first does.
  const talkHint = usePrefs((s) => s.talkHint)
  const lifeCaption = useLifeTalk(life, focus, !onTitle && !spotCaption && !chatting)
  // Overheard talk shows once you stop to listen.
  const still = useStill(focus, 1200, true)
  // On the train: the announcements, the people around you, small moments.
  const ride = useRideDirector({ focus, talk, muted: muted || onTitle, chatting, offset: clockOffset })
  const onTrain = useRide((s) => s.on)
  const rideUi = useRide(useShallow((s) => ({ at: s.at, next: s.next, dir: s.dir, standing: s.standing })))
  // People nearby talk (you hear them), but their words only show once you
  // stop close enough to listen in (talk.ts LISTEN): standing on a busy
  // corner doesn't put a box over the street.
  const overheard = spotCaption ?? lifeCaption
  const caption = chatting || riding ? null : (ride.caption ?? (still && overheard?.close ? overheard : null))
  busyRef.current = chatting || riding || !!caption || phoneOpen || cardOpen
  // Where you are, for Continue next time (state/spot.ts).
  useKeepSpot(focus, phase === 'play' && !!map)
  /** Continue was pressed (the tiles round the spot are on their way). */
  const resumingRef = useRef(false)
  // Keep street ambience on the title. In a conversation, or while
  // listening in on one, the street fades to a whisper so the voices carry.
  useAmbience({
    map, focus, under, when, night: sky.night, rain: sky.rain,
    muted,
    duck: chatting || riding || onTrain || (!!caption && caption.clear > 0),
    credits: soundCredits,
  })
  // Each spot's people look like the voices of their latest conversation.
  const [voices, setVoices] = useState<Record<string, [string, string]>>({})
  const talkingConv = spotCaption?.conv
  useEffect(() => {
    if (!talkingConv) return
    talkLive.names.set(talkingConv.spot, [talkingConv.speakers[0]?.name ?? '', talkingConv.speakers[1]?.name ?? ''])
    talkLive.styles.set(talkingConv.spot, [talkingConv.speakers[0]?.style, talkingConv.speakers[1]?.style])
    const v: [string, string] = [talkingConv.speakers[0]?.voice ?? '', talkingConv.speakers[1]?.voice ?? '']
    setVoices((old) => (old[talkingConv.spot]?.join() === v.join() ? old : { ...old, [talkingConv.spot]: v }))
  }, [talkingConv])
  // The people who ride the trains, on the platforms.
  const riders = useRiders(map?.id, ug?.stations ?? NO_STATIONS)

  /** On the street for the first time: welcome, then the first goal the
   *  prologue set (state/start.ts). */
  const welcome = (a: Avatar) => {
    askAfterArriving()
    toast({ kind: 'celebrate', title: 'ようこそ、六本木へ！', body: `Welcome to Roppongi, ${a.kana}さん (${a.name}-san)`, duration: 6000 })
    const start = useStart.getState().start
    if (start?.prologue === 'taxi' && !start.goalShown && AREA_ID === 'roppongi') {
      // Out of the taxi and into chapter one: your friend's waiting.
      storyNext(OPENING.scene)
      window.setTimeout(() => headTo(OPENING.scene, true), 5000)
      goalShown()
      return
    }
    if (start?.why && !start.goalShown) {
      const goal = GOALS[start.why]
      window.setTimeout(() => toast({ kind: 'info', title: goal.title, body: goal.body, duration: 9000 }), 6500)
      goalShown()
    }
  }
  // The city mounts afresh after creation. Set up the arrival before the
  // first player frame so the flight never flashes the street spawn.
  const enter = useEffectEvent((map: GameMap) => {
    setTimeCard(true)
    window.setTimeout(() => setTimeCard(false), 4600)
    const a = avatar ?? DEFAULT_AVATAR
    const scene = arrivalPath(map, ug)
    // The taxi prologue drops you in the street: no walk up the stairs, and
    // in Roppongi a short walk from where the story starts.
    const taxi = useStart.getState().start?.prologue === 'taxi'
    if (!scene || taxi) {
      if (taxi && AREA_ID === 'roppongi') {
        const [x, y] = OPENING.drop
        focus.current = { x, y }
        view.yaw = view.target = 0
        setPos({ x, y })
      }
      setPhase('play')
      welcome(a)
      return
    }
    focus.current = { x: scene.start.x, y: scene.start.y, z: scene.start.z, under: true }
    // Camera behind the player, looking up the stairs.
    view.yaw = view.target = Math.atan2(-scene.ux, -scene.uy)
    autopilot.heading = Math.atan2(scene.ux, scene.uy)
    autopilot.path = scene.path
    autopilot.done = () => {
      autopilot.done = undefined
      // Turn round to the usual first view (ALMOND, in Roppongi).
      if (AREA_ID === 'roppongi') view.target = Math.PI
      setPhase('play')
      welcome(a)
    }
    setPos({ x: scene.start.x, y: scene.start.y })
    setUnder(true)
    setPhase('arrive')
  })
  useEffect(() => {
    if (phase === 'enter' && map) enter(map)
  }, [phase, map])

  const error = manifest.error?.message ?? tileError
  if (error) {
    // The map or its first tiles didn't load (offline, or the server's
    // down): a friendly retry screen, the technical bit small underneath.
    const retry = () => {
      setError(null)
      if (manifest.isError) void manifest.refetch()
      else setAttempt((n) => n + 1)
    }
    return (
      <UiRoot className="fixed inset-0">
        <ErrorScreen onRetry={retry} retrying={manifest.isFetching} detail={error}>
          {import.meta.env.DEV && (
            <p className="mt-4 text-sm text-paper-dim">
              Dev: no map yet? Build it with <code>bun run map:fetch &amp;&amp; bun run map:build</code>.
            </p>
          )}
        </ErrorScreen>
      </UiRoot>
    )
  }
  if (!map || !pos || phase === 'enter') return <div className="center-msg">読み込み中… Loading</div>

  const words = WEATHER_WORDS[weather.kind]
  const player = avatar ?? DEFAULT_AVATAR

  /** Into the game for a returning player: back where they left off
   *  (state/spot.ts), on another area's map if that's where (the page
   *  loads it), else at the start. */
  const play = () => {
    const s = useSpot.getState().spot
    if (s && s.area !== AREA_ID) return resumeIn(s.area)
    if (!s) {
      focus.current = { ...map.spawn }
      if (AREA_ID === 'roppongi') view.yaw = view.target = Math.PI
      setPos({ ...map.spawn })
      setUnder(false)
      setPhase('play')
      return
    }
    if (resumingRef.current) return
    resumingRef.current = true
    // The tiles (and the walk-in places in them) around the spot first.
    void loadAround(map, s.x, s.y, 32).then(() => {
      const at = s.under ? { x: s.x, y: s.y } : openGround(map, s)
      focus.current = s.under ? { ...at, z: s.z, under: true } : { ...at }
      view.yaw = view.target = s.yaw
      setPos({ ...at })
      setUnder(!!s.under)
      setPhase('play')
    })
  }
  const skipArrival = () => {
    const end = autopilot.path[autopilot.path.length - 1]
    if (end) {
      focus.current = { x: end[0], y: end[1] }
      setPos({ x: end[0], y: end[1] })
      setUnder(false)
    }
    autopilot.path = []
    autopilot.done?.()
  }
  const street = under ? null : streetNear(map, pos.x, pos.y)
  const place = under ? null : nearestPoi(map, pos.x, pos.y)
  const slope = under ? null : slopeNear(map, pos.x, pos.y)
  const z = focus.current.z ?? 0
  const inside = under && ug ? ug.interiorAt(pos.x, pos.y, z) : null
  const station = under && ug && !inside ? ug.stationAt(pos.x, pos.y, z) : null
  // Local spot in the bar, to tell if you're at the counter.
  const barAt = inside?.id === 'antnbee' ? toLocal(inside.place, pos.x, pos.y) : null
  const atCounter = !!barAt && atBar(barAt[0], barAt[1])
  // On the street, right by a walk-in place's door.
  const door = !under && ug && !riding ? ug.interiors.find((it) => Math.hypot(it.place.x - pos.x, it.place.y - pos.y) < 7) : null
  // At SoftBank's reception or counters: buying wins over reading a sign.
  const inShop = inside?.id === 'softbank' && softbankOpen(new Date(Date.now() + clockOffset)) && atDesk(inside, pos.x, pos.y)
  const sign = under && ug && !inShop ? ug.signNear(pos.x, pos.y, z) : null
  // SoftBank Roppongi is a walk-in: you buy there at the reception or a
  // counter, not from the street.
  const sbDoor = landmarkDoors.includes('"softbank"') ? (JSON.parse(landmarkDoors) as InteriorPlace[]).find((d) => d.id === 'softbank') : undefined
  const streetShop = phoneShop && !(sbDoor && Math.hypot(sbDoor.x - phoneShop.x, sbDoor.y - phoneShop.y) < 25) ? phoneShop : null
  const shopHere = inShop ? { name: SOFTBANK.name, nameEn: SOFTBANK.nameEn, desk: true } : streetShop ? { name: streetShop.name, nameEn: streetShop.nameEn, desk: false } : null
  shopRef.current = !!shopHere && (inShop || (!door && !sign && !here && !riding))
  shopAtRef.current = inShop ? 'softbank' : 'street'
  // A departure board's card reads out its next trains.
  const board = sign?.s.k === 'board' ? boardRows(sign.st as Station, sign.s.p ?? 0, trainClock, Date.now() + clockOffset) : null
  const boardNote = sign?.s.k === 'board' ? liveNote(sign.st as Station, sign.s.p ?? 0, trainClock) : null
  // Up in the Ritz-Carlton's 45th-floor lounge: the city's out there
  // (drawn below), under the real sky.
  const aloft = !!inside && isAloft(inside, z)
  const bg = under && !aloft ? UNDERGROUND_BG : sky.background
  // Shut right now (its hours in tips.ts): the door says so, and so does
  // the place's title if you walk in anyway.
  const shutNow = (id: string | undefined) => {
    // (Your own flat at Residia is never "closed".)
    const t = id && id !== 'residia' ? tipById(id) : undefined
    if (!t) return null
    const { day, minute } = tokyoWeekMinute(new Date(Date.now() + clockOffset))
    const o = openAt(t, day, minute)
    if (o.open) return null
    const today = t.shut?.includes(day)
    return { ja: today ? '本日定休日' : '準備中', en: today ? 'Closed today' : 'Closed now', opens: o.opens }
  }
  const doorShut = door ? shutNow(door.id) : null
  const insideShut = inside ? shutNow(inside.id) : null
  // Clean screen: signs and discoveries wait to be read (Enter, Space or a
  // tap), and only the one you're at can be.
  const readable = riding || onTrain || seated || homeTalk
      ? null
      : here
      ? { key: `d:${here.id}`, icon: '✨', ja: here.ja, en: here.en }
      : sign
        ? { key: `s:${sign.s.t}`, icon: signIcon(sign.s, !!inside || !('platforms' in sign.st)), ja: sign.s.t, en: sign.s.en }
        : door
          ? { key: `door:${door.name}`, icon: '🚪', ja: doorShut ? `${door.name}（${doorShut.ja}）` : door.name, en: doorShut ? `${door.nameEn} · ${doorShut.en.toLowerCase()}, opens ${doorShut.opens}` : door.nameEn }
          : slope
            ? { key: `sl:${slope.slope.name}`, icon: '⛰', ja: slope.slope.name, en: slope.slope.en ?? 'slope' }
            : null
  readRef.current = { key: readable?.key ?? null, near: !!approachable }
  const shows = (key: string) => reading === key
  const tipDone = (k: string) => {
    try {
      return localStorage.getItem(k) === 'done'
    } catch {
      return false
    }
  }
  // The one tip on screen right now (each shows once, then fades).
  const line = caption?.conv.lines[caption.line]
  const example = wordHint && line && caption && caption.clear > 0.5 && !bigMap && !phoneOpen && !approachable
    ? jaSegments(line.ja, dict).find(([surface, , key]) => key && surface.length >= 2)?.[0]
    : null
  const tipId =
    word || bigMap || phoneOpen ? null : talkHint && approachable
      ? 'talk'
      : example
        ? null
        : readable && !reading && !tipDone('nakanaka.readHint')
          ? 'read'
          : coarse && !tipDone('nakanaka.turnHint')
            ? 'turn'
            : null

  // Clean screen: the banner says where you are as you get somewhere new.
  const rideTo = HIBIYA[terminus(rideUi.dir)]
  const banner = onTrain
    ? rideUi.standing
      ? { id: `ride:${rideUi.at}`, kind: 'station' as const, line: HIBIYA_COLOUR, title: `${HIBIYA[rideUi.at].ja}駅`, subtitle: `${HIBIYA[rideUi.at].en} · ${HIBIYA[rideUi.at].ref} · Hibiya Line` }
      : { id: `ride:run:${rideUi.at}`, kind: 'inside' as const, title: `日比谷線 ${rideTo.ja}行`, subtitle: `Hibiya Line for ${rideTo.en} · next ${HIBIYA[rideUi.next].en}` }
    : inside
      ? { id: `in:${inside.name}`, kind: 'inside' as const, title: insideShut ? `${inside.name}（${insideShut.ja}）` : inside.name, subtitle: insideShut ? `${inside.nameEn} · ${insideShut.en.toLowerCase()}, opens ${insideShut.opens}` : `${inside.nameEn} · ${floorHere(inside, z)}` }
      : station
        ? { id: `st:${station.name}:${station.line.ref}`, kind: 'station' as const, line: station.line.colour, title: `${station.name}駅`, subtitle: `${station.nameEn} Station · ${station.line.en}` }
        : street
          ? { id: `rd:${street.name}`, kind: 'street' as const, title: street.name, subtitle: street.nameEn }
          : { id: `area:${map.name}`, kind: 'street' as const, title: map.name, subtitle: map.nameEn }
  const ja = (t: string) => <JaText text={t} dict={dict} furigana={furigana} onWord={showWord} />
  const seg = (t: string) => jaSegments(t, dict)
  const tap = pickWord(showWord)
  // Room for the credits in the bottom-left corner.
  const wide = hud.width >= 700
  // While talking, the map steps out of the way: the chat and their faces
  // get the whole screen.
  const chatClear = chatting
  const creditsBox = credits ? (
            <Panel size="sm" className="hud-scroll pointer-events-auto max-h-[calc(var(--hud-h)*0.5)] w-[min(32rem,calc(var(--hud-w)-24px))] overflow-y-auto px-3 py-2.5 text-xs leading-relaxed [&_a]:text-sora [&_a]:underline">
              <PanelTitle
                className="mb-2"
                aside={
                  <button className="corner-sm grid size-6 place-items-center bg-ink-3 hover:bg-shu" onClick={() => setCredits(false)} aria-label="Hide credits">
                    ✕
                  </button>
                }
              >
                Credits
              </PanelTitle>
              <Credits map={map} dict={dict} talk={talk} soundCredits={soundCredits} liveWeather={!params.get('weather')} timetable={timetable} />
              <div className="mt-2 border-t border-paper/15 pt-2">
                <a href="/privacy/" target="_blank" rel="noreferrer">
                  Privacy
                </a>
                {' · '}
                <a href="/terms/" target="_blank" rel="noreferrer">
                  Terms
                </a>
              </div>
            </Panel>
          ) : (
            <div className="corner-sm pointer-events-auto bg-ink/80 px-2 py-0.5 text-[11px] text-paper-dim">
              ©{' '}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
                OpenStreetMap
              </a>{' '}
              ·{' '}
              <button
                className="underline"
                onClick={() => {
                  setCredits(true)
                  setHelp(false)
                }}
              >
                Credits
              </button>
            </div>
          )

  return (
    <div
      className="game"
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => setWord(null)}
      onPointerMove={(e) => {
        // Right-drag (or Ctrl-drag) turns the view freely.
        if (e.buttons === 2 || (e.buttons === 1 && e.ctrlKey)) {
          // (With the camera behind you, it's like turning your head: drag
          // right to look right.)
          view.target += e.movementX * (behind() ? -0.005 : 0.006)
          view.yaw = view.target
        }
      }}
    >
      <Canvas
        shadows="percentage"
        camera={{ fov: 38, near: 0.5, far: 2000 }}
        gl={{ antialias: !POST_ON, localClippingEnabled: true }}
        dpr={dpr}
      >
        {/* Steps the screen effects and resolution down when the frame rate
            sags (and back up when it recovers); see `rungs`. */}
        <PerformanceMonitor onDecline={() => setRung((r) => Math.min(r + 1, rungs.length - 1))} onIncline={() => setRung((r) => Math.max(r - 1, 0))} flipflops={3} onFallback={() => setRung(rungs.length - 1)} />
        {inside && !aloft ? <RoomBackdrop /> : <color attach="background" args={[bg]} />}
        <fog attach="fog" args={[bg, aloft ? 750 * sky.fogScale : under ? distance * 2 : distance * LENS * (riding ? 3.4 : 2.2) * sky.fogScale, aloft ? 1950 * sky.fogScale : under ? distance * 4 : distance * LENS * (riding ? 6 : 5) * sky.fogScale]} />
        {/* Soften long shadows across the pavement. */}
        {QUALITY.softShadows && <SoftShadows size={10} samples={10} focus={0.5} />}
        {PERF_ON && <PerfOverlay />}
        <World map={map} tiles={tiles} focus={focus} sky={sky} when={when} day={week.day} minute={week.minute} surface={!under || aloft} outdoors={!under} distance={distance} doors={allDoors} />
        {!under && <StoryStar map={map} />}
        {!under && <Discoveries map={map} tiles={tiles} found={found} />}
        <SetPalette>
          {/* A cutaway shows only its own set. Lights in distant rooms also
              affect the whole scene, even when the rooms are off camera. */}
          <group visible={!inside}>
            {ug && <Stations ug={ug} focus={focus} under={under} clock={trainClock} riders={riders} />}
            {ug && (
              <Suspense fallback={null}>
                <TrainRide ug={ug} focus={focus} clock={trainClock} under={under && !inside} />
              </Suspense>
            )}
          </group>
          {map && <StoryPeople map={map} interiors={ug?.interiors ?? NO_INTERIORS} focus={focus} />}
          {ug && ug.interiors.length > 0 && (!under || inside) && <Interiors interiors={inside ? [inside] : ug.interiors} focus={focus} under={under} night={sky.night > 0.5} glasses={glasses} clock={clockOffset} />}
        </SetPalette>
        {talk && !under && <Talkers talk={talk} voices={voices} rain={sky.rain > 0.2} />}
        {life && map && !under && <LifePeople life={life} map={map} focus={focus} rain={sky.rain > 0.2} />}
        {/* Not over the big map (it floated on top of it). */}
        {!onTitle && !chatting && !bigMap && (
          <>
            <ApproachMarker near={approachable} map={map} onTap={() => startChat(approachable)} hint={coarse ? undefined : 'Space'} />
            {/* Who's talking in the chat you're overhearing. */}
            <SpeakerMarker map={map} raised={!!approachable} speakerIndex={caption && caption.line >= 0 && caption.clear > 0 ? (caption.conv.lines[caption.line]?.s ?? 0) : null} />
          </>
        )}
        {onTitle && <TitleCamera map={map} at={map.spawn} distance={TITLE_DIST * LENS} />}
        {/* The taxi you hail and ride in. */}
        {!onTitle && (
          <Suspense fallback={null}>
            <TaxiCab focus={focus} />
          </Suspense>
        )}
        {!onTitle && (
          <Player
            avatar={player}
            map={map}
            ug={ug}
            focus={focus}
            distance={inside && !aloft ? MIN_DIST + (distance - MIN_DIST) * 0.36 : distance}
            onMove={(x, y, u) => {
              setPos({ x, y })
              setUnder(u)
              // Walking up to a discovery finds it.
              const d = discoveryNear(map, x, y)
              if (d) discover(d.id)
            }}
          />
        )}
        <LabelLayerSync layer={labelLayer} />
        <PostFx night={under && !aloft ? 0.4 : sky.night} ao={ao} />
      </Canvas>
      <RideFade />

      {SHOW_LABELS && !under && phase === 'play' && !chatting && !riding && <Labels scale={hud.labelScale} map={map} tiles={tiles} x={pos.x} y={pos.y} distance={distance} layer={labelLayer} />}

      {phase === 'title' && (
        <Title
          saved={avatar}
          time={`${String(clock.h).padStart(2, '0')}:${String(clock.m).padStart(2, '0')}`}
          scale={hud.scale}
          width={hud.width}
          height={hud.height}
          onStart={() => setPhase('prologue')}
          onContinue={play}
          signIn={account.status === 'guest' && !avatar ? <AccountPanel reason="returning" /> : null}
          accounts={account.status === 'guest' ? knownAccounts().map((a) => ({ email: a.email, via: VIA[a.method] })) : []}
          onResume={async (email) => {
            const a = knownAccounts().find((k) => k.email === email)
            if (!a) return null
            const r = await resumeAccount(a)
            return r === 'sent' ? `📬 We emailed a sign-in link to ${email}. Open it on this device.` : r
          }}
        />
      )}
      {timeCard && (
        <UiRoot scale={hud.scale} className="pointer-events-none absolute top-0 left-0 z-10" style={{ width: hud.width, height: hud.height }}>
            {/* The openings happen at night (a landing, a late cab); the city
                runs on the real Tokyo clock. Say how much time has passed. */}
            <div className="jg-arrival-card absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black text-center text-paper">
              <div className="font-mono text-5xl tracking-tight text-accent">{japaneseTime(now)}</div>
              <div className="text-2xl" lang="ja">
                {clock.h >= 5 && clock.h < 20 ? '次の日' : 'その夜'}
              </div>
              <div className="text-lg text-paper-dim">{clock.h >= 5 && clock.h < 20 ? 'The next day' : 'Later that night'} · 六本木 Roppongi</div>
            </div>
        </UiRoot>
      )}
      {phase === 'arrive' && (
        <UiRoot scale={hud.scale} className="pointer-events-none absolute top-0 left-0" style={{ width: hud.width, height: hud.height }}>
          <div className="absolute inset-x-0 bottom-6 flex justify-center px-3">
            <Panel className="pointer-events-auto flex items-center gap-4 px-5 py-3">
              <div className="text-center">
                <div className="font-sans text-2xl leading-tight" lang="ja">
                  六本木駅
                </div>
                <div className="text-sm text-paper-dim">Roppongi Station · heading up to the street</div>
              </div>
              <button className="shrink-0 whitespace-nowrap corner-sm bg-ink-3 px-3 py-1.5 text-sm hover:bg-ink-4" onClick={skipArrival}>
                Skip ▸
              </button>
            </Panel>
          </div>
        </UiRoot>
      )}
      {phase === 'play' && (
        <UiRoot
          scale={hud.scale}
          className="pointer-events-none absolute top-0 left-0"
          style={{ width: hud.width, height: hud.height, '--hud-w': `${hud.width}px`, '--hud-h': `${hud.height}px` } as React.CSSProperties}
        >
          {/* The full map, opened from the menu (M). */}
          <div className={cn('absolute right-3 max-w-[calc(100%-24px)]', bigMap ? 'top-3 z-[5]' : 'top-12', (chatClear || phoneOpen) && 'hidden')} onClick={(e) => e.stopPropagation()}>
            {foldMap && !bigMap && !mapShown ? (
              <MapChip map={map} x={pos.x} y={pos.y} onOpen={() => setMapShown(true)} />
            ) : (
              <Minimap
                map={map}
                tiles={tiles}
                x={pos.x}
                y={pos.y}
                big={bigMap}
                label={bigMap ? (under ? '地下 · underground' : (street?.nameEn ?? map.nameEn)) : null}
                actions={
                  <>
                    <SizeButton onClick={() => hud.step(-1)} disabled={hud.size <= 1} label="Smaller map and boxes ([)">
                      A−
                    </SizeButton>
                    <SizeButton onClick={() => hud.step(1)} disabled={hud.size >= 4} label="Bigger map and boxes (])">
                      A+
                    </SizeButton>
                  </>
                }
                onToggleBig={() => setBigMap((b) => !b)}
                onCollapse={foldMap ? () => setMapShown(false) : undefined}
              />
            )}
          </div>
  
          {/* Bottom middle: overheard talk, a discovery, a sign. Stacked so
              they never overlap. */}
          <div
            className={cn(
              'absolute flex flex-col gap-3',
              'bottom-4 left-1/2 -translate-x-1/2 items-center',
              chatting ? 'jg-chat-stage w-[min(70rem,calc(100%-24px))]' : 'w-[min(46rem,calc(100%-24px))]',
            )}
          >
            {AREA_ID !== 'roppongi' && !under && !chatting && !riding && Math.hypot(pos.x - NAKAMEGURO_GATE.x, pos.y - NAKAMEGURO_GATE.y) < NAKAMEGURO_GATE.r && (
              <button
                type="button"
                className="corner pointer-events-auto flex max-w-full items-center gap-2.5 self-center bg-ink/85 px-3.5 py-2 text-left text-paper elevation-sm hover:bg-ink/90"
                onClick={() => {
                  // Through the gates with the KAERU card, onto the next
                  // train for Roppongi.
                  if (tapGate(HIBIYA[NAKAMEGURO].ref, true)) travel('roppongi', { how: 'hibiya' })
                }}
              >
                <span className="text-[1.3em] leading-none" aria-hidden>
                  🚇
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-[1.05em]" lang="ja">
                    日比谷線で六本木へ
                  </span>
                  <span className="text-[0.8em] text-paper-dim">Take the Hibiya Line to Roppongi (tap your card at the gate)</span>
                </span>
              </button>
            )}
            {!inside && !station && DESTS_BY_AREA[map.id] && (
              <Suspense fallback={null}>
                <TaxiPanel
                  map={map}
                  focus={focus}
                  x={pos.x}
                  y={pos.y}
                  under={under}
                  compact={!!(phoneOpen || bigMap || caption || readable || approachable)}
                  hour={hour}
                  month={month}
                  rain={sky.rain > 0.2}
                  dict={dict}
                  furigana={furigana}
                  english={english}
                  muted={muted}
                  coarse={coarse}
                  onWord={showWord}
                  onCharge={() => setCardOpen(true)}
                />
              </Suspense>
            )}
            {!(barOpen && inside) && (approachable || chatting) && (
              <Approach
                near={inScene ? null : approachable}
                dict={dict}
                furigana={furigana}
                english={english}
                muted={muted}
                place={{ where: onTrain ? `a Tokyo Metro Hibiya Line train bound for ${rideTo.en}, ${rideUi.standing ? `stopped at ${HIBIYA[rideUi.at].en} station` : `between ${HIBIYA[rideUi.at].en} and ${HIBIYA[rideUi.next].en}`}` : riding ? `the back seat of a taxi (かえる交通) driving through ${map.nameEn}${useTaxi.getState().dest ? ` to ${useTaxi.getState().dest!.en}` : ''}` : inside ? `${inside.nameEn} (${inside.kindEn}, ${floorHere(inside, z)}) in ${map.nameEn}` : station ? `${station.nameEn} Station (${station.line.en}, underground) in ${map.nameEn}` : map.nameEn, time: `${japaneseTime(now)} (${WEATHER_WORDS[weather.kind].en})` }}
                onWord={showWord}
                onTalked={askAfterTalking}
                onAiSettings={() => setAiOpen(true)}
                onSignIn={() => {
                  setSaveReason('ai')
                  setAccountOpen(true)
                }}
                onCharge={() => setCardOpen(true)}
                quiet
                compact
              />
            )}
            <RideHud focus={focus} moment={ride.moment} onChoose={ride.choose} dict={dict} furigana={furigana} english={english} onWord={showWord} coarse={coarse} chatting={chatting} />
            {inside?.id === 'ujs' && (seated || !chatting) && (
              <Suspense fallback={null}>
                <ClassPanel it={inside} x={pos.x} y={pos.y} z={z} now={new Date(Date.now() + clockOffset)} dict={dict} furigana={furigana} english={english} muted={muted} coarse={coarse} onWord={showWord} />
              </Suspense>
            )}
            {shopOpen && shopAt === 'softbank' && inside?.id === 'softbank' && (
              <Suspense fallback={null}>
                <SoftbankChat it={inside} x={pos.x} y={pos.y} dict={dict} furigana={furigana} english={english} muted={muted} onWord={showWord} onDone={() => setShopOpen(false)} />
              </Suspense>
            )}
            {inside?.id === 'residia' && !inScene && (
              <Suspense fallback={null}>
                <RentPanel it={inside} x={pos.x} y={pos.y} z={z} now={new Date(Date.now() + clockOffset)} dict={dict} furigana={furigana} english={english} muted={muted} coarse={coarse} onWord={showWord} />
              </Suspense>
            )}
            {caption && !phoneOpen && !(barOpen && inside) && (
              <>
                {example && (
                  <FadeTip id="word" hold={4500} onDone={wordHintSeen} className="bg-black/75 text-sm">
                    {coarse ? 'Tap' : 'Click'} <span className="underline decoration-accent decoration-2 decoration-dotted underline-offset-4">{example}</span> below for its meaning.
                  </FadeTip>
                )}
                <TalkCaption subtitles caption={caption} dict={dict} furigana={furigana} english={english} onWord={showWord} onEnglish={() => setEnglish((v) => !v)} />
              </>
            )}
            {readable && reading !== readable.key && !chatting && !seated && (
              <button
                type="button"
                onClick={() => setReading(readable.key)}
                className="corner pointer-events-auto flex max-w-full items-center gap-2.5 self-center bg-ink/85 px-3.5 py-2 text-left text-paper elevation-sm hover:bg-ink/90"
              >
                <span className="text-[1.3em] leading-none" aria-hidden>
                  {readable.icon}
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-[1.05em]" lang="ja">
                    {readable.ja}
                  </span>
                  <span className="truncate text-[0.8em] text-paper-dim">{readable.en}</span>
                </span>
                <span className="ml-1 shrink-0 corner-sm border border-paper/40 px-1.5 py-0.5 text-[0.75em] text-paper-dim">{coarse ? 'Tap to read' : approachable ? 'Enter · read' : 'Space · read'}</span>
              </button>
            )}
            {shopHere && shopRef.current && !(shopOpen && (shopAt === 'street' || inside?.id === 'softbank')) && !chatting && (
              <button
                type="button"
                onClick={() => (setShopAt(shopAtRef.current), setShopOpen(true))}
                className="corner pointer-events-auto flex max-w-full items-center gap-2.5 self-center bg-ink/85 px-3.5 py-2 text-left text-paper elevation-sm hover:bg-ink/90"
              >
                <span className="text-[1.3em] leading-none" aria-hidden>
                  📱
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-[1.05em]" lang="ja">
                    {shopHere.desk ? '受付 · 携帯・SIMを買う' : shopHere.name}
                  </span>
                  <span className="truncate text-[0.8em] text-paper-dim">{shopHere.desk ? 'Buy a phone or SIM card' : `${shopHere.nameEn && shopHere.nameEn !== shopHere.name ? `${shopHere.nameEn} · ` : ''}phone shop`}</span>
                </span>
                <span className="ml-1 shrink-0 corner-sm border border-paper/40 px-1.5 py-0.5 text-[0.75em] text-paper-dim">{shopHere.desk ? (coarse ? 'Tap' : approachable ? 'Enter' : 'Space') : coarse ? 'Tap to go in' : approachable ? 'Enter · go in' : 'Space · go in'}</span>
              </button>
            )}
            {here && !(barOpen && inside) && shows(`d:${here.id}`) && (
              <DiscoveryCard
                className="pointer-events-auto w-full"
                name={seg(here.ja)}
                nameEn={here.en}
                textJa={here.jt ? seg(here.jt) : undefined}
                textEn={here.et}
                links={[
                  { label: `Wikipedia 日本語${here.ew ? '' : ' (CC BY-SA)'}`, href: `https://ja.wikipedia.org/wiki/${encodeURIComponent(here.jw)}` },
                  ...(here.ew ? [{ label: 'English (CC BY-SA)', href: `https://en.wikipedia.org/wiki/${encodeURIComponent(here.ew)}` }] : []),
                ]}
                furigana={furigana}
                onWord={tap}
              />
            )}
            {sign && !chatting && !seated && !(barOpen && inside) && shows(`s:${sign.s.t}`) && (
              <SignCard
                className="pointer-events-auto w-[min(26rem,100%)]"
                kind="station"
                title={seg(board?.[0] ? (board[0].done ? `本日の運転は終了しました　始発 ${board[0].time} ${board[0].to}` : `先発 ${board[0].time} ${board[0].to}`) : board && boardNote ? `運休　${boardNote.ja}` : sign.s.t)}
                english={
                  board && !board[0] && boardNote
                    ? `No service. ${boardNote.en}`
                    : board?.[0]
                    ? (board[0].done
                        ? `No more trains tonight. First train (始発): ${board[0].time} for ${board[0].toEn || board[0].to}`
                        : `Next train: ${board[0].time} for ${board[0].toEn || board[0].to}` +
                          (board[1] ? `. After that (次発): ${board[1].time} for ${board[1].toEn || board[1].to}` : '')) +
                      (board[0].approx ? ' (approximate times)' : '') +
                      (boardNote ? `. Live: ${boardNote.en} (${boardNote.ja})` : '')
                    : sign.s.en
                }
                note={sign.s.n ?? SIGN_NOTES[sign.s.k]}
                furigana={furigana}
                onWord={tap}
              />
            )}
            {door && !sign && shows(`door:${door.name}`) && (
              <SignCard
                className="pointer-events-auto w-[min(26rem,100%)]"
                kind="door"
                title={doorShut ? [...seg(door.name), [' '], ...seg(doorShut.ja)] : door.door.t === door.name ? seg(door.name) : [...seg(door.name), [' '], ...seg(door.door.t)]}
                english={doorShut ? `${door.nameEn}: ${doorShut.ja} (${doorShut.en.toLowerCase()}). It opens ${doorShut.opens}.` : `${door.door.en === door.nameEn ? door.nameEn : `${door.nameEn}: ${door.door.en}`}. ${door.enter}`}
                note={door.door.n}
                furigana={furigana}
                onWord={tap}
              />
            )}
            {slope && !here && !door && !caption && shows(`sl:${slope.slope.name}`) && (
              <SignCard
                className="pointer-events-auto w-[min(26rem,100%)]"
                kind="slope"
                title={seg(slope.slope.name)}
                kana={slope.slope.kana}
                english={slope.slope.en && `${slope.slope.en}: “${slope.slope.gloss}”`}
                note={`坂 (さか) means slope.${slope.slope.rise >= 2 ? ` It ${slope.top ? 'drops' : 'climbs'} about ${Math.round(slope.slope.rise)} m from here.` : ''}`}
                furigana={furigana}
                onWord={tap}
              />
            )}
          </div>
  
          <BarTabWatch inside={inside?.id} onBack={() => setBarOpen(true)} />
          {inside?.id === 'antnbee' && ((atCounter && !chatting) || barOpen) && (
            <BarMenu
              open={barOpen}
              onOpenChange={setBarOpen}
              atCounter={atCounter}
              dict={dict}
              furigana={furigana}
              onWord={showWord}
              onServe={(color) => setGlasses((g) => [...g.slice(-8), { a: servedAt(barAt ? barAt[0] : 0), color }])}
              onPaid={() => setGlasses([])}
              onCharge={() => setCardOpen(true)}
            />
          )}
  
          {inside && MENUS[inside.id] && !chatting && (
            <ShopMenu
              key={inside.id}
              place={inside.id}
              dict={dict}
              furigana={furigana}
              onWord={showWord}
              onCharge={() => setCardOpen(true)}
            />
          )}

          {wide && credits && (
            <div className="absolute bottom-3 left-3 flex flex-col items-start" onClick={(e) => e.stopPropagation()}>
              {creditsBox}
            </div>
          )}
  
          {word && dict && <WordPopup key={word.key} pick={word} dict={dict} furigana={furigana} onWord={showWord} onClose={() => setWord(null)} />}
  
          <Window open={shopOpen && shopAt === 'street'} onOpenChange={setShopOpen} width={480} title="携帯ショップ" subtitle="Phone shop">
            {shopOpen && shopAt === 'street' && <PhoneShopPanel shop={phoneShop?.name ?? '携帯ショップ'} dict={dict} furigana={furigana} english={english} muted={muted} onWord={showWord} onDone={() => setShopOpen(false)} />}
          </Window>
          <Window open={peopleOpen} onOpenChange={setPeopleOpen} width={480} title="トーク" subtitle="People you know · texts">
            <PeoplePanel dict={dict} furigana={furigana} english={english} onWord={showWord} />
          </Window>
          <Window open={cardOpen} onOpenChange={setCardOpen} width={520} title="カエルカード" subtitle="KAERU IC card · C closes">
            <CardPanel askSave={askSaveBeforeCharge} where={() => [focus.current.x, focus.current.y, ...(focus.current.under ? [focus.current.z ?? 0] : [])].map((n) => n.toFixed(2)).join(',')} />
          </Window>
          <TapReader onCharge={inScene ? undefined : () => setCardOpen(true)} />
          <Window open={accountOpen} onOpenChange={setAccountOpen} width={460} title="アカウント" subtitle="Account · save your game">
            <AccountPanel
              reason={saveReason}
              onGuest={
                saveReason
                  ? () => {
                      setAccountOpen(false)
                      if (saveReason === 'topup') setCardOpen(true)
                    }
                  : undefined
              }
            />
          </Window>
          <Window open={aiOpen} onOpenChange={setAiOpen} width={480} title="会話の設定" subtitle="Conversations">
            <AiSettingsPanel />
          </Window>
          <Window open={help && !coarse} onOpenChange={setHelp} width={440} title="操作" subtitle="Controls · H closes">
            <ControlsHelp controls={HELP} />
          </Window>
          <ScenePlayer dict={dict} furigana={furigana} english={english} muted={muted} onWord={showWord} />
          {!chatting && !bigMap && !phoneOpen && banner && (
            <div className="pointer-events-none absolute top-16 left-3">
              <PlaceTitle id={banner.id} kind={banner.kind} line={'line' in banner ? banner.line : undefined} title={ja(banner.title)} subtitle={banner.subtitle} />
            </div>
          )}
          {!chatting && !riding && (
            <div className={cn('pointer-events-none absolute flex flex-col items-center gap-2', wide ? 'inset-x-0 top-16 px-48' : 'left-3 right-[39%] top-32', (bigMap || phoneOpen) && 'hidden')}>
              <GuideWatch focus={focus} />
              <FadeTip
                id={tipId}
                onDone={(id) => {
                  try {
                    localStorage.setItem(id === 'talk' ? 'japango.talkHint' : id === 'turn' ? 'nakanaka.turnHint' : 'nakanaka.readHint', 'done')
                  } catch {
                    // Shown again next visit; fine.
                  }
                }}
              >
                {tipId === 'talk'
                  ? coarse
                    ? 'Tap the prompt above them to talk.'
                    : 'Press Space or click the prompt above them to talk.'
                  : tipId === 'turn'
                    ? 'Pinch to zoom · twist to look around'
                    : coarse
                      ? 'Tap the card at the bottom to read it.'
                      : 'Press Space to read it.'}
              </FadeTip>
            </div>
          )}
          {!wide && credits && (
            <div className="absolute top-3 right-3 left-3" onClick={(e) => e.stopPropagation()}>
              {creditsBox}
            </div>
          )}
          {!bigMap && !phoneOpen && !inScene && (
            // Tokyo clock and card balance over the minimap.
            <div
              className="pointer-events-auto absolute top-3 right-3 flex min-h-8 items-center gap-2.5 corner-sm bg-ink/85 px-2.5 font-mono text-[0.85em] text-paper frame"
              onClick={(e) => e.stopPropagation()}
            >
              <span title="Tokyo time" className="font-bold text-accent">
                {String(clock.h).padStart(2, '0')}:{String(clock.m).padStart(2, '0')}
                <span className="ml-1.5 font-sans text-[0.9em] text-paper">東京</span>
              </span>
              {cardSt.status === 'ready' && (
                <button type="button" className="hover:text-accent" title="KAERU card balance (C)" onClick={() => setCardOpen(true)}>
                  {yen(cardSt.card.balance)}
                </button>
              )}
            </div>
          )}
          {!chatting && !phoneOpen && !bigMap && (
            <div className="pointer-events-auto absolute top-3 left-3 flex corner-sm bg-ink/90 text-sm font-semibold text-paper frame" onClick={(e) => e.stopPropagation()}>
              <button type="button" aria-keyshortcuts="P" onClick={() => setPhoneOpen(true)} className="flex min-h-11 items-center gap-2 px-3 hover:text-accent">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M1 3h14M1 8h14M1 13h14" /></svg>
                Menu {!coarse && <span className="font-mono text-xs text-accent" aria-hidden>P</span>}
              </button>
              <button type="button" aria-keyshortcuts="M" onClick={() => setBigMap(true)} className="flex min-h-11 items-center gap-2 border-l border-paper/25 px-3 hover:text-accent">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M1 3l5-2 4 2 5-2v12l-5 2-4-2-5 2zM6 1v12m4-10v12" /></svg>
                Map {!coarse && <span className="font-mono text-xs text-accent" aria-hidden>M</span>}
              </button>
            </div>
          )}
          {(
            <PhoneMenu
              open={phoneOpen}
              onOpenChange={setPhoneOpen}
              lock={
                <div className="flex flex-col gap-0.5">
                  <div className="font-mono text-[1.9em] leading-tight tracking-tight text-accent">{japaneseTime(now)}</div>
                  <div>
                    {words.icon} {ja(words.ja)}{' '}
                    <span className="text-[0.85em] text-paper-dim">
                      {words.kana} ({words.en}){weather.tempC != null && `, ${Math.round(weather.tempC)}°C`}
                    </span>
                  </div>
                  <div className="mt-1 border-t border-paper/15 pt-1">
                    {ja(map.name)} <span className="text-[0.85em] text-paper-dim">{map.nameEn}</span>
                    {banner && banner.title !== map.name && (
                      <>
                        {' · '}
                        {ja(banner.title)} <span className="text-[0.85em] text-paper-dim">{banner.subtitle}</span>
                      </>
                    )}
                  </div>
                  {map.id === 'roppongi' && (
                    <div className="mt-1 flex items-start gap-2 border-t border-paper/15 pt-1 text-[0.9em]">
                      <div className="min-w-0 flex-1">
                        <span className="text-accent">⭐ 物語 · story:</span>{' '}
                        {story?.next && wayTo(story.next) ? (
                          <span className="text-paper-dim">{wayTo(story.next)!.hint.en}</span>
                        ) : (
                          <>
                            {ja('第一章')} <span className="text-paper-dim">{story?.done ? 'Chapter one: one night in Roppongi. You’ve played it.' : 'Chapter one: one night in Roppongi.'}</span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        className="corner-sm shrink-0 border border-paper/30 px-2 py-0.5 text-[0.85em] text-paper-dim hover:bg-ink-4 hover:text-paper"
                        onClick={() => {
                          // Not now: the star goes, and the story waits here.
                          if (trip) return useTrip.setState({ trip: null })
                          const next = story?.next ?? OPENING.scene
                          storyNext(next)
                          headTo(next, true)
                          setPhoneOpen(false)
                        }}
                      >
                        {trip ? 'Not now' : story?.next ? 'Show the way' : story?.done ? 'Play again' : 'Start'}
                      </button>
                    </div>
                  )}
                  {goal && (
                    <div className="mt-1 flex items-start gap-2 border-t border-paper/15 pt-1 text-[0.9em]">
                      <div className="min-w-0 flex-1">
                        <span className="text-accent">目標 · goal:</span> {ja(goal.title)} <span className="text-paper-dim">{goal.body}</span>
                      </div>
                      <button type="button" className="corner-sm shrink-0 border border-paper/30 px-2 py-0.5 text-[0.85em] text-paper-dim hover:bg-ink-4 hover:text-paper" onClick={doneGoal}>
                        Done ✓
                      </button>
                    </div>
                  )}
                  {place && (
                    <div className="text-[0.9em]">
                      <span className="text-paper-dim">近く · nearby:</span> {ja(place.name)} {place.nameEn && <span className="text-[0.85em] text-paper-dim">{place.nameEn}</span>}
                    </div>
                  )}
                </div>
              }
              apps={[
                ...(!inside && !station && !under && DESTS_BY_AREA[map.id] && taxiPhase === 'idle' ? [{ id: 'taxi', label: 'Hail a taxi', shortcut: 'X', onClick: () => { setPhoneOpen(false); void hail(map, pos.x, pos.y, hour) } }] : []),
                { id: 'map', label: 'Map', shortcut: 'M', onClick: () => { setPhoneOpen(false); setBigMap(true) } },
                { id: 'people', label: 'Talk', note: unread ? `${unread} new` : undefined, onClick: () => { setPhoneOpen(false); setPeopleOpen(true) } },
                { id: 'card', label: 'IC card', shortcut: 'C', note: cardSt.status === 'ready' ? yen(cardSt.card.balance) : undefined, onClick: () => { setPhoneOpen(false); setCardOpen(true) } },
                ...(account.status === 'guest' || account.status === 'signed'
                  ? [{ id: 'account', label: account.status === 'signed' ? 'Saved' : 'Save game', onClick: () => { setPhoneOpen(false); setSaveReason(null); setAccountOpen(true) } }]
                  : []),
                { id: 'ai', label: 'Own key', note: aiOn ? 'on' : 'off', onClick: () => { setPhoneOpen(false); setAiOpen(true) } },
                ...(coarse ? [] : [{ id: 'keys', label: 'Keys', shortcut: 'H', onClick: () => { setPhoneOpen(false); setHelp(true) } }]),
                // Back to the title: Continue picks up again, New game starts over.
                { id: 'title', label: 'Title screen', onClick: () => { setPhoneOpen(false); setPhase('title') } },
              ]}
              switches={[
                { id: 'furigana', icon: readMode === 'romaji' ? 'Ro' : 'あ', label: readMode === 'romaji' ? 'Romaji' : 'ふりがな', shortcut: 'F', on: readMode !== 'off', onClick: nextReading },
                { id: 'english', icon: 'EN', label: 'English mode', note: english ? 'on' : 'off', shortcut: 'T', on: english, onClick: () => setEnglish((v) => !v) },
                { id: 'slow', label: 'Slow mode', note: slow ? 'on' : 'off', shortcut: 'L', on: slow, onClick: () => setSlow((v) => !v) },
                { id: 'camera', label: cameraMode === 'behind' ? 'Camera: behind you' : 'Camera: from above', shortcut: 'G', on: cameraMode === 'behind', onClick: nextCamera },
                { id: 'sound', label: 'Sound', shortcut: 'N', on: !muted, onClick: () => setMuted((m) => !m) },
                { id: 'smaller', icon: 'A−', label: 'Smaller', shortcut: '[', onClick: () => hud.step(-1) },
                { id: 'bigger', icon: 'A+', label: 'Bigger', shortcut: ']', onClick: () => hud.step(1) },
                { id: 'credits', icon: '©', label: 'Credits', onClick: () => { setPhoneOpen(false); setCredits(true) } },
              ]}
            />
          )}
          <HumanCheck />
          <Toaster />
        </UiRoot>
      )}
      {phase === 'play' && <Thumbstick enabled={coarse && !chatting && !phoneOpen && !riding} />}
    </div>
  )
}

/** A− / A+ in the map's bottom row. */
function SizeButton({ onClick, disabled, label, children }: { onClick: () => void; disabled: boolean; label: string; children: React.ReactNode }) {
  return (
    <button
      className="corner-sm grid h-6 min-w-8 place-items-center bg-ink-3 px-1.5 text-[0.85em] font-bold text-paper hover:bg-paper hover:text-ink disabled:opacity-35 disabled:hover:bg-ink-3 disabled:hover:text-paper"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}

/** Everything the game is built from, with links and licenses. */
function Credits({
  map,
  dict,
  talk,
  soundCredits,
  liveWeather,
  timetable,
}: {
  map: GameMap
  dict: Dict | null
  talk: Talk | null
  soundCredits: ReturnType<typeof useSoundCredits>
  liveWeather: boolean
  timetable: Timetable | null
}) {
  return (
    <>
      Map data ©{' '}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        OpenStreetMap contributors
      </a>
      {map.credits?.some((c) => c.includes('Mapillary')) && (
        <>
          {' · '}Street-level data ©{' '}
          <a href="https://www.mapillary.com" target="_blank" rel="noreferrer">
            Mapillary
          </a>{' '}
          contributors,{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
            CC BY-SA
          </a>
        </>
      )}
      {timetable?.sources.map((src) => (
        <span key={src.feed}>
          {' · '}Train timetables: {src.credit} ({src.creditEn}),{' '}
          <a href={src.licenseUrl} target="_blank" rel="noreferrer">
            {src.license}
          </a>
        </span>
      ))}
      {timetable && (
        <>
          {' · '}Live train status: 公共交通オープンデータセンター (
          <a href="https://developer.odpt.org/" target="_blank" rel="noreferrer">
            ODPT
          </a>
          )
        </>
      )}
      {liveWeather && (
        <>
          {' · '}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Weather data by Open-Meteo.com
          </a>
        </>
      )}
      {dict && (
        <>
          {' · '}Dictionary:{' '}
          <a href="https://www.edrdg.org/edrdg/licence.html" target="_blank" rel="noreferrer">
            JMdict and KANJIDIC2 (EDRDG, CC BY-SA)
          </a>
          {', '}
          <a href="https://tatoeba.org/" target="_blank" rel="noreferrer">
            Tatoeba
          </a>{' '}
          (CC BY 2.0 FR),{' '}
          <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noreferrer">
            KanjiVG
          </a>{' '}
          (CC BY-SA)
        </>
      )}
      {map.credits?.some((c) => c.includes('国土地理院')) && (
        <>
          {' · '}Roof colors:{' '}
          <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noreferrer">
            出典：国土地理院ウェブサイト
          </a>
        </>
      )}
      {Object.keys(soundCredits).length > 0 && (
        <>
          {' · '}Sounds from Freesound:{' '}
          {Object.values(soundCredits).map((c, i) => (
            <span key={c.url}>
              {i > 0 && ', '}
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.name}
              </a>{' '}
              by {c.author} (
              <a href={c.licenseUrl} target="_blank" rel="noreferrer">
                {c.license}
              </a>
              )
            </span>
          ))}
        </>
      )}
      {talk && (
        <>
          {' · '}
          {talk.attribution}
        </>
      )}
      {/* Everyone on the street speaks in these (scripts/voice-lines.mjs). */}
      {' · Voices: '}
      <a href="https://voicevox.hiroshiba.jp/" target="_blank" rel="noreferrer">
        {Object.keys(VOICES).map(credit).join(', ')}
      </a>
      {map.peopleFlow && (
        <>
          {' · '}How many people are out:{' '}
          <a href={map.peopleFlow.url} target="_blank" rel="noreferrer">
            {map.peopleFlow.attribution}
          </a>{' '}
          (
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          )
        </>
      )}
      {map.credits?.some((c) => c.includes('PLATEAU')) && (
        <>
          {' · '}Buildings and terrain:{' '}
          <a href="https://www.mlit.go.jp/plateau/" target="_blank" rel="noreferrer">
            3D都市モデル（Project PLATEAU）国土交通省
          </a>
        </>
      )}
    </>
  )
}

/** The controls, as [keys, what they do]. */
const HELP: [string, string][] = [
  ['↑↓←→ / WASD', 'Move'],
  ['Shift', 'Run'],
  ['+ / −, mouse wheel', 'Zoom'],
  ['Q / E, right-drag', 'Turn'],
  ['G', 'Camera from above / behind you (behind: ←→ turn, ↑↓ walk, swipe sideways to turn)'],
  ['M', 'Big map'],
  ['C', 'KAERU IC card'],
  ['F', 'Furigana, romaji or neither'],
  ['N', 'Sound on/off'],
  ['T', 'English under talk'],
  ['Space', 'Talk to someone nearby'],
  ['X', 'Hail a taxi (stand still at the curb), get in'],
  ['1-9', 'Tell the taxi driver where to'],
  ['Space (hold)', 'Speak Japanese while talking; let go to say it'],
  ['[ / ]', 'Smaller / bigger'],
  ['H', 'This list'],
  ['Tap a word', 'Word card'],
]

const NO_STATIONS: Station[] = []
/** Until the real weather is in. */
const CLEAR: Weather = { kind: 'clear', cloud: 0.1 }

const UNDERGROUND_BG = new THREE.Color('#101720')

/** A word or two of Japanese for each kind of station sign. */
const SIGN_NOTES: Record<string, string> = {
  exit: '出口 (でぐち) means exit. Exits are numbered; the number tells you which street corner you come up on.',
  gate: '改札口 (かいさつぐち): the ticket gates. Walk through a lane to tap your IC card on the blue reader: ¥178 going in. Real ones are called Suica or PASMO; yours is a カエルカード (C).',
  platform: '番線 (ばんせん) is the track number, and 方面 (ほうめん) means "toward": trains here head for that end of the line.',
  name: '次 (つぎ) means next. The board shows this station and the next one down the line.',
  board: '発車案内 (はっしゃあんない): departures. 先発 (せんぱつ) is the next train to leave, 次発 (じはつ) the one after, 〜行 (ゆき) means "bound for", and 始発 (しはつ) is the first train of the day. 遅れ (おくれ) means late: 約3分遅れ, about 3 minutes late.',
}

function tokyoMonth(date: Date) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tokyo', month: 'numeric' }).format(date))
}

/** The read card's icon for a sign: the station's own are 🚉; in a
 *  walk-in place, a way out is a door and the rest are notices. */
function signIcon(s: { k: string; t: string; en: string }, inPlace: boolean) {
  if (!inPlace) return '🚉'
  return s.k === 'exit' || s.t === '出口' || /^exit\b/i.test(s.en) ? '🚪' : '🪧'
}
