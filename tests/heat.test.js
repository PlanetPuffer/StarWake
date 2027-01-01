// How hot a fight is, for its music (src/audio/heat.js): made-up fights and the levels written for them, and that looking changes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createConductor } from '../src/audio/conductor.js';
import { REST, createHeat } from '../src/audio/heat.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { flownHeat, heatShares } from './heatkit.js';
import { madeBy } from './madekit.js';
import { HANDS, shooter } from './handskit.js';
import { DT } from './simkit.js';

const HZ = 60;
const ship = (id, off = 400, friendly = false) => ({ id, alive: true, friendly, flight: { position: new Vector3(off, 0, 0) } });
/** A fight of the fields heat.js reads, run for `seconds`; `script(t, now)` sets `now`: `missiles`, `locks`, `near` and `far` (enemies firing, near and far off; `friendly`: the near ones are friends), `firing` (you), `hits` a
 *  second of yours, `hull` and `shield` left, `on`, `last`. The level of every frame. */
function fight(seconds, script, heat = createHeat()) {
  const now = { missiles: 0, locks: 0, near: 0, far: 0, firing: false, hits: 0, hull: 100, shield: 100, on: true, last: false }, levels = [], numbers = [];
  const sim = { time: 0, player: { alive: true, dmg: { shield: 100, shieldMax: 100, hull: 100, hullMax: 100 }, flight: { position: new Vector3() } }, enemies: [], lockingPlayer: [], ordnance: { homingOn: (_, out) => { out.length = now.missiles; return out; } } };
  let owed = 0;
  for (let i = 0; i < seconds * HZ; i++) {
    sim.time = i / HZ;
    script(sim.time, now);
    Object.assign(sim.player.dmg, { shield: now.shield, hull: now.hull });
    sim.enemies = [...Array.from({ length: now.near }, (_, n) => ship(n, 400, now.friendly)), ...Array.from({ length: now.far }, (_, n) => ship(100 + n, 2000))];
    sim.lockingPlayer = Array.from({ length: now.locks }, (_, n) => ship(200 + n));
    const events = i % 30 ? [] : sim.enemies.map(({ id }) => ({ type: 'shot', owner: 'enemy', id }));
    if (now.firing && i % 6 === 0) events.push({ type: 'shot', owner: 'player' });
    for (owed += now.hits / HZ; owed >= 1; owed--) events.push({ type: 'hit', yours: true });
    levels.push(heat.step(events, sim, now.on, now.last));
    numbers.push(heat.number());
  }
  return { at: (t) => levels[Math.round(t * HZ)], levels, numbers };
}
const steps = (levels) => levels.filter((l, i) => i && l !== levels[i - 1]).length;

test('a made-up fight gives the levels written for it: it opens, grows, is fierce, and dies away', () => {
  const { at } = fight(120, (t, now) => {
    Object.assign(now, { on: t < 100 });
    if (t >= 5) now.near = 1;                                                      // .35 x 1/3 = .117: level 1
    if (t >= 20) Object.assign(now, { near: 1, firing: true });                     // + .20 = .317: level 2
    if (t >= 40) Object.assign(now, { near: 3, hits: 1.5 });                        // + .233 + .15 x 6/9 = .65: level 3
    if (t >= 55) Object.assign(now, { missiles: 1, shield: 100 - Math.min(100, (t - 55) * 10) }); // + .45 + lost 20% in 4 s, .28: 1, the most there is: level 4
    if (t >= 65) Object.assign(now, { near: 0, missiles: 0, locks: 0, firing: false, hits: 0 });
  });
  assert.deepEqual([4, 15, 35, 50, 62, 99, 102, 100 + REST + 0.1].map(at), [0, 1, 2, 3, 4, 1, 1, 0]);
});

test('each part is counted by its weight and no more, and friends, far or silent enemies, allies\' drones and other people\'s hits are none', () => {
  const stands = (more) => fight(40, (t, now) => { Object.assign(now, more); }).numbers.at(-1), near = (is, should, what) => assert.ok(Math.abs(is - should) < 0.01, `${what}: ${is}`);
  for (const [more, should] of [[{ missiles: 1 }, 0.45], [{ locks: 5 }, 0.45], [{ near: 1 }, 0.117], [{ near: 20 }, 0.35], [{ far: 9 }, 0], [{ firing: true }, 0.2], [{ hits: 9 }, 0.15], [{ near: 2, friendly: true }, 0], [{ last: true }, 0.35], [{ missiles: 3, near: 9, firing: true, hits: 9 }, 1]]) near(stands(more), should, JSON.stringify(more));
  near(fight(5, (t, now) => { now.shield = t < 1 ? 100 : 50; }).numbers.reduce((a, b) => Math.max(a, b)), 0.35 * (1 - Math.exp(-4 * Math.log(3) / 1.5)), 'a quarter of both lost');
});

test('it rises two thirds of the way in 1.5 s and falls in 12', () => {
  const { numbers } = fight(60, (t, now) => { now.missiles = t >= 10 && t < 30 ? 1 : 0; }), at = (t) => numbers[Math.round(t * HZ)];
  assert.ok(Math.abs(at(11.5) - 0.3) < 0.01 && Math.abs(at(29) - 0.45) < 0.001, `${at(11.5)}, ${at(29)}`);
  assert.ok(Math.abs(at(42) - 0.15) < 0.01, `${at(42)}`);
});

