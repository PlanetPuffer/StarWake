// The Bloom's assault and siege on your base fought in space (src/sim/basespace.js, spacepods.js): the Crescent with eight pods in its seats, how it lets them go, what
// shooting one there does, what a pod that gets down costs you, its beam at your satellite, and whom it hauls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SEATS } from '../src/gen/warships/crescent.js';
import { CRESCENT_PLAN } from '../src/gen/crescentplan.js';
import { drops, podsFor } from '../src/sim/baseattack.js';
import { CRUISER } from '../src/sim/basespace.js';
import { hullGap, hullPoint } from '../src/sim/boss.js';
import { RAIDER_FIRE } from '../src/sim/baseraiders.js';
import { LADEN } from '../src/sim/crescent.js';
import { GREAT_SHOT, SEARED } from '../src/sim/satellite.js';
import { LET_GO } from '../src/sim/spacepods.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls } from './simkit.js';
import { rosterRows } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { BASES, baseSim, usualAt } from './basefightkit.js';

const attack = (o = {}) => baseSim({ by: 'bloom', size: 'assault', kind: 'space', sector: 8, base: usualAt(o.sector ?? 8), ...o });
/** The base's ships and the raiders keep out of it. */
const alone = (f) => { for (const s of f.ships.ships) s.stun = 1e9; for (const e of f.fliers) e.alive = false; };
/** `sim` flown with you far off, `each` step, till `done(fight)`, `most` s at the longest; what was told. */
function go(sim, done, { most = 200, each = alone, away = true } = {}) {
  const told = [];
  for (let i = 0; i < most / DT && !done(sim.baseFight); i++) {
    if (away) sim.player.flight.position.set(0, 6000, 0);
    each(sim.baseFight, i * DT);
    sim.step(DT, controls(sim));
    told.push(...sim.drainEvents());
  }
  return told;
}
/** …nor do the pods that come from the dark. */
const offShip = (sim) => (f) => { alone(f); for (const k of f.landings) if (k.seat === undefined && k.ship.alive) shot(sim, k.ship, 1e6); };
const things = (f) => f.broken.filter((at) => !String(at).startsWith('ship')).length;
const seated = (f) => f.landings.filter((k) => (k.phase === 'seated' || k.phase === 'lights') && k.ship.alive);
/** `damage` by you on `ship`. */
const shot = (sim, ship, damage, at = ship.flight.position) => sim.projectiles.spawn({ pos: at.clone(), vel: new Vector3(0, 0, 1), damage, owner: 'player', life: 0.1, radius: 1, source: sim.player.id });
const here = (f) => f.cruiser && !(f.cruiser.arrival > 0);

test('what comes, by its size: twelve pods or eighteen, eight of them on the ship in its two waves', () => {
  const of = (s, size) => { const { each, waves, ship } = podsFor(s, size, createRng(1)); return [each, waves.map((w) => w.length), ship]; };
  assert.deepEqual([5, 6, 7, 8, 12].map((s) => of(s, 'assault')), [3, 4, 4, 6, 6].map((n) => [n, [4, 4, 4], [1, 2]]));
  assert.deepEqual(of(8, 'siege'), [6, [4, 4, 4, 3, 3], [1, 2]]);
  assert.deepEqual(of(5, 'raid'), [4, [3, 3], []]);
});

