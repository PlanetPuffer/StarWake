// The Swarm's last stage: the third command drone's fall that is not the end, the fourth that wakes, the launch ship called
// back, and the warship the drones build round it (src/sim/droneship.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { layShip } from '../src/sim/droneship.js';
import { SWARM, droneCount } from '../src/sim/droneswarm.js';
import { DT, controls } from './simkit.js';
import { bossBar, broadsideWarning } from '../src/ui/hud.js';
import { squadronSim } from './handskit.js';
import { swarmSim } from './swarmkit.js';

const W = SWARM.wake;
/** A Swarm at `sector` whose third command drone has just fallen; `events` its own, `step(input)` one step. */
function third({ seed = 3, sector = 8, sim = swarmSim(seed, sector) } = {}) {
  const events = [];
  sim.invincible = true;
  const step = (input = {}) => {
    sim.step(DT, controls(sim, input));
    for (const e of sim.drainEvents()) events.push({ ...e, at: sim.time });
  };
  step();
  events.length = 0;
  sim.stageBoss(4);
  step();
  const until = (done, most = 40) => { let t = 0; for (; t < most && !done(); t += DT) step(); assert.ok(t < most, `never came: ${done}`); };
  /** You `out` off its right side, `down` under it, going its way with it. */
  const beside = (out, down = 0, along = 0) => {
    const s = sim.swarm, f = sim.player.flight;
    f.position.copy(s.at).addScaledVector(s.right, out).addScaledVector(s.up, -down).addScaledVector(s.way, along);
    f.velocity.copy(s.drift);
  };
  return { sim, s: sim.swarm, events, step, until, beside };
}
/** …at half its hull, so that the warship is laid down, and built. */
const half = (t) => {
  t.until(() => t.s.fourth?.ship.alive && t.s.wakes === null && t.s.woke < Infinity);
  const { dmg } = t.s.fourth.ship;
  dmg.staying.seal = 0;
  dmg.hull = dmg.hullMax / 2;
  t.s.fourth.ship.phase = 2;
  t.until(() => t.s.shape === 'ship');
};
const built = (t) => { half(t); t.until(() => t.s.act === 'hold'); };
/** The warship set to do `act` next, at you, from where `beside` (as t.beside) puts you; it has done `last` twice running. */
const sets = (t, act, last = null) => { Object.assign(t.s.ship, { act: null, side: 0, reload: 0, waits: 0, last, times: last ? 2 : 0 }); t.until(() => t.s.ship.act, 4); assert.equal(t.s.ship.act, act); };
const said = (events, what) => events.filter((e) => e.type === 'swarm' && e.what === what);

test('every drone has a place in the ship, for any number of them, and with fewer it is as long and thinner', () => {
  for (const n of [270, 225, 180, 140, 90, 40]) assert.equal(layShip(n, 270).slots.length, n);
  const whole = layShip(270), worn = layShip(150, 270);
  assert.equal(worn.length, whole.length);
  assert.ok(worn.apart > whole.apart);
  assert.ok(whole.plates.length > 150);
});

test('the third command drone down is not the end: it goes dark, the bar empties, then the fourth wakes and it climbs to half', () => {
  const t = third(), { sim, s, events } = t;
  assert.equal(s.shape, 'dark');
  assert.ok(sim.boss.alive && !s.done);
  assert.equal(s.bar(), 0);
  assert.deepEqual(said(events, 'fell').map((e) => e.left), [0]);
  assert.equal(said(events, 'wakes').length, 0);
  t.until(() => said(events, 'wakes').length > 0, W.calm + 0.2);
  assert.ok(s.fourth.ship.dmg.staying.seal > 0, 'sealed as it wakes');
  const seen = [];
  for (let k = 0; k < (W.climbs + 0.1) / DT; k++) { t.step(); seen.push(s.bar()); }
  assert.ok(seen.every((v, k) => k === 0 || v >= seen[k - 1]) && seen[Math.floor(seen.length / 2)] < 0.35, 'it climbs, it does not jump');
  assert.equal(seen.at(-1), 0.5);
  assert.deepEqual(bossBar(sim).marks, [0.25]);
  assert.equal(events.filter((e) => e.type === 'explode' && e.role === 'droneswarm').length, 0);
});

