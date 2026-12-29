// The Swarm's last stage: the third command drone's fall that is not the end, the fourth that wakes, the launch ship called
// back, and the warship the drones build round it (src/sim/droneship.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { layShip } from '../src/sim/droneship.js';
import { SWARM, droneCount } from '../src/sim/droneswarm.js';
import { DT, controls } from './simkit.js';
import { swarmSim } from './swarmkit.js';

const W = SWARM.wake;
/** A Swarm at `sector` whose third command drone has just fallen; `events` its own, `step(input)` one step. */
function third({ seed = 3, sector = 8 } = {}) {
  const sim = swarmSim(seed, sector), events = [];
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
const built = (t) => t.until(() => t.s.shape === 'ship' && t.s.act === 'hold');
const said = (events, what) => events.filter((e) => e.type === 'swarm' && e.what === what);

test('every drone has a place in the ship, for any number of them, and with fewer it is as long and thinner', () => {
  for (const n of [270, 225, 180, 140, 90, 40]) assert.equal(layShip(n, 270).slots.length, n);
  const whole = layShip(270), worn = layShip(150, 270);
  assert.equal(worn.length, whole.length);
  assert.ok(worn.apart > whole.apart);
  assert.ok(whole.plates.length > 150);
});

test('the third command drone down is not the end: it goes dark, the fourth wakes, and the bar never says it is won', () => {
  const t = third(), { sim, s, events } = t;
  assert.equal(s.shape, 'dark');
  assert.ok(sim.boss.alive && !s.done);
  assert.ok(Math.abs(s.bar() - 0.25) < 1e-9, `the bar: ${s.bar()}`);
  assert.deepEqual(said(events, 'fell').map((e) => e.left), [0]);
  assert.equal(said(events, 'wakes').length, 0);
  t.until(() => said(events, 'wakes').length > 0, W.calm + 0.2);
  assert.ok(s.fourth.ship.dmg.staying.seal > 0, 'sealed as it wakes');
  assert.equal(events.filter((e) => e.type === 'explode' && e.role === 'droneswarm').length, 0);
});

test('the launch ship comes back and fills the ranks, never more drones than it came with, and they build the ship', () => {
  for (const sector of [5, 12]) {
    const t = third({ sector }), { s } = t, N = droneCount(sector);
    let bar = s.bar(), most = 0;
    for (let k = 0; k < 18 / DT; k++) {
      t.step();
      let n = 0;
      for (let i = 0; i < s.N; i++) if (s.state[i] !== 0) n++;
      most = Math.max(most, n);
      assert.ok(s.bar() <= bar + 1e-9, 'the bar only falls');
      bar = s.bar();
    }
    assert.equal(s.N, N);
    assert.ok(most <= N && most > 0.98 * N, `${most} of ${N}`);
    assert.equal(s.shape, 'ship');
    assert.equal(s.launch, null);
    const whole = s.ship.whole.reduce((a, b) => a + b, 0);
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
  t.until(() => { if (s.shape === 'ship') t.beside(175); return s.shape === 'ship' && s.act === 'hold'; });
  sim.invincible = false;
  Object.assign(sim.player.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  events.length = 0;
  const at = f.position.clone(), before = s.shots;
  for (let k = 0; k < seconds / DT; k++) {
    const { side, lay } = s.ship;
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
  s.torn = 0;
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
