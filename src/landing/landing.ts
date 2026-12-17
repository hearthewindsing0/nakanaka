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
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const status = reel.querySelector<HTMLElement>('#scene-status')!
let rotation: number | undefined

function selectScene(index: number) {
  // A deliberate selection stays put, including when the phone rotates.
  window.clearInterval(rotation)
  status.setAttribute('aria-live', 'polite')
  showScene(index)
}

// Use the game's portrait camera on phones so a narrow crop doesn't cut out the cast.
const portrait = matchMedia('(max-width: 600px) and (orientation: portrait)')
function sceneUrl(file: string) {
  return `/landing/${portrait.matches && file !== 'sky' ? 'phone/' : ''}${file}.webp`
}
portrait.addEventListener('change', () => showScene(current))

function showScene(index: number) {
  current = (index + scenes.length) % scenes.length
  const [file, , alt] = scenes[current]
  if (scene.alt !== alt && !motion.matches) {
    scene.animate([{ opacity: 0.45, transform: 'scale(1.03)' }, { opacity: 1, transform: 'scale(1)' }], 420)
  }
  scene.src = sceneUrl(file)
  scene.alt = alt
  status.textContent = alt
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
  button.onclick = () => selectScene(i)
  thumbs.append(button)
})
reel.querySelectorAll('.transport button').forEach((button, i) => {
  button.addEventListener('click', () => selectScene(current + (i ? 1 : -1)))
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
  if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) selectScene(current + (dx < 0 ? 1 : -1))
  touchStart = undefined
})
showScene(0)
reel.hidden = false
if (!motion.matches) {
  status.setAttribute('aria-live', 'off')
  rotation = window.setInterval(() => {
    if (!document.hidden && !reel.matches(':focus-within, :hover')) showScene(current + 1)
  }, 6000)
  motion.addEventListener('change', () => selectScene(current), { once: true })
}

const words = document.querySelectorAll<HTMLButtonElement>('[data-gloss]')
words.forEach(word => {
  word.onclick = () => {
    words.forEach(other => other.setAttribute('aria-pressed', String(other === word)))
    document.querySelector('#gloss')!.textContent = word.dataset.gloss!
  }
})