test('the fourth flies them all in rounds of the earlier attacks, each with something beside it and never the same twice running, till half its hull', () => {
  const kinds = new Set();
  for (const seed of [3, 4, 5]) {
    const t = third({ seed }), { sim, s, events } = t;
    t.until(() => said(events, 'wakes').length > 0);
    events.length = 0;
    const full = droneCount(8);
    for (let k = 0; k < 40 / DT; k++) {
      t.step();
      let n = 0;
      for (let i = 0; i < s.N; i++) if (s.state[i] !== 0) n++;
      assert.ok(n <= full, 'never more of them than it came with');
      assert.equal(s.ship, null, 'no warship yet');
    }
    const rounds = said(events, 'change').map((e) => e.shape);
    assert.ok(rounds.length >= 4, `${rounds}`);
    rounds.forEach((shape, k) => { kinds.add(shape); assert.notEqual(shape, rounds[k - 1]); });
    assert.ok(said(events, 'burst').length > 0 || said(events, 'peels').length > 0, 'something beside them');
    assert.equal(sim.boss.alive, true);
    half(t);
  }
  assert.ok(kinds.size >= 5, [...kinds].join());
});

test('it brings them up to a little over half as it wakes, if there are fewer', () => {
  const t = third(), { s } = t, live = () => s.state.filter((x) => x !== 0).length;
  for (let i = 0, n = 0; i < s.N; i++) if (s.state[i] === 2 && n++ % 4) s.state[i] = 0;
  assert.ok(live() < 0.3 * s.N);
  t.until(() => s.launch);
  assert.equal(live(), Math.round(W.enough * s.N));
  t.until(() => !s.launch);
  t.until(() => s.act === 'hold', 12);
  assert.ok(s.flying(3) > 0.4 * s.N);
});

test('at half its hull the launch ship comes back and fills the ranks, never more drones than it came with, and they build the ship', () => {
  for (const sector of [5, 12]) {
    const t = third({ sector }), { s } = t, N = droneCount(sector);
    half(t);
    let bar = s.bar(), most = 0, whole = 0;
    for (let k = 0; k < 18 / DT; k++) {
      t.step();
      let n = 0;
      for (let i = 0; i < s.N; i++) if (s.state[i] !== 0) n++;
      most = Math.max(most, n);
      whole = Math.max(whole, s.ship.whole.reduce((a, b) => a + b, 0));
      assert.ok(s.bar() <= bar + 1e-9, 'the bar only falls');
      bar = s.bar();
    }
    assert.equal(s.N, N);
    assert.ok(most <= N && most > 0.98 * N, `${most} of ${N}`);
    assert.equal(s.shape, 'ship');
    assert.equal(s.launch, null);
    assert.ok(whole > 0.8 * s.ship.sheets.length, `${whole} of ${s.ship.sheets.length} sheets`);
  }
});

test('found in the dark and hurt, it wakes at once', () => {
  const t = third();
  t.s.fourth.ship.dmg.hull -= 5;
  t.step(); t.step();
  assert.equal(said(t.events, 'wakes').length, 1);
});