test('the first four are on their way as you arrive; it comes in a minute with a pod in each seat, half as tough again, and lets them go one by one from alternate horns, each at a time of its own', () => {
  const sim = attack({ seed: 4 }), went = [], fell = new Map();
  go(sim, () => false, { most: 12 });
  const { baseFight: f } = sim;
  assert.equal(f.landings.length, 4);
  assert.ok(f.landings.every((k) => k.phase === 'crosses' && k.gone > 0.2 * k.long && k.gone < 0.7 * k.long) && f.dropsLeft() === 12);
  go(sim, here, { most: 70, each: offShip(sim) });
  assert.ok(sim.time > CRUISER.at && sim.time < CRUISER.at + 6, `${sim.time}`);
  const c = f.cruiser, hard = sim.difficulty.hull;
  assert.equal(c, sim.crescent);
  assert.ok(Math.abs(c.dmg.hullMax - CRESCENT_PLAN.hull * LADEN.tough * hard) < 1e-6 && c.vital.every((p) => Math.abs(p.dmg.hullMax - 190 * LADEN.tough * hard) < 1e-6));
  assert.equal(seated(f).length, 8);
  assert.equal(c.wrecks.length, 0);
  const told = go(sim, (g) => g.dropsLeft() === 0, { most: 160, each(g) {
    alone(g);
    c.beam.next = 1e9;
    for (const k of seated(g)) { const off = k.ship.flight.position.distanceTo(hullPoint(c, new Vector3(...SEATS[k.seat].at), new Vector3())); assert.ok(Math.abs(off - 13) < 0.5, `${off}`); }
    for (const k of g.landings) if (k.seat !== undefined) { if (k.phase === 'crosses' && !fell.has(k)) { went.push([sim.time, k]); fell.set(k, sim.time); } else if (k.phase === 'past' && !k.took) k.took = sim.time - fell.get(k); }
  } });
  assert.equal(went.length, 8);
  went.slice(1).forEach(([, k], i) => assert.notEqual(SEATS[k.seat].horn, SEATS[went[i][1].seat].horn));
  const gaps = went.slice(1).map(([t], i) => t - went[i][0]);
  assert.ok(Math.min(...gaps) >= LET_GO.lit && new Set(gaps.map((g) => g.toFixed(2))).size === 7, `${gaps}`);
  assert.ok(Math.max(...gaps) > 12, `two shares with a breath between: ${gaps}`);
  for (const [t, k] of went) k.took ??= sim.time - t;
  for (const [, k] of went) assert.ok(k.took > 12 && k.took < 28, `${k.took}`);
  assert.equal(new Set(went.map(([, k]) => k.seat)).size, 8);
  assert.equal(told.filter((e) => e.type === 'dropshipPast' && e.pod).length, 8);
});

test('each that gets down takes a seventh of the tower and every second one breaks a thing; the seventh fells it', () => {
  const sim = attack({ seed: 2 });
  go(sim, (f) => f.landings.filter((k) => k.phase === 'past').length === 3, { most: 90 });
  const { baseFight: f } = sim;
  assert.ok(Math.abs(f.towerShare() - 4 / 7) < 1e-9);
  assert.equal(things(f), 1);
  go(sim, () => f.over, { most: 160 });
  assert.equal(f.over, 'fell');
  assert.equal(f.landings.filter((k) => k.phase === 'past').length, 7);
  const siege = attack({ seed: 2, size: 'siege' });
  go(siege, (g) => g.landings.some((k) => k.phase === 'past'), { most: 90 });
  assert.ok(Math.abs(siege.baseFight.towerShare() - 10 / 11) < 1e-9);
  const early = attack({ seed: 2, sector: 5 }); // with half as many in each it stands no more
  go(early, (g) => g.over, { most: 230 });
  assert.deepEqual([early.baseFight.over, early.baseFight.landings.filter((k) => k.phase === 'past').length], ['fell', 7]);
});

test('a pod shot in its seat is lost with all in it, its seat stays empty, and the ship takes the same harm', () => {
  const sim = attack({ seed: 4 });
  go(sim, here, { most: 70, each: offShip(sim) });
  const { baseFight: f } = sim, c = f.cruiser, [k] = seated(f), was = c.dmg.hull;
  shot(sim, k.ship, 30);
  go(sim, () => k.ship.dmg.hull < k.ship.dmg.hullMax, { most: 0.3 });
  assert.ok(Math.abs(was - c.dmg.hull - 30) < 1e-6, `${was - c.dmg.hull}`);
  shot(sim, k.ship, 1e3 * sim.difficulty.hull);
  go(sim, () => k.phase === 'broken', { most: 0.3 });
  assert.deepEqual([k.phase, k.broke, f.dropsLeft()], ['broken', 'seat', f.landings.filter((o) => o.phase === 'crosses').length + 7]);
  go(sim, (g) => g.dropsLeft() === 0, { most: 160 });
  assert.equal(f.landings.filter((o) => o.seat === k.seat).length, 1);
  assert.equal(f.landings.filter((o) => o.seat !== undefined && o.phase === 'past').length, 7);
});

