// The old guard's lamp (sim/guardhelp.js): badly hurt, Amos Hale may come, once a run; he holds the post for you, backs up what you
// fight, throws his flares at what is after you, speaks in the comms and jumps away after his minute, driven off and never lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { sideQuarry } from '../src/sim/ai.js';
import { GUARD_LINES, cleanSaid, drawLine } from '../src/sim/guardlines.js';
import { HELP, lampOf } from '../src/sim/guardhelp.js';
import { arriving } from '../src/sim/hyperspace.js';
import { GUN, POST, postTurns } from '../src/sim/oldguard.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { guardComes } from '../src/sim/storyrelics.js';
import { bankVoyage, mergeVoyage, voyageAfter } from '../src/sim/voyage.js';
import { createSim } from '../src/sim/world.js';
import { messageFor } from '../src/ui/messages.js';
import { createRng } from '../src/core/rng.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { capitalPerks } from '../src/sim/capitalstate.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { rivalOf } from './rivalkit.js';
import { flying, launched } from './battlekit.js';
import { DT, controls } from './simkit.js';

const killsLogged = (sim) => Object.values(sim.pilotLog).reduce((n, l) => n + (l.kills ?? 0), 0);

const typed = (events, type) => events.filter((e) => e.type === type);
const said = (events) => typed(events, 'callout').filter((e) => e.what === 'oldguard').map((e) => e.text);
const VOYAGE = { heard: 16, done: 4, rank: 8, opened: 0, openedIn: 0, waiting: [], relic: 'lamp' };
/** Sector `number` of a run with the lamp, he coming as sure as `sure`; nobody in it but whom a test puts there. */
function lampSim({ seed = 3, number = 6, sure = true, voyage = {}, ...of } = {}) {
  const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], []), sector: number, planet: false, twist: null, boss: null, capital: null, battle: null, territory: fillTerritory('open', 'compact'), mix: { kind: 'solo', wing: 0 }, voyage: { ...VOYAGE, ...voyage }, ...of };
  const options = sectorOptions(run), { lamp } = options.sector, sim = createSim({ ...options, sector: { ...options.sector, ...(lamp && { lamp: { ...lamp, sure } }) } });
  return { sim, run };
}
const hull = (sim, share) => { sim.player.dmg.hull = share * sim.player.dmg.hullMax; };
/** `seconds` flown, or until `until`; you take no harm, and whoever the sector sends is taken out again unless `keep`. */
function fly(sim, seconds, { until = () => false, each = () => {}, keep = false } = {}) {
  const events = [];
  for (let t = 0; t < seconds && !until(sim); t += DT) {
    if (!keep) for (const e of sim.enemies) if (!e.test) e.alive = false;
    each(sim, t);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const here = (sim) => sim.helper && !arriving(sim.helper);
/** Him with you, your hull well again. */
function brought(of) {
  const { sim, run } = lampSim(of);
  sim.invincible = true;
  hull(sim, 0.2);
  const events = fly(sim, 12, { until: here });
  assert.ok(here(sim), 'he came');
  return { sim, run, events, w: sim.helper };
}
/** An enemy of `role` at `at` from you, a test's own. */
function foe(sim, role, at) {
  const [e] = sim.spawnGroup(role, new Vector3(...at).add(sim.player.flight.position), 1, sim.player.flight.quaternion.clone());
  e.test = true;
  e.arrival = 0;
  return e;
}
const youHit = (sim) => sim.guardHelp.youHit();

test('your hull under a quarter he comes after two seconds, coming in where you see him, says so in the comms and is nobody\'s wingman', () => {
  const { sim } = lampSim();
  hull(sim, 0.3);
  fly(sim, 4);
  assert.equal(sim.helper, null, 'not at three tenths');
  hull(sim, 0.24);
  assert.equal(fly(sim, HELP.after - 0.1).filter((e) => e.type === 'spawn' && e.ship.guard).length, 0);
  const events = fly(sim, 0.2), w = sim.helper;
  assert.ok(w.guard && w.plan.design === 'oldguard-free');
  const off = w.flight.position.clone().sub(sim.player.flight.position), nose = new Vector3(0, 0, -1).applyQuaternion(sim.player.flight.quaternion);
  assert.ok(off.length() < 110 && off.angleTo(nose) < 0.5, `${off.length()} off, ${off.angleTo(nose)} round`);
  assert.equal(said(events).length, 1);
  const line = typed(events, 'callout')[0];
  assert.equal(line.name, 'Amos Hale');
  assert.ok(GUARD_LINES.some((l) => l.when === 'arrives' && l.text === line.text));
  const shown = messageFor(line, sim);
  assert.ok(shown.voice && !shown.centre && !shown.turn, 'in the comms');
  assert.ok(!sim.roll.includes(w), 'on no roll');
});

test('one in two: some runs he comes and some he does not, and there is another chance only once you are back over a half', () => {
  const came = Array.from({ length: 30 }, (_, i) => {
    const { sim } = lampSim({ seed: i + 1, sure: false });
    hull(sim, 0.2);
    fly(sim, 2.5);
    return sim.helper !== null;
  }), n = came.filter(Boolean).length;
  assert.ok(n >= 8 && n <= 22, `${n} of 30`);
  const again = (heal) => {
    const { sim } = lampSim({ seed: came.indexOf(false) + 1, sure: false });
    for (let i = 0; i < 12 && !sim.helper; i++) {
      hull(sim, 0.2);
      fly(sim, 2.2);
      hull(sim, heal);
      fly(sim, 0.1);
    }
    return sim.helper !== null;
  };
  assert.equal(again(0.45), false);
  assert.equal(again(0.55), true);
});

test('once a run: the run carries that he came, a chance spent and what he has said', () => {
  const { sim, run } = brought(), next = voyageAfter(run, sim);
  assert.equal(next.lamp.came, true);
  assert.equal(next.amos.length, 1);
  const later = lampSim({ seed: 9, voyage: next }).sim;
  hull(later, 0.1);
  fly(later, 6);
  assert.equal(later.helper, null);
  const banked = bankVoyage({ heard: 16, done: 4 }, next);
  assert.deepEqual(banked, { heard: 16, done: 4, amos: next.amos });
  assert.deepEqual(mergeVoyage(JSON.parse(JSON.stringify(banked))), banked);
  assert.deepEqual(lampOf(banked), { came: false, armed: true, said: next.amos });
});

test('he flies near you, before you, while there is nobody to fight; and holding the post he stands between you and whom he holds it against', () => {
  const { sim, w } = brought();
  const off = new Vector3(), nose = new Vector3();
  const near = (s) => { off.subVectors(s.helper.flight.position, s.player.flight.position); return [off.length(), off.angleTo(nose.set(0, 0, -1).applyQuaternion(s.player.flight.quaternion))]; };
  let worst = [0, 0];
  fly(sim, 6);
  fly(sim, 6, { each: () => { const n = near(sim); worst = worst.map((x, i) => Math.max(x, n[i])); } });
  assert.ok(worst[0] < 100 && worst[1] < 1.1, `at most ${worst[0].toFixed(0)} off and ${worst[1].toFixed(2)} round`);
  const e = foe(sim, 'strafer', [0, 40, -320]), at = e.flight.position.clone();
  Object.assign(sim.hurtYou, { by: e.id, at: sim.time });
  sim.player.target = e;
  w.guarding.wait = 0;
  let stood = 0, held = 0;
  fly(sim, 9, { each: () => {
    e.flight.position.copy(at);
    e.dmg.hull = e.dmg.hullMax;
    youHit(sim);
    sim.hurtYou.at = sim.time;
    if (w.guarding.left <= 0 || w.guarding.left > POST.lasts - 2.5) return;
    held++;
    const you = sim.player.flight.position, line = at.clone().sub(you), along = w.flight.position.clone().sub(you).dot(line) / line.lengthSq();
    if (along > 0 && along < 1 && w.flight.position.distanceTo(you) < 160) stood++;
  } });
  assert.ok(held > 0 && stood > 0.8 * held, `between them ${stood} of ${held} steps`);
});

test('over a planet he comes in level with the ground well under him however you dive, and flies his minute without meeting it, his star up or not', () => {
  for (const [seed, dive] of [[97, -1.4], [2425, 0.2], [5, -0.7]]) {
    const { sim } = lampSim({ seed: 3, sectorSeed: seed, planet: true, leg: 'surface', number: 7 }), f = sim.player.flight;
    assert.ok(sim.terrain);
    sim.invincible = true;
    f.position.y = sim.terrain.surfaceAt(f.position.x, f.position.z) + 150;
    f.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), dive);
    hull(sim, 0.2);
    fly(sim, 5, { until: (s) => s.helper });
    const w = sim.helper, up = (at) => at.y - sim.terrain.surfaceAt(at.x, at.z);
    assert.ok(Math.abs(w.flight.velocity.y) < 1 && up(w.flight.position) > 30, `level, ${up(w.flight.position)} up`);
    let low = Infinity;
    const events = fly(sim, 55, { each: () => { if (sim.helper) low = Math.min(low, up(w.flight.position) - w.radius); w.guarding.wait = Math.min(w.guarding.wait, 4); } });
    assert.ok(low > 0 && w.dmg.hull === w.dmg.hullMax && !said(events).some((t) => GUARD_LINES.some((l) => l.when === 'driven' && l.text === t)), `seed ${seed}: ${low} over the ground`);
  }
});