/** Its broadsides for `seconds` on you, off its side when the first is laid: what they took of you, holding still or (`dives`) boosting under its keel from as you see it lit. */
function broadsides(seed, dives, seconds = 22) {
  const t = third({ seed, sector: 8 }), { sim, s, events } = t, f = sim.player.flight;
  half(t);
  t.until(() => { t.beside(175); return s.act === 'hold'; });
  sim.invincible = false;
  Object.assign(sim.player.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  events.length = 0;
  const at = f.position.clone(), before = s.shots;
  for (let k = 0; k < seconds / DT; k++) {
    const { side, lay } = s.ship;
    s.ship.times = 0; // its side again, for as long as it bears
    if (dives) { // down while it is lit, and back level with it after
      const to = side && lay > 0.6 ? -1 : side ? 0 : Math.sign(Math.round((s.at.y - at.y) / 20));
      at.y += to * 95 * DT;
    }
    f.position.copy(at);
    f.velocity.set(0, 0, 0);
    t.step();
  }
  return { lost: 1e6 - sim.player.dmg.hull, events, shots: s.shots - before };
}

test('its broadside lights its whole warning before it fires, meets one who holds still, and hardly one who dives under its keel', () => {
  let still = 0, dives = 0;
  for (const seed of [3, 4, 5]) {
    const a = broadsides(seed, false), b = broadsides(seed, true);
    still += a.lost;
    dives += b.lost;
    const lays = said(a.events, 'lays'), salvos = said(a.events, 'salvo');
    assert.ok(salvos.length >= 2, `${salvos.length} broadsides`);
    salvos.forEach((e, k) => assert.ok(e.at - lays[k].at > SWARM.ship.tell - 2 * DT, 'lit its whole warning'));
  }
  assert.ok(still > 100, `holding still lost ${still}`);
  assert.ok(dives < 0.4 * still, // (its small guns still find one who dives)
    `diving lost ${dives} of ${still}`);
});

test('a whole sheet of it stops a shot; through a hole, by the side that opens and up its stern the heart is reached', () => {
  const t = third(), { sim, s } = t;
  built(t);
  const { fourth } = s;
  const shoot = (from) => { // one round straight at its heart from `from`, off it
    const dir = fourth.pos.clone().sub(from).normalize(), had = fourth.ship.dmg.hull;
    fourth.ship.dmg.staying.seal = 0;
    sim.projectiles.spawn({ pos: from, vel: dir.multiplyScalar(900), damage: 6, owner: 'player', life: 1, radius: 0.5, source: sim.player.id });
    for (let k = 0; k < 12; k++) t.step();
    return had - fourth.ship.dmg.hull;
  };
  const side = () => fourth.pos.clone().addScaledVector(s.right, 60);
  t.until(() => s.ship.opens[0] === 0 && s.ship.side === 0);
  assert.equal(shoot(side()), 0, 'its armour takes it');
  for (let j = 0; j < s.ship.slots.length; j++) { // a hole abeam of it
    const { x, y, z, spare } = s.ship.slots[j], i = s.ship.manned[j];
    if (i >= 0 && !spare && x > 9 && Math.abs(y) < 18 && Math.abs(z) < 30) { s.state[i] = 0; s.alive--; }
  }
  t.step();
  assert.ok(shoot(side()) > 0, 'through the hole');
  const u = third({ seed: 5 });
  built(u);
  const c = u.s.fourth;
  u.until(() => u.s.ship.opens[0] > 0.95 || u.s.ship.opens[1] > 0.95);
  const way = u.s.ship.opens[0] > 0.95 ? 1 : -1, hull = c.ship.dmg.hull;
  u.sim.projectiles.spawn({ pos: c.pos.clone().addScaledVector(u.s.right, 60 * way), vel: u.s.right.clone().multiplyScalar(-900 * way), damage: 6, owner: 'player', life: 1, radius: 0.5, source: u.sim.player.id });
  for (let k = 0; k < 8; k++) u.step();
  assert.ok(c.ship.dmg.hull < hull, 'by the side that opens');
  const at = c.ship.dmg.hull;
  u.sim.projectiles.spawn({ pos: c.pos.clone().addScaledVector(u.s.way, -230), vel: u.s.way.clone().multiplyScalar(1500), damage: 6, owner: 'player', life: 1, radius: 0.5, source: u.sim.player.id });
  for (let k = 0; k < 14; k++) u.step();
  assert.ok(c.ship.dmg.hull < at, 'up its stern');
});

test('a hole closes from what is left, and the ship is laid again when it is thin', () => {
  const t = third(), { s } = t;
  built(t);
  const tear = (n) => { for (let j = 0; j < s.ship.slots.length && n > 0; j++) { const i = s.ship.manned[j]; if (i >= 0 && !s.ship.slots[j].spare) { s.state[i] = 0; s.alive--; n--; } } };
  const holes = () => s.ship.slots.reduce((n, p, j) => n + (p.spare === 0 && s.ship.manned[j] < 0 ? 1 : 0), 0);
  t.until(() => holes() === 0, 8);
  tear(10);
  t.step();
  assert.equal(holes(), 10);
  for (let k = 0; k < (SWARM.ship.mend + 2) / DT; k++) t.step();
  assert.equal(holes(), 0);
  const { laid, apart } = s.ship;
  tear(90);
  t.until(() => s.ship.laid < laid, 8);
  assert.ok(s.ship.apart > apart);
});

test('its fall is the end: the boss is down, nothing is left to come', () => {
  const t = third(), { sim, s, events } = t;
  built(t);
  s.fourth.ship.dmg.hull = 1;
  s.fourth.ship.dmg.staying.seal = 0;
  t.until(() => {
    sim.projectiles.spawn({ pos: s.fourth.pos.clone(), vel: new Vector3(0, 0, 1), damage: 60, owner: 'player', life: 0.1, radius: 14, source: sim.player.id });
    return s.done;
  }, 10);
  assert.ok(!sim.boss?.alive);
  assert.equal(said(events, 'lightsOut').length, 2);
  t.until(() => sim.swarm === null, 12);
});

test('the last stage flies the same from one seed, bit for bit', () => {
  const [a, b] = [0, 1].map(() => { const t = third({ seed: 9 }); for (let k = 0; k < 25 / DT; k++) t.step(); return t.s; });
  assert.deepEqual([...a.px], [...b.px]);
  assert.equal(a.shots, b.shots);
});

test('the fourth killed before its lights are all back: the dark ones break up too, and nothing is left', () => {
  const t = third(), { sim, s } = t;
  const c = s.fourth ?? (t.until(() => s.fourth), s.fourth);
  for (let k = 0; k < 40 && c.ship.alive; k++) {
    Object.assign(c.ship.dmg.staying, { seal: 0, heat: 0 });
    c.ship.dmg.hull = Math.min(c.ship.dmg.hull, 1);
    sim.projectiles.spawn({ pos: c.pos.clone().add(new Vector3(0, 0, 14)), vel: new Vector3(0, 0, -900), damage: 1e9, owner: 'player', life: 1, radius: 1, source: sim.player.id, pierce: 100 });
    t.step();
  }
  assert.ok(!c.ship.alive);
  t.until(() => !sim.swarm, 12);
});

/** What each of its other attacks takes of you: set off from where `at` puts you, then `input` flown (or held still) till it is over. */
function takes(act, at, input = null, seed = 3, last = null) {
  const t = third({ seed }), { sim, s, events } = t, p = sim.player;
  built(t);
  at(t);
  sets(t, act, last);
  sim.invincible = false;
  Object.assign(p.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  events.length = 0;
  const from = sim.time, there = p.flight.position.clone();
  let k = 0;
  while (k++ < 9 / DT && (s.ship?.act === act || s.state.some((x) => x === 4))) {
    if (!input) { p.flight.position.copy(there); p.flight.velocity.set(0, 0, 0); }
    t.step(input ? input(t) : { throttle: 0 });
  }
  return { lost: 1e6 - p.dmg.hull, met: events.some((e) => e.type === 'swarm' && e.what === 'gore'), first: events.find((e) => e.type === 'swarm' && ['slug', 'drives', 'ram'].includes(e.what)), from, t };
}
const AHEAD = (t) => t.beside(0, 0, 320), UNDER = (t) => t.beside(0, 150), ASTERN = (t) => t.beside(0, 0, -300);
/** Boost held, across the way it faces: off to one side of the stream, over or under the bow gun, and one way kept to from when its bow is on you as it comes round. */
const aside = ({ s, sim }) => {
  const W = s.ship;
  if (W.act !== 'drive') return { aimDir: (W.act === 'bow' ? s.up : s.right).clone(), throttle: 1, boost: true };
  if (W.lay < W.tells - SWARM.ship.drive.settles) return { throttle: 0 };
  if (W.lay - DT < W.tells - SWARM.ship.drive.settles) { // across its way at you, on the side your nose is already
    const { position, quaternion } = sim.player.flight, from = position.clone().sub(s.at).normalize(), nose = new Vector3(0, 0, -1).applyQuaternion(quaternion);
    sim.broke = nose.addScaledVector(from, -nose.dot(from)).addScaledVector(s.up, 0.05).normalize();
  }
  return { aimDir: sim.broke.clone(), throttle: 1, boost: true };
};

test('ahead of it is its bow gun, under it the stream off its deck, astern of it the ship itself: each with its sign, each hits one who stays, hardly one who goes', () => {
  for (const [act, at, sign] of [['bow', AHEAD, SWARM.ship.bow.tell], ['stream', UNDER, SWARM.ship.stream.tell], ['drive', ASTERN, SWARM.ship.drive.tell]]) {
    let stays = 0, goes = 0;
    for (const seed of [3, 4]) {
      const a = takes(act, at, null, seed);
      assert.ok(a.first && a.first.at - a.from > sign - 3 * DT, `${act}: its sign first`);
      stays += a.lost;
      goes += takes(act, at, aside, seed).lost;
    }
    assert.ok(stays > 45, `${act}: staying lost ${stays}`);
    assert.ok(goes < 0.45 * stays, `${act}: going lost ${goes} of ${stays}`);
  }
});

test('it drives home from wherever it sets out: astern of it, on its quarter, over it, far off; one who breaks aside is missed', () => {
  for (const [at, last] of [[ASTERN], [(t) => t.beside(200, 0, -230)], [(t) => t.beside(0, 200), 'stream'], [(t) => t.beside(200), 'side'], [(t) => t.beside(0, 0, -480)]]) {
    assert.ok(takes('drive', at, null, 3, last).met, `${at}: one who stays`);
    assert.ok(!takes('drive', at, aside, 3, last).met, `${at}: one who breaks aside`);
  }
});

test('with none of its drones left at one end, that end drives through nobody', () => {
  const t = third(), { sim, s } = t, f = sim.player.flight;
  built(t);
  ASTERN(t);
  const there = f.position.clone();
  sets(t, 'drive');
  while (s.ship?.act === 'drive') {
    f.position.copy(there); f.velocity.set(0, 0, 0);
    s.stun(s.at, 400);
    t.step({ throttle: 0 });
  }
  assert.ok(!t.events.some((e) => e.type === 'swarm' && e.what === 'gore'), 'all adrift: there is no hull to be hit by');
});

test('it goes for your squadmates too: whom, is asked afresh for each attack', () => {
  const sim = squadronSim({ number: 8, wing: 4, mates: 4, seed: 5 }), whom = [];
  sim.invincible = true;
  sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400)), 'droneswarm');
  const t = third({ sim }), { s } = t;
  built(t);
  for (let k = 0; k < 90 / DT; k++) {
    for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
    const was = s.ship.act;
    t.step({ throttle: 0.6 });
    if (s.ship.act && !was) whom.push(s.ship.meant === sim.player);
  }
  const yours = whom.filter(Boolean).length;
  assert.ok(whom.length > 6 && yours > 1 && yours < whom.length, `${yours} of ${whom.length} yours`);
});

