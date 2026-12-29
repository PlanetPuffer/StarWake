// The Swarm's last stage as the owner asked for it on seeing its film (29 December): the launch ship back where you can see
// all of it, the drones filling the warship's frame from its stern to its bow, and the warship's drone cannon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { GUN, HULL, RING, layGun } from '../src/sim/droneship.js';
import { SWARM } from '../src/sim/droneswarm.js';
import { DT } from './simkit.js';
import { broadsideWarning } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { squadronSim } from './handskit.js';
import { built, half, said, sets, third } from './swarmkit.js';

const C = SWARM.ship.cannon, SIGN = C.forms + C.swings + C.gathers;
const nose = (f) => new Vector3(0, 0, -1).applyQuaternion(f.quaternion);
const deg = (rad) => (rad * 180) / Math.PI;

test('the launch ship comes back far off and before you, whichever way you look, all of it in view, and the warship goes up under it', () => {
  for (const turn of [0, 1.6, 3, -1.2]) {
    const t = third(), { s, sim } = t, f = sim.player.flight;
    t.until(() => s.fourth?.ship.alive && s.wakes === null && !s.launch);
    f.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), turn);
    const looks = nose(f);
    half(t);
    const l = s.launch;
    assert.ok(l, 'it is back');
    for (const z of [-200, 0, 200]) {
      const at = new Vector3(0, 0, z).applyQuaternion(l.flight.quaternion).add(l.flight.position).sub(f.position);
      assert.ok(at.length() > 420, `${at.length()} off`);
      assert.ok(deg(at.angleTo(looks)) < 40, `turned ${turn}: ${deg(at.angleTo(looks)).toFixed(0)} degrees off your nose`);
    }
    const to = s.at.clone().sub(f.position);
    assert.ok(to.length() > 330 && deg(to.angleTo(looks)) < 15, 'what they build, too');
    assert.ok(l.flight.position.y - s.at.y > 80, 'the one over the other');
  }
});

test('they fill it from its stern to its bow, part by part, those from the cells and those that were out alike, over some seconds', () => {
  const t = third({ sector: 12 }), { s } = t;
  half(t);
  const from = new Map(), when = [];
  for (let i = 0; i < s.N; i++) from.set(i, s.state[i]);
  const start = s.time;
  const seen = [];
  while (s.act !== 'hold') {
    t.step();
    s.ship.manned.forEach((i, j) => { if (i >= 0 && s.state[i] === 1 && !when[j] && s.slotAt(j, new Vector3()).distanceTo(new Vector3(s.px[i], s.py[i], s.pz[i])) < 9) when[j] = s.time - start; });
    seen.push(s.ship.whole.reduce((a, b) => a + b, 0));
  }
  const frames = s.ship.slots.map((p, j) => ({ ...p, when: when[j], i: s.ship.manned[j] })).filter((p) => p.spare === 0 && p.when), long = s.ship.length;
  assert.ok(frames.length > 0.9 * s.ship.slots.filter((p) => p.spare === 0).length, `${frames.length} in their places`);
  const mid = (lo, hi) => { const those = frames.filter((p) => p.z / long + 0.5 >= lo && p.z / long + 0.5 < hi).map((p) => p.when).sort((a, b) => a - b); return those[those.length >> 1]; };
  const thirds = [mid(0, 0.33), mid(0.33, 0.67), mid(0.67, 1.01)];
  assert.ok(thirds[1] > thirds[0] + 1 && thirds[2] > thirds[1] + 1, `stern, middle and bow at ${thirds.map((x) => x.toFixed(1))}`);
  for (const kind of [1, 3]) assert.ok(frames.filter((p) => from.get(p.i) === kind).length > 20, `of state ${kind}`);
  const full = Math.max(...seen);
  for (const share of [0.25, 0.5, 0.75]) assert.ok(seen.some((n) => Math.abs(n / full - share) < 0.06), `at some moment ${share} of its sheets`);
  assert.ok(s.time - start < 9.5, `${(s.time - start).toFixed(1)} s`);
});

test('meanwhile those still loose fire at you, a drone shot on its way is a place left empty, and then the ship closes in', () => {
  const t = third(), { s, sim } = t;
  half(t);
  const shots = s.shots;
  let gone = 0;
  while (s.act !== 'hold') {
    t.step({ throttle: 0 });
    if (gone < 24) for (let i = 0; i < s.N && gone < 24; i++) if (s.state[i] === 1 && s.time * 60 % 5 < 1) { s.state[i] = 0; s.alive--; gone++; break; }
  }
  assert.ok(s.shots - shots >= 8, `${s.shots - shots} shots`);
  const manned = s.ship.manned.filter((i) => i >= 0).length;
  assert.equal(manned, s.state.filter((x) => x === 1).length, 'each place its one drone');
  assert.ok(manned <= s.N - gone);
  const far = s.at.distanceTo(sim.player.flight.position);
  t.until(() => s.at.distanceTo(sim.player.flight.position) < 270, 9);
  assert.ok(far > 260 && far < 460, `${far}`);
});

