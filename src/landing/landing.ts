// Let the clock follow the player's route, including repeat visits to the
// counter or dance floor. Only starting over puts them back in the taxi.
const start = 42
let minutes = start
const firstChoices = document.querySelector<HTMLElement>('.choices')!
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-next]')) {
  const current = button.closest<HTMLElement>('.chapter')!
  const next = document.querySelector<HTMLElement>(`[data-scene="${button.dataset.next}"]`)!
  button.onclick = () => {
    minutes = next.dataset.scene === 'taxi' ? start : minutes + Number(current.dataset.minutes)
    next.querySelector('time')!.textContent = [Math.floor(minutes / 60) % 24, minutes % 60]
      .map(n => String(n).padStart(2, '0')).join(':')
    current.hidden = true
    next.hidden = false
    // Keep keyboard navigation in the story when the old controls disappear.
    next.querySelector<HTMLElement>('h1, h2')!.focus()
  }
}
firstChoices.hidden = false

const audio = document.querySelector('audio')!
const radio = document.querySelector<HTMLButtonElement>('.radio')!
const state = document.querySelector('#radio-state')!
function syncRadio() {
  radio.setAttribute('aria-pressed', String(!audio.paused))
  state.textContent = audio.paused ? 'off' : 'on'
}
audio.onplaying = audio.onpause = syncRadio
radio.onclick = async () => {
  if (!audio.paused) {
    audio.pause()
    return
  }
  audio.volume = 0.33
  try {
    await audio.play()
  } catch (error) {
    // Pausing while the track loads cancels the play request.
    if (error instanceof DOMException && error.name === 'AbortError') return
    radio.hidden = true
  }
}
radio.hidden = false

const words = document.querySelectorAll<HTMLButtonElement>('[data-gloss]')
const gloss = document.querySelector<HTMLElement>('#gloss')!
gloss.hidden = false
words.forEach(word => {
  word.onclick = () => {
    words.forEach(other => other.setAttribute('aria-pressed', String(other === word)))
    gloss.textContent = word.dataset.gloss!
  }
})