test('the wingman it drives at gone, it breaks off: never on at you with no warning', () => {
  const sim = squadronSim({ number: 8, wing: 4, mates: 4, seed: 5 });
  sim.invincible = true;
  sim.spawnBoss(sim.player.flight.position.clone().add(new Vector3(0, 0, -400)), 'droneswarm');
  const t = third({ sim }), { s } = t;
  built(t);
  t.until(() => s.ship.act === 'drive' && s.ship.meant !== sim.player, 240);
  s.ship.meant.alive = false;
  t.step({ throttle: 0 });
  t.step({ throttle: 0 });
  assert.notEqual(s.ship.act, 'drive');
});

test('worn thin, it still has more than one thing to do, and never the same three times running', () => {
  const t = third(), { s } = t, acts = [];
  built(t);
  for (let i = 0, left = 0; i < s.N; i++) if (s.state[i] === 1 && ++left > 60) { s.state[i] = 0; s.alive--; }
  for (let k = 0; k < 45 / DT; k++) {
    t.beside(0, 170);
    const was = s.ship.act;
    t.step({ throttle: 0 });
    if (s.ship.act && !was) acts.push(s.ship.act);
  }
  assert.ok(acts.length > 3 && acts.every((a, i) => i < 2 || a !== acts[i - 1] || a !== acts[i - 2]), acts.join());
});

test('wherever you stay about it you meet more than one of its attacks, and the stream thins it', () => {
  for (const at of [(t) => t.beside(200), (t) => t.beside(0, 170), (t) => t.beside(0, 0, -260), (t) => t.beside(0, 0, 300)]) {
    const t = third(), { s, sim } = t, acts = new Set();
    built(t);
    let was = null;
    for (let k = 0; k < 32 / DT; k++) {
      at(t);
      t.step({ throttle: 0 });
      if (s.ship.act && s.ship.act !== was) acts.add(s.ship.act);
      was = s.ship.act;
    }
    assert.ok(acts.size >= 2, [...acts].join());
    assert.ok(sim.boss.alive);
  }
  const { t } = takes('stream', UNDER);
  assert.ok(t.s.flying(3) <= t.s.N - SWARM.ship.stream.many[0] + 1);
});

test('its warnings: BROADSIDE, BOW GUN and BREAK ASIDE under the reticle for you, the comms for a wingman', () => {
  for (const [at, act, words] of [[AHEAD, 'bow', 'BOW GUN'], [ASTERN, 'drive', 'BREAK ASIDE']]) {
    const t = third();
    built(t);
    at(t);
    sets(t, act);
    assert.equal(broadsideWarning(t.sim), words);
  }
});