test('his star slows his turning, but never as he climbs away from the ground', () => {
  const { sim, w } = brought(), c = { pitch: 1, yaw: 1 };
  w.guarding.open = 1;
  assert.equal(postTurns(w, c, sim.time).pitch, POST.turns);
  w.climbOut.until = sim.time + 1;
  assert.equal(postTurns(w, c, sim.time).pitch, 1);
});

test('whatever you fly he is as fast as you and a quarter more, so that he can keep beside you', () => {
  const { sim, w } = brought();
  assert.ok(w.params.maxSpeed >= 1.25 * sim.player.params.maxSpeed - 1e-9, `${w.params.maxSpeed} to your ${sim.player.params.maxSpeed}`);
});

test('in a fleet battle, badly hurt or driven off, he never goes aboard your capital: he stays his minute or says he must go, and is gone', () => {
  for (const share of [0.3, 0]) {
    const sim = createSim({
      seed: 3, environment: 'belt', loadout: mergeLoadout({}), ship: flying('compact', 5),
      sector: { number: 8, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival: 'hegemony' }, territory: { kind: 'rival', sides: ['hegemony'], wing: 0 }, squadron: [], hires: [], yours: capitalPerks({ broken: [], levels: {}, own: [] }), lamp: { came: false, armed: true, said: [], sure: true } },
    });
    sim.invincible = true;
    launched(sim);
    hull(sim, 0.2);
    fly(sim, 12, { until: here, keep: true });
    const w = sim.helper;
    assert.ok(w);
    Object.assign(w.dmg, { shield: 0, hull: share * w.dmg.hullMax });
    if (!share) sim.guardHelp.drivenOff();
    const events = fly(sim, share ? HELP.stays + 8 : 8, { keep: true, each: () => { if (w.alive && !w.leaving) w.dmg.hull = share * w.dmg.hullMax; } });
    assert.equal(events.filter((e) => ['allyRetreat', 'allyDocked', 'allyLaunched'].includes(e.type) && e.callsign === w.callsign).length, 0);
    assert.ok(!w.alive && sim.helper === null && !sim.wing.some((x) => x.guard), 'he has gone');
  }
});

