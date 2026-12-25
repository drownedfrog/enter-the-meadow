import squirrel from '../assets/audio/squirrel.mp3'
import boom from '../assets/audio/boom.mp3'
import ceremony from '../assets/audio/ceremony.mp3'
import valley from '../assets/audio/valley.mp3'

export function soundtrack() {
  const button = document.querySelector<HTMLButtonElement>('#music')!
  const cannons = Array.from({ length: 4 }, () => new Audio(boom))
  let announced = 0
  const call = new Audio(squirrel)
  let calls = 0
  const tracks = [new Audio(ceremony), new Audio(valley)]
  let enabled = true
  try {
    enabled = localStorage.getItem('meadow.music') !== 'off'
  } catch {}
  let phase = 0
  function display() {
    button.textContent = enabled ? '♫ Music on' : '♫ Music off'
    button.setAttribute('aria-pressed', String(enabled))
  }
  for (const track of tracks) {
    track.preload = 'auto'
    track.loop = true
    track.volume = 0
  }
  function unlock() {
    if (!enabled || document.hidden) return
    for (const track of tracks) if (track.paused) track.play().catch(() => {})
  }
  function toggle() {
    enabled = !enabled
    try {
      localStorage.setItem('meadow.music', enabled ? 'on' : 'off')
    } catch {}
    if (enabled) unlock()
    else tracks.forEach((track) => track.pause())
    display()
  }
  display()
  button.onclick = toggle
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) toggle()
    else unlock()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tracks.forEach((track) => track.pause())
    else unlock()
  })
  return {
    announce(count: number, chatter: number) {
      if (chatter > calls) {
        calls = chatter
        call.currentTime = 0
        call.play().catch(() => {})
      }
      while (announced < count) {
        const clip = cannons[announced++ % cannons.length]
        clip.currentTime = 0
        clip.play().catch(() => {})
      }
    },
    start() {
      announced = 0
      calls = 0
      call.pause()
      cannons.forEach((c) => c.pause())
      tracks[0].currentTime = 0
      tracks[1].currentTime = 0
      unlock()
    },
    unlock,
    update(inArena: boolean, paused: boolean, dt: number) {
      phase = Math.max(0, Math.min(1, phase + (dt * (inArena ? 1 : -1)) / 1.5))
      tracks.forEach((track, i) => {
        const seam = Math.min(1, track.currentTime * 4, (track.duration - track.currentTime) * 2)
        const gain = (i ? phase : 1 - phase) * (paused ? 0.17 : 0.59)
        track.volume = gain * (Number.isFinite(seam) ? Math.max(0, seam) : 0)
      })
    },
  }
}