test('no level flutters, whatever shakes at its edge', () => {
  const rng = createRng(7), { levels } = fight(120, (t, now) => { Object.assign(now, { near: 4 + Math.round(rng.next() * 2), firing: rng.next() < 0.5, missiles: Math.sin(t * 2) > 0.2 ? 1 : 0, hits: 2 }); });
  assert.ok(steps(levels.slice(10 * HZ)) <= 4, `${steps(levels.slice(10 * HZ))} steps in 110 s`);
  const edge = fight(120, (t, now) => { Object.assign(now, { near: 2, missiles: t % 6 < 0.02 ? 1 : 0 }); }), from = 30 * HZ, over = edge.numbers.slice(from).map((n) => n >= 0.25);
  assert.ok(steps(over) > 20, 'it does not shake at the edge');
  assert.equal(steps(edge.levels.slice(from)), 0);
});

const flights = [];
/** Sixteen real fights: sectors 1, 3, 6 and 12, four seeds, the average hand alone and with three squadmates. */
async function sixteen() {
  if (!flights.length) for (const sector of [1, 3, 6, 12]) for (const seed of [1, 2, 3, 4]) { const flight = await flownHeat({ sector, seed }); flights.push({ sector, flight, name: `sector ${sector} seed ${seed}`, ...heatShares(flight) }); }
  return flights;
}
test('the big levels are met in play: 3 in every sector, the tune in most fights from sector 3 on, and never for most of one', async () => {
  const all = await sixteen(), first = all.filter((x) => x.sector === 1), later = all.filter((x) => x.sector > 1), deep = all.filter((x) => x.sector >= 6);
  for (const { name, played } of first) assert.ok(played[1] + played[2] > 0.5 && played[4] < 0.1, `${name}: ${played}`);
  assert.ok(first.filter(({ played }) => played[3] > 0).length >= 3, 'sector 1 does not reach 3');
  for (const { name, played } of later) assert.ok(played[3] > 0.03 && played[4] < 0.38, `${name}: ${played}`);
  assert.ok(later.filter(({ played }) => played[4] > 0).length >= 8, 'the tune is not met in most');
  const tune = deep.reduce((sum, { played }) => sum + played[4], 0) / deep.length;
  assert.ok(tune > 0.07 && tune < 0.23, `the tune plays ${tune} of the later fights`);
});

test('in those fights the tune plays a phrase at least, a level takes a bar at least, and it is lower at the next wave than it was in the last', async () => {
  let falls = 0, breathers = 0;
  for (const { name, flight: { looks, bar } } of await sixteen()) {
    const end = looks.findLastIndex((x) => x.fighting), starts = looks.map((x, i) => i).filter((i) => i && i <= end && looks[i].heard !== looks[i - 1].heard);
    starts.forEach((at, n) => {
      const next = starts[n + 1];
      if (next === undefined || looks[at].heard === null || looks[at].heard < 0) return;
      // a level is settled up to a second before the bar it is heard from
      const bars = (looks[next].t - looks[at].t) / bar, { heard } = looks[at];
      assert.ok(bars > (heard === 4 ? 3.6 : 0.6), `${name}: level ${heard} for ${bars.toFixed(1)} bars at ${looks[at].t.toFixed(0)} s`);
      assert.ok(Math.abs(looks[next].heard - heard) <= 1, `${name}: from ${heard} to ${looks[next].heard}`);
    });
    for (let i = 1; i < end; i++) {
      if (looks[i].fighting || !looks[i - 1].fighting) continue;
      const on = looks.findIndex((x, j) => j > i && x.fighting), before = Math.max(...looks.slice(Math.max(0, i - 200), i).map((x) => x.number));
      breathers++;
      if (looks[on].number < 0.9 * before) falls++;
    }
  }
  assert.ok(breathers > 15 && falls >= 0.8 * breathers, `${falls} of ${breathers} breathers let it fall`);
});

test('the sim is the same to the last bit with the music looking on and without', () => {
  const fly = (watched) => {
    const run = { ...createRun(1, [], 'wayfarer', 'compact', {}, 0, [], []), sector: 6, boss: null, planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo' } }, item = (id) => ({ id, level: HANDS.good.level });
    const sim = createSim({ ...sectorOptions(run), loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) }), pilot = shooter(HANDS.good, 1, { hunts: true });
    const said = [], conduct = createConductor(new Proxy({}, { get: (_, name) => (...a) => said.push([name, ...a]) }));
    let sum = '';
    for (let i = 0; i < 60 * 110; i++) {
      sim.step(DT, pilot(sim));
      const events = sim.drainEvents();
      if (watched) conduct(events, sim);
      if (i % 20 === 0) sum += JSON.stringify([events, sim.player.flight.position, sim.player.dmg.hull, sim.player.dmg.shield, sim.enemies.map((e) => [e.id, e.flight.position, e.dmg.hull])]);
    }
    return { sum, heats: said.filter(([name]) => name === 'setHeat').map(([, level]) => level) };
  };
  const plain = fly(false), watched = fly(true);
  assert.ok([1, 2, 3, 4].every((level) => watched.heats.includes(level)), `levels ${watched.heats}`);
  assert.ok(plain.sum === watched.sum, 'the sim went another way');
});

for (const [what, fighting] of [['a fight that goes on', true], ['calm flight', false]]) test(`${what} makes nothing of a frame`, () => {
  const heat = createHeat(), sim = { time: 0, player: { alive: true, dmg: { shield: 100, shieldMax: 100, hull: 100, hullMax: 100 }, flight: { position: new Vector3() } }, enemies: [ship(1), ship(2)], lockingPlayer: [ship(3)], ordnance: { homingOn: (_, out) => out } };
  const events = [{ type: 'shot', owner: 'enemy', id: 1 }, { type: 'hit', yours: true }];
  const step = () => { sim.time += 1 / 60; heat.step(events, sim, fighting, false); };
  for (let i = 0; i < 2000; i++) step();
  const made = madeBy(step);
  assert.ok(made < 0.5, `${made} things a frame`);
});