test('after its beam has left it spent it lets none go for 20 s; and it counts as empty from the last one it lets go till all are down', () => {
  const sim = attack({ seed: 4, size: 'siege' }), lit = [];
  let spent = null, after = 0, bare = 0;
  go(sim, (f) => f.cruiser && seated(f).length === 0 && f.dropsLeft() === 0, { most: 330, each(f) {
    offShip(sim)(f);
    const c = f.cruiser;
    if (!c) return;
    if (c.beam.phase === 'spent') spent = sim.time;
    for (const k of f.landings) if (k.phase === 'lights' && !lit.includes(k)) {
      lit.push(k);
      if (spent !== null) { after++; assert.ok(sim.time - spent > LET_GO.gathers - 2 * DT, `${sim.time - spent}`); }
    }
    const up = f.landings.some((k) => k.phase === 'crosses' && k.ship.alive), left = seated(f).length;
    if (left > 0) assert.equal(c.laden.bare, false);
    else if (up && c.laden.bare) bare++;
  } });
  assert.ok(after > 0 && bare > 60, `${after} ${bare}`);
});

test('with three tenths of its hull shot off it by you it lets the rest go one every 3 s, breath or not, and fires at nobody till they are gone', () => {
  let most = 0;
  for (const seed of [2, 3, 4, 5, 6]) {
    const sim = attack({ seed }), went = [];
    go(sim, (f) => here(f) && f.cruiser.flight.position.length() < LET_GO.within[1], { most: 100 });
    const { baseFight: f } = sim, c = f.cruiser;
    go(sim, () => c.beam.phase === null, { most: 30 });
    c.laden.yours = LET_GO.hurt * c.dmg.hullMax;
    c.beam.next = 0;
    const n = seated(f).length;
    assert.ok(n > 3);
    go(sim, () => seated(f).length === 0, { most: 40, each(g) { alone(g); assert.equal(c.beam.phase, null); for (const k of g.landings) if (k.seat !== undefined && k.phase === 'crosses' && !went.includes(k)) { went.push(k); k.at0 = sim.time; } } });
    const gaps = went.slice(-n).slice(1).map((k, i) => k.at0 - went.slice(-n)[i].at0);
    most = Math.max(most, ...gaps);
  }
  assert.ok(most < LET_GO.rush + 0.1, `${most}`);
});

test('rushed, it lets them go from however far off it is; whole, only once it is near', () => {
  const first = (yours) => {
    const sim = attack({ seed: 4 });
    go(sim, here, { most: 70, each: offShip(sim) });
    const { cruiser: c } = sim.baseFight;
    c.laden.yours = yours * c.dmg.hullMax;
    go(sim, (f) => f.landings.some((k) => k.phase === 'lights'), { most: 60, each: offShip(sim) });
    return c.flight.position.length();
  };
  assert.ok(first(0.5) > LET_GO.within[1] + 50);
  assert.ok(first(0) <= LET_GO.within[1]);
});

test('what hurries its pods is your own harm and your wing\'s, on its hull, a pod in its seat or what is torn off it, and none of the base\'s ships or satellite', () => {
  const sim = attack({ seed: 4, base: BASES.full });
  go(sim, here, { most: 90, each: offShip(sim) });
  const { baseFight: f } = sim, c = f.cruiser, by = (owner, source, ship, damage) => { sim.projectiles.spawn({ pos: ship.flight.position.clone(), vel: new Vector3(0, 0, 1), damage, owner, life: 0.1, radius: 1, source }); go(sim, () => false, { most: 0.2 }); return [c.laden.yours, c.dmg.hullMax - c.dmg.hull]; };
  const [none, base] = by('wing', f.ships.ships[0].id, seated(f)[0].ship, 5), [yours] = by('player', sim.player.id, seated(f)[1].ship, 30);
  assert.ok(none === 0 && base > 0 && Math.abs(yours - 30) < 1e-6, `${none} ${base} ${yours}`);
  const [still, torn] = by('wing', f.ships.ships[0].id, c.vital[0], 1e6);
  assert.ok(still === yours && torn > 0.24 * c.dmg.hullMax && !c.laden.rushed, `${still} ${torn}`);
  c.vital[1].dmg.staying = null; // one blow breaks it, as by hand (parthold.js)
  assert.ok(by('player', sim.player.id, c.vital[1], 1e6)[0] > yours + 0.24 * c.dmg.hullMax);
});

test('a beam that has turned it off its round costs it the way back: it lets none go till it is on its way round again, so that none has a shorter way for it', () => {
  const sim = attack({ seed: 1, base: { ...BASES.full, sat: { level: 4 } } }), off = [];
  let fired = false;
  go(sim, (f) => f.over || (here(f) && seated(f).length === 0), { most: 260, each(f) {
    alone(f);
    for (const k of f.landings) {
      if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long);
      if (fired && k.phase === 'lights' && !off.includes(k)) { off.push(k); assert.ok(f.cruiser.flight.position.length() > LET_GO.within[0] - 10, `${f.cruiser.flight.position.length()}`); }
    }
    fired ||= f.cruiser?.beam.phase === 'fire';
  } });
  assert.ok(fired && off.length > 0, `${fired} ${off.length}`);
});