test('driving him off is nobody\'s kill, however often he is hit as he goes', () => {
  const { sim, w } = brought(), pilot = sim.spawnRival(rivalOf({ tier: 'veteran', kit: { primary: 'pulse', secondaries: [], module: null, shield: 'standard', level: 3 } }), sim.player.flight.position.clone().add(new Vector3(0, 60, -500)));
  pilot.test = true;
  const events = fly(sim, 2, { each: () => {
    w.dmg.shield = 0;
    if (w.alive) sim.projectiles.spawn({ pos: w.flight.position.clone().add(new Vector3(0, 10, 0)), vel: w.flight.velocity.clone().add(new Vector3(0, -300, 0)), damage: 1e5, owner: 'enemy', side: 'rogue', source: pilot.id, life: 1, radius: 1 });
  } });
  assert.ok(w.leaving && said(events).length === 1, 'driven off, and says it once');
  assert.equal(typed(events, 'kill').length + typed(events, 'wingLost').length, 0);
  assert.equal(killsLogged(sim), 0);
});

test('the chance he took is there again if the sector ends before he could come', () => {
  const { sim } = lampSim();
  hull(sim, 0.2);
  fly(sim, 1);
  assert.deepEqual(sim.guardHelp.carried.lamp, { came: false, armed: true });
  fly(sim, 4, { until: (s) => s.helper });
  assert.deepEqual(sim.guardHelp.carried.lamp, { came: true, armed: false });
});

