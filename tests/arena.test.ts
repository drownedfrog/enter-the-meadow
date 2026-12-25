import assert from 'node:assert/strict'
import test from 'node:test'
import { Match, idle } from '../src/match.ts'
import { decide, escapeGoal, leaveApron, temperaments, updateAlliances } from '../src/rivals.ts'
import {
  limit,
  region,
  obstacles,
  height,
  riverZ,
  streamZ,
  waterLevel,
  riverLevel,
  randomSequence,
  distance,
  cornucopia,
  starts,
  blocked,
  intersects,
} from '../src/world.ts'

test('the roster pairs fighters by district and varies all four temperaments', () => {
  const a = new Match(randomSequence(11)),
    b = new Match(randomSequence(12))
  for (let i = 1; i <= 12; i++) assert.equal(a.fighters.filter((f) => f.district === i).length, 2)
  const roles = (m: Match) => m.fighters.slice(1).map((f) => f.temperament)
  assert.deepEqual(new Set(roles(a)), new Set(temperaments))
  assert.notDeepEqual(roles(a), roles(b))
})

test('rivals take cover, hesitate, hunt or retaliate based on temperament', () => {
  const m = new Match(randomSequence(3))
  const f = m.fighters[1]
  for (const [temperament, intent] of [
    ['fearful', 'hide'],
    ['reluctant', 'hesitate'],
    ['aggressive', 'hunt'],
  ] as const) {
    Object.assign(f, { temperament, reconsider: 0 })
    decide(f, m.alive, 0, () => 0.5)
    assert.equal(f.intent, intent)
    if (intent === 'hide') assert.ok(f.cover)
  }
  f.temperament = 'reactive'
  m.hit(f, m.player, 10, 0)
  decide(f, m.alive, 0.1, () => 0.5)
  assert.equal(f.intent, 'retaliate')
  assert.equal(f.target, 0)
})

test('500 m square keeps all four environments and both waterways in bounds', () => {
  assert.equal(limit * 2, 500)
  assert.ok(obstacles.every((o) => Math.max(Math.abs(o.x), Math.abs(o.z)) < limit))
  assert.ok(starts.every((p) => region(p.x, p.z) === 'Open meadow'))
  const north = obstacles.filter((o) => o.z < -110)
  const west = obstacles.filter((o) => o.x < -115 && Math.abs(o.z) < 60)
  for (const kind of ['pine', 'oak']) assert.ok(north.filter((o) => o.kind === kind).length > 500)
  assert.equal(region(-180, 0), 'West rockfields')
  assert.ok(west.length > 60)
  assert.ok(west.filter((o) => o.kind === 'rock').length > west.length * 0.9)
  for (let x = -limit; x <= limit; x += 2) {
    assert.ok(Math.abs(streamZ(x)) + 7 < limit && Math.abs(riverZ(x)) + 10.5 < limit)
    assert.equal(region(x, streamZ(x)), 'North woods')
    assert.equal(region(x, riverZ(x)), 'South valleys')
    assert.ok(height(x, streamZ(x)) < waterLevel)
    assert.ok(height(x, riverZ(x)) < riverLevel)
  }
})

test('squirrels chatter once per approach and wildlife populates the intended regions', () => {
  const m = new Match(randomSequence(20))
  m.countdown = 0
  assert.ok(m.animals.every((a) => Math.max(Math.abs(a.x), Math.abs(a.z)) + 5 < limit))
  for (const kind of ['mockingjay', 'squirrel', 'rabbit', 'mouse', 'deer']) {
    const group = m.animals.filter((a) => a.kind === kind)
    assert.ok(group.length && group.every((a) => region(a.x, a.z) === 'North woods'))
  }
  assert.ok(m.animals.some((a) => a.kind === 'bird' && region(a.x, a.z) === 'South valleys'))
  assert.ok(m.animals.some((a) => a.kind === 'fish' && a.z === riverZ(a.x)))
  const s = m.squirrels[0]
  m.squirrels = [s]
  Object.assign(m.player, { x: s.x, z: s.z })
  for (let i = 0; i < 270; i++) m.tick(idle)
  assert.equal(m.chatter, 1)
  m.player.x += 18
  m.tick(idle)
  m.player.x -= 18
  m.tick(idle)
  assert.equal(m.chatter, 2)
})

