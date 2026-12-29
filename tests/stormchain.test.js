// The Storm Fort's chain lightning (docs/superpowers/specs/2026-12-25-storm-fort-design.md, §8): src/sim/stormchain.js in the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CHAIN, layChain, stepChain } from '../src/sim/stormchain.js';
import { ROUNDS } from '../src/sim/stormfortfight.js';
import { warned } from '../src/sim/bossquarry.js';
import { SHIP_IDS } from '../src/sim/progress.js';
import { bossSim } from './bossquarrykit.js';
import { DT, controls, landed } from './simkit.js';

const did = (events, what) => events.filter((e) => e.type === 'storm' && e.what === what);
const layers = (ship) => ship.dmg.hull + ship.dmg.shield;
const NEXT = ROUNDS[1].at.findIndex(([, what]) => what === 'chain');

/**
 * A Storm Fort in its second stage with a chain due and then nothing, you 330 off its middle, `mates` held `at` you by the places given and `rocks`
 * [place from you, radius] about you; `fly(until)`: till it has struck, or been cut off.
 */
function met({ mates = [], rocks = [], move = () => null, hull, flies = () => null } = {}) {
  const sim = bossSim({ boss: 'stormfort', number: 8, wing: mates.length, mates: mates.length, seed: 2, hull }), boss = landed(sim.boss), me = sim.player;
  sim.invincible = false;
  sim.enemies.filter((e) => e !== boss && !boss.parts.includes(e)).forEach((e) => { e.alive = false; });
  const at = boss.flight.position.clone().add(new Vector3(0, 90, 330));
  for (const r of sim.asteroids) r.alive = false;
  sim.obstacleGrid.clear();
  rocks.forEach(([off, radius], k) => {
    const r = Object.assign(sim.asteroids[k], { alive: true, radius });
    r.pos.copy(at).add(off);
    sim.obstacleGrid.insert(r, r.pos, radius);
  });
  boss.phase = 2;
  Object.assign(boss.ai, { phase: 2, next: NEXT, wait: 0 });
  const lost = { you: 0, mates: mates.map(() => 0) }, events = [];
  let t = 0;
  const step = () => {
    const put = (ship, off) => { ship.flight.position.copy(at).add(off); ship.flight.velocity.set(0, 0, 0); ship.dmg.hull = ship.dmg.hullMax; };
    const own = flies(boss.ai.chains[0]); // their own flying, from where they are, in place of being held
    if (!own) put(me, move(t) ?? new Vector3());
    sim.wing.forEach((w, k) => put(w, mates[k]));
    const had = [me, ...sim.wing].map(layers);
    sim.step(DT, controls(sim, own ?? { throttle: -1 }));
    t += DT;
    [me, ...sim.wing].forEach((s, k) => { const took = Math.max(0, had[k] - layers(s)); if (k) lost.mates[k - 1] += took; else lost.you += took; });
    events.push(...sim.drainEvents());
    if (boss.ai.chains.length) boss.ai.wait = Infinity;
  };
  const fly = (seconds = 4, each = () => {}) => { for (let i = 0; i < seconds / DT && !did(events, 'chain').length; i++) { step(); each(boss.ai.chains[0]); } return { events, lost }; };
  return { sim, boss, me, at, fly };
}

test('its gas follows you, then holds still for a second, and shows what it will run through before it does', () => {
  const { boss, fly } = met({ mates: [new Vector3(80, 0, 0)] });
  let shown = 0, held = null;
  const { events } = fly(4, (c) => {
    if (!c || c.to) return;
    if (c.n === 2) shown += DT;
    if (c.t >= -c.hold) { if (held) assert.deepEqual(c.mark.toArray(), held); held ??= c.mark.toArray(); }
  });
  assert.equal(did(events, 'feel').length, 1);
  assert.equal(did(events, 'chain').length, 1);
  assert.ok(shown >= 1, `${shown.toFixed(2)} s`);
  assert.ok(CHAIN.hold.every((h) => h >= 0.9));
  assert.equal(boss.ai.chains[0].to !== null, true);
});

