import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, idle, step, countdownTicks, weapons } from '../src/match.ts'
import { Controls, stick } from '../src/controls.ts'
import { openingMove } from '../src/rivals.ts'
import {
  footing,
  distance,
  limit,
  obstacles,
  starts,
  cornucopia,
  randomSequence,
  stations,
  blocked,
} from '../src/world.ts'

function active() {
  const m = new Match(randomSequence(2))
  m.countdown = 0
  return m
}

test('24 unarmed fighters remain on their 10 m spaced starting platforms until go', () => {
  const m = new Match(randomSequence(2))
  assert.equal(m.alive.length, 24)
  const ordered = [...starts].sort(
    (a, b) => Math.atan2(a.x, a.z - cornucopia.z) - Math.atan2(b.x, b.z - cornucopia.z),
  )
  for (let i = 0; i < ordered.length; i++) {
    if (i) assert.ok(Math.abs(distance(ordered[i - 1], ordered[i]) - 10) < 1e-8)
    assert.ok(Math.abs(distance(ordered[i], cornucopia) - 50) < 1e-8)
    assert.ok(!blocked(starts[i], stations[i], 0.4))
  }
  for (let i = 0; i < countdownTicks; i++) m.tick({ ...idle, attack: true, z: -1 })
  m.fighters.forEach((f, i) => {
    assert.equal(distance(f, starts[i]), 0)
    assert.equal(f.weapon, 'fists')
    assert.equal(f.cooldown, 0)
  })
  m.tick({ ...idle, z: -1 })
  assert.ok(m.player.z < starts[0].z)
})

test('each weapon roll supplies all weapon types and rivals can split up or change their minds', () => {
  const m = active()
  assert.deepEqual(new Set(m.pickups.map((p) => p.weapon)), new Set(weapons))
  assert.notDeepEqual(m.pickups, new Match(randomSequence(72)).pickups)
  const hiders = m.fighters.slice(1).filter((f) => f.retreat)
  const runners = m.fighters.slice(1).filter((f) => !f.retreat)
  for (let i = 0; i < 60; i++) m.tick(idle)
  assert.ok(hiders.some((f) => distance(f, cornucopia) > 52))
  assert.ok(runners.some((f) => distance(f, cornucopia) < 45))
  // Trigger a change of mind independently of how many wildlife spawns were rolled.
  const hesitant = runners.find((f) => f.district !== 2)!
  hesitant.openingCheck = 0
  openingMove(hesitant, m.fighters, m.time, () => 0)
  for (let i = 0; i < 300; i++) m.tick(idle)
  assert.ok(hiders.some((f) => f.speed === 0 && blocked(f, cornucopia) && f.weapon === 'fists'))
  assert.ok(runners.some((f) => f.intent === 'hide' && f.retreat))
  assert.ok(runners.some((f) => f.weapon !== 'fists'))
  assert.ok(m.pickups.some((p) => !p.taken))
  for (let i = 0; i < 60 * 35; i++) m.tick(idle)
  assert.ok(hiders.some((f) => f.weapon !== 'fists'))
})

test('punches have shorter reach and deal damage without a weapon', () => {
  const m = active()
  Object.assign(m.fighters[1], { x: 0, z: 27, weapon: 'sword', windup: 1 })
  Object.assign(m.fighters[2], { x: 0, z: 25.9 })
  for (let i = 0; i < 7; i++) m.tick({ ...idle, attack: true })
  assert.equal(m.fighters[1].hp, 91)
  assert.equal(m.fighters[2].hp, 100)
})

test('a pickup replaces the equipped weapon and leaves the previous one on the ground', () => {
  const m = active()
  m.tick(idle)
  assert.equal(m.player.weapon, 'fists')
  for (const [i, kind] of weapons.entries()) {
    const item = m.pickups.find((p) => p.weapon === kind && !p.taken)!
    Object.assign(m.player, { x: item.x, z: item.z })
    m.tick(idle)
    assert.equal(m.player.weapon, kind)
    for (let tick = 0; tick < 10; tick++) m.tick(idle)
    assert.equal(m.player.weapon, kind)
    if (i === 0) assert.ok(item.taken)
    else assert.equal(item.weapon, weapons[i - 1])
  }
  assert.equal(m.pickups.filter((p) => p.taken).length, 1)
})

