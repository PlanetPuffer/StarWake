// What else the Ghost has (docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §3 and §5): its tail gun, the mines in its
// wake, its flares, how it brakes before you, and what its bar says of its phases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { MINES, TAIL_GUN } from '../src/sim/ghostfight.js';
import { messageFor } from '../src/ui/messages.js';
import { bossSim } from './bossquarrykit.js';
import { dogfight, fromNose, met } from './ghostkit.js';
import { DT, controls } from './simkit.js';

const SEEDS = [1, 2, 3, 4, 5, 6];
const ofTail = (boss, e) => e.type === 'shot' && e.id === boss.id && !fromNose(boss, e);
const minesOf = (sim, boss) => { let n = 0; sim.ordnance.forEachActive((o) => { n += o.kind === 'mine' && o.source === boss.id; }); return n; };
/** `player` cloaked from now on. */
const cloak = (player) => Object.defineProperty(player, 'cloaked', { configurable: true, get: () => true, set() {} });
/** `boss` held in `mode`, you `back` behind it and `side` off its line for `seconds`; what happened. */
function held({ mode = 'run', back = 150, side = 0, seconds = 6, phase = 1, ready = () => {}, was = met({}) }) {
  const { sim, boss } = was, all = [], { ai, flight: f } = boss;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  boss.phase = ai.phase = phase;
  ai.jump.next = 99; // no jump of its own
  ready(sim, boss);
  for (let t = 0; t < seconds; t += DT) {
    Object.assign(ai, { mode, t: Math.min(ai.t, 0.9), runs: 99, veil: 99, gun: 99, flares: Math.max(ai.flares, was.flares ?? 99) });
    sim.player.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), -back).addScaledVector(rightOf(f.quaternion, new Vector3()), side);
    sim.player.flight.velocity.copy(f.velocity);
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) all.push({ ...e, at: t, tail: ofTail(boss, e) });
  }
  return { sim, boss, all };
}

test('sit behind it and its tail gun warms, then fires five small shots, every 2.6 s at the soonest', () => {
  const { boss, all } = held({ seconds: 8 }), at = all.filter((e) => e.tail).map((e) => e.at);
  assert.ok(at.length >= 10 && at.length % TAIL_GUN.shots === 0, `${at.length}`);
  assert.ok(at[0] >= TAIL_GUN.tell);
  for (let i = TAIL_GUN.shots; i < at.length; i += TAIL_GUN.shots) assert.ok(at[i] - at[i - 1] >= TAIL_GUN.every[0] + TAIL_GUN.tell - 2 * DT, `${at[i] - at[i - 1]}`);
  assert.ok(boss.ai.tailLit >= 0 && boss.ai.tailLit <= 1);
});

test('a tail shot hurts whoever it hits', () => {
  const { sim, boss } = met({}), d = sim.player.dmg, was = d.hull + d.shield, { ai, flight: f } = boss, me = sim.player.flight;
  sim.step(DT, controls(sim));
  for (let t = 0; t < 3; t += DT) { // the two of them one behind the other, straight on
    Object.assign(ai, { mode: 'run', t: 0.5, runs: 99, veil: 99, gun: 99 });
    f.quaternion.identity();
    f.velocity.set(0, 0, -40);
    me.velocity.copy(f.velocity);
    me.position.copy(f.position).add(new Vector3(0, 0, 110));
    sim.step(DT, controls(sim));
  }
  const each = TAIL_GUN.damage * sim.difficulty.damage, lost = was - d.hull - d.shield;
  assert.ok(lost > 2 * each && lost < 11 * each, `${lost.toFixed(1)}, ${each.toFixed(1)} a shot`);
});

test('an EMP on it silences its tail gun', () => {
  const { all } = held({ seconds: 3, ready: (sim, boss) => { boss.parts.find((p) => p.role === 'tailgun').stun = 9; } });
  assert.equal(all.filter((e) => e.tail || e.what === 'tail').length, 0);
});

test('off to a side of it, or past 330, its tail gun has nothing to fire at; shot off, nor has it from behind', () => {
  const fires = (where) => held(where).all.some((e) => e.tail);
  assert.ok(fires({ back: 150, side: 80 }));
  assert.ok(!fires({ back: 100, side: 100 }));
  assert.ok(!fires({ back: 345 }));
  assert.ok(!fires({ ready: (sim, boss) => { const gun = boss.parts.find((p) => p.role === 'tailgun'); gun.dmg.hull = 0; gun.alive = false; } }));
});