test('its cannon has a thick breech, a long barrel and a wide muzzle, for as many rings as it is given', () => {
  for (const rings of [GUN.least, 5, GUN.most]) {
    const { slots, long } = layGun(rings, 4), wide = (r) => Math.hypot(slots[r * RING].x, slots[r * RING].y);
    assert.equal(slots.length, rings * RING + 4);
    assert.ok(wide(0) > 1.3 * wide(rings - 2) && wide(rings - 1) > 1.3 * wide(rings - 2));
    assert.ok(long > 5 * wide(rings - 2));
  }
});

test('it is a gun on a ship: under a third of its length and two fifths of its beam, clear of its deck', () => {
  assert.ok(GUN.long + GUN.back < HULL.length / 3, `${GUN.long + GUN.back} of ${HULL.length}`);
  assert.ok(Math.max(GUN.breech, GUN.muzzle) < 0.4 * HULL.beam && GUN.lift > GUN.breech);
});

/** Its cannon at you from where `at` puts you, `input` flown or held still, till the last it threw is home: what it took, and its events. */
function cannon(input = null, { at = (t) => t.beside(230), seed = 3, each = null } = {}) {
  const t = third({ seed }), { sim, s, events } = t, p = sim.player;
  built(t);
  at(t);
  Object.assign(s.ship, { act: null, reload: 0, turns: 0 });
  t.until(() => s.ship.act, 1);
  assert.equal(s.ship.act, 'cannon');
  sim.invincible = false;
  Object.assign(p.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  events.length = 0;
  const from = sim.time, there = p.flight.position.clone(), crew = s.ship.crew.map((x) => x.i), live = () => crew.filter((i) => s.state[i] !== 0).length, was = live();
  let thrown = 0;
  for (let k = 0; k < 14 / DT && (s.ship.act === 'cannon' || s.shells.length); k++) {
    if (!input) { p.flight.position.copy(there); p.flight.velocity.set(0, 0, 0); }
    s.ship.small = 0;
    each?.(t);
    t.step(input ? input(t) : { throttle: 0 });
    thrown = Math.max(thrown, said(events, 'thrown').length);
  }
  return { t, lost: 1e6 - p.dmg.hull, events, from, thrown, crew, was, left: live() };
}
/** Boost held one way across from the moment the first is thrown. */
const breaks = ({ s, events }) => (said(events, 'thrown').length ? { aimDir: s.up.clone(), throttle: 1, boost: true } : { throttle: 0 });

test('it throws a few one after another after its whole sign, each bursts by one who stays, hardly by one who breaks aside, and flies home', () => {
  let stays = 0, goes = 0;
  for (const seed of [3, 4, 5]) {
    const a = cannon(null, { seed });
    assert.equal(a.thrown, C.shells[0]);
    assert.ok(said(a.events, 'thrown')[0].at - a.from > SIGN - 3 * DT, 'its whole sign first');
    assert.ok(said(a.events, 'shock').length >= a.thrown - 1);
    said(a.events, 'shock').forEach((e, k) => assert.ok(e.at - said(a.events, 'quickens')[k].at > 0.25, 'its light quickens first'));
    assert.equal(a.left, a.was, 'none is spent');
    const { s } = a.t;
    a.t.until(() => a.crew.every((i) => { const at = s.slotAt(s.rank[i], new Vector3()); return s.ship.manned[s.rank[i]] === i && s.ship.slots[s.rank[i]].spare >= 0 && at.distanceTo(new Vector3(s.px[i], s.py[i], s.pz[i])) < 14; }), 6);
    stays += a.lost;
    goes += cannon(breaks, { seed }).lost;
  }
  assert.ok(stays > 150, `staying lost ${stays}`);
  assert.ok(goes < 0.3 * stays, `going lost ${goes} of ${stays}`);
});

test('a boost aside as one quickens gets you clear of most of them: a shot is not timed to go off as it passes the one it is for', () => {
  const late = ({ s, events }) => (said(events, 'quickens').length ? { aimDir: s.up.clone(), throttle: 1, boost: true } : { throttle: 0 });
  let stays = 0, goes = 0;
  for (const seed of [3, 4, 5, 6]) {
    stays += cannon(null, { seed, at: (t) => t.beside(320) }).lost;
    goes += cannon(late, { seed, at: (t) => t.beside(320) }).lost;
  }
  assert.ok(goes < 0.5 * stays, `${goes.toFixed(0)} of ${stays.toFixed(0)}`);
});

test('one shot on its way is gone for good, and does not burst', () => {
  const a = cannon(null, { each: ({ s }) => { for (const { i, t: aged } of s.shells) if (aged > 0.3) s.beam(new Vector3(s.px[i], s.py[i], s.pz[i]), new Vector3(s.px[i], s.py[i], s.pz[i] + 0.1), 1e3, 0); } });
  assert.equal(said(a.events, 'shock').length, 0);
  assert.ok(a.was - a.left >= a.thrown, `${a.was - a.left} gone`);
});

test('a fifth of the gun shot away as it forms, it scatters and throws nothing; one bolt does not do it', () => {
  const kills = (n) => { let left = n; return ({ s }) => { for (const { i, j } of s.ship.crew) if (left > 0 && s.state[i] === 1 && s.rank[i] === j) { s.state[i] = 0; s.alive--; s.killed++; left--; } }; };
  const one = cannon(null, { each: kills(1) });
  assert.equal(one.thrown, C.shells[0]);
  const { events, thrown, t } = cannon(null, { each: kills(Math.ceil(GUN.most * RING * C.breaks)) });
  assert.equal(thrown, 0);
  assert.equal(said(events, 'scatters').length, 1);
  assert.ok(t.s.ship.act !== 'cannon' && !t.s.ship.glow);
});

test('a rock between you stops them', () => {
  const { t } = cannon(null), { s } = t;
  assert.ok(s, 'flown');
  const rocky = cannon(null, { each: ({ sim, s: w }) => {
    const rock = sim.asteroids.find((r) => r.alive && !r.structure);
    rock.pos.copy(sim.player.flight.position).lerp(w.at, 0.45);
    rock.radius = 34;
    rock.hp = Infinity;
  } });
  assert.equal(rocky.lost, 0);
});

test('it is for your squadmates too, and a burst takes all of yours near it', () => {
  const sim = squadronSim({ number: 8, wing: 4, mates: 4, seed: 5 });
  sim.invincible = true;
  sim.swarmWay = 'surprise';
  sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400)), 'droneswarm');
  const t = third({ sim }), { s } = t, whom = [];
  built(t);
  let hurt = 0;
  for (let k = 0; k < 90 / DT; k++) {
    if (!s.ship.act) Object.assign(s.ship, { turns: 0, reload: 0 });
    t.beside(230);
    const was = s.ship.act, hull = sim.wing.map((w) => w.dmg.hull + w.dmg.shield), n = said(t.events, 'shock').length;
    t.step({ throttle: 0.6 });
    if (said(t.events, 'shock').length > n && sim.wing.some((w, m) => w.dmg.hull + w.dmg.shield < hull[m] - 5)) hurt++;
    for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
    if (s.ship.act === 'cannon' && !was) whom.push(s.ship.meant === sim.player);
  }
  const yours = whom.filter(Boolean).length;
  assert.ok(whom.length > 4 && yours > 0 && yours < whom.length, `${yours} of ${whom.length} yours`);
  assert.ok(hurt > 0, 'a wingman is caught in one');
});