test('an armed rival drops exactly one weapon at elimination and the player can collect it', () => {
  for (const weapon of weapons) {
    const m = active()
    const rival = m.fighters[1]
    const original = m.pickups.find((p) => p.weapon === weapon)!
    Object.assign(rival, { x: original.x, z: original.z })
    m.tick(idle)
    assert.equal(rival.weapon, weapon)
    Object.assign(rival, { x: 0, z: 24 })
    m.hit(rival, m.player, 99)
    assert.equal(m.pickups.length, starts.length)
    m.hit(rival, m.player, 1)
    m.hit(rival, m.player, 1)
    assert.equal(rival.weapon, 'fists')
    const drops = m.pickups.filter((p) => !p.taken && distance(p, rival) < 0.01)
    assert.equal(drops.length, 1)
    assert.equal(drops[0].weapon, weapon)
    assert.equal(m.pickups.filter((p) => !p.taken).length, starts.length)
    for (let i = 0; i < 40; i++) m.tick({ ...idle, z: -1 })
    assert.equal(m.player.weapon, weapon)
    assert.ok(drops[0].taken)
  }
})

test('a rival seeks a drop and the player can swap for it after the rival falls', () => {
  const m = active()
  const rival = m.fighters[2]
  const victim = m.fighters[1]
  Object.assign(victim, { x: rival.x + 2, z: rival.z, weapon: 'bow' })
  m.hit(victim, rival, 100)
  for (let i = 0; i < 15; i++) m.tick(idle)
  assert.equal(rival.weapon, 'bow')
  Object.assign(rival, { x: 0, z: 24 })
  Object.assign(m.player, { x: 0, z: 24, weapon: 'sword' })
  m.hit(rival, m.player, 100)
  m.tick(idle)
  assert.equal(m.player.weapon, 'bow')
  assert.equal(m.pickups.at(-1)?.weapon, 'sword')
  assert.equal(m.pickups.at(-1)?.taken, false)
  m.hit(m.player, rival, 100)
  assert.equal(m.player.weapon, 'fists')
  assert.deepEqual(m.pickups.at(-1), { x: 0, z: 24, weapon: 'bow', taken: false })
})

test('unarmed eliminations leave no pickup', () => {
  const m = active()
  m.hit(m.fighters[1], m.player, 100)
  assert.equal(m.pickups.length, starts.length)
})

for (const kind of ['bow', 'slingshot'] as const)
  test('player fires a ' + kind + ' at a visible target', () => {
    const m = active()
    m.player.weapon = kind
    Object.assign(m.fighters[1], { x: 0, z: 21, weapon: 'sword', think: 4, target: 0, intent: 'hesitate' })
    for (let i = 0; i < 32; i++) m.tick({ ...idle, attack: true })
    assert.ok(m.shots.some((s) => s.owner === 0 && s.arrow === (kind === 'bow')))
    for (let i = 0; i < 24; i++) m.tick(idle)
    assert.ok(m.fighters[1].hp < 100)
  })

test('sword hits only inside the forward arc, with a cooldown', () => {
  const m = active()
  m.player.weapon = 'sword'
  Object.assign(m.fighters[1], { x: 0, z: 26, weapon: 'sword', windup: 1 })
  Object.assign(m.fighters[2], { x: 0, z: 30 })
  Object.assign(m.fighters[3], { x: 0, z: 25 })
  for (let i = 0; i < 25; i++) m.tick({ ...idle, attack: true })
  assert.deepEqual(
    m.fighters.map((f) => f.hp),
    [100, 75, ...Array(22).fill(100)],
  )
})

test('blocking is directional and costs stamina on a frontal hit', () => {
  const m = active()
  const f = m.player
  m.tick({ ...idle, block: true })
  m.hit(f, { x: 0, z: 26 }, 20)
  assert.equal(f.hp, 97)
  m.hit(f, { x: 0, z: 30 }, 20)
  assert.equal(f.hp, 77)
  assert.equal(f.stamina, 84)
})

for (const arrow of [true, false])
  test((arrow ? 'arrow' : 'stone') + ' travels, hits once and despawns', () => {
    const m = active()
    m.shots.push({
      owner: arrow ? 2 : 3,
      arrow,
      x: 0,
      z: 25,
      y: footing(0, 28) + 1,
      vx: 0,
      vy: 0,
      vz: 18,
      life: 2,
    })
    m.tick(idle)
    assert.equal(m.player.hp, 100)
    for (let i = 0; i < 20; i++) m.tick(idle)
    assert.equal(m.player.hp, arrow ? 89 : 92)
    assert.equal(m.shots.length, 0)
  })

