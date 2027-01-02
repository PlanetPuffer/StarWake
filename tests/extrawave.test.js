// A capital far behind in a fleet battle calls in an extra wave, once (src/sim/extrawave.js; the fleet war design, "Built:
// the extra wave").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_FROM } from '../src/sim/battleroute.js';
import { CALL_AFTER, CALL_BEHIND, CALL_LEAST, PIERCE, WAVE_HULL, calls, pierce, waveFor } from '../src/sim/extrawave.js';
import { open } from '../src/sim/capitalraid.js';
import { HEAVY, rejoin } from '../src/sim/fleetjobs.js';
import { LINE_MAX } from '../src/sim/radio.js';
import { messageFor } from '../src/ui/messages.js';
import { battleSector, capitalsOf, fleetOf, fly, launched } from './battlekit.js';
import { matesAt } from './handskit.js';
import { DT, controls } from './simkit.js';

const bar = (share) => ({ hp: 7000 * share, max: 7000 });
/** A battle past the first minute, its named squadrons left out, whoever is behind being the test's to say. */
function late(options) {
  const sim = launched(battleSector(options));
  sim.invincible = true;
  fly(sim, CALL_AFTER - sim.time + 1);
  sim.drainEvents();
  return { sim, ...capitalsOf(sim) };
}
/** `seconds` on with the bars held where they are, and every event. */
function on(sim, seconds) {
  const events = [], hp = sim.capitals.map((c) => c.hullBar.hp);
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, controls(sim));
    sim.capitals.forEach((c, k) => { c.hullBar.hp = hp[k]; });
    events.push(...sim.drainEvents());
  }
  return events;
}
const called = (events) => events.filter((e) => e.type === 'extraWave');
const waveOf = (sim, cap) => fleetOf(sim, cap).filter((e) => e.extra);
/** A bolt of `damage` by `ship` on a part of `cap` that is open to fire: what the `part` lost and what its hull `bar` did. */
function struck(sim, cap, damage, owner, ship) {
  const part = cap.parts.find((p) => p.alive && !p.hidden && open(p) && p.dmg.hull > 2 * damage);
  const from = part.flight.position.clone().add(part.flight.position.clone().sub(cap.flight.position).setLength(12)), was = [part.dmg.hull, cap.hullBar.hp];
  sim.projectiles.forEachActive((p) => sim.projectiles.kill(p)); // nobody else's lands with it
  sim.projectiles.spawn({ pos: from, vel: part.flight.position.clone().sub(from).setLength(600), damage, owner, life: 0.1, radius: 0.6, source: ship.id, side: ship.side });
  sim.step(DT, controls(sim));
  sim.step(DT, controls(sim));
  return { part: was[0] - part.dmg.hull, bar: was[1] - cap.hullBar.hp };
}
const behind = (cap, foe) => {
  cap.hullBar.hp = 0.5 * cap.hullBar.max;
  foe.hullBar.hp = (0.5 + CALL_BEHIND + 0.01) * foe.hullBar.max;
};

test('a capital calls once it is far enough behind, not in the first minute nor nearly down', () => {
  assert.equal(calls(bar(0.5), bar(0.5 + CALL_BEHIND), CALL_AFTER), true);
  assert.equal(calls(bar(0.5), bar(0.49 + CALL_BEHIND), CALL_AFTER), false, 'not far enough');
  assert.equal(calls(bar(0.5 + CALL_BEHIND), bar(0.5), CALL_AFTER), false, 'ahead');
  assert.equal(calls(bar(0.5), bar(1), CALL_AFTER - 1), false, 'too soon');
  assert.equal(calls(bar(CALL_LEAST), bar(1), CALL_AFTER), false, 'too late');
});

test('the wave is mostly heavy ships, more of them in later sectors', () => {
  const first = waveFor(BATTLE_FROM), last = waveFor(99);
  assert.equal(first.length, 8);
  assert.equal(last.length, 10);
  for (const wave of [first, last]) {
    assert.ok(wave.filter((s) => HEAVY.has(s.kind)).length > wave.length / 2);
    assert.ok(wave.some((s) => s.kind === 'avenge'));
  }
  for (let k = BATTLE_FROM; k < 30; k++) assert.ok(waveFor(k + 1).length >= waveFor(k).length);
});

for (const side of ['compact', 'hegemony']) for (const who of ['ours', 'theirs']) {
  test(`${who}, flying for the ${side}: it jumps in from its own side, once a battle, and is said`, () => {
    const { sim, ...caps } = late({ side, rival: side === 'compact' ? 'hegemony' : 'compact' });
    const cap = caps[who], foe = caps[who === 'ours' ? 'theirs' : 'ours'];
    assert.deepEqual(called(on(sim, 1)), [], 'level, nobody calls');
    behind(cap, foe);
    const events = on(sim, 2 * DT), wave = waveOf(sim, cap);
    assert.deepEqual(called(events).map((e) => [e.capital, e.count]), [[cap.id, 8]]);
    assert.equal(wave.length, 8);
    for (const e of wave) {
      assert.equal(e.side, cap.side);
      assert.ok(e.arrival > 0, 'it warps in');
      assert.ok(e.flight.position.distanceTo(foe.flight.position) > cap.flight.position.distanceTo(foe.flight.position), 'beyond its capital');
    }
    const said = events.filter((e) => e.type === 'callout' && /called for help/.test(e.text));
    assert.equal(said.length, 1);
    assert.match(said[0].text, who === 'ours' ? /^Our capital/ : /^Their capital/);
    assert.ok(said[0].text.length <= LINE_MAX, said[0].text);
    assert.ok(messageFor(said[0], sim).voice, 'on the radio');
    assert.equal(messageFor(called(events)[0], sim)?.turn, undefined, 'nothing in the middle of the screen');
    assert.deepEqual(called(on(sim, 5)), [], 'once');
  });
}

