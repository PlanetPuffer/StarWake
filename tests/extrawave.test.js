// A capital far behind in a fleet battle calls in an extra wave, once (src/sim/extrawave.js; the fleet war design, "Built:
// the extra wave").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_FROM } from '../src/sim/battleroute.js';
import { CALL_AFTER, CALL_BEHIND, CALL_LEAST, PIERCE, WAVE_HULL, calls, pierce, waveFor } from '../src/sim/extrawave.js';
import { HEAVY, rejoin } from '../src/sim/fleetjobs.js';
import { LINE_MAX } from '../src/sim/radio.js';
import { messageFor } from '../src/ui/messages.js';
import { battleSector, capitalsOf, fleetOf, fly, launched } from './battlekit.js';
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

test("the wave's heavy ships' hits go through to the hull bar, never its last point; a fleet ship's do not", () => {
  const b = bar(0.5);
  pierce(b, 10, 'compact');
  assert.equal(b.hp, 3500 - 10 * PIERCE.compact);
  pierce(b, 1e6, 'hegemony');
  assert.equal(b.hp, 1);
  pierce(b, 10, 'bloom');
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
  assert.ok(Math.abs(lost(20)) < 1e-6, "their fleet's bombers do the bar no harm");
  behind(theirs, ours);
  assert.ok(lost(60) > 100, 'the wave does');
});

test('its fighters go for whoever lately did their capital the most harm, a squadmate too, and one mended is an interceptor', () => {
  const { sim, ours, theirs } = late();
  behind(theirs, ours);
  on(sim, 2 * DT);
  const wave = waveOf(sim, theirs).filter((e) => e.task.kind === 'avenge'), mate = fleetOf(sim, ours)[0];
  assert.equal(wave.length, 3);
  for (const e of wave) e.arrival = 0;
  theirs.harm = new Map([[sim.player.id, { amount: 5, at: sim.time }], [mate.id, { amount: 50, at: sim.time }]]);
  sim.step(DT, controls(sim));
  for (const e of wave) assert.equal(e.ai.quarry, mate);
  const groups = [];
  rejoin(groups, { ...wave[0].berth });
  assert.equal(groups[0].ships[0].kind, 'hunt');
});

test('its ships cross the battle: they are tougher than the fleet\'s', () => {
  const { sim, ours, theirs } = late();
  behind(theirs, ours);
  on(sim, 2 * DT);
  const mine = waveOf(sim, theirs).find((e) => e.role === 'gunboat'), other = sim.spawnEnemy('gunboat', mine.flight.position.clone(), mine.flight.quaternion, 1, { side: theirs.side });
  assert.ok(Math.abs(mine.dmg.hullMax / other.dmg.hullMax - WAVE_HULL) < 1e-6);
});
