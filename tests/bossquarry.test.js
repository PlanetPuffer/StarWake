// Whom a boss's fire is for (docs/superpowers/specs/2026-12-24-boss-quarry-design.md): the rule itself, that a boss fights
// you alone exactly as it did, that a squadron draws its share, and that a warning says whose it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FORGETS, GAP, MAKES_UP, REPICK, SHARE, harmShare, harmer, holdMark, markFor, mateOf, noteHarm, pickGunMark, restAfter, showsTill, spend, warned } from '../src/sim/bossquarry.js';
import { NEAR_REACH, WARN, broadsideWarns, shellLife } from '../src/sim/dreadnought.js';
import { gunPoint } from '../src/sim/pivots.js';
import { createRng } from '../src/core/rng.js';
import { TORPEDO } from '../src/sim/arsenalfight.js';
import { DOORS, JAM_EVERY, MISSILE, OPENS, RELOAD, SHUT } from '../src/sim/launchdoors.js';
import { dangerous, incomingMissiles } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { bossFight } from './benchkit.js';
import { pilot } from './bosskit.js';
import { bossSim, flyBoss } from './bossquarrykit.js';
import { RAY } from '../src/sim/devilfishattacks.js';
import { DT, controls, inPhase, landed } from './simkit.js';

const BOSSES = ['carrier', 'dreadnought', 'devilfish', 'maelstrom', 'ovarch', 'prism', 'ironmaw', 'arsenal', 'stormfort'];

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
  assert.equal(restAfter(boss, 'lance', 6, 0), 6);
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
  for (let seed = 1; seed < 200; seed++) {
    const sim = scene({ ...options, seed });
    if (markFor(sim.boss, sim, 'lance', { seen: true, may: within(500) }) !== sim.player) return sim;
  }
  throw new Error('no attack ever goes for a wingman');
}

test('its mark is kept from its warning to its end, and what follows one on a wingman comes sooner', () => {
  const sim = onMate({ mates: [300, 400] }), { boss, wing } = sim;
  holdMark(boss, 'lance', 0);
  assert.equal(mateOf(boss, 'lance'), wing[0]);
  assert.ok(warned(boss, wing[0], 0) && !warned(boss, wing[1], 0));
  wing[0].flight.position.set(450, 0, 0);
  assert.equal(markFor(boss, sim, 'lance', { seen: true, may: within(500), held: true }), wing[0], 'farther off, still theirs');
  wing[0].alive = false;
  assert.equal(mateOf(boss, 'lance'), wing[0], 'and never handed to you, or to another, half way');
  assert.equal(restAfter(boss, 'lance', 6, 5, 2), 2, 'its warning\'s length, not its whole rest');
  spend(boss, 'lance');
  assert.equal(mateOf(boss, 'lance'), null);
  assert.ok(!warned(boss, wing[0], 0));
});

test('a ring drawn for a wingman tells them till it bursts, whoever the next shell is for', () => {
  const sim = onMate(), { boss, wing } = sim;
  showsTill(boss, 'lance', 0.8);
  spend(boss, 'lance');
  assert.ok(warned(boss, wing[0], 0.7) && !warned(boss, wing[0], 0.9));
});

test('the time an attack on a wingman took in your place is made up from the rests after yours', () => {
  const sim = onMate(), { boss, player } = sim;
  const rest = (time) => { const s = restAfter(boss, 'lance', 6, time); spend(boss, 'lance'); return s; };
  holdMark(boss, 'lance', 0);
  assert.equal(rest(4), GAP); // it took 4 s, and a rest of GAP
  boss.ai.marks.lance.wing = false; // yours, and the next two
  for (const left of [6 * (1 - MAKES_UP), 6 - (4 + GAP - 6 * MAKES_UP), 6]) {
    assert.equal(markFor(boss, sim, 'lance', { seen: true, may: within(500) }), player);
    assert.ok(Math.abs(rest(4) - left) < 1e-9, `${left}`);
    boss.ai.marks.lance.wing = false;
  }
});

