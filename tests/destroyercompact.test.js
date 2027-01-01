// The Compact's destroyer in the sim (docs/superpowers/specs/2026-12-31-destroyers-design.md, build 3): its flight, its parts and small guns, its eight missiles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Quaternion, Vector3 } from 'three';
import { BREACH, SALVO, harmOf, shareOut } from '../src/sim/destroyercompact.js';
import { TURN_GAP } from '../src/sim/destroyer.js';
import { createOrdnance } from '../src/sim/ordnance.js';
import { incomingMissiles, missileWarning } from '../src/ui/hud.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const AHEAD = new Vector3(0, 0, -1);
/** One in open space, you `off` from it, kept whole and at `s.at` or going `s.vel`; `held`: it stays where it is, its nose ahead; its small guns still unless `guns`. */
function under(off, { held = true, guns = false, options = {} } = {}) {
  const way = new Vector3(), sim = openSpace(arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] }, {}, 5, options)), me = sim.player, home = me.flight.position.clone();
  sim.invincible = false;
  const ship = sim.spawnEnemy('destroyercompact', home.clone(), new Quaternion(), { side: 'compact' });
  if (!guns) ship.small.left.fill(Infinity);
  ship.attacks.rest = 0;
  const s = { sim, me, home, ship, salvo: ship.attacks.salvo, at: home.clone().add(new Vector3(...off)), vel: new Vector3(), lost: 0, shield: 0, events: [], held,
    air() { const out = []; sim.ordnance.forEachActive((o) => { if (o.source === ship.id && o.kind === 'missile') out.push(o); }); return out; },
    step(seconds, each = () => {}, keys = {}) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        s.at.addScaledVector(s.vel, DT);
        me.flight.position.copy(s.at); me.flight.velocity.copy(s.vel);
        const speed = s.vel.length();
        if (speed > 0) me.flight.quaternion.setFromUnitVectors(AHEAD, way.copy(s.vel).divideScalar(speed));
        me.flight.throttle = (speed - 8) / 52;
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = s.shield;
        if (ship.alive && s.held) { ship.flight.position.copy(home); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0); }
        sim.step(DT, controls(sim, keys));
        s.lost += me.dmg.hullMax - me.dmg.hull;
        s.events.push(...sim.drainEvents());
        each();
      }
    },
    until(what, most = 16) { let t = 0; for (; !what() && t < most; t += DT) s.step(DT); assert.ok(what(), `not within ${most} s`); return t; },
    /** `damage` at `at` in its frame, from `out`; what came off. */
    shoot(at, out, damage) {
      const to = new Vector3(...at).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), from = new Vector3(...out).applyQuaternion(ship.flight.quaternion), was = s.events.length;
      ship.dmg.shield = 0;
      sim.projectiles.spawn({ pos: to.clone().addScaledVector(from, 60), vel: from.multiplyScalar(-900), damage, owner: 'player', life: 0.2, radius: 0.6, source: me.id });
      s.step(0.2);
      return s.events.slice(was).filter((e) => e.type === 'pieceOff').map((e) => e.piece);
    },
  };
  return s;
}
const ahead = (far) => [0, 0, -far];
/** A squadmate of yours `off` from the ship, held there. */
function mate(s, off) {
  const at = s.home.clone().add(new Vector3(...off)), m = s.sim.spawnEnemy('strafer', at, new Quaternion(), { side: 'hegemony', friendly: true });
  const hold = () => { m.flight.position.copy(at); m.flight.velocity.set(0, 0, 0); m.dmg.hull = m.dmg.hullMax; };
  return { m, hold };
}
const off = (s) => s.ship.flight.position.distanceTo(s.at);
const noseOn = (s) => AHEAD.clone().applyQuaternion(s.ship.flight.quaternion).dot(s.at.clone().sub(s.ship.flight.position).normalize());

