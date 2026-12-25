// Whom a boss's fire is for (docs/superpowers/specs/2026-12-24-boss-quarry-design.md): the rule itself, that a boss fights
// you alone exactly as it did, that a squadron draws its share, and that a warning says whose it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FORGETS, REPICK, SHARE, harmShare, holdMark, markFor, mateOf, noteHarm, pickGunMark, restAfter, spend, warned } from '../src/sim/bossquarry.js';
import { WARN, broadsideWarns } from '../src/sim/dreadnought.js';
import { createRng } from '../src/core/rng.js';
import { messageFor } from '../src/ui/messages.js';
import { bossFight } from './benchkit.js';
import { pilot } from './bosskit.js';
import { bossSim, flyBoss } from './bossquarrykit.js';
import { DT, controls } from './simkit.js';

const BOSSES = ['carrier', 'dreadnought', 'leviathan', 'ringfort', 'maelstrom', 'ovarch', 'prism', 'ironmaw'];

const ship = (id, x, more = {}) => ({ id, alive: true, arrival: 0, side: 'compact', flight: { position: new Vector3(x, 0, 0), velocity: new Vector3() }, ...more });
/** A bare sector: `boss` at the middle, you `you` off it, wingmen at `mates`. */
function scene({ you = 300, mates = [300], seed = 1 } = {}) {
  const boss = ship(1, 0, { ai: {}, side: 'hegemony' });
  return { boss, player: { ...ship(0, you), unseen: false }, wing: mates.map((x, i) => ship(10 + i, x)), time: 0, bossDraws: createRng(seed).fork('boss quarry'), hazards: null, terrain: null };
}
const within = (r) => (f) => f.position.length() <= r;
/** `n` attacks of the boss's, one after another: how many went for a wingman. */
function attacks(sim, n, { seen = true, may = within(500) } = {}) {
  let mates = 0;
  for (let i = 0; i < n; i++) {
    const on = markFor(sim.boss, sim, 'lance', { seen, may });
    if (on !== sim.player) mates++;
    spend(sim.boss, 'lance');
  }
  return mates;
}

test('with no wing there is nothing to choose: you or nobody, and nothing is drawn or kept', () => {
  const sim = scene({ mates: [] }), { boss, player } = sim;
  assert.equal(markFor(boss, sim, 'lance', { seen: true, may: within(500) }), player);
  assert.equal(markFor(boss, sim, 'lance', { seen: false, may: within(500) }), null);
  assert.equal(markFor(boss, sim, 'lance', { seen: true, may: within(200) }), null);
  assert.equal(boss.ai.marks, undefined);
  assert.equal(restAfter(boss, 'lance', 6, 1), 6);
  assert.equal(sim.bossDraws.next(), scene().bossDraws.next(), 'nothing was drawn');
});

test('an aimed attack goes for you, and for a wingman SHARE of the time', () => {
  const n = 2000, mates = attacks(scene(), n);
  assert.ok(Math.abs(mates / n - SHARE) < 0.03, `${mates} of ${n}`);
  assert.ok(SHARE > 0 && SHARE < 0.5, 'mostly you');
});

test('with you unseen or out of its reach it goes for a wingman, and with nobody in reach for nobody', () => {
  assert.equal(attacks(scene(), 50, { seen: false }), 50);
  assert.equal(attacks(scene({ you: 900 }), 50), 50);
  const sim = scene({ you: 900, mates: [900] });
  assert.equal(markFor(sim.boss, sim, 'lance', { seen: true, may: within(500) }), null);
});

/** A sector whose next attack is a wingman's. */
function onMate(options) {
  for (let seed = 1; ; seed++) {
    const sim = scene({ ...options, seed });
    if (markFor(sim.boss, sim, 'lance', { seen: true, may: within(500) }) !== sim.player) return sim;
  }
}

test('its mark is kept from its warning to its end, and what follows one on a wingman comes sooner', () => {
  const sim = onMate({ mates: [300, 400] }), { boss, wing } = sim;
  holdMark(boss, 'lance');
  assert.equal(mateOf(boss, 'lance'), wing[0]);
  assert.ok(warned(boss, wing[0]) && !warned(boss, wing[1]));
  wing[0].flight.position.set(450, 0, 0);
  assert.equal(markFor(boss, sim, 'lance', { seen: true, may: within(500), held: true }), wing[0], 'farther off, still theirs');
  wing[0].alive = false;
  assert.equal(mateOf(boss, 'lance'), wing[0], 'and never handed to you, or to another, half way');
  assert.equal(restAfter(boss, 'lance', 6, 1), 1, 'its warning\'s length, not its whole rest');
  spend(boss, 'lance');
  assert.equal(restAfter(boss, 'lance', 6, 1), 6);
  assert.equal(mateOf(boss, 'lance'), null);
  assert.ok(!warned(boss, wing[0]));
});