test('an attack given up because a wingman got away is yours next', () => {
  const sim = onMate(), { boss, wing, player } = sim, ask = (held) => markFor(boss, sim, 'lance', { seen: true, may: within(500), held });
  ask(true);
  wing[0].flight.position.set(900, 0, 0);
  assert.equal(ask(true), null);
  wing[0].flight.position.set(100, 0, 0);
  spend(boss, 'lance');
  assert.equal(ask(false), player, 'spent or not');
  spend(boss, 'lance');
  assert.ok(attacks(sim, 200) > 20, 'and then as ever');
});

test("what one of a Prism's three owes you, those left make up", () => {
  const sim = onMate(), { boss } = sim, part = (id) => ({ ...ship(id, 0), ai: {}, mount: { host: boss } });
  restAfter(boss, 'lance', 6, 0); // the whole Prism's, in your place, as it shatters
  const s = part(50);
  s.ai.marks = { lance: { ...boss.ai.marks.lance, on: null, wing: false, spared: false } };
  assert.equal(restAfter(s, 'lance', 6, 0), 6 - GAP);
  assert.equal(restAfter(s, 'lance', 6, 0), 6);
});

test('one that goes for a wingman with you out of its reach leaves it ready for you, and the next such one waits its rest', () => {
  const sim = scene({ you: 900 }), { boss, wing, player } = sim, ask = (held = false) => markFor(boss, sim, 'lance', { seen: true, may: within(500), held });
  assert.equal(ask(), wing[0]);
  assert.equal(ask(true), wing[0]);
  sim.time = 2; // you come into reach with it lit: from here on it costs you
  player.flight.position.set(300, 0, 0);
  assert.equal(ask(true), wing[0], 'it does not turn on you');
  sim.time = 3;
  assert.equal(restAfter(boss, 'lance', 6, sim.time), GAP);
  assert.equal(boss.owed.lance, 1);
  spend(boss, 'lance');
  boss.ai.marks.lance.wing = false;
  assert.equal(ask(), player, 'ready for you');
  player.flight.position.set(900, 0, 0);
  sim.time = 8.9;
  assert.equal(ask(), null, 'not for them');
  sim.time = 9.1;
  assert.equal(ask(), wing[0]);
});

