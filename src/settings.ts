import { assign, buttonNames, defaults, loadBindings, saveBindings, type Action } from './bindings.ts'
import type { Controls } from './controls.ts'

const rows = {
  move: ['Move', 'W A S D'],
  look: ['Look', 'Mouse'],
  sprint: ['Sprint', 'Hold Shift'],
  attack: ['Attack', 'Left click'],
  block: ['Block', 'Right click'],
  center: ['Recenter', 'R'],
  pause: ['Pause', 'Esc'],
  start: ['Start / Resume', 'Enter'],
  restart: ['Restart', 'Click Restart'],
  help: ['Controls', 'Click Controls'],
}
type Row = keyof typeof rows

export function setupSettings(controls: Controls) {
  const dialog = document.querySelector('dialog')!
  const get = (selector: string) => dialog.querySelector<HTMLElement>(selector)!
  const list = get('#bindings'),
    picker = get('#picker'),
    choices = get('#choices')
  const feedback = get('#feedback')
  const fields = new Map<Row, HTMLButtonElement>()
  const bindings = controls.bindings
  Object.assign(bindings, loadBindings())
  let editing: Action | null = null

  function render() {
    for (const [key, field] of fields) {
      const name =
        key === 'move' || key === 'look'
          ? (key === 'move') !== bindings.swapSticks
            ? 'Left stick'
            : 'Right stick'
          : buttonNames[bindings[key]]
      field.textContent = name
      field.setAttribute('aria-label', rows[key][0] + ', ' + name + '. Change gamepad control')
    }
    for (const action of ['start', 'restart', 'help'] as const) {
      document.querySelector('#' + action + ' kbd')!.textContent = buttonNames[bindings[action]]
    }
  }
  function save(message: string) {
    render()
    feedback.textContent = saveBindings(bindings)
      ? message
      : 'Storage unavailable. Changes apply to this session only.'
  }
  function finish() {
    const key = editing
    editing = null
    picker.hidden = true
    list.hidden = false
    if (key && dialog.open) fields.get(key)!.focus()
  }
  function choose(index: number) {
    if (!editing || !buttonNames[index]) return
    const action = editing
    const swapped = assign(bindings, action, index)
    finish()
    save(
      swapped
        ? rows[action][0] + ' and ' + rows[swapped][0] + ' swapped.'
        : rows[action][0] + ' assigned to ' + buttonNames[index] + '.',
    )
  }
  function edit(key: Row) {
    if (key === 'move' || key === 'look') {
      bindings.swapSticks = !bindings.swapSticks
      save('Movement and camera sticks swapped.')
      return
    }
    editing = key
    list.hidden = true
    picker.hidden = false
    get('#prompt').textContent = 'Press or choose a button for ' + rows[key][0] + '.'
    const current = bindings[key]
    Array.from(choices.children).forEach((el, i) => el.setAttribute('aria-pressed', String(i === current)))
    ;(choices.children[current] as HTMLButtonElement).focus()
  }
  const table = dialog.querySelector('tbody')!
  for (const key of Object.keys(rows) as Row[]) {
    const tr = table.insertRow()
    for (const text of rows[key]) tr.insertCell().textContent = text
    const field = document.createElement('button')
    field.dataset.action = key
    field.onclick = () => edit(key)
    tr.insertCell().append(field)
    fields.set(key, field)
  }
  buttonNames.forEach((label, i) => {
    const option = document.createElement('button')
    option.textContent = label
    option.onclick = () => choose(i)
    choices.append(option)
  })
  get('#reset').onclick = () => {
    Object.assign(bindings, defaults)
    save('Default gamepad controls restored.')
  }
  get('#close').onclick = () => dialog.close()
  get('#cancel').onclick = finish
  dialog.oncancel = (event) => {
    if (editing) {
      event.preventDefault()
      finish()
    }
  }
  dialog.onclose = finish
  render()
  function open() {
    feedback.textContent = ''
    dialog.showModal()
    fields.get('move')!.focus()
  }

  // Editor navigation stays fixed even when the main menu buttons change.
  function navigate(button: number) {
    if (button < 0) return
    if (editing) return choose(button)
    if (button === 1) return dialog.close()
    const items = Array.from(list.querySelectorAll('button'))
    const index = items.findIndex((el) => el === document.activeElement)
    if (button === 0) items[index]?.click()
    if (button === 12 || button === 13) {
      const next = (index + (button === 12 ? -1 : 1) + items.length) % items.length
      items[next].focus()
    }
  }
  return { open, navigate }
}