test('without the lamp fitted there is nothing of him', () => {
  const { sim, run } = lampSim({ voyage: { relic: null } });
  assert.ok(!guardComes(run.voyage));
  assert.deepEqual([sim.guardHelp, sim.helper, sectorOptions(run).sector.lamp], [null, null, undefined]);
});

test('he holds the post: small enemies near him that were after you turn on him, and no boss, great ship or one you are one on one with', () => {
  const { sim, w } = brought();
  const near = foe(sim, 'dart', [0, 40, -200]), far = foe(sim, 'dart', [0, 0, -900]), big = foe(sim, 'frigate', [0, 200, -300]);
  let post = 0, turned = false;
  const events = fly(sim, 3, { each: () => {
    youHit(sim);
    if (w.guarding.left <= 0) return;
    post += DT;
    turned ||= sideQuarry(near, sim) === w;
    assert.notEqual(sideQuarry(big, sim), w);
    if (far.flight.position.distanceTo(w.flight.position) > POST.draws) assert.notEqual(sideQuarry(far, sim), w);
  } });
  assert.equal(typed(events, 'holdPost').length, 1, 'at once');
  assert.ok(post > 2 && turned);
  near.terms = 'single';
  assert.notEqual(sideQuarry(near, sim), w);
  w.guarding.left = 0;
  near.terms = null;
  assert.notEqual(sideQuarry(near, sim), w, 'only while it is held');
});

test('he fires his great gun, its rails alight before each slug, while you fight; and on nobody once you have hit nothing for eight seconds', () => {
  const { sim, w } = brought();
  foe(sim, 'gunboat', [0, 0, -260]);
  const at = () => { for (const e of sim.enemies) if (e.test) Object.assign(e.dmg, { hull: e.dmg.hullMax }); };
  const lit = [], shots = [];
  const took = (seconds, hits) => fly(sim, seconds, { each: () => { at(); if (hits) youHit(sim); } }).filter((e) => e.id === w.id);
  for (let t = 0; t < 30; t += DT) {
    for (const e of took(DT / 2, true)) if (e.type === 'glint') lit.push(sim.time); else if (e.type === 'shot') shots.push(sim.time);
  }
  assert.ok(shots.length >= 4, `${shots.length} slugs`);
  shots.forEach((s, i) => assert.ok(Math.abs(s - lit[i] - GUN.glint) < 2 * DT));
  took(HELP.quiet + 0.5, false);
  w.guarding.wait = 0;
  const quiet = fly(sim, 8, { each: () => { at(); Object.assign(sim.hurtYou, { by: sim.enemies.find((e) => e.test).id, at: sim.time }); } });
  assert.ok(typed(quiet, 'holdPost').length === 1, 'he holds the post for you all the same');
  assert.equal(quiet.filter((e) => e.id === w.id && (e.type === 'shot' || e.type === 'missile')).length, 0);
});