test('an attack given up because a wingman got away is yours next', () => {
  const sim = onMate(), { boss, wing, player } = sim, ask = (held) => markFor(boss, sim, 'lance', { seen: true, may: within(500), held });
  ask(true);
  wing[0].flight.position.set(900, 0, 0);
  assert.equal(ask(true), null);
  wing[0].flight.position.set(100, 0, 0);
  assert.equal(ask(false), player);
});

test('one that goes for a wingman with you out of its reach spares you nothing, so nothing comes sooner', () => {
  const sim = scene({ you: 900 });
  assert.equal(markFor(sim.boss, sim, 'lance', { seen: true, may: within(500) }), sim.wing[0]);
  assert.equal(restAfter(sim.boss, 'lance', 6, 1), 6);
});

test('those it leaves alone: your capital\'s allies, a mimic lying shut, one still arriving, one on another side, one hidden', () => {
  for (const more of [{ carrier: 3 }, { brood: { shut: true } }, { arrival: 1 }, { side: 'hegemony' }, { hidden: true }, { alive: false }]) {
    const sim = scene({ mates: [] });
    sim.wing.push(ship(10, 100, more));
    assert.equal(attacks(sim, 40), 0, JSON.stringify(more));
  }
});

test('any ship but the sector\'s boss goes for you with such an attack, as it did', () => {
  const sim = scene(), other = ship(5, 0, { ai: {} });
  for (let i = 0; i < 40; i++) assert.equal(markFor(other, sim, 'lance', { seen: true, may: within(500) }), sim.player);
});

test('a small gun takes whoever is nearest, you counted nearer, and whoever hurts the boss', () => {
  const pick = (sim, sights = within(500)) => {
    const gun = ship(2, 0, { ai: {} });
    pickGunMark(gun, sim.boss, sim, DT, sights);
    return gun.ai.quarry;
  };
  assert.equal(pick(scene()), null, 'as near as each other: you');
  const near = scene({ you: 300, mates: [150] });
  assert.equal(pick(near), near.wing[0], 'a wingman much nearer');
  const hurting = scene({ you: 300, mates: [300] });
  noteHarm(hurting.boss, 10, 100, 0);
  assert.equal(pick(hurting), hurting.wing[0], 'one who does all the harm');
  noteHarm(hurting.boss, 0, 100, 0);
  assert.equal(pick(hurting), null, 'but not once you do as much');
  const far = scene({ you: 900 });
  assert.equal(pick(far), far.wing[0], 'you out of its sights');
});

test('a gun keeps to one ship for REPICK, unless it goes', () => {
  const sim = scene({ mates: [150] }), gun = ship(2, 0, { ai: {} }), step = () => pickGunMark(gun, sim.boss, sim, DT, within(500));
  step();
  sim.wing[0].flight.position.set(480, 0, 0);
  step();
  assert.equal(gun.ai.quarry, sim.wing[0]);
  for (let t = 0; t < REPICK; t += DT) step();
  assert.equal(gun.ai.quarry, null, 'then it weighs them again');
  sim.wing[0].flight.position.set(100, 0, 0);
  for (let t = 0; t < REPICK + DT; t += DT) step();
  sim.wing[0].alive = false;
  step();
  assert.equal(gun.ai.quarry, null);
});

test('harm is half forgotten in FORGETS seconds', () => {
  const { boss } = scene();
  noteHarm(boss, 0, 100, 0);
  noteHarm(boss, 10, 50, FORGETS);
  assert.ok(Math.abs(harmShare(boss, 0, FORGETS) - 0.5) < 1e-9);
  assert.equal(harmShare(boss, 7, FORGETS), 0);
});