test('rattlesnakes warn before the strike, allow escape, and cannot hit repeatedly during cooldown', () => {
  for (const escape of [true, false]) {
    const m = new Match(randomSequence(8))
    m.countdown = 0
    const snake = m.snakes[0]
    m.snakes = [snake]
    Object.assign(m.player, { x: snake.x, z: snake.z + 1 })
    m.tick(idle)
    m.tick(idle)
    assert.ok(m.warning)
    assert.equal(m.player.hp, 100)
    if (escape) m.player.z += 5
    for (let i = 0; i < 60; i++) m.tick(idle)
    assert.equal(m.player.hp, escape ? 100 : 85)
  }
})

test('random weapon layouts are reachable, separated and clear of the horn', () => {
  const positions = new Set<string>()
  for (let seed = 1; seed <= 32; seed++) {
    const { pickups } = new Match(randomSequence(seed))
    assert.equal(pickups.length, starts.length)
    positions.add(JSON.stringify(pickups.map(({ x, z }) => [x, z])))
    for (const [i, item] of pickups.entries()) {
      assert.ok(distance(item, cornucopia) < 15)
      assert.ok(!blocked(starts[i], item, 0.4))
      for (const other of pickups.slice(0, i)) assert.ok(distance(item, other) >= 2.2)
    }
  }
  assert.equal(positions.size, 32)
})

test('cornucopia cargo varies each round and leaves weapon approaches and the center aisle clear', () => {
  const layouts = new Set<string>()
  for (let seed = 1; seed <= 50; seed++) {
    const { cargo, pickups } = new Match(randomSequence(seed))
    layouts.add(JSON.stringify(cargo))
    assert.ok(cargo.some((o) => o.kind === 'case'))
    assert.ok(cargo.some((o) => o.kind !== 'case'))
    for (const [i, box] of cargo.entries()) {
      assert.ok(Math.abs(box.x - cornucopia.x) - box.r >= 1.5)
      assert.ok(box.z < cornucopia.z && box.z > cornucopia.z - 7)
      assert.ok(!blocked(box, box, box.r))
      for (const other of cargo.slice(0, i)) assert.ok(distance(other, box) >= other.r + box.r)
      for (const [j, p] of pickups.entries()) {
        assert.ok(distance(p, box) >= box.r + 1.2)
        assert.ok(!intersects(box, starts[j], p, 0.55))
      }
    }
  }
  assert.equal(layouts.size, 50)
})

test('every pair of rattlesnakes stays at least 200 metres apart', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { snakes } = new Match(randomSequence(seed))
    assert.ok(snakes.length >= 2)
    for (const [i, snake] of snakes.entries()) {
      for (const other of snakes.slice(0, i)) assert.ok(distance(snake, other) >= 200)
    }
  }
})

test('most rivals arm themselves and scatter when no alliance forms', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const m = new Match(randomSequence(seed))
    m.countdown = 0
    for (const f of m.fighters) f.nextAlliance = Infinity
    const runners = m.fighters.slice(1).filter((f) => !f.retreat)
    assert.ok(runners.length >= 19 && runners.length <= 21)
    for (let i = 0; i < 600; i++) m.tick(idle)
    const armed = runners.filter((f) => f.weapon !== 'fists')
    assert.ok(armed.length >= 14)
    for (const f of armed.filter((f) => f.intent === 'escape')) {
      assert.ok(f.cover && Math.max(Math.abs(f.cover.x), Math.abs(f.cover.z)) < limit)
    }
    for (let i = 0; i < 480; i++) m.tick(idle)
    const escaped = armed.filter((f) => f.hp && distance(f, cornucopia) > 35)
    assert.ok(escaped.length >= 12)
    assert.ok(escaped.some((f) => f.x > 25) && escaped.some((f) => f.x < -25))
  }
})