test('arena edge and obstacles stop movement', () => {
  const m = active()
  for (const axis of ['x', 'z'] as const) {
    for (const sign of [-1, 1]) {
      Object.assign(m.player, { x: 0, z: 0, [axis]: sign * limit })
      m.tick({ ...idle, [axis]: sign })
      assert.equal(m.player[axis], sign * limit)
    }
  }
  const rock = obstacles.find((o) => o.kind === 'rock')!
  Object.assign(m.player, { x: rock.x, z: rock.z + rock.r + 0.4 })
  for (let i = 0; i < 10; i++) m.tick({ ...idle, z: -1 })
  assert.ok(distance(rock, m.player) >= rock.r + 0.389)
})

test('cargo stops movement and blocks shots only up to its height', () => {
  const m = active()
  const box = m.cargo.reduce((front, o) => (o.z > front.z ? o : front))
  Object.assign(m.player, { x: box.x, z: box.z + box.r + 0.4 })
  const shot = { owner: 0, arrow: true, x: box.x, z: box.z + box.r + 0.1, vx: 0, vy: 0, vz: -24, life: 2 }
  const high = { ...shot, y: box.h + 0.5 }
  m.shots.push({ ...shot, y: box.h / 2 }, high)
  m.tick({ ...idle, z: -1 })
  assert.ok(distance(m.player, box) >= box.r + 0.389)
  assert.deepEqual(m.shots, [high])
})

test('ordinary rivals can fight and eliminate each other while District 2 hunts the player', () => {
  const m = active()
  const attacker = m.fighters[1],
    victim = m.fighters[4]
  Object.assign(attacker, { x: 0, z: 12, weapon: 'sword', temperament: 'aggressive' })
  Object.assign(victim, { x: 0, z: 10.5, weapon: 'sword', hp: 10, windup: 2 })
  for (let i = 0; i < 30; i++) m.tick(idle)
  assert.equal(victim.hp, 0)
  assert.equal(victim.attacker, attacker.id)
})

test('rivals can defeat an idle player and the match stops on defeat', () => {
  const m = active()
  const seen = new Set<boolean>()
  for (let i = 0; i < 15000 && !m.result; i++) {
    m.tick(idle)
    for (const shot of m.shots) seen.add(shot.arrow)
  }
  assert.equal(seen.size, 2)
  assert.equal(m.result, 'defeat')
  const end = m.time
  m.tick(idle)
  assert.equal(m.time, end)
})

test('one boom event per elimination, victory and a clean restart', () => {
  const m = active()
  for (const f of m.fighters.slice(1)) {
    m.hit(f, m.player, 100)
    m.hit(f, m.player, 100)
  }
  m.tick(idle)
  assert.equal(m.result, 'victory')
  assert.equal(m.eliminations, 23)
  const fresh = new Match()
  assert.equal(fresh.alive.length, 24)
  assert.equal(fresh.eliminations, 0)
  assert.ok(fresh.countdown > 0)
})

test('sticks ignore drift, allow walking, and clamp diagonal speed', () => {
  assert.equal(Math.hypot(...stick(0.1, 0.04)), 0)
  assert.ok(Math.abs(stick(0.58, 0)[0] - 0.5) < 0.001)
  assert.ok(Math.abs(Math.hypot(...stick(1, 1)) - 1) < 0.001)
})

test('controller maps both sticks, triggers, sprint and button edges', () => {
  const c = new Controls()
  const held = new Set([0, 1, 10])
  const pad = () =>
    ({
      axes: [0, -1, 1, 0.9],
      buttons: Array.from({ length: 12 }, (_, i) => ({ pressed: held.has(i) })),
    }) as unknown as Gamepad
  assert.ok(c.poll(pad()).start)
  const first = c.sample(step, 0)
  assert.ok(first.attack && first.sprint && first.z < -0.9)
  assert.ok(c.yaw > 0 && c.pitch > 0.34)
  assert.ok(!c.poll(pad()).start)
  assert.ok(c.sample(step, 0).attack, 'holding B repeats the attack')
  held.clear()
  held.add(7)
  c.poll(pad())
  assert.ok(!c.sample(step, 0).attack, 'RT is unbound')
  held.clear()
  held.add(6)
  held.add(11)
  c.poll(pad())
  assert.ok(c.sample(step, 1).block)
  assert.equal(c.yaw, 1)
  c.poll(null)
  c.clear()
  assert.ok(!c.sample(step, 0).attack)
})