test('a mark is kept from the very step its warning is lit, whoever comes into reach in it', () => {
  const sim = onMate(), { boss, wing, player } = sim, ask = (held) => markFor(boss, sim, 'lance', { seen: true, may: within(500), held });
  wing[0].flight.position.set(900, 0, 0);
  assert.equal(ask(false), player, 'no wingman in reach: yours, and lit now');
  wing[0].flight.position.set(100, 0, 0);
  assert.equal(ask(true), player);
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

test("a carrier's escorts turn on whoever has done it the most harm, of those a boss goes for", () => {
  const sim = scene({ mates: [150, 200] }), [a, b] = sim.wing;
  assert.equal(harmer(sim.boss, sim), null, 'none done yet');
  noteHarm(sim.boss, sim.player.id, 50, 0);
  noteHarm(sim.boss, b.id, 80, 0);
  assert.equal(harmer(sim.boss, sim), b);
  b.alive = false;
  assert.equal(harmer(sim.boss, sim), sim.player);
  noteHarm(sim.boss, a.id, 90, 0);
  assert.equal(harmer(sim.boss, sim), a);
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

const WARNINGS = new Set(['gunsLaid', 'beamCharge', 'railCharge', 'railLock', 'spewGather']);

test('with a squadron every boss goes for it as well as for you, and a warning says whose it is', () => {
  const said = { yours: 0, theirs: 0 };
  let dodged = 0;
  for (const boss of BOSSES) {
    let yours = 0, theirs = 0; // its aimed attacks, each counted as it lights or looses
    for (const seed of [1, 2, 3]) {
      const marks = new Map();
      flyBoss({ boss, hands: 'average', seconds: 60, seed, number: 8, wing: 3, mates: 3, watch(sim, events) {
        for (const e of sim.enemies) {
          for (const [attack, m] of Object.entries(e.ai?.marks ?? {})) {
            const key = `${e.id} ${attack}`, was = marks.get(key);
            if (m.until > (was?.until ?? 0)) m.flies ? theirs++ : yours++; // picked and loosed in one step
            else if (was?.picked && !m.picked) was.on ? theirs++ : yours++;
            marks.set(key, { picked: m.picked, on: m.on, until: m.until });
          }
          for (const w of sim.wing) if (warned(e, w, sim.time) && w.flying?.dodge?.by === e.id && w.flying.dodge.left > 0) dodged++;
        }
        for (const ev of events) {
          if (ev.type === 'klaxon') ev.mate ? theirs++ : yours++; // a wave's mark is spent and the next taken in one step
          if (!WARNINGS.has(ev.type)) continue;
          said[ev.mate ? 'theirs' : 'yours']++;
          if (ev.mate) assert.ok(sim.wing.some((w) => w.id === ev.mate), `${ev.type} names a wingman`);
          const { centre, news } = messageFor(ev, sim) ?? {}, told = ['gunsLaid', 'beamCharge', 'railCharge'].includes(ev.type);
          if (ev.mate) {
            assert.ok(!centre, `${ev.type} for a wingman puts nothing in your way`);
            if (told) assert.ok(news.text.endsWith(` ON ${sim.wing.find((w) => w.id === ev.mate).callsign}`), 'the comms say whose it is');
          }
          else if (['beamCharge', 'railCharge'].includes(ev.type)) assert.ok(centre, `${ev.type} for you is told`);
        }
      } });
    }
    assert.ok(theirs > 0 && yours > 0, `${boss}: ${yours} yours, ${theirs} theirs`);
  }
  assert.ok(said.yours > 0 && said.theirs > 0, `warnings: ${said.yours} yours, ${said.theirs} theirs`);
  assert.ok(dodged > 0, 'they jink from what is lit for them');
});

test("after a lance at a wingman the Prism's next comes at once", () => {
  let over = null, met = 0;
  for (const seed of [1, 2, 3]) {
    over = null;
    flyBoss({ boss: 'prism', hands: 'average', seconds: 60, seed, number: 8, wing: 3, mates: 3, watch(sim) {
      const b = sim.boss, m = b?.ai.marks?.lance;
      if (!b?.alive || b.phase > 1 || b.dmg.staying?.seal > 0) return void (over = null);
      if (b.ai.aims > 0) {
        assert.equal(dangerous(b), !m.flies, 'your edge arrow warns of yours alone');
        if (over !== null && over.at !== null) {
          assert.ok(sim.time - over.at < GAP + 0.1, `${sim.time - over.at} s`);
          met++;
        }
        over = m.flies ? { at: null } : null;
      } else if (over?.at === null) over.at = sim.time;
    } });
  }
  assert.ok(met > 0);
});

test('a Dreadnought\'s broadside is for one ship from its warning on, and each has its whole warning', () => {
  for (const seed of [1, 2, 3, 4]) {
    const was = {};
    flyBoss({ boss: 'dreadnought', hands: 'average', seconds: 90, seed, number: 8, wing: 3, mates: 3, watch(sim) {
      if (!sim.boss?.alive) return;
      for (const [side, b] of Object.entries(sim.boss.ai.broadsides)) {
        const now = { from: b.from, on: sim.boss.ai.marks?.[side]?.on ?? null }, then = was[side];
        if (now.from < Infinity && now.from === then?.from) assert.equal(now.on, then.on, `${side} at ${sim.time}`);
        if (now.from < Infinity && now.from !== then?.from) assert.ok(now.from - sim.time > WARN - 2 * DT);
        was[side] = now;
      }
    } });
  }
});

test('a broadside for a wingman rests, reaches and flies by how far off they are, not you', () => {
  const { sim, w, b } = oneMate('dreadnought'), gun = b.parts.find((p) => p.role === 'broadside' && p.mount.offset.x > 0), right = b.ai.broadsides.right;
  sim.player.flight.position.copy(b.flight.position).addScaledVector(gun.mount.up, 200);
  w.flight.position.copy(b.flight.position).addScaledVector(gun.mount.up, 3 * NEAR_REACH);
  b.ai.marks = { right: { on: w, wing: true, spared: false, held: true, from: 0, flies: null, until: 0 } };
  Object.assign(right, { rest: 5, from: sim.time + 1, locked: false });
  sim.step(DT, controls(sim));
  assert.ok(Math.abs(5 - right.rest - DT / 3) < DT / 30, `${(5 - right.rest) / DT} of a step`);
  assert.ok(right.pos.distanceTo(w.flight.position) < 10, 'laid on them');
  for (let i = 0; i < 5; i++) sim.step(DT, controls(sim));
  assert.ok(shellLife(gun, 2) > 2.5, 'and its shells live to get there');
});

test('a beam or a charge at a wingman is no danger of yours at the screen\'s edge', () => {
  const [w] = scene().wing, at = (role, ai, attack) => [null, w].map((on) => dangerous({ role, ai: { mode: 'x', ...ai, marks: { [attack]: { on, held: true } } } }));
  assert.deepEqual(at('dreadnought', { beam: { mode: 'charge' } }, 'lance'), [true, false]);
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
  landed(sim.boss);
  sim.step(DT, controls(sim));
  sim.wing.splice(1);
  sim.player.flight.position.copy(sim.boss.flight.position).add(new Vector3(0, 900, 0));
  return { sim, w: sim.wing[0], b: sim.boss };
}
const health = (s) => s.dmg.hull + s.dmg.shield;

test('a rail shot and a blade hurt a wingman in their way, and the blade shatters on them', () => {
  const { sim, w, b } = oneMate('ironmaw');
  const from = w.flight.position.clone().add(new Vector3(100, 0, 0)), had = health(w);
  sim.fireRail(b, from, new Vector3(-1, 0, 0), { reach: 300, width: 5, damage: 20 });
  const railed = health(w);
  assert.ok(railed < had);
  const launcher = b.parts.find((p) => p.role === 'launcher');
  launcher.ai.from.copy(from);
  launcher.ai.dir.set(-1, 0, 0);
  sim.throwBlade(launcher);
  let blade = null;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'blade') blade = o; });
  for (let i = 0; i < 3; i++) {
    blade.pos.copy(w.flight.position); // the step it reaches them
    sim.step(DT, controls(sim));
  }
  assert.ok(health(w) < railed);
  assert.ok(!blade.alive || !(blade.damage > 0), 'spent');
});

test('flung debris strikes a wingman in its way, and breaks on the one it was flung at', () => {
  for (const meant of [true, false]) {
    const { sim, w } = oneMate('maelstrom'), p = sim.debris.pieces.find((x) => x.alive), had = health(w);
    Object.assign(p, { mode: 'flung', life: 5, mark: meant ? w : null });
    p.pos.copy(w.flight.position);
    p.vel.set(0, 0, 0);
    sim.step(DT, controls(sim));
    assert.ok(health(w) < had);
    assert.equal(p.alive, !meant);
  }
});

test('a missile goes off on a piece of debris, with a wing or none', () => {
  for (const wing of [0, 3]) {
    const sim = bossSim({ boss: 'maelstrom', number: 8, wing, mates: wing, seed: 1 });
    landed(sim.boss);
    sim.step(DT, controls(sim));
    const p = sim.debris.pieces.find((x) => x.alive), from = p.pos.clone().add(new Vector3(p.radius + 6, 0, 0));
    sim.ordnance.spawn({ kind: 'missile', owner: 'player', pos: from, vel: new Vector3(-400, 0, 0), dir: new Vector3(-1, 0, 0), speed: 400, turnRate: 0, damage: 5, life: 3, target: null });
    for (let i = 0; i < 6; i++) sim.step(DT, controls(sim));
    assert.ok(sim.drainEvents().some((e) => e.type === 'ordnanceHit'));
  }
});

test("the Ovarch's jets and ring, and a lunge, strike a wingman in their way", () => {
  const acid = oneMate('ovarch');
  Object.assign(acid.b.ai, { brood: Infinity, clutch: Infinity, burst: Infinity });
  let had = health(acid.w);
  Object.assign(acid.b.ai, { next: 0.1, pick: 'jets' });
  for (let i = 0; i < 180; i++) {
    acid.w.flight.position.set(0, 0, -100).applyQuaternion(acid.b.flight.quaternion).add(acid.b.flight.position); // ahead of its maw
    acid.w.flight.velocity.set(0, 0, 0);
    acid.sim.step(DT, controls(acid.sim));
  }
  assert.ok(health(acid.w) < had, 'burned by a jet');
  had = health(acid.w);
  Object.assign(acid.b.ai, { next: Infinity, burst: DT / 2 });
  for (let i = 0; i < 180; i++) {
    acid.w.flight.position.copy(acid.b.flight.position).add(new Vector3(0, 0, 150));
    acid.sim.step(DT, controls(acid.sim));
  }
  assert.ok(health(acid.w) < had, 'struck by its ring');
});

test('the harm a boss remembers is what each of you did to it', () => {
  let most = [0, 0];
  flyBoss({ boss: 'carrier', hands: 'average', seconds: 40, seed: 2, number: 8, wing: 3, mates: 3, watch(sim) {
    if (sim.boss) most = [sim.player, sim.wing.at(0)].map((s, i) => Math.max(most[i], s ? harmShare(sim.boss, s.id, sim.time) : 0));
  } });
  assert.ok(most[0] > 0 && most[1] > 0, String(most));
});

test('an Arsenal\'s wave is all for one ship, told as theirs, and the next comes sooner after a wingman\'s; you are warned of no missile of theirs', () => {
  const seen = { yours: 0, theirs: 0 };
  let after = 0;
  for (const seed of [1, 2, 3]) {
    let wave = null;
    const fresh = new Set();
    flyBoss({ boss: 'arsenal', hands: 'average', seconds: 50, seed, number: 5, wing: 3, mates: 3, watch(sim, events) {
      const b = sim.boss;
      if (!b?.alive) return;
      const loosed = [];
      sim.ordnance.forEachActive((o) => {
        const key = `${o.index} ${o.serial}`;
        if (o.kind === 'missile' && !o.torpedo && o.source === b.id && !fresh.has(key)) { fresh.add(key); loosed.push(o); }
      });
      if (b.ai.doors.phase === 3) return void (wave = null);
      for (const o of loosed) if (wave && o.target) assert.equal(o.target.id, wave.mate ?? sim.player.id, 'the whole wave');
      for (const m of incomingMissiles(sim)) assert.equal(m.missile.target, sim.player);
      const k = events.find((e) => e.type === 'klaxon');
      if (!k) return;
      if (wave?.mate && b.ai.doors.phase === wave.phase && wave.stood && k.frames.length > 0) { assert.ok(sim.time - wave.at < SHUT + 0.1, `${sim.time - wave.at}`); after++; }
      wave = { mate: k.mate ?? null, at: sim.time, phase: b.ai.doors.phase, stood: k.frames.length > 0 };
      k.mate ? seen.theirs++ : seen.yours++;
      if (k.mate && !k.first) assert.match(messageFor(k, sim).news.text, /^MISSILES ON /);
    } });
  }
  assert.ok(seen.yours > seen.theirs && seen.theirs > 0 && after > 0, JSON.stringify({ ...seen, after }));
});

test('no Arsenal wave opens over the last: each sends all its missiles, with one frame left, two at once or none', () => {
  for (const [left, phase, most] of [[1, 1, DOORS], [6, 2, 2 * DOORS], [0, 1, RELOAD.rounds]]) {
    const { sim, w, b } = oneMate('arsenal'), { doors } = b.ai, waves = [];
    doors.frames.forEach((f, i) => { if (i >= left) f.gone = true; });
    b.parts.forEach((p) => { if (p.role === 'frame' && p.mount.door >= left) p.alive = false; });
    b.dmg.hull = [1, 0.59][phase - 1] * b.dmg.hullMax;
    inPhase(b, phase);
    sim.invincible = true;
    for (let i = 0; i < 80 / DT; i++) {
      sim.player.flight.position.copy(b.flight.position).add(new Vector3(300, 0, 0));
      w.flight.position.copy(b.flight.position).add(new Vector3(300, 60, 0));
      w.dmg.hull = w.dmg.hullMax;
      sim.ordnance.forEachActive((o) => { if (o.life < MISSILE.life - 2) sim.ordnance.kill(o); }); // the cap is not what is tested
      sim.step(DT, controls(sim));
      for (const ev of doors.did) {
        if (ev.type === 'klaxon') waves.push({ mate: mateOf(b, 'doors') !== null, sent: 0 });
        else if (ev.type === 'launch') waves.at(-1).sent++;
      }
    }
    waves.pop();
    assert.ok(waves.some((v) => v.mate) && waves.some((v) => !v.mate));
    for (const v of waves) assert.equal(v.sent, most, `${left} frames, phase ${phase}: ${waves.map((x) => `${x.sent}${x.mate ? 't' : 'y'}`).join(' ')}`);
  }
});

test('an Arsenal\'s torpedo for a wingman goes after them, told in the comms alone, and yours follows at once', () => {
  const { sim, w, b } = oneMate('arsenal'), sent = [];
  inPhase(b, 2);
  b.dmg.hull = 0.59 * b.dmg.hullMax;
  sim.invincible = true;
  for (let i = 0; i < 120 / DT; i++) {
    sim.player.flight.position.copy(b.flight.position).add(new Vector3(300, 0, 0));
    w.flight.position.copy(b.flight.position).add(new Vector3(300, 60, 0));
    w.dmg.hull = w.dmg.hullMax;
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) {
      if (!ev.torpedo || ev.type !== 'missile') continue;
      let last = null;
      sim.ordnance.forEachActive((o) => { if (o.torpedo && (!last || o.life > last.life)) last = o; });
      assert.equal(last.target, ev.mate ? w : sim.player);
      const told = messageFor(ev, sim);
      ev.mate ? assert.ok(!told.centre && /^TORPEDO ON /.test(told.news.text)) : assert.equal(told, null);
      sent.push({ at: sim.time, mate: !!ev.mate });
    }
  }
  const k = sent.findIndex((t, i) => t.mate && sent[i + 1]);
  assert.ok(k >= 0 && sent.some((t) => !t.mate), JSON.stringify(sent));
  assert.ok(sent[k + 1].at - sent[k].at < TORPEDO.tell + 0.1);
});

test('an Arsenal\'s jammed doors send one at a wingman beside yours, not instead', () => {
  const { sim, w, b } = oneMate('arsenal'), at = new Map();
  let steps = 0;
  inPhase(b, 3);
  b.dmg.hull = 0.29 * b.dmg.hullMax;
  sim.invincible = true;
  for (; steps < 20 / DT; steps++) {
    sim.player.flight.position.copy(b.flight.position).add(new Vector3(300, 0, 0));
    w.flight.position.copy(b.flight.position).add(new Vector3(300, 60, 0));
    w.dmg.hull = w.dmg.hullMax;
    sim.step(DT, controls(sim));
    sim.ordnance.forEachActive((o) => { if (o.source === b.id && !o.torpedo && o.target) at.set(`${o.index} ${o.serial}`, o.target); });
  }
  const theirs = [...at.values()].filter((t) => t === w).length, yours = [...at.values()].filter((t) => t === sim.player).length;
  assert.ok(theirs > 0);
  assert.ok(yours >= Math.floor((20 - OPENS) / JAM_EVERY) - 2, `${yours} at you, ${theirs} at them`);
});

test('an Arsenal lays its lane at a wingman off its bow with you beside it, and says so in the comms alone', () => {
  const { sim, w, b } = oneMate('arsenal');
  let lane = null;
  sim.invincible = true;
  for (let i = 0; i < 9 / DT && !lane; i++) {
    b.flight.quaternion.identity();
    sim.player.flight.position.copy(b.flight.position).add(new Vector3(400, 0, 0));
    w.flight.position.copy(b.flight.position).add(new Vector3(0, 0, -400));
    w.dmg.hull = w.dmg.hullMax;
    sim.step(DT, controls(sim));
    lane = sim.drainEvents().find((e) => e.type === 'rocketLane') ?? null;
  }
  assert.equal(lane?.mate, w.id);
  assert.ok(warned(b, w, sim.time), 'they see it');
  const { centre, news } = messageFor(lane, sim);
  assert.ok(!centre && /^ROCKETS ON /.test(news.text));
});

test('left to its squadron by a pilot who only sits far off, a boss is still there at the end', () => {
  for (const boss of ['carrier', 'maelstrom', 'arsenal', 'ghost', 'ironmaw', 'droneswarm', 'organ', 'devilfish']) {
    const r = flyBoss({ boss, hands: 'away', seconds: 150, seed: 2, number: 8, wing: 3, mates: 3 });
    assert.ok(r.down === null && r.left > 0.6, `${boss}: ${(100 * r.left).toFixed(0)}% left`);
  }
});

test("a Swarm's command drones are left to you till you fight it yourself: your squad then clears its drones, and wins nothing alone", () => {
  for (const hands of ['away', 'back']) {
    let on = 0;
    const r = flyBoss({ boss: 'droneswarm', hands, seconds: 150, seed: 3, number: 5, wing: 3, mates: 3, watch: (sim) => { for (const w of sim.wing) if (w.mind.foe?.role === 'commanddrone') on++; } });
    assert.equal(on, 0, hands);
    assert.ok(r.down === null && r.left > 0.7, `${hands}: ${(100 * r.left).toFixed(0)}% left`);
  }
  let on = 0;
  flyBoss({ boss: 'droneswarm', hands: 'average', seconds: 60, seed: 3, number: 5, wing: 3, mates: 3, watch: (sim) => { for (const w of sim.wing) if (w.mind.foe?.role === 'commanddrone') on++; } });
  assert.ok(on > 0, 'with you in the fight they go for them too');
});

test("an Ironmaw's blades go for you, and sometimes for a squadmate, whom the comms name; its first burst says what they are", () => {
  const spins = [];
  flyBoss({
    boss: 'ironmaw', hands: 'average', seconds: 150, seed: 2, number: 8, wing: 3, mates: 3,
    watch: (sim, events) => { for (const e of events) if (e.type === 'bladeSpin') spins.push([e, messageFor(e, sim)]); },
  });
  const yours = spins.find(([e]) => !e.mate), mates = spins.filter(([e]) => e.mate);
  assert.equal(yours[1].news.text, 'BLADE LAUNCHERS ON BOTH SIDES · THEY HAVE TO RELOAD');
  assert.ok(spins.every(([e]) => e.first === (e === yours[0] ? true : undefined)), 'said once, at the first burst meant for you');
  assert.ok(mates.length > 0 && mates.length < spins.length, `${mates.length} of ${spins.length}`);
  for (const [, said] of mates) assert.match(said.news.text, /^BLADES ON /);
});

test("the Devilfish's horns shut on a wingman in their way, though they are for you, and may keep one of its own", () => {
  const { sim, w, b } = oneMate('devilfish'), had = health(w), fwd = new Vector3(0, 0, -120).applyQuaternion(b.flight.quaternion);
  const horns = (who, holds) => { b.ai.act = { what: 'horns', who, mode: 'do', t: RAY.horns.shuts - 0.001, side: 1, ghost: { position: who.flight.position.clone(), velocity: new Vector3(), turn: new Vector3() }, holds, snaps: 1, missed: 0, struck: new Set() }; };
  horns(sim.player, false);
  w.flight.position.copy(b.flight.position).add(fwd);
  sim.step(DT, controls(sim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'ray' && e.what === 'hit' && e.mate === w.id));
  assert.ok(health(w) < had);
  w.dmg.hull = w.dmg.hullMax;
  horns(w, true);
  w.flight.position.copy(b.flight.position).add(fwd.set(0, 0, -120).applyQuaternion(b.flight.quaternion));
  sim.step(DT, controls(sim));
  assert.equal(b.ai.caught?.who, w);
  w.alive = false; // lost in its hold
  for (let k = 0; k < 60; k++) sim.step(DT, controls(sim));
  assert.equal(b.ai.caught, null);
});