test('a slug through two pods in their seats hurts the ship once, and a blast that reaches a pod alone hurts it as much as the pod', () => {
  const sim = attack({ seed: 4 });
  go(sim, here, { most: 70, each: offShip(sim) });
  const { cruiser: c } = sim.baseFight, at = (n) => seated(sim.baseFight).find((k) => k.seat === n).ship, [a, b] = [at(0), at(2)], hurtOf = (e) => e.dmg.hullMax - e.dmg.hull;
  const way = b.flight.position.clone().sub(a.flight.position).normalize();
  sim.projectiles.spawn({ pos: a.flight.position.clone().addScaledVector(way, -a.radius - 4), vel: way.multiplyScalar(600), damage: 10, owner: 'player', life: 1, radius: 0.5, pierce: 4, source: sim.player.id });
  go(sim, () => hurtOf(b) > 0, { most: 0.5, each: () => {} });
  assert.ok(hurtOf(a) > 0 && hurtOf(b) > 0);
  assert.ok(Math.abs(hurtOf(c) - 10) < 1e-6, `${hurtOf(c)}`);
  const pod = at(5), was = hurtOf(c), out = new Vector3(...SEATS[5].out).applyQuaternion(c.flight.quaternion);
  sim.ordnance.spawn({ kind: 'mine', owner: 'player', pos: pod.flight.position.clone().addScaledVector(out, pod.radius + 6), vel: new Vector3(), fuse: 30, arm: 0, life: 5, blast: 8, damage: 20, source: sim.player.id });
  go(sim, () => hurtOf(pod) > 0, { most: 0.5, each: () => {} });
  assert.ok(hurtOf(pod) > 0 && Math.abs(hurtOf(c) - was - hurtOf(pod)) < 1e-6, `${hurtOf(pod)} ${hurtOf(c) - was}`);
});

test('broken, what lies in its seats burns with it; what falls falls on, and a siege goes on without it', () => {
  const sim = attack({ seed: 4, size: 'siege' });
  go(sim, (f) => f.landings.some((k) => k.seat !== undefined && k.phase === 'crosses'), { most: 110 });
  const { baseFight: f } = sim, c = f.cruiser, off = f.landings.filter((k) => k.seat !== undefined && k.phase === 'crosses');
  shot(sim, c.gate, 1e6);
  c.dmg.hull = 1;
  shot(sim, c.vital[0], 1e6);
  go(sim, () => !c.alive, { most: 1 });
  assert.equal(c.alive, false);
  go(sim, () => false, { most: 4 });
  assert.equal(seated(f).length, 0);
  assert.ok(off.every((k) => k.phase === 'crosses' || k.phase === 'past'));
  assert.equal(f.over, null);
  assert.equal(f.dropsLeft(), f.landings.filter((k) => k.phase === 'crosses').length + 6);
  go(sim, () => f.over, { most: 200, each: offShip(sim) }); // (the base alone does not hold off a siege: those from the dark are shot for it)
  assert.deepEqual([f.over, f.dropsLeft(), f.landings.filter((k) => k.seat === undefined).length], ['won', 0, 10]);
});

test('no more is won or lost than there is: the pods and the ship together are a navy\'s dropships and its cruiser', () => {
  const sim = attack({ seed: 4 });
  go(sim, here, { most: 70 });
  const { baseFight: f } = sim, one = f.worth(f.landings[0].ship), ship = f.cruiser.vital.reduce((n, p) => n + f.worth(p), 0);
  assert.ok(Math.abs(12 * one + ship - 1) < 1e-9 && Math.abs(ship - 2 / (drops(8, 'assault') + 2)) < 1e-9);
});

test('left in the middle the base meets what is not settled, and the tower goes with half its hull', () => {
  const sim = attack({ seed: 2 }), first = sim.baseFight.settle();
  assert.ok(first.broken > 0 && !first.fell);
  go(sim, (f) => f.landings.filter((k) => k.phase === 'past').length === 3, { most: 150 });
  assert.equal(sim.baseFight.settle().fell, false);
  go(sim, (f) => f.landings.filter((k) => k.phase === 'past').length === 4, { most: 150 });
  assert.equal(sim.baseFight.settle().fell, true);
});