test('one meant for you bursts by a wingman in its way: neither of you is safe behind the other', () => {
  const sim = squadronSim({ number: 8, wing: 4, mates: 4, seed: 4 }), p = sim.player;
  sim.invincible = true;
  sim.swarmWay = 'surprise';
  sim.spawnBoss(p.flight.position.clone().add(new Vector3(0, 0, -400)), 'droneswarm');
  const t = third({ sim }), { s } = t;
  built(t);
  t.beside(260);
  const at = p.flight.position.clone(), [mate, ...rest] = sim.wing;
  let lost = 0;
  const step = () => {
    p.flight.position.copy(at);
    p.flight.velocity.set(0, 0, 0);
    const line = s.ship.act === 'cannon' ? s.ship.pivot : s.at;
    mate.flight.position.copy(line).sub(at).setLength(110).add(at).add(new Vector3(0, 25, 0)); // 25 off its line
    mate.flight.velocity.set(0, 0, 0);
    rest.forEach((w, m) => { w.flight.position.copy(at).add(new Vector3(0, 900 + 60 * m, 0)); w.flight.velocity.set(0, 0, 0); });
    mate.dmg.hull = mate.dmg.hullMax;
    const had = mate.dmg.hull + mate.dmg.shield;
    s.ship.small = 0;
    t.step({ throttle: 0 });
    if (s.shells.length || s.ship.act === 'cannon') lost += Math.max(0, had - mate.dmg.hull - mate.dmg.shield);
  };
  for (let n = 0; n < 12 && !(s.ship.act === 'cannon' && s.ship.meant === p); n++) {
    Object.assign(s.ship, { act: null, turns: 0, reload: 0 });
    for (let k = 0; k < 60 && !s.ship.act; k++) step();
  }
  assert.equal(s.ship.meant, p);
  lost = 0;
  for (let k = 0; k < 12 / DT && (s.ship.act === 'cannon' || s.shells.length); k++) step();
  assert.ok(lost > 2 * C.damage * sim.difficulty.damage, `the wingman lost ${lost.toFixed(0)}`);
});

test('DRONE CANNON under the reticle for you, in the comms for a wingman; and it is the first thing the ship does, then one in three', () => {
  const t = third(), { s, sim } = t, acts = [];
  built(t);
  t.until(() => s.ship.act);
  assert.equal(s.ship.act, 'cannon');
  assert.equal(broadsideWarning(sim), 'DRONE CANNON');
  assert.equal(messageFor({ type: 'swarm', what: 'draws' }, sim), null);
  for (let k = 0, was = 'cannon'; k < 60 / DT && acts.length < 6; k++) {
    t.beside(200);
    t.step({ throttle: 0 });
    if (s.ship.act && !was) acts.push(s.ship.act);
    was = s.ship.act;
  }
  acts.forEach((a, k) => assert.equal(a === 'cannon', k % 3 === 2, acts.join()));
});