test('his flares meet missiles that are after you', () => {
  const missiles = (lamp) => {
    const { sim } = lamp ? brought() : lampSim({ voyage: { relic: null } });
    sim.invincible = true;
    const p = sim.player.flight, from = p.position.clone().add(new Vector3(0, 0, 260).applyQuaternion(p.quaternion));
    if (lamp) sim.helper.flight.position.copy(p.position).add(new Vector3(60, 0, 0));
    for (let i = 0; i < 3; i++) sim.ordnance.spawn({ kind: 'missile', pos: from.clone().add(new Vector3(8 * i, 0, 0)), vel: p.position.clone().sub(from).setLength(150), damage: 20, owner: 'enemy', side: 'rogue', life: 8, speed: 150, turnRate: 2, radius: 1, target: sim.player, targetId: sim.player.id, source: -1 });
    const events = fly(sim, 6);
    return { thrown: typed(events, 'flares').filter((e) => e.owner === 'wing').length, met: typed(events, 'ordnanceHit').filter((e) => e.targetId === null).length };
  };
  const without = missiles(false), { thrown, met } = missiles(true);
  assert.equal(without.met, 0);
  assert.ok(thrown === 1 && met >= 2, `${thrown} thrown, ${met} met`);
});

test('after his minute he says a word and jumps; with no hull left he says so and goes, and is never lost', () => {
  const { sim, w } = brought();
  const t = sim.time;
  const events = fly(sim, 70, { until: () => !sim.helper });
  assert.ok(Math.abs(sim.time - t - HELP.stays) < HELP.goes + 2, `${sim.time - t}`);
  assert.equal(typed(events, 'wingOut').length, 1);
  assert.equal(typed(events, 'wingDown').length, 0);
  const kinds = said(events).map((x) => GUARD_LINES.find((l) => l.text === x).when);
  assert.deepEqual(kinds, ['beside', 'leaves']);
  assert.equal(sim.wing.includes(w), false);
  const other = brought(), lost = other.sim.wingLost;
  other.sim.projectiles.spawn({ pos: other.w.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -300, 0).add(other.w.flight.velocity), damage: 1e6, owner: 'enemy', side: 'rogue', life: 1, radius: 1 });
  const down = fly(other.sim, HELP.goes + 1, { until: () => !other.sim.helper });
  assert.equal(GUARD_LINES.find((l) => l.text === said(down)[0]).when, 'driven');
  assert.deepEqual([typed(down, 'explode').length, typed(down, 'wingDown').length, other.sim.wingLost, typed(down, 'wingOut').length], [0, 0, lost, 1]);
});

test('no line of his comes back until all of its kind are said', () => {
  const told = new Set(), rng = createRng(4), n = GUARD_LINES.filter((l) => l.when === 'arrives').length;
  assert.equal(GUARD_LINES.length, 28);
  const first = Array.from({ length: n }, () => drawLine(told, 'arrives', rng));
  assert.equal(new Set(first).size, 18);
  drawLine(told, 'arrives', rng);
  assert.equal(told.size, 1);
  assert.deepEqual(cleanSaid([3, 3, -1, 99, 'x', 5]), [3, 5]);
  assert.deepEqual(cleanSaid(null), []);
});

test('not while you are one on one, nor in the last watch; the chance waits', () => {
  const { sim } = lampSim();
  const e = foe(sim, 'dart', [0, 0, -400]);
  e.terms = 'single';
  hull(sim, 0.2);
  fly(sim, 4);
  assert.equal(sim.helper, null);
  e.terms = null;
  fly(sim, 2.5);
  assert.ok(sim.helper);
  assert.equal(lampSim({ mix: { kind: 'lastwatch', wing: 0 } }).sim.guardHelp, null);
});

test('the same seed goes the same way', () => {
  const end = () => { const { sim } = lampSim({ sure: false, seed: 5 }); sim.invincible = true; hull(sim, 0.2); fly(sim, 25, { keep: true }); return [sim.helper?.flight.position.toArray(), sim.time, sim.kills]; };
  assert.deepEqual(end(), end());
});