test('it holds 450 to 750 off with its nose on you, and 300 to 500 once its dish is gone', () => {
  for (const from of [1100, 500]) {
    const s = under(ahead(from), { held: false });
    s.step(50);
    assert.ok(off(s) >= 430 && off(s) <= 770, `from ${from}: ${off(s).toFixed(0)} off`);
    assert.ok(noseOn(s) > 0.98, `nose ${noseOn(s).toFixed(3)}`);
  }
  const s = under(ahead(700), { held: false });
  s.ship.pieces.list.find((p) => p.does === 'dish').off = true;
  s.step(40);
  assert.ok(off(s) >= 280 && off(s) <= 520, `no dish: ${off(s).toFixed(0)} off`);
});
test('its dish, its racks and its engines come off; one engine gone halves its turn, both stop it', () => {
  const s = under(ahead(600)), { ship } = s, rate = ship.stats.flight.yawRate;
  for (const [name, at, out] of [['dish', [0, 10, -13], [0, 1, 0]], ['rack-r', [27.5, 0, 12], [1, 0, 0]], ['rack-l', [-27.5, 0, 12], [-1, 0, 0]], ['engine-r', [15.75, 0, 50], [0, 0, 1]], ['engine-l', [-15.75, 0, 50], [0, 0, 1]]]) {
    ship.dmg.hull = ship.dmg.hullMax;
    assert.deepEqual(s.shoot(at, out, ship.dmg.hullMax * 0.6), [name]);
    if (name === 'engine-r') assert.ok(Math.abs(ship.pieces.flight.yawRate - rate / 2) < 1e-9);
  }
  assert.equal(ship.pieces.flight.yawRate, 0);
});
test('its small guns reach you where you sit, and its fall is a wreck in two', () => {
  const s = under([0, 120, -270], { guns: true });
  s.ship.attacks.rest = Infinity;
  s.step(20);
  assert.ok(s.lost > 5 && s.lost < 40, `${s.lost.toFixed(1)} in 20 s`);
  s.ship.dmg.hull = 1;
  s.shoot([15, 0, -33], [1, 0, 0], 50);
  assert.equal(s.ship.alive, false);
  assert.ok(s.events.some((e) => e.wreck?.fall), 'it falls');
});
test('a salvo is shared out: all eight at the only mark, three at whom it is after, never four at you', () => {
  const share = (n, you) => [...shareOut(n, you, [])];
  assert.deepEqual(share(1, 0), [8]);
  assert.deepEqual(share(1, -1), [8]);
  assert.deepEqual(share(2, 0), [3, 5]);
  assert.deepEqual(share(2, 1), [5, 3]);
  assert.deepEqual(share(3, 0), [3, 3, 2]);
  assert.deepEqual(share(6, 4), [3, 1, 1, 1, 1, 1]);
  for (let n = 1; n < 12; n++) for (let you = -1; you < n; you++) { const got = share(n, you); assert.equal(got.reduce((a, b) => a + b, 0), 8, `${n} ${you}`); if (you >= 0 && n > 1) assert.ok(got[you] <= 3, `${got}`); }
  assert.deepEqual([1, 3, 4, 8].map(harmOf), [9, 9, 6.75, 27 / 8]);
});
test('its hatches lift 1.2 s at a mark within 900, then eight go straight up at once, and you are warned of them', () => {
  for (const [far, lifts] of [[880, true], [940, false]]) { const s = under(ahead(far)); s.step(0.3); assert.equal(s.ship.attacks.now === 'salvo', lifts, `${far}`); }
  const s = under(ahead(600));
  s.until(() => s.salvo.phase === 'lifts', 1);
  assert.equal(s.events.find((e) => e.type === 'destroyerHatches').lasts, SALVO.warns);
  assert.ok(Math.abs(s.until(() => s.air().length) - SALVO.warns) < 0.05);
  assert.equal(s.air().length, 8);
  for (const o of s.air()) { assert.ok(o.vel.y > 90, 'straight up'); assert.equal(o.target, s.me); assert.ok(Math.abs(o.damage - 27 / 8 * s.sim.difficulty.damage) < 1e-9); }
  assert.ok(incomingMissiles(s.sim).length > 0);
  const launch = s.events.filter((e) => e.type === 'missile');
  assert.equal(launch.length, 1);
  assert.equal(launch[0].mouths.length, 8);
  s.step(0.5);
  for (const o of s.air()) assert.ok(s.ship.flight.position.distanceTo(o.pos) > 30, 'clear of its deck');
});
test('each jumps once on its way, 45 in 0.2 s, and never to nearer than 120', () => {
  for (const [far, jumps] of [[700, true], [260, false]]) {
    const s = under(ahead(far)), was = new Map(), fast = new Map();
    s.until(() => s.air().length);
    s.step(7, () => {
      for (const o of s.air()) {
        const from = was.get(o)?.clone(), went = from ? from.distanceTo(o.pos) : 0;
        if (went > SALVO.speed * DT * 1.5) { const f = fast.get(o) ?? { far: 0, steps: 0 }; f.far += went; f.steps++; fast.set(o, f); assert.ok(o.pos.distanceTo(s.at) >= 119, 'not at your nose'); }
        was.set(o, o.pos.clone());
      }
    });
    assert.equal(fast.size, jumps ? 8 : 0, `${far}: ${fast.size} jump`);
    for (const f of fast.values()) { assert.ok(Math.abs(f.far - 45) < 1, `${f.far}`); assert.ok(Math.abs(f.steps * DT - 0.2) < 0.02); }
  }
});
test('one who sits still takes no more than 27 of all eight', () => {
  const s = under(ahead(600));
  s.until(() => s.air().length);
  s.ship.attacks.rest = Infinity;
  s.step(12);
  assert.equal(s.air().length, 0);
  assert.ok(s.lost > 15 && s.lost <= 27 * s.sim.difficulty.damage + 1e-6, `${s.lost}`);
});
test('one who flies straight on across its nose is struck: each leads its mark by what its own jump saves', () => {
  for (const side of [-1, 1]) {
    const s = under([side * -150, 0, -550]);
    s.vel.set(side * 60, 0, 0);
    s.until(() => s.air().length);
    s.ship.attacks.rest = Infinity;
    s.step(12);
    assert.ok(s.lost > 15, `${side}: ${s.lost}`);
  }
});
test('with a squadmate in reach three come at you and five at it, 9 and 5.4 each', () => {
  const s = under(ahead(600)), { m, hold } = mate(s, [200, 0, -600]);
  for (let t = 0; t < 2 && !s.air().length; t += DT) { hold(); s.step(DT); }
  const you = s.air().filter((o) => o.target === s.me), it = s.air().filter((o) => o.target === m), each = (o) => o.damage / s.sim.difficulty.damage;
  assert.deepEqual([you.length, it.length], [3, 5]);
  assert.ok(Math.abs(each(you[0]) - 9) < 1e-9 && Math.abs(each(it[0]) - 5.4) < 1e-9, `${each(you[0])}, ${each(it[0])}`);
});
test('its dish shot off, those in the air turn for one second more, the next follow for one', () => {
  const s = under(ahead(850));
  s.until(() => s.air().length);
  s.step(1.2);
  assert.ok(s.air().every((o) => o.steers > 2));
  assert.deepEqual(s.shoot([0, 10, -13], [0, 1, 0], s.ship.dmg.hullMax * 0.3), ['dish']);
  assert.ok(s.air().length > 0 && s.air().every((o) => o.steers <= 1));
  s.until(() => !s.air().length);
  s.ship.attacks.rest = 0;
  s.until(() => s.air().length);
  assert.ok(s.air().every((o) => o.steers === 1));
});
test('it dead or gone, its missiles lose you in a second', () => {
  const s = under(ahead(850));
  s.until(() => s.air().length);
  s.ship.dmg.hull = 1;
  s.shoot([15, 0, -33], [1, 0, 0], 50);
  assert.equal(s.ship.alive, false);
  assert.ok(s.air().length > 0 && s.air().every((o) => o.steers <= 1));
});
test('two of a side fire by turns, and it rests between its salvos', () => {
  const s = under(ahead(600)), other = s.sim.spawnEnemy('destroyercompact', s.home.clone().add(new Vector3(300, 0, 0)), new Quaternion(), { side: 'compact' });
  other.attacks.rest = 0; other.small.left.fill(Infinity);
  const starts = [];
  s.step(25, () => {
    assert.ok(!(s.ship.attacks.now && other.attacks.now), 'both at once');
    for (const e of s.events.splice(0)) if (e.type === 'destroyerHatches') starts.push([e.id, s.sim.time]);
  });
  assert.ok(starts.length >= 2 && new Set(starts.map(([id]) => id)).size === 2, `${starts}`);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i][1] - starts[i - 1][1] >= TURN_GAP);
});
/** The attacks it starts in `seconds`, by name. */
function starts(s, seconds) {
  const out = [];
  s.step(seconds, () => { for (const e of s.events.splice(0)) if (e.type === 'destroyerHatches') out.push(e.attack); });
  return out;
}
/** One `off` from you that lets its penetrating missile go first; it, in the air. */
function pierced(off, options) {
  const s = under(off, options);
  s.ship.attacks.last = 'salvo';
  s.until(() => s.air().length);
  return [s, s.air()[0]];
}
test('the penetrating missile goes after each salvo, alone beyond 900, and not beyond 1,600', () => {
  assert.deepEqual(starts(under(ahead(500)), 45).slice(0, 3), ['salvo', 'breach', 'salvo']);
  assert.deepEqual([...new Set(starts(under(ahead(1200)), 45))], ['breach']);
  assert.deepEqual(starts(under(ahead(1680)), 8), []);
});
test('the great hatch opens 1.6 s, to any side, then one missile goes up and the warning has its own word', () => {
  for (const off of [ahead(600), [0, 0, 600], [600, 0, 0]]) {
    const s = under(off);
    s.ship.attacks.last = 'salvo';
    s.until(() => s.ship.attacks.breach.phase === 'lifts', 1);
    assert.equal(s.events.find((e) => e.type === 'destroyerHatches').lasts, 1.6);
    assert.ok(Math.abs(s.until(() => s.air().length) - 1.6) < 0.05);
    const [o, more] = s.air();
    assert.equal(more, undefined);
    assert.ok(o.vel.y > 80 && o.target === s.me && o.breachFactor === 0);
    assert.match(missileWarning(incomingMissiles(s.sim)), /^PIERCING MISSILE/);
  }
});
test('it goes past a full shield: 18 off the hull before scale, and nothing off the shield', () => {
  const [s] = pierced(ahead(600));
  s.shield = s.me.dmg.shieldMax;
  let shield = 0;
  for (let t = 0; t < 12 && s.air().length; t += DT) s.step(DT, () => { shield += s.shield - s.me.dmg.shield; });
  assert.ok(Math.abs(s.lost - BREACH.damage * s.sim.difficulty.damage) < 1e-6 && s.lost <= 23, `${s.lost}`);
  assert.equal(shield, 0);
});
test('one shot of 18 brings it down, or three light ones, or a missile of yours that meets it', () => {
  for (const [damage, needs] of [[18, 1], [8, 3]]) {
    const [s, o] = pierced(ahead(900)), { serial } = o;
    s.step(3);
    let shots = 0;
    for (; o.active && o.serial === serial && shots < 9; shots++) {
      const way = o.vel.clone().normalize();
      s.sim.projectiles.spawn({ pos: o.pos.clone().addScaledVector(way, 60), vel: way.multiplyScalar(-900), damage, owner: 'player', life: 0.2, radius: 0.6, source: s.me.id });
      s.step(0.15);
    }
    assert.equal(shots, needs);
    assert.equal(s.lost, 0);
  }
  const [s, o] = pierced(ahead(900));
  s.step(3);
  const way = o.vel.clone().normalize();
  s.sim.ordnance.spawn({ kind: 'missile', pos: o.pos.clone().addScaledVector(way, 90), vel: way.multiplyScalar(-145), life: 3, damage: 40, owner: 'player', source: s.me.id });
  s.step(1);
  assert.equal(s.sim.ordnance.activeCount, 0, 'both are gone');
});
test('flares draw it, and its dish shot off it stops turning a second later', () => {
  const [f, o] = pierced(ahead(600));
  f.until(() => o.pos.distanceTo(f.me.flight.position) < 150);
  f.step(DT, undefined, { modules: [true] });
  f.step(3);
  assert.ok(!o.active || o.target !== f.me, 'a flare has it');
  assert.equal(f.lost, 0);
  const [s, q] = pierced(ahead(900));
  s.step(2);
  s.shoot([0, 10, -13], [0, 1, 0], s.ship.dmg.hullMax * 0.3);
  assert.ok(q.active && q.steers <= 1);
  s.until(() => q.steers <= 0, 1.2);
  const way = q.vel.clone();
  s.vel.set(60, 0, 0);
  s.step(1);
  assert.ok(q.vel.distanceTo(way) < 1e-9, 'it flies straight on');
});
test("your own side's fires at your foes without waiting for you, and its missiles pass you by", () => {
  const sim = openSpace(arena({}, {}, 5)), me = sim.player, home = me.flight.position.clone();
  sim.invincible = false;
  const ship = sim.spawnEnemy('destroyercompact', home.clone().add(new Vector3(0, 0, 500)), new Quaternion(), { side: 'compact' });
  me.side = 'compact'; ship.friendly = true;
  ship.small.left.fill(Infinity);
  const foe = sim.spawnEnemy('gunboat', home.clone().add(new Vector3(0, 0, -100)), new Quaternion(), { side: 'hegemony' }), at = foe.flight.position.clone(), from = ship.flight.position.clone();
  ship.attacks.rest = 0;
  let sent = 0, hurt = 0, harmed = 0;
  for (let t = 0; t < 14; t += DT) {
    foe.flight.position.copy(at); foe.flight.velocity.set(0, 0, 0); ship.flight.position.copy(from); ship.flight.quaternion.identity(); me.flight.position.copy(home).setZ(home.z + 80); // (in their way)
    me.dmg.shield = me.dmg.shieldMax; me.dmg.hull = me.dmg.hullMax; foe.dmg.shield = 0; foe.dmg.hull = foe.dmg.hullMax; foe.fireCooldown = 9;
    sim.step(DT, controls(sim));
    sim.ordnance.forEachActive((o) => { if (o.source === ship.id) { sent++; assert.ok(o.target !== me); assert.equal(o.side, 'compact'); } });
    sim.drainEvents();
    harmed += me.dmg.shieldMax - me.dmg.shield + me.dmg.hullMax - me.dmg.hull;
    hurt += foe.dmg.hullMax - foe.dmg.hull;
  }
  assert.ok(sent > 0, 'it fires');
  assert.ok(hurt > 0, 'they get there');
  assert.equal(harmed, 0);
});
test('a step with its eight in the air allocates no more than with eight of any other missile', () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc'), pool = createOrdnance(40), t = { id: 1, alive: true, flight: { position: new Vector3(0, 0, -600), velocity: new Vector3(40, 0, 0) } };
  const { speed, turnRate, life, leap, steers } = SALVO;
  const plain = { kind: 'missile', pos: new Vector3(), vel: new Vector3(), via: new Vector3(0, 60, 0), speed, turnRate, life, damage: 3, target: t, targetId: 1, owner: 'enemy', side: 'compact', source: 7 }, its = { ...plain, leap, steers };
  const round = (one) => { for (let i = 0; i < 8; i++) { one.vel.set(0, speed, 0); pool.spawn(one); } for (let i = 0; i < 700; i++) pool.step(DT); };
  for (let i = 0; i < 30; i++) { round(plain); round(its); }
  const bytes = (one) => {
    let each = Infinity;
    for (let k = 0; k < 8; k++) {
      gc();
      const was = process.memoryUsage().heapUsed;
      for (let i = 0; i < 10; i++) round(one);
      each = Math.min(each, (process.memoryUsage().heapUsed - was) / 7000);
    }
    return each;
  }, usual = bytes(plain), here = bytes(its);
  assert.ok(here < usual + 20, `${here} bytes a step, ${usual} with the others`);
});