/** A tip of its horns shot off. */
const untip = (sim, p) => { p.dmg.hull = 0.01; sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1, owner: 'player', life: 1, radius: 0.6, source: sim.player.id }); };
/** The satellite of `level` left to the ship for `most` s, nothing coming down: when it was struck, whether it broke, and the beams at it and at others. */
function sieged(level, { most = 620, peaks = true, bait = false } = {}) {
  const sim = attack({ seed: 4, base: { ...usualAt(8), sat: { level } } }), at = [];
  let run = false;
  go(sim, (f) => f.over || (here(f) && !f.sat.whole), { most, away: !bait, each(f) {
    alone(f);
    f.landings.forEach((k) => { if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long); });
    if (!here(f)) return;
    const c = f.cruiser, { beam: s } = c;
    if (!peaks) for (const p of c.peaks) if (p.alive) untip(sim, p);
    c.dmg.hull = c.dmg.hullMax;
    if (bait) sim.player.flight.position.copy(c.flight.position).addScaledVector(new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion), 500);
    if (s.phase === 'fire' && !run) at.push(s.sat ? 'sat' : 'you');
    run = s.phase === 'fire';
    if (f.sat.whole) assert.ok(c.flight.position.distanceTo(f.sat.body.flight.position) > 200, 'it does not fly into it');
  } });
  return { at, broken: !sim.baseFight.sat.whole };
}

test('it fires on your satellite, and again whoever keeps away: a beam that reaches it is one shot of a cruiser\'s, so I and II are broken by the second and third that do and IV by the fourth', () => {
  for (const [level, shots] of [[1, 2], [2, 3], [4, 4]]) {
    const { at, broken } = sieged(level);
    const its = at.slice(at.indexOf('sat')); // (a turn that falls between its waves is another's)
    assert.ok(broken && its.length >= shots && its.length <= shots + 1 && its.every((o) => o === 'sat') && at.length <= its.length + 1, `${level}: ${at} ${broken}`);
  }
});

test('with you before it the satellite is never its mark twice running, and is again when it is in reach as it turns; with both its tips off never', () => {
  const { at } = sieged(4, { bait: true, most: 330 });
  assert.ok(at.length > 2 && at.every((o, i) => i === 0 || o !== 'sat' || at[i - 1] !== 'sat') && at.filter((o) => o === 'sat').length > 1, `${at}`);
  assert.equal(sieged(4, { peaks: false, most: 200 }).at.filter((o) => o === 'sat').length, 0);
});

test('the first four are not down before a base that no satellite warned has its ships up to meet them', () => {
  const sim = attack({ seed: 4, base: BASES.full }), { baseFight: f } = sim, up = [];
  go(sim, () => f.landings.some((k) => k.phase === 'past'), { most: 70, each() { for (const s of f.ships.ships) s.stun = 1e9; for (const e of f.fliers) e.alive = false; if (f.ships.up() > 0 && !up.length) up.push(sim.time); } });
  assert.ok(up[0] < 20 && sim.time > up[0] + 18 && sim.time < CRUISER.at, `up at ${up}, down at ${sim.time}`);
});

test('it goes for your satellite once the first of its own pods is away, and never in the breath between its waves: that costs it the time of the pods it owes', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const sim = attack({ seed, base: { ...usualAt(8), sat: { level: 4 } } }), { baseFight: f } = sim;
    let left = null;
    go(sim, () => left !== null, { most: 320, each(g) { alone(g); for (const k of g.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long); if (here(g) && g.cruiser.beam.phase === 'turn' && g.cruiser.beam.sat) left = [seated(g).length, g.cruiser.laden.goes]; } });
    assert.ok(left && left[0] < 8 && (left[1] || left[0] === 0), `${seed}: ${left}`);
  }
});

test('who lies in a berth of your satellite is let go of as that is seared, and its jaws open', () => {
  const sim = attack({ seed: 4, base: { ...BASES.full, sat: { level: 4 } } }), { baseFight: f } = sim, { sat } = f, held = () => sat.berths.filter((b) => b.held);
  let lay = 0;
  go(sim, () => sat.seared > 0, { most: 320, each(g) {
    for (const e of g.fliers) e.alive = false;
    for (const s of g.ships.ships) s.dmg.hull = Math.min(s.dmg.hull, 0.2 * s.dmg.hullMax); // (hurt again as soon as mended)
    for (const k of g.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long);
    if (sat.seared === 0) lay = held().length;
  } });
  assert.ok(lay > 0 && sat.seared > 0 && held().length === 0 && sat.berths.every((b) => b.ship === null), `${lay} ${held().length}`);
});

