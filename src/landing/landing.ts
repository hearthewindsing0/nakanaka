import { PLANE, WHY_OPTIONS, LEVEL_OPTIONS, type Line, type Why } from '../onboarding/prologue/script'

const scenes = [
  ['sky', 'Above Tokyo', 'Two friends overlooking Tokyo Tower at dusk'],
  ['class', 'Japanese class', 'Introducing yourself to the class'],
  ['club', 'On the dance floor', 'Friends dancing under neon lights'],
  ['ramen', 'Late-night ramen', 'Three friends sharing gyoza and ramen at a late-night counter'],
]
const reel = document.querySelector<HTMLElement>('.reel')!
const scene = document.querySelector<HTMLImageElement>('#scene')!
const thumbs = reel.querySelector('.thumbs')!
let current = 0

// Use the game's portrait camera on phones so a narrow crop doesn't cut out the cast.
const portrait = matchMedia('(max-width: 600px) and (orientation: portrait)')
function sceneUrl(file: string) {
  return `/landing/${portrait.matches && file !== 'sky' ? 'phone/' : ''}${file}.webp`
}
portrait.addEventListener('change', () => showScene(current))

function showScene(index: number) {
  current = (index + scenes.length) % scenes.length
  const [file, title, alt] = scenes[current]
  if (scene.alt !== alt && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    scene.animate([{ opacity: 0.45, transform: 'scale(1.03)' }, { opacity: 1, transform: 'scale(1)' }], 420)
  }
  scene.src = sceneUrl(file)
  scene.alt = alt
  reel.querySelector('.caption')!.textContent = `0${current + 1}  /  0${scenes.length}   ·   ${title}`
  thumbs.querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)))
}

scenes.forEach(([file, title], i) => {
  const button = document.createElement('button')
  button.setAttribute('aria-label', title)
  const image = new Image()
  image.alt = ''
  image.fetchPriority = 'low'
  image.src = sceneUrl(file)
  button.append(image)
  button.onclick = () => showScene(i)
  thumbs.append(button)
})
reel.querySelectorAll('.transport button').forEach((button, i) => {
  button.addEventListener('click', () => showScene(current + (i ? 1 : -1)))
})
let touchStart: Touch | undefined
const hero = document.querySelector<HTMLElement>('.hero')!
hero.addEventListener('touchstart', event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : undefined
}, { passive: true })
hero.addEventListener('touchend', event => {
  if (!touchStart) return
  const end = event.changedTouches[0]
  const dx = end.clientX - touchStart.clientX
  const dy = end.clientY - touchStart.clientY
  if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) showScene(current + (dx < 0 ? 1 : -1))
  touchStart = undefined
})
showScene(0)
reel.hidden = false

// A self-contained excerpt. Starting the game still runs its own onboarding.
const line = document.querySelector<HTMLElement>('#line')!
const answers = document.querySelector('#answers')!
function say(lines: Line[], focus = true) {
  answers.replaceChildren()
  line.replaceChildren()
  for (const entry of lines) {
    if (entry.ja) {
      const ja = document.createElement('div')
      ja.lang = 'ja'
      ja.textContent = entry.ja
      line.append(ja)
    }
    const text = document.createElement('p')
    text.textContent = entry.en
    line.append(text)
  }
  if (focus) line.focus({ preventScroll: true })
}

function reply(label: string, action: () => void, lang = 'en') {
  const button = document.createElement('button')
  button.textContent = label
  button.lang = lang
  button.onclick = action
  answers.append(button)
}

function askLevel(why: Why) {
  say([PLANE.whyReply[why], PLANE.askLevel])
  for (const { v, label, lang } of LEVEL_OPTIONS) {
    reply(label, () => {
      say([PLANE.levelReply[v], PLANE.handoff[why]])
      const play = document.createElement('a')
      play.className = 'btn'
      play.href = '/play/'
      play.textContent = 'Play free'
      answers.append(play)
      reply('Try another answer', () => start())
    }, lang)
  }
}

function start(focus = true) {
  say([PLANE.intro[1], PLANE.askWhy], focus)
  for (const { v, label } of WHY_OPTIONS) reply(label, () => askLevel(v))
}
start(false)

const words = document.querySelectorAll<HTMLButtonElement>('[data-gloss]')
words.forEach(word => {
  word.onclick = () => {
    words.forEach(other => other.setAttribute('aria-pressed', String(other === word)))
    document.querySelector('#gloss')!.textContent = word.dataset.gloss!
  }
})