test('survival affects escape distance, reactions to pursuit, and the risk of fighting injured', () => {
  const m = new Match(randomSequence(6))
  const f = m.fighters[1]
  Object.assign(f, cornucopia, { weapon: 'sword', survival: 0.2, temperament: 'aggressive', nerve: 0.5 })
  leaveApron(f, 8)
  assert.equal(f.intent, 'seek')
  f.survival = 0.6
  leaveApron(f, 8)
  const near = escapeGoal(f, 9, 20)!
  assert.ok(near)
  f.survival = 0.95
  leaveApron(f, 8)
  const far = escapeGoal(f, 9, 20)!
  assert.ok(distance(far, cornucopia) > distance(near, cornucopia))
  Object.assign(f, { x: 120, hp: 80, provokedUntil: 35 })
  assert.equal(escapeGoal(f, 30, 20), far)
  assert.equal(escapeGoal(f, 30, 2), undefined)
  assert.equal(escapeGoal(f, f.reconsider, 20), undefined)
  f.survival = 0.6
  assert.equal(escapeGoal(f, 30, 20), undefined)
  for (const [survival, intent] of [
    [0.2, 'hunt'],
    [0.95, 'hide'],
  ] as const) {
    Object.assign(f, { hp: 20, survival, reconsider: 0 })
    decide(f, m.alive, 40, () => 0.3)
    assert.equal(f.intent, intent)
  }
})

test('District 2 varies survival decisions but surviving hunters eventually target the player', () => {
  const scores = new Set<number>()
  let delayed = 0,
    immediate = 0,
    hunted = 0,
    defeated = 0
  for (let seed = 1; seed <= 10; seed++) {
    const m = new Match(randomSequence(seed))
    const pair = m.alive.filter((f) => f.district === 2)
    assert.equal(pair.length, 2)
    m.countdown = 0
    // Record the first decision before an alliance can interrupt an early pursuit.
    const first = new Set<number>()
    for (let i = 0; i < 540; i++) {
      m.tick(idle)
      for (const f of pair) {
        if (f.target < 0 || first.has(f.id)) continue
        first.add(f.id)
        if (f.intent === 'hunt' && f.target === 0) immediate++
        else delayed++
      }
    }
    assert.equal(first.size, 2)
    for (const f of pair) {
      assert.equal(f.temperament, 'aggressive')
      assert.equal(f.retreat, null)
      assert.notEqual(f.intent, 'escape')
      assert.notEqual(f.weapon, 'fists')
      scores.add(f.survival)
    }
    for (let i = 0; i < 60 * 19 && !m.result; i++) m.tick(idle)
    for (const f of pair) {
      if (!f.hp) {
        defeated++
        continue
      }
      assert.equal(f.intent, 'hunt')
      assert.equal(f.target, m.player.id)
      assert.ok(f.think <= 0.2)
      hunted++
    }
  }
  assert.equal(scores.size, 20)
  assert.ok(delayed && immediate && defeated && hunted)
})

test('a temporary cross-district alliance can force a retreat but cannot indefinitely delay the hunt', () => {
  const m = new Match(randomSequence(1))
  const hunter = m.fighters[2]
  Object.assign(hunter, { ...cornucopia, weapon: 'sword', survival: 0.95, nextAlliance: 7 })
  leaveApron(hunter, 7)
  const members = [m.fighters[4], m.fighters[6]]
  for (const [i, f] of members.entries()) {
    Object.assign(f, { x: i * 4 - 2, z: cornucopia.z + 5, weapon: 'bow', nerve: 1 })
  }
  updateAlliances(m.alive, 8, () => 0)
  assert.ok(members[0].alliance)
  assert.equal(members[0].alliance, members[1].alliance)
  assert.notEqual(members[0].district, members[1].district)
  assert.equal(m.player.alliance, null)
  for (const f of members) {
    decide(f, m.alive, 8, () => 0)
    assert.equal(f.target, hunter.id)
  }
  hunter.hp = 40
  decide(hunter, m.alive, 8, () => 0)
  assert.equal(hunter.intent, 'hide')
  hunter.survival = 0.1
  decide(hunter, m.alive, 8.5, () => 0)
  assert.equal(hunter.intent, 'retaliate')
  assert.ok(members.some((p) => p.id === hunter.target))
  updateAlliances(m.alive, 19, () => 0)
  assert.ok(members.every((p) => !p.alliance))
  m.time = hunter.huntDeadline - 0.1
  m.hit(hunter, members[0], 1, members[0].id)
  decide(hunter, m.alive, hunter.huntDeadline, () => 0)
  assert.equal(hunter.target, m.player.id)
  assert.equal(hunter.intent, 'hunt')
})