test('one horn\u2019s beam takes half a shot off your satellite', () => {
  const sim = attack({ seed: 4, base: { ...BASES.full, sat: { level: 4 } } }), { baseFight: f } = sim, { sat } = f;
  const told = go(sim, () => sat.seared > 0, { most: 200, each(g) { alone(g); if (here(g)) g.cruiser.peaks[0].alive = false; for (const k of g.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long); } });
  const hit = told.find((e) => e.type === 'yourSat' && e.what === 'struck');
  assert.equal(hit.left, 4);
});

test('its beams put your satellite out for a while: no gun, missile, great gun, berth or dock of it, told and shown on the HUD; then it works again', () => {
  const sim = attack({ seed: 4, base: { ...BASES.full, sat: { level: 4 } } }), { baseFight: f } = sim, { sat } = f, ship = f.ships;
  const told = go(sim, () => sat.seared > 0, { most: 200, each(g) { alone(g); for (const k of g.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long); } });
  const hit = told.find((e) => e.type === 'yourSat' && e.what === 'struck');
  assert.ok(hit.sears && hit.left === 3 && sat.whole && Math.abs(sat.seared - SEARED) < 0.1);
  assert.match(messageFor(hit, sim).news.text, /SEARED/);
  assert.match(rosterRows(sim).find((row) => row.callsign === 'SATELLITE').left, /^SEARED \d+ S$/);
  assert.ok(!sat.open && sat.berths.every((b) => b.ship === null) && sat.berth(ship.ships[0] ?? sim.player) === null);
  let was = Infinity;
  const kicks = () => sat.guns.reduce((n, g) => n + g.kick, 0);
  const more = go(sim, () => sat.seared === 0, { most: SEARED + 2, each(g, t) { for (const s of g.ships.ships) s.stun = 1e9; g.cruiser.beam.next = 1e9; for (const k of g.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long); if (t > 1) assert.ok(sat.great.light === 0 && kicks() < was, `${kicks()}`); was = kicks() || 1e-9; } });
  assert.ok(more.some((e) => e.type === 'yourSat' && e.what === 'wakes') && !more.some((e) => e.type === 'yourSat' && ['fires', 'ready'].includes(e.what)));
  go(sim, () => kicks() >= 1, { most: 30, each(g) { for (const s of g.ships.ships) s.stun = 1e9; g.cruiser.beam.next = 1e9; } });
  assert.ok(kicks() >= 1 && f.sat.kept.seared === 0);
  assert.ok(sat.berth(ship.ships[0] ?? sim.player) !== null);
});

test('none it lets go of falls through its horns', () => {
  let least = Infinity, n = 0;
  for (const seed of [1, 2, 3, 4]) {
    const sim = attack({ seed }), seen = new Set();
    go(sim, (f) => f.over || (here(f) && f.dropsLeft() === 0), { most: 230, each(f) {
      offShip(sim)(f);
      for (const k of f.landings) if (k.seat !== undefined && k.phase === 'crosses' && f.cruiser.alive && k.t > 1) { seen.add(k); least = Math.min(least, hullGap(f.cruiser, k.ship.flight.position, 200)); }
    } });
    n += seen.size;
  }
  assert.ok(n >= 24 && least > 8, `${n}: ${least}`); // (one is 11 through the middle)
});

test('a pod that is lit as the ship is broken burns with it', () => {
  const sim = attack({ seed: 4 });
  go(sim, (f) => f.landings.some((k) => k.phase === 'lights' && k.t > 0.8), { most: 130, each: offShip(sim) });
  const { baseFight: f } = sim, c = f.cruiser, sent = f.landings.filter((k) => k.seat !== undefined && k.phase === 'crosses').length;
  c.dmg.hull = 1;
  shot(sim, c.gate, 1e6);
  shot(sim, c.vital[0], 1e6);
  go(sim, () => false, { most: 4 });
  assert.deepEqual([c.alive, seated(f).length, f.landings.filter((k) => k.seat !== undefined && k.phase !== 'broken').length], [false, 0, sent]);
});

