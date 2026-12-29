// What the comms and the ears are told of a Storm Fort (docs/superpowers/specs/2026-12-25-storm-fort-design.md §4): each of
// its doings said once a fight, never in the middle of the screen, and each with its sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createStormEar } from '../src/audio/stormear.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { ARC, BOLT } from '../src/sim/stormfortfight.js';
import { CHAIN } from '../src/sim/stormchain.js';
import { LIVE } from '../src/sim/stormwall.js';
import { messageFor } from '../src/ui/messages.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const storms = (events, what) => events.filter((e) => e.type === 'storm' && (!what || e.what === what));

/** A Storm Fort in open space in phase `phase`; `hold(seconds, at)` keeps you `at` from its middle. */
function met({ phase = 1, off = new Vector3(0, 60, 300) } = {}) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -420), 'stormfort'));
  sim.invincible = true;
  boss.phase = phase;
  const hold = (seconds, at = off) => run(sim, seconds, () => {
    sim.player.flight.position.copy(boss.flight.position).add(at);
    sim.player.flight.velocity.set(0, 0, 0);
    return controls(sim, { throttle: -1 });
  });
  return { sim, boss, hold };
}
/** What the comms say of `events`. */
const said = (events, sim = { wing: [], enemies: [] }) => events.map((e) => messageFor(e, sim)).filter(Boolean);

test('its doings are said once a fight each, in the comms, as they first come at you', () => {
  const { sim, hold } = met({ phase: 2 }), events = storms(hold(46));
  assert.ok(storms(events, 'gas').length > 2 && storms(events, 'speared').length > 1 && storms(events, 'spin').length > 1, 'it did each more than once');
  const lines = said(events, sim);
  assert.ok(lines.every((m) => m.news && !m.centre && !m.turn), 'only as news');
  const texts = lines.map((m) => m.news.text);
  assert.deepEqual([...texts].sort(), [...new Set(texts)].sort(), 'none twice');
  for (const word of [/LAYING GAS/, /WIRED TO IT/, /SPINNING UP/]) assert.equal(texts.filter((t) => word.test(t)).length, 1, `${word}`);
});

test('a coil lost says what it did to the bubble, the first alone; and coming in under it that your fire is whole there', () => {
  const { sim, boss, hold } = met();
  boss.ai.wait = Infinity;
  const coils = boss.parts.filter((p) => p.role === 'stormcoil');
  coils[0].alive = false;
  const first = storms(hold(0.2));
  coils[1].alive = false;
  const second = storms(hold(0.2)), inside = storms(hold(0.2, new Vector3(0, 0, 90))), again = [...storms(hold(0.2)), ...storms(hold(0.2, new Vector3(0, 0, 90)))];
  assert.deepEqual([first, second].map((e) => storms(e, 'coil').length), [1, 1], 'each is an event, for its sound');
  assert.match(said(first, sim)[0].news.text, /COIL DOWN/);
  assert.equal(said(second, sim).length, 0);
  assert.match(said(inside, sim)[0].news.text, /UNDER ITS BUBBLE/);
  assert.equal(said(again, sim).length, 0);
});

test('nothing of the bubble is said once it has burst', () => {
  const { sim, boss, hold } = met();
  boss.ai.wait = Infinity;
  for (const p of boss.parts) if (p.role === 'stormcoil') p.alive = false;
  hold(0.2);
  assert.equal(said(storms(hold(0.2, new Vector3(0, 0, 90))), sim).length, 0);
});

test("a wingman's is said as theirs, and leaves yours still to be told", () => {
  const sim = bossSim({ boss: 'stormfort', number: 8, wing: 1, mates: 1, seed: 2 }), [mate] = sim.wing;
  const of = (what, more) => messageFor({ type: 'storm', what, pos: new Vector3(), ...more }, sim);
  for (const [what, word] of [['glint', 'DART'], ['gas', 'BOLT'], ['feel', 'CHAIN LIGHTNING'], ['wall', 'WALL']]) assert.equal(of(what, { mate: mate.id }).news.text, `${word} ON ${mate.callsign}`);
  assert.equal(of('balls', { mate: mate.id }), null);
  assert.equal(of('gas'), null, 'yours, told already');
  assert.match(of('gas', { first: true }).news.text, /LAYING GAS/);
});