test('its panel is open and lit before it fires, and shut again after', () => {
  for (const seed of SEEDS) dogfight({ seed, each: (sim, boss, lost, events) => {
    if (events.some((e) => ofTail(boss, e))) assert.ok(boss.ai.tailLit > 0.9, `${boss.ai.tailLit}`);
    if (['fade', 'dark', 'strike'].includes(boss.ai.mode)) assert.ok(!events.some((e) => e.type === 'shot' && e.id === boss.id), boss.ai.mode);
  } });
  const { sim, boss } = held({ seconds: 3 });
  held({ was: { sim, boss }, seconds: 2, back: -200 });
  assert.equal(boss.ai.tailLit, 0);
});

test('its tail gun goes for a wingman who sits behind it, with you nowhere near', () => {
  const sim = bossSim({ boss: 'ghost', seed: 3 }), { boss } = sim, f = boss.flight, mate = sim.wing[0];
  let toMate = 0;
  sim.step(DT, controls(sim));
  for (let t = 0; t < 8; t += DT) {
    Object.assign(boss.ai, { mode: 'run', t: 0.5, runs: 99, veil: 99, gun: 99 });
    mate.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), -120);
    sim.player.flight.position.copy(f.position).addScaledVector(rightOf(f.quaternion, new Vector3()), 600);
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'ghost' && e.what === 'tail') assert.fail('it is not you who are behind it');
    else if (ofTail(boss, e)) toMate += e.dir.angleTo(mate.flight.position.clone().sub(e.pos)) < 0.2;
  }
  assert.ok(toMate >= 5, `${toMate}`);
});

test('the comms say once that it has a tail gun, and nothing of it is said in the middle of the screen', () => {
  const { sim, all } = held({ seconds: 9 }), said = all.filter((e) => e.type === 'ghost' && e.what === 'tail');
  assert.equal(said.length, 1);
  const { news, ...rest } = messageFor(said[0], sim);
  assert.equal(news.text, 'TAIL GUN · GET OFF ITS SIX');
  assert.deepEqual(rest, {});
});

test('from its second phase it leaves a mine behind it every 0.9 s that it runs with you after it, seven at once', () => {
  assert.equal(held({ seconds: 4 }).all.filter((e) => e.type === 'mineDrop').length, 0);
  const { sim, boss, all } = held({ phase: 2, seconds: 10, back: 250 }), at = all.filter((e) => e.type === 'mineDrop').map((e) => e.at);
  assert.ok(at.length >= MINES.most, `${at.length}`);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= MINES.every - 2 * DT);
  assert.ok(minesOf(sim, boss) <= MINES.most);
  assert.equal(held({ phase: 2, seconds: 4, back: -200 }).all.filter((e) => e.type === 'mineDrop').length, 0, 'none with you ahead of it');
});

test('a mine of its hurts whoever flies into it', () => {
  const { sim, boss } = held({ phase: 2, seconds: 0.5, back: 300 }), d = sim.player.dmg;
  let mine = null;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === boss.id) mine = o; });
  assert.ok(mine);
  boss.flight.position.addScaledVector(forwardOf(boss.flight.quaternion, new Vector3()), 4000); // nothing else of it in reach
  const was = d.hull + d.shield;
  for (let t = 0; t < 4 && mine.active && mine.source === boss.id; t += DT) {
    sim.player.flight.position.copy(mine.pos);
    sim.step(DT, controls(sim));
  }
  const lost = was - d.hull - d.shield;
  assert.ok(lost > 0.3 * MINES.damage && lost <= 1.2 * MINES.damage * sim.difficulty.damage, `${lost}`);
});

test("it mines the dark of its second phase, and no other's", () => {
  for (const [phase, some] of [[1, false], [2, true], [3, false]]) {
    const { all } = held({ mode: 'dark', phase, seconds: 2.5, ready: (sim, { ai }) => Object.assign(ai.dark, { phase: phase - 1, cold: 0, kicks: 0, turnsIn: false, harm: 0 }) });
    assert.equal(all.some((e) => e.type === 'mineDrop'), some, `phase ${phase}`);
  }
});

test('from its second phase it brakes with you close behind it, once it is soft no more, and then turns on you', () => {
  let braked = 0;
  for (const seed of SEEDS) {
    let brake = 0;
    dogfight({ hand: 'good', seed, each: (sim, { ai, phase, flight: f }) => {
      if (ai.brake > 0 && brake <= 0) {
        braked++;
        assert.ok(phase >= 2 && ai.soft <= 0, `phase ${phase}, soft for ${ai.soft}`);
        const back = f.position.clone().sub(sim.player.flight.position), d = back.length();
        assert.ok(d < 240 && back.dot(forwardOf(f.quaternion, new Vector3())) > 0.6 * d, `you ${d.toFixed(0)} off, not behind it`);
      }
      if (brake > 0 && ai.brake <= 0) assert.ok(['hunt', 'jump', 'fade'].includes(ai.mode), ai.mode); // or pinned as it brakes it jumps, or at a phase's end it fades
      brake = ai.brake;
    } });
  }
  assert.ok(braked > 2, `${braked}`);
});