test('a blast among its pods is one blow to the ship', () => {
  const sim = attack({ seed: 4 });
  go(sim, here, { most: 70, each: offShip(sim) });
  const { cruiser: c } = sim.baseFight, near = seated(sim.baseFight).filter((k) => k.seat % 2 === 0), was = c.dmg.hull;
  sim.ordnance.spawn({ kind: 'mine', owner: 'player', pos: near[0].ship.flight.position.clone(), vel: new Vector3(), fuse: 30, arm: 0, life: 5, blast: 60, damage: 20, source: sim.player.id });
  go(sim, () => near[0].ship.dmg.hull < near[0].ship.dmg.hullMax, { most: 0.5 });
  assert.ok(near.filter((k) => k.ship.dmg.hull < k.ship.dmg.hullMax).length > 1);
  assert.ok(was - c.dmg.hull > 1 && was - c.dmg.hull <= 20 + 1e-6, `${was - c.dmg.hull}`);
});

test('it hauls the ships you lose and nothing else, and nothing else wakes over Cairn', () => {
  const sim = attack({ seed: 4, base: BASES.tenth });
  go(sim, (f) => here(f) && f.cruiser.flight.position.length() < 800, { most: 110, each: (f) => { for (const s of f.ships.ships) s.stun = 1e9; } });
  const { baseFight: f } = sim, c = f.cruiser, near = c.flight.position.clone().addScaledVector(c.flight.position.clone().normalize(), -250);
  go(sim, (g) => g.fliers.some((o) => o.alive && o.fusion), { most: 60, each: (g) => { for (const s of g.ships.ships) s.stun = 1e9; for (const o of g.fliers) if (!o.fusion) o.alive = false; } });
  const e = f.fliers.find((o) => o.alive && o.fusion);
  assert.ok(e);
  e.flight.position.copy(near);
  shot(sim, e, 1e6);
  go(sim, () => !e.alive, { most: 0.5, each() {} });
  assert.deepEqual([e.alive, c.wrecks.some((w) => w.of === e.id), sim.wakes], [false, false, 0]);
  const mine = sim.wing.find((w) => w.alive);
  mine.arrival = 0;
  mine.flight.position.copy(near);
  { mine.dmg.hull = 0.01; mine.dmg.shield = 0; sim.projectiles.spawn({ pos: near.clone(), vel: new Vector3(0, 0, 1), damage: 1e6, owner: 'enemy', side: 'bloom', life: 0.2, radius: 4, source: c.id }); }
  go(sim, () => !mine.alive, { most: 0.6, each() {} });
  assert.equal(mine.alive, false);
  assert.ok(c.wrecks.some((w) => w.of === mine.id));
  go(sim, () => c.raiders.length > 0, { most: 60, each: (g) => { alone(g); c.beam.next = 1e9; } });
  assert.ok(c.raiders.length > 0);
});

/** An attack whose ship has just hauled in and woken a wingman of `side`'s pilot: `{ sim, f, c, woken }`. */
function wakesOne(side) {
  const sim = attack({ seed: 4, base: BASES.tenth, side }), still = (g) => { alone(g); for (const k of g.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long); if (g.cruiser) g.cruiser.beam.next = 1e9; };
  go(sim, (f) => here(f) && f.cruiser.flight.position.length() < 800, { most: 110, each: still });
  const { baseFight: f } = sim, c = f.cruiser, mine = sim.wing.find((w) => w.alive);
  mine.arrival = 0;
  mine.flight.position.copy(c.flight.position).addScaledVector(c.flight.position.clone().normalize(), -250);
  mine.dmg.hull = 0.01;
  mine.dmg.shield = 0;
  sim.projectiles.spawn({ pos: mine.flight.position.clone(), vel: new Vector3(0, 0, 1), damage: 1e6, owner: 'enemy', side: 'bloom', life: 0.2, radius: 4, source: c.id });
  go(sim, () => c.raiders.length > 0 && !c.raiders[0].onStrip, { most: 60, each: still });
  return { sim, f, c, woken: c.raiders[0] };
}

test('a pilot of no side has the ships they lose hauled in and woken too, as a rogue\'s', () => {
  const { sim, woken } = wakesOne(null);
  assert.ok(woken?.alive);
  assert.equal(woken.fusion ?? woken.host, 'rogue');
  assert.equal(woken.ai.power, RAIDER_FIRE * sim.difficulty.damage);
});