test('it waits for room for all of them', () => {
  const { sim, theirs, ours } = late();
  behind(theirs, ours);
  const spot = theirs.flight.position.clone();
  spot.y += 3000;
  const more = [];
  for (let e; (e = sim.spawnEnemy('dart', spot, theirs.flight.quaternion, 1, { side: theirs.side }));) more.push(e);
  assert.ok(more.length > 0);
  assert.deepEqual(called(on(sim, DT)), [], 'a full field');
  for (const e of more) e.alive = false;
  assert.equal(called(on(sim, 3 * DT)).length, 1);
});

test('while it waits neither side\'s bays fill the field again: deep in a battle it still comes', () => {
  const sim = launched(battleSector({ seed: 1 }));
  sim.invincible = true;
  fly(sim, 240 - sim.time);
  const { ours, theirs } = capitalsOf(sim);
  ours.hullBar.hp = 0.5 * ours.hullBar.max;
  theirs.hullBar.hp = theirs.hullBar.max;
  sim.drainEvents();
  const events = on(sim, 45);
  assert.equal(called(events).length, 1);
  assert.ok(events.some((e) => e.type === 'groupAway'), 'and the bays send again after it');
});

test("the wave's heavy ships' hits go through to the hull bar, never its last point; a fleet ship's do not", () => {
  const b = bar(0.5);
  pierce(b, 10);
  assert.equal(b.hp, 3500 - 10 * PIERCE);
  pierce(b, 1e6);
  assert.equal(b.hp, 1);
  pierce(b, 10);
  assert.equal(b.hp, 1);

  const { sim, ours, theirs } = late();
  /** What your bar loses in `seconds` that no broadside took. */
  const lost = (seconds) => {
    let all = 0;
    for (let i = 0; i < seconds / DT; i++) {
      const was = ours.hullBar.hp;
      sim.step(DT, controls(sim));
      all += was - ours.hullBar.hp - sim.drainEvents().reduce((n, e) => n + (e.type === 'broadsideHit' && e.id === ours.id ? e.damage : 0), 0);
    }
    return all;
  };
  behind(theirs, ours);
  assert.ok(lost(60) > 100, 'left alone, the wave does it harm');

  behind(theirs, ours);
  const wave = waveOf(sim, theirs).find((e) => e.bomber), plain = fleetOf(sim, theirs).find((e) => e.bomber && !e.extra);
  for (const [who, through] of [[plain, 0], [wave, 20 * PIERCE]]) {
    const { part, bar: took } = struck(sim, ours, 20, 'enemy', who);
    assert.ok(part > 0, 'the part is hit');
    assert.ok(Math.abs(took - through) < 1e-6, `${took} off the bar`);
  }
});

test('its fighters go for whoever lately did their capital the most harm, a squadmate too, and one mended is an interceptor', () => {
  for (const worst of ['mate', 'you']) {
    const { sim, ours, theirs } = late({ squadron: matesAt('compact', 'regular', 2, 3) });
    behind(theirs, ours);
    on(sim, 2 * DT);
    const wave = waveOf(sim, theirs).filter((e) => e.task.kind === 'avenge'), mate = sim.wing.find((w) => w.mate && w.alive);
    assert.equal(wave.length, 3);
    theirs.harm.clear(); // what the fight did before
    assert.ok(struck(sim, theirs, worst === 'you' ? 40 : 5, 'player', sim.player).part > 0);
    assert.ok(struck(sim, theirs, worst === 'you' ? 5 : 40, 'wing', mate).part > 0);
    for (const e of wave) e.arrival = 0;
    on(sim, 2 * DT);
    for (const e of wave) assert.equal(e.ai.quarry, worst === 'you' ? sim.player : mate, worst);
    if (worst === 'you') continue;
    const groups = [];
    rejoin(groups, { ...wave[0].berth });
    assert.equal(groups[0].ships[0].kind, 'hunt');
  }
});

test('its ships cross the battle: they are tougher than the fleet\'s', () => {
  const { sim, ours, theirs } = late();
  behind(theirs, ours);
  on(sim, 2 * DT);
  const mine = waveOf(sim, theirs).find((e) => e.role === 'gunboat'), other = sim.spawnEnemy('gunboat', mine.flight.position.clone(), mine.flight.quaternion, 1, { side: theirs.side });
  assert.ok(Math.abs(mine.dmg.hullMax / other.dmg.hullMax - WAVE_HULL) < 1e-6);
});