test('braking, it turns on you the moment you have gone by, or are out of its sight', () => {
  for (const [name, change, most] of [['behind it still', () => {}, 1.7], ['gone by', ({ player }, f) => player.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), 60), 0.1], ['cloaked', ({ player }) => cloak(player), 0.1]]) {
    const { sim, boss } = met({}), { ai, flight: f } = boss;
    sim.step(DT, controls(sim));
    boss.phase = ai.phase = 2;
    ai.jump.next = 99;
    Object.assign(ai, { mode: 'run', t: 2, runs: 99, veil: 99, soft: 0, brake: 1.7 });
    let t = 0;
    for (; t < 3 && ai.mode === 'run'; t += DT) {
      sim.player.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), -150);
      change(sim, f);
      sim.step(DT, controls(sim));
    }
    assert.equal(ai.mode, 'hunt', name);
    assert.ok(t <= most + 0.05 && t > most - 0.2, `${name}: after ${t.toFixed(2)}`);
  }
});

test('it lays no mine and does not brake for one it cannot see', () => {
  const { sim, boss } = met({}), { ai, flight: f } = boss;
  sim.step(DT, controls(sim));
  boss.phase = ai.phase = 2;
  cloak(sim.player);
  for (let t = 0; t < 3; t += DT) {
    Object.assign(ai, { mode: 'run', t: 2, runs: 99, veil: 99, soft: 0 });
    sim.player.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), -150);
    sim.step(DT, controls(sim));
    assert.ok(ai.brake <= 0);
  }
  assert.equal(minesOf(sim, boss), 0);
});

test('it brakes for whoever is behind it, not for one beside it', () => {
  for (const [back, side, brakes] of [[150, 0, true], [0, 150, false]]) {
    const { sim, boss } = met({}), { ai, flight: f } = boss;
    sim.step(DT, controls(sim));
    boss.phase = ai.phase = 2;
    Object.assign(ai, { mode: 'run', t: 2, runs: 99, veil: 99, soft: 0 });
    sim.player.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), -back).addScaledVector(rightOf(f.quaternion, new Vector3()), side);
    sim.step(DT, controls(sim));
    assert.equal(ai.brake > 0, brakes, `${back} behind, ${side} beside`);
  }
});

test('a missile homing on it draws four flares, no more of them for 9 s; none in the dark, fading or just hit hard, and none for a missile that is not after it', () => {
  const seeker = (sim, boss, on = { target: boss, targetId: boss.id }) => sim.ordnance.spawn({ kind: 'missile', pos: boss.flight.position.clone().add(new Vector3(0, 150, 0)), vel: new Vector3(0, -1, 0), damage: 1, life: 20, turnRate: 0, speed: 1, ...on, owner: 'player', source: 0 });
  const thrown = (more) => held({ seconds: 2, ready: (sim, boss) => { boss.ai.flares = 0; seeker(sim, boss); }, was: { ...met({}), flares: 0 }, ...more }).all.filter((e) => e.type === 'flares');
  const out = thrown({});
  assert.deepEqual(out.map((e) => e.count), [4]);
  for (const mode of ['dark', 'fade']) assert.equal(thrown({ mode, seconds: 0.5 }).length, 0, mode);
  const after = (on, more = {}) => thrown({ ready: (sim, boss) => { Object.assign(boss.ai, { flares: 0, ...more }); seeker(sim, boss, on(boss)); } }).length;
  assert.equal(after((boss) => ({ target: boss, targetId: boss.id }), { steady: 9 }), 0, 'just hit hard');
  assert.equal(after(() => ({ target: null })), 0, 'after nobody');
  assert.equal(after((boss) => ({ target: boss.parts[0], targetId: boss.parts[0].id })), 1, 'after a part of it');
  assert.equal(held({ seconds: 2, was: { ...met({}), flares: 0 }, ready: (sim, { ai }) => { ai.flares = 0; } }).all.filter((e) => e.type === 'flares').length, 0, 'nothing near it');
});

test('its bar says what is new in each phase', () => {
  const { sim } = met({}), says = (phase) => messageFor({ type: 'bossPhase', role: 'ghost', phase }, sim)?.boss?.text;
  assert.deepEqual([says(2), says(3)], ['MINED WAKE', 'VEIL FAILING']);
});