test('the ship broken and every pod settled, it is not won while one it has woken flies', () => {
  const flown = (kill) => {
    const { sim, f, c, woken } = wakesOne('compact');
    for (const k of f.landings) if (k.ship.alive) shot(sim, k.ship, 1e6);
    c.dmg.hull = 1;
    shot(sim, c.gate, 1e6);
    shot(sim, c.vital[0], 1e6);
    go(sim, () => !c.alive && f.dropsLeft() === 0, { most: 10 });
    const from = sim.time;
    go(sim, () => false, { most: 3 });
    assert.deepEqual([woken.alive, f.over], [true, null]);
    if (kill) shot(sim, woken, 1e6);
    go(sim, () => f.over, { most: 40 });
    return [f.over, sim.time - from];
  };
  const [won, soon] = flown(true), [left] = flown(false);
  assert.deepEqual([won, left], ['won', null]);
  assert.ok(soon < 5, `${soon}`);
});

test('the great gun of a satellite at IV takes its share of the ship\'s hull and of each winch, and leaves them their least', () => {
  const sim = attack({ seed: 4, base: { ...usualAt(8), sat: { level: 4 } } }), blows = [];
  go(sim, here, { most: 70 });
  const { baseFight: f } = sim, c = f.cruiser, all = [c, ...c.vital];
  let was = null;
  go(sim, () => blows.length === 3, { most: 220, each(g) {
    alone(g);
    c.beam.next = 1e9;
    for (const k of g.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.5 * k.long);
    if (g.sat.great.fired > blows.length) blows.push(all.map((p, i) => was[i] - p.dmg.hull / p.dmg.hullMax));
    if (blows.length === 2 && c.dmg.hull > 0.3 * c.dmg.hullMax) c.dmg.hull = 0.3 * c.dmg.hullMax;
    was = all.map((p) => p.dmg.hull / p.dmg.hullMax);
    g.mark(c); // you hit it
  } });
  assert.equal(blows.length, 3);
  for (const blow of blows.slice(0, 2)) for (const took of blow) assert.ok(Math.abs(took - GREAT_SHOT.cruiser) < 0.02, `${blow}`);
  assert.ok(Math.abs(c.dmg.hull / c.dmg.hullMax - GREAT_SHOT.least) < 1e-6 && c.alive, `${c.dmg.hull / c.dmg.hullMax}`);
});

test('its spitters rest longer than in its own sectors, and what it bears fires as a raider does', () => {
  const sim = attack({ seed: 4 });
  go(sim, (f) => here(f) && f.cruiser.pack.born.length > 0, { most: 140, each: (f) => { alone(f); if (f.cruiser) f.cruiser.beam.next = 1e9; } });
  const { cruiser: c } = sim.baseFight;
  assert.equal(c.fireEvery.pdturret, CRESCENT_PLAN.fireEvery.pdturret * LADEN.rests);
  assert.ok(c.pack.born.length > 0 && c.pack.born.every(({ ship }) => ship.ai.power === RAIDER_FIRE * sim.difficulty.damage));
});

test('nothing wakes over Cairn before the ship is there', () => {
  const sim = attack({ seed: 4, base: BASES.tenth });
  let lost = 0;
  go(sim, () => false, { most: 55, each(f) { for (const s of f.ships.ships) s.stun = 1e9; for (const o of f.fliers) if (o.alive && !(o.arrival > 0) && !o.shotAt) { o.shotAt = true; lost++; shot(sim, o, 1e6); } } });
  assert.ok(lost > 2 && !sim.crescent);
  assert.equal(sim.wakes, 0);
});

test('it goes round level, the same way up from either side, and dips its bow to let its pods go', () => {
  for (const seed of [4, 7]) {
    const sim = attack({ seed }), up = new Vector3(0, 1, 0), was = new Vector3();
    let dips = 0, least = 1;
    go(sim, (f) => here(f) && f.dropsLeft() === 0, { most: 160, each(f) {
      offShip(sim)(f);
      if (!here(f)) return;
      f.cruiser.beam.next = 1e9;
      least = Math.min(least, was.copy(up).applyQuaternion(f.cruiser.flight.quaternion).dot(f.cruiser.laden.up));
      dips = Math.max(dips, -new Vector3(0, 0, -1).applyQuaternion(f.cruiser.flight.quaternion).dot(f.cruiser.laden.up));
    } });
    assert.ok(least > 0.7 && dips > 0.5, `${seed}: ${least} ${dips}`);
  }
});

test('the fight is flown the same again from its seed', () => {
  const flown = () => { const sim = attack({ seed: 5, base: BASES.tenth }), out = []; go(sim, () => false, { most: 85, each() {}, away: false }); for (const e of sim.enemies) out.push(...e.flight.position.toArray(), e.dmg.hull); return out; };
  const a = flown();
  assert.ok(a.length > 40);
  assert.deepEqual(a, flown());
});