test('District 2 varies flanks, stalking pace and attack tempo across matches', () => {
  const sides = new Set<number>(),
    pauses = new Set<number>(),
    cooldowns = new Set<number>()
  for (let seed = 1; seed <= 12; seed++) {
    const m = new Match(randomSequence(seed))
    const [hunter, partner] = m.fighters.filter((f) => f.district === 2)
    assert.equal(hunter.flank, -partner.flank)
    sides.add(hunter.flank)
    Object.assign(hunter, { x: 0, z: -5, weapon: 'sword' })
    decide(hunter, m.alive, 10, () => 0.5)
    if (hunter.stalk) {
      const route = hunter.stalk
      pauses.add(route.pause)
      Object.assign(hunter, route.spot)
      decide(hunter, m.alive, 11, () => 0.5)
      assert.ok(route.watching)
      m.player.x += 10
      decide(hunter, m.alive, 11.01, () => 0.5)
      assert.equal(hunter.stalk, null)
      assert.equal(hunter.target, m.player.id)
    }
    Object.assign(m.player, { x: 0, z: 28 })
    Object.assign(hunter, { x: 0, z: 26, think: 0 })
    m.countdown = 0
    m.tick(idle)
    assert.ok(hunter.cooldown > 0 && hunter.cooldown < 1.55)
    cooldowns.add(hunter.cooldown)
  }
  assert.equal(sides.size, 2)
  assert.ok(pauses.size > 3)
  assert.equal(cooldowns.size, 12)
})

test('the hunters clear the horn and pursue a moving player into the forest', () => {
  const m = new Match(randomSequence(3))
  const pair = m.fighters.filter((f) => f.district === 2)
  for (const f of pair) Object.assign(f, { nextAlliance: Infinity, survival: 0.2 })
  Object.assign(m.player, { x: -100, z: -130 })
  m.countdown = 0
  // Allow for an opening skirmish before the pursuit.
  for (let i = 0; i < 60 * 55; i++) m.tick({ ...idle, x: i < 240 ? -1 : 0 })
  for (const hunter of pair) {
    assert.equal(hunter.target, m.player.id)
    assert.ok(distance(hunter, m.player) < 45)
  }
})

test('District 2 guards an incoming swing then counters quickly with ordinary sword damage', () => {
  const m = new Match(randomSequence(1))
  m.countdown = 0
  const guard = m.fighters[2]
  Object.assign(guard, { x: 0, z: 26, yaw: Math.PI, weapon: 'sword' })
  m.player.weapon = 'sword'
  m.tick({ ...idle, attack: true })
  assert.ok(guard.block)
  for (let i = 0; i < 8; i++) m.tick(idle)
  assert.equal(guard.hp, 96)
  assert.ok(guard.windup > 0 && guard.windup < 0.25)
  for (let i = 0; i < 14; i++) m.tick(idle)
  assert.equal(m.player.hp, 88)
})

test('District 2 leads a moving target with a bow', () => {
  const m = new Match(randomSequence(15))
  m.countdown = 0
  const archer = m.fighters[3]
  Object.assign(archer, { x: 0, z: 15, weapon: 'bow', target: 0, think: 1, intent: 'hunt' })
  for (let i = 0; i < 21; i++) m.tick({ ...idle, x: 1 })
  const arrow = m.shots.find((s) => s.owner === archer.id)
  assert.ok(arrow?.arrow)
  const arrival = (m.player.z - arrow.z) / arrow.vz
  assert.ok(arrow.x + arrow.vx * arrival > m.player.x + 1)
})
