import { soundtrack } from './music.ts'
import './style.css'
import { Match, step } from './match.ts'
import { Controls } from './controls.ts'
import { setupSettings } from './settings.ts'
import { View } from './view.ts'
import { region, cornucopia, distance, limit } from './world.ts'

const get = (selector: string) => document.querySelector<HTMLElement>(selector)!
const view = new View(),
  canvas = view.renderer.domElement,
  controls = new Controls()
const settings = setupSettings(controls)
const music = soundtrack()
const menu = get('main'),
  dialog = document.querySelector('dialog')!,
  hud = get('#hud')
const title = get('h1 span'),
  sub = get('#subtitle'),
  start = get('#start span')
let match = new Match()
let state: 'intro' | 'play' | 'paused' | 'over' = 'intro'
let previous = performance.now(),
  accumulator = 0,
  locked = false
match.player.yaw = -0.31

function requestMouse() {
  try {
    canvas.requestPointerLock()?.catch(() => {})
  } catch {
    /* Drag to look if unavailable. */
  }
}
function play(mouse = false, restart = false) {
  if (state === 'play' || dialog.open || document.hidden) return
  if (restart || state !== 'paused') {
    match = new Match()
    music.start()
    controls.yaw = 0
    controls.pitch = 0.34
    controls.lookDelay = 0
    view.boom = 5.3
  }
  controls.clear()
  accumulator = 0
  previous = performance.now()
  state = 'play'
  menu.hidden = true
  hud.hidden = false
  if (mouse) requestMouse()
}
function stop() {
  if (state !== 'play') return
  state = match.result ? 'over' : 'paused'
  controls.clear()
  document.exitPointerLock?.()
  menu.hidden = false
  menu.classList.add('compact')
  hud.hidden = true
  get('h1 small').hidden = true
  title.textContent = match.result || 'Paused'
  sub.textContent =
    match.result === 'victory'
      ? 'You are the last survivor.'
      : match.result === 'defeat'
        ? 'Survived ' + Math.floor(match.time) + ' seconds.'
        : 'The arena awaits.'
  start.textContent = match.result ? 'Play again' : 'Resume'
  get('#restart').hidden = !!match.result
}
get('#start').onclick = () => play(true)
get('#restart').onclick = () => play(true, true)
get('#help').onclick = settings.open
get('#fullscreen').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.addEventListener('pointerlockchange', () => {
  const active = document.pointerLockElement === canvas
  if (locked && !active) stop()
  locked = active
})
window.addEventListener('blur', stop)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})
window.addEventListener('keydown', (e) => {
  if (dialog.open || e.repeat) return
  if (state !== 'play') {
    if (e.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) play(true)
    return
  }
  if (e.code === 'Escape') stop()
  else {
    controls.keys.add(e.code)
    if (e.code === 'KeyR') controls.center = true
  }
})
window.addEventListener('keyup', (e) => controls.keys.delete(e.code))
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onmousedown = (e) => {
  if (state !== 'play') return
  if (!locked) requestMouse()
  controls.keys.add('Mouse' + e.button)
  if (e.button === 0) controls.attack = true
}
window.onmouseup = (e) => controls.keys.delete('Mouse' + e.button)
window.onmousemove = (e) => {
  if (state === 'play' && (locked || e.buttons)) controls.look(e.movementX * 0.0027, e.movementY * 0.0025)
}
function poll() {
  const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p?.connected) ?? null
  if (pad?.index !== controls.pad?.index) {
    get('#device use').setAttribute('href', pad ? '#pad' : '#keyboard')
    get('#device span').textContent = pad ? 'Gamepad connected' : 'Keyboard & mouse'
    document.querySelectorAll('kbd').forEach((el) => (el.hidden = !pad))
    if (!pad) stop()
  }
  const event = controls.poll(pad)
  if (event.button >= 0) music.unlock()
  if (dialog.open) {
    settings.navigate(event.button)
  } else if (state === 'play') {
    if (event.pause) stop()
  } else if (event.help) settings.open()
  else if (event.restart) play(false, true)
  else if (event.start || (event.pause && controls.bindings.pause === 9)) play()
}
function drawHud() {
  const p = match.player
  get('#hp').textContent = String(p.hp)
  get('#health').style.width = p.hp + '%'
  get('#stamina').style.width = p.stamina + '%'
  get('#alive').textContent = String(match.alive.length)
  get('.weapon').textContent = p.weapon
  const label = get('#objective')
  const direction = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
    ((Math.round((controls.yaw * 4) / Math.PI) % 8) + 8) % 8
  ]
  label.textContent =
    direction +
    '  ·  ' +
    region(p.x, p.z) +
    '  ·  Cornucopia  ·  ' +
    Math.round(distance(p, cornucopia)) +
    ' m'
  get('#countdown').textContent = match.countdown
    ? String(Math.ceil(match.countdown / 60))
    : match.time < 0.65
      ? 'Go'
      : ''
  get('#notice').textContent = match.countdown
    ? 'Run over a weapon to equip it'
    : match.warning
      ? 'Rattlesnake • Move away'
      : Math.max(Math.abs(p.x), Math.abs(p.z)) > limit - 2
        ? 'Arena boundary'
        : p.block
          ? 'Blocking'
          : ''
  hud.classList.toggle('hit', p.flash > 0.085)
}
function frame(now: number) {
  const dt = Math.max(0, Math.min(0.1, (now - previous) / 1000))
  previous = now
  poll()
  if (state === 'play') {
    accumulator += dt
    while (accumulator >= step && !match.result) {
      match.tick(controls.sample(step, match.player.yaw))
      accumulator -= step
    }
    music.announce(match.eliminations, match.chatter)
    drawHud()
    if (match.result) stop()
  }
  const intro = state === 'intro'
  music.update(!intro && match.countdown === 0, state === 'paused', dt)
  view.draw(match, controls.yaw, controls.pitch, intro, dt, intro ? now / 1000 : match.time)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
