export const buttonNames = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'LS click',
  'RS click',
  'D-pad ↑',
  'D-pad ↓',
  'D-pad ←',
  'D-pad →',
]

export const defaults = {
  sprint: 10,
  attack: 1,
  block: 6,
  center: 11,
  pause: 9,
  start: 0,
  restart: 2,
  help: 3,
  swapSticks: false,
}
export type Bindings = typeof defaults
export type Action = Exclude<keyof Bindings, 'swapSticks'>
// The same physical button can have different jobs in the arena and the main menu.
const groups: Action[][] = [
  ['sprint', 'attack', 'block', 'center', 'pause'],
  ['start', 'help', 'restart'],
]
const validButton = (n: number) => Number.isInteger(n) && n >= 0 && n < buttonNames.length

export function assign(bindings: Bindings, action: Action, button: number) {
  if (!validButton(button)) return
  const group = groups.find((actions) => actions.includes(action))!
  const other = group.find((key) => key !== action && bindings[key] === button)
  if (other) bindings[other] = bindings[action]
  bindings[action] = button
  return other
}

const key = 'meadow.gamepad.v1'
export function loadBindings(): Bindings {
  const result = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!saved) return result
    for (const group of groups) {
      if (group.includes('restart') && saved.restart === undefined)
        saved.restart = [2, 4, 5].find((i) => !group.some((a) => saved[a] === i))
      const values = group.map((action) => saved[action])
      if (values.every(validButton) && new Set(values).size === values.length) {
        for (const action of group) result[action] = saved[action]
      }
    }
    result.swapSticks = saved.swapSticks === true
  } catch {
    // Private browsing and invalid data should never prevent starting a match.
  }
  return result
}
export function saveBindings(bindings: Bindings) {
  try {
    localStorage.setItem(key, JSON.stringify(bindings))
    return true
  } catch {
    return false
  }
}