test('it runs on from ship to ship, each hit harder than the one before', () => {
  const { lost } = met({ mates: [new Vector3(100, 0, 0), new Vector3(200, 0, 0)] }).fly();
  assert.ok(lost.you > 0 && lost.mates[0] > 0 && lost.mates[1] > 0, JSON.stringify(lost));
  assert.ok(lost.mates[1] > lost.mates[0], JSON.stringify(lost));
});

test('spread out it stops at the first', () => {
  const { lost } = met({ mates: [new Vector3(CHAIN.jump + 40, 0, 0)] }).fly();
  assert.ok(lost.you > 0);
  assert.equal(lost.mates[0], 0);
});

test('off its end by the time it comes, it takes nobody', () => {
  const { lost, events } = met({ move: (t) => (t > CHAIN.grow ? new Vector3(0, Math.min(1, (t - CHAIN.grow) / 0.8) * (CHAIN.catches + 15), 0) : null) }).fly();
  assert.equal(did(events, 'chain').length, 1);
  assert.equal(lost.you, 0);
});

test('every ship gets off its end, taking off 0.3 s after it holds still', () => {
  const caught = SHIP_IDS.filter((hull) => ![new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, -1)].some((way) => {
    const { fly } = met({ hull, flies: (c) => (c && c.t >= -c.hold + 0.3 ? { aimDir: way, throttle: 1, boost: true } : null) });
    return fly().lost.you === 0; // (a Nightjar's boost cloaks it: the chain never comes)
  }));
  assert.deepEqual(caught, []);
});

test('a rock in its way takes it, in the game', () => {
  const { sim, fly } = met({ rocks: [[new Vector3(), 25]] }), [rock] = sim.asteroids.filter((r) => r.alive);
  const { lost, events } = fly(4, (c) => {
    if (!c) return;
    rock.pos.lerpVectors(c.from, sim.player.flight.position, 0.7);
    sim.obstacleGrid.clear();
    sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
    if (!c.to && c.t > -0.5) assert.ok(c.earthed);
  });
  assert.equal(did(events, 'chain').length, 1);
  assert.equal(lost.you, 0);
});

test('a big rock nearer than the next ship takes it into the ground; a small one passes it on', () => {
  const ship = (id, x) => ({ id, flight: { position: new Vector3(x, 0, 0) } });
  const ran = (radius) => {
    const [first, second] = [ship(1, 0), ship(2, 120)], rock = { pos: new Vector3(60, 0, 0), radius }, hit = [];
    const c = layChain(null, first, new Vector3(0, 0, -300), 1, 1), io = {
      each: (fn) => [first, second].forEach(fn), radius: () => 2, stopped: () => false,
      rocks: (at, reach, fn) => { if (rock.pos.distanceTo(at) < reach + radius) fn(rock); },
      damage: (who, harm) => hit.push([who.id, harm]), emit: () => {},
    };
    for (let i = 0; i < 180; i++) stepChain({ alive: true }, c, DT, io);
    return hit;
  };
  assert.deepEqual(ran(CHAIN.earths + 1), [[1, CHAIN.damage]]);
  assert.deepEqual(ran(6), [[1, CHAIN.damage], [2, CHAIN.damage + CHAIN.more]]);
});

test('its coil shot away before it strikes, it does not', () => {
  const { boss, fly } = met(), { events, lost } = fly(4, (c) => { if (c && c.t > -0.5) c.part.alive = false; });
  assert.equal(did(events, 'chain').length, 0);
  assert.equal(lost.you, 0);
  assert.equal(boss.ai.chains.length, 0);
});

test('some are meant for a wingman, who is warned, and struck', () => {
  const { sim, boss, fly } = met({ mates: [new Vector3(300, 0, 0)] }), [mate] = sim.wing;
  boss.ai.marks = { chain: { on: null, wing: true, spared: false, held: false, picked: false, from: 0, next: 0, flies: null, until: 0 } };
  let told = false;
  const { events, lost } = fly(4, (c) => { if (c && !c.to) told ||= warned(c.part, mate, sim.time); });
  assert.equal(did(events, 'feel')[0].mate, mate.id);
  assert.ok(told && lost.mates[0] > 0 && lost.you === 0, JSON.stringify({ told, lost }));
});