test('alone, no boss chooses, draws or marks anything', () => {
  for (const boss of BOSSES) {
    const sim = bossFight(boss, { seed: 3 });
    for (let i = 0; i < 40 / DT && sim.boss?.alive; i++) {
      sim.step(DT, pilot(sim));
      for (const e of sim.enemies) assert.ok(!e.ai?.marks && !(sim.boss && e.mount?.host === sim.boss && e.ai?.quarry), `${boss}'s ${e.role}`);
      for (const ev of sim.drainEvents()) assert.ok(!('mate' in ev), `${boss}: ${ev.type}`);
    }
    assert.equal(sim.bossDraws.next(), createRng(sim.seed).fork('boss quarry').next(), boss);
  }
});

const WARNINGS = new Set(['gunsLaid', 'beamCharge', 'railCharge', 'railLock', 'lungeTell', 'leviathanCharge', 'spewGather']);

test('with a squadron every boss fires at it as well as at you, and a warning says whose it is', () => {
  for (const boss of BOSSES) {
    let yours = 0, theirs = 0, hurt = 0;
    for (const seed of [1, 2]) {
      const r = flyBoss({ boss, hands: 'average', seconds: 60, seed, number: 8, wing: 3, mates: 3, watch(sim, events) {
        for (const e of sim.enemies) {
          if (sim.boss && e.mount?.host === sim.boss && e.role === 'turret' && e.alive) e.ai.quarry ? theirs++ : yours++;
          for (const m of Object.values(e.ai?.marks ?? {})) if (m.held) m.on ? theirs++ : yours++;
        }
        for (const ev of events) {
          if (!WARNINGS.has(ev.type)) continue;
          if (ev.mate) assert.ok(sim.wing.some((w) => w.id === ev.mate), `${ev.type} names a wingman`);
          const { centre } = messageFor(ev, sim) ?? {};
          if (ev.mate) assert.ok(!centre, `${ev.type} for a wingman puts nothing in your way`);
          else if (['beamCharge', 'railCharge', 'leviathanCharge'].includes(ev.type)) assert.ok(centre, `${ev.type} for you is told`);
        }
      } });
      hurt += r.hurt;
    }
    if (boss !== 'leviathan') assert.ok(hurt > 0, `${boss} hurts the squadron`);
    if (yours + theirs > 0) assert.ok(yours > 0, `${boss} never leaves you out (${yours} to ${theirs})`);
  }
});

test('a Dreadnought\'s broadside warns only the one it is laid on', () => {
  const sim = scene(), dread = { ai: { marks: {}, broadsides: { right: { from: 10 }, left: { from: Infinity } } } };
  dread.ai.marks.right = { on: sim.wing[0], held: true };
  assert.equal(broadsideWarns(dread, 10 - WARN / 2), false);
  dread.ai.marks.right.on = null;
  assert.equal(broadsideWarns(dread, 10 - WARN / 2), true);
  assert.equal(broadsideWarns(dread, 11), false);
});

/** A squadron sector whose one wingman left is held `at` off the boss, the rest gone, and you far away. */
function oneMate(boss) {
  const sim = bossSim({ boss, number: 8, wing: 3, mates: 3, seed: 1 });
  sim.wing.splice(1);
  sim.player.flight.position.copy(sim.boss.flight.position).add(new Vector3(0, 900, 0));
  return { sim, w: sim.wing[0], b: sim.boss };
}
const health = (s) => s.dmg.hull + s.dmg.shield;

test('a rail shot and a blade hurt a wingman in their way', () => {
  const { sim, w, b } = oneMate('ironmaw');
  const from = w.flight.position.clone().add(new Vector3(100, 0, 0));
  const had = health(w);
  sim.fireRail(b, from, new Vector3(-1, 0, 0), { reach: 300, width: 5, damage: 20 });
  const railed = health(w);
  assert.ok(railed < had);
  sim.act(Object.assign(b.parts.find((p) => p.role === 'saw'), { alive: true }), 'throw');
  let blade = null;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'blade') blade = o; });
  blade.pos.copy(w.flight.position); // the step it reaches them
  sim.step(DT, controls(sim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'bladeHit'));
  assert.ok(health(w) < railed);
});

test('left to its squadron by a pilot who only sits far off, a boss is still there at the end', () => {
  for (const boss of ['carrier', 'maelstrom']) {
    const r = flyBoss({ boss, hands: 'away', seconds: 150, seed: 2, number: 8, wing: 3, mates: 3 });
    assert.ok(r.down === null && r.left > 0.6, `${boss}: ${(100 * r.left).toFixed(0)}% left`);
  }
});
