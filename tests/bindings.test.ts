import test from 'node:test'
import assert from 'node:assert/strict'
import { assign, defaults } from '../src/bindings.ts'
import { Controls } from '../src/controls.ts'
import { step } from '../src/match.ts'

function pad(buttons: number[] = [], axes = [0, 0, 0, 0]) {
  return {
    axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: buttons.includes(i) })),
  } as unknown as Gamepad
}

test('binding conflicts swap within the same context only', () => {
  const b = { ...defaults }
  assert.equal(assign(b, 'attack', 6), 'block')
  assert.equal(b.block, 1)
  assign(b, 'start', 6)
  assert.equal(b.attack, 6)
  assert.equal(assign(b, 'help', 6), 'start')
  assert.equal(b.start, 3)
  assign(b, 'help', 99)
  assert.equal(b.help, 6)
  assert.equal(defaults.attack, 1)
})

test('remapped buttons support taps, holds, releases and menu actions', () => {
  const c = new Controls()
  assign(c.bindings, 'attack', 7)
  assign(c.bindings, 'block', 1)
  assign(c.bindings, 'sprint', 4)
  assign(c.bindings, 'center', 5)
  assign(c.bindings, 'pause', 8)
  assign(c.bindings, 'start', 2)
  assign(c.bindings, 'help', 15)
  assert.ok(c.poll(pad([2])).start)
  assert.ok(c.poll(pad([15])).help)
  assert.ok(c.poll(pad([8])).pause)
  assert.ok(!c.poll(pad([9])).pause)
  c.poll(pad([7]))
  c.poll(pad())
  assert.ok(c.sample(step, 0).attack)
  assert.ok(!c.sample(step, 0).attack)
  c.poll(pad([7, 4, 5], [0, -1, 0, 0]))
  assert.ok(c.sample(step, 1).sprint)
  assert.equal(c.yaw, 1)
  assert.ok(c.sample(step, 1).attack)
  c.poll(pad([1]))
  const input = c.sample(step, 1)
  assert.ok(input.block && !input.attack)
})

test('menu buttons must be released before they activate a shared gameplay action', () => {
  const c = new Controls()
  assign(c.bindings, 'attack', 0)
  assert.ok(c.poll(pad([0])).start)
  c.clear()
  c.poll(pad([0]))
  assert.ok(!c.sample(step, 0).attack)
  c.poll(pad())
  c.poll(pad([0]))
  assert.ok(c.sample(step, 0).attack)
})

test('Restart is a remappable menu action', () => {
  const c = new Controls()
  assert.ok(c.poll(pad([2])).restart)
  c.poll(pad())
  assign(c.bindings, 'restart', 5)
  assert.ok(!c.poll(pad([2])).restart)
  assert.ok(!('pickup' in c.sample(step, 0)))
  assert.ok(c.poll(pad([5])).restart)
})

test('swapping analog sticks exchanges movement and camera axes', () => {
  const c = new Controls()
  c.bindings.swapSticks = true
  c.poll(pad([], [0, 0, 0, -1]))
  assert.equal(c.sample(step, 0).z, -1)
  c.poll(pad([], [1, 0, 0, 0]))
  assert.equal(c.sample(step, 0).x, 0)
  assert.ok(c.yaw > 0)
})