/** Every sound asked of the game's audio by an ear on `sim`, by name. */
function eared(sim) {
  const asked = [], audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], `no sound ${name}`); asked.push([name, args]); } });
  return { asked, ear: createStormEar(audio, (pos) => { assert.ok(pos.isVector3); return { near: 1 }; }) };
}
const count = (asked, name) => asked.filter(([n]) => n === name).length;

test('each thing it does is heard', () => {
  const { sim, hold } = met({ phase: 3 }), { asked, ear } = eared(sim), whats = ['gas', 'arcs', 'bolt', 'arc', 'glint', 'dart', 'speared', 'snap', 'balls', 'feel', 'chain', 'wall', 'lit', 'zap', 'rod', 'spin', 'surge', 'swell', 'pulse', 'coil', 'burst', 'vent', 'vein', 'strike', 'gather', 'great', 'spent', 'wakes'];
  for (const what of whats) {
    const had = asked.length;
    ear.told({ type: 'storm', what, pos: new Vector3(), to: new Vector3() }, 3);
    assert.equal(asked.length, had + 1, what);
  }
  const unheard = [...new Set(storms([...hold(30), ...hold(24, new Vector3(0, 0, 110))]).map((e) => e.what))].filter((w) => !whats.includes(w));
  assert.deepEqual(unheard.filter((w) => w !== 'inside'), [], 'something it does has no sound');
});

test('the hiss of gas being laid lasts till the lightning runs down it, in every phase', () => {
  for (const phase of [1, 2, 3]) {
    const { sim } = met({ phase }), { asked, ear } = eared(sim);
    for (const what of ['gas', 'arcs', 'feel']) ear.told({ type: 'storm', what, pos: new Vector3() }, phase);
    assert.deepEqual(asked.map(([, [seconds]]) => seconds), [BOLT, ARC, CHAIN].map((kind) => kind.grow + kind.hold[phase - 1]));
  }
});

test('a dart in you is heard at each of its shocks, a ball more often as it nears, a live wall for as long as it stands', () => {
  const { sim, boss, hold } = met(), listen = (seconds) => {
    const { asked, ear } = eared(sim);
    for (let i = 0; i < Math.round(seconds / DT); i++) { hold(DT); ear.listen(sim); }
    return asked;
  };
  boss.ai.wait = Infinity;
  assert.deepEqual(listen(1), []);
  const dart = { mode: 'in', who: sim.player, t: 0, part: boss.parts.find((p) => p.role === 'speargun') }, spears = boss.ai.spears;
  boss.ai.spears = [dart];
  const { asked, ear } = eared(sim);
  for (dart.t = 0; dart.t < 3; dart.t += DT) ear.listen(sim);
  assert.equal(count(asked, 'zapped'), 5 + (dart.t >= 3 ? 1 : 0));
  boss.ai.spears = spears;

  const ball = (off) => {
    sim.ordnance.forEachActive((o) => { o.active = false; });
    const heard = eared(sim), at = sim.player.flight.position.clone().add(new Vector3(off, 0, 0)), was = sim.ordnance.forEachActive;
    sim.ordnance.forEachActive = (fn) => fn({ ball: true, pos: at });
    for (let i = 0; i < 240; i++) { sim.time += DT; heard.ear.listen(sim); }
    sim.ordnance.forEachActive = was;
    return count(heard.asked, 'ballCrackle');
  };
  assert.ok(ball(40) > 1.8 * ball(260) && ball(260) > 0, `${ball(40)} spits near, ${ball(260)} far`);
  assert.equal(ball(500), 0);

  const place = sim.player.flight.position.clone().add(new Vector3(0, 0, 80)), wall = { t: LIVE + 1, end: 99, lost: 4, places: [place, place, place, place] };
  boss.ai.walls = [wall];
  const buzz = eared(sim);
  for (let i = 0; i < 300; i++) { sim.time += DT; buzz.ear.listen(sim); }
  assert.ok(Math.abs(count(buzz.asked, 'wallBuzz') - 5) <= 1, `${count(buzz.asked, 'wallBuzz')} in five seconds`);
  wall.end = wall.t;
  const dead = eared(sim);
  for (let i = 0; i < 120; i++) { sim.time += DT; dead.ear.listen(sim); }
  assert.equal(count(dead.asked, 'wallBuzz'), 0);
});
