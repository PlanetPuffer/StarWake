// Over the gas giant (sim/gasgiant.js, sim/hazards.js): its works solid with the targets on them, its cloud as the floor of everything
// but your ship and your shots, how it hides you and what its depths cost, and its lightning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { GAS } from '../src/gen/terrain.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DEEP, dealSeats } from '../src/sim/gasgiant.js';
import { BOLT, BOLT_TELL, HAZARD_OF } from '../src/sim/hazards.js';
import { hullGap, shipHit } from '../src/sim/boss.js';
import { CREATURE_ROLES, surfaceMix } from '../src/sim/run.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { createSim } from '../src/sim/world.js';
import { incomingMissiles } from '../src/ui/hud.js';
import { DT, controls, inRun } from './simkit.js';
import { flySurface } from './surfacekit.js';

const UP = new Vector3(0, 1, 0);
const over = (n = 5, seed = 1, options) => inRun(GAS, n, seed, options);
/** `sim` with nothing on it but its works, you `up` over the cloud: no guns, no fliers, no lightning. */
function quiet(sim, up = 300) {
  sim.enemies.length = 0;
  sim.hazards.bolt.timer = Infinity;
  sim.objective = null;
  sim.player.flight.position.set(0, up, 0);
  return sim;
}
const fly = (sim, seconds, make = () => ({})) => {
  const events = [];
  for (let k = 0; k < seconds / DT; k++) { sim.step(DT, controls(sim, make(k * DT))); events.push(...sim.drainEvents()); }
  return events;
};
/** You held `deep` under the level for `seconds`: the hull you lose, and the events. */
function held(sim, deep, seconds) {
  const { dmg, flight } = sim.player, from = dmg.hull;
  const events = [];
  for (let k = 0; k < Math.round(seconds / DT); k++) {
    flight.position.set(0, -deep, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return { lost: from - dmg.hull, events };
}

test('every target of a surface stands on a seat of a works, each on its own, with its guards; no creature, convoy, walker, landmark or prop', () => {
  for (const n of [5, 8, 12]) for (let seed = 1; seed <= 12; seed++) {
    const sim = over(n, seed), stood = sim.enemies.filter((e) => e.grounded && !sim.fort?.has(e)), targets = stood.filter((e) => e.objective); // (a sky fortress's parts hang in the air)
    assert.equal(targets.length, sim.objective.total);
    assert.equal(targets.length, Math.min(6, 3 + Math.ceil(n / 3)));
    assert.ok(stood.length > targets.length + 1 && stood.length <= 3 * sim.works.length);
    for (const e of stood) {
      const on = sim.works.find((w) => w.flight.position.distanceTo(e.flight.position) < 90), up = hullGap(on, e.flight.position);
      assert.ok(up < e.plan.foot + 1, `${e.role} hangs ${up} off its deck`);
      assert.ok(!CREATURE_ROLES.has(e.role) && !e.ai.drive && e.role !== 'hive', e.role);
      assert.ok(stood.every((o) => o === e || o.flight.position.distanceTo(e.flight.position) > 30));
    }
    assert.ok(new Set(targets.map((e) => sim.works.findIndex((w) => w.flight.position.distanceTo(e.flight.position) < 90))).size >= 3, 'on every works, or three of them');
    assert.deepEqual([sim.convoy, sim.walker, sim.landmark, sim.ruins, sim.landing, sim.sites.length, sim.props.length], [null, null, null, null, null, 0, 0]);
  }
  for (const env of ENVIRONMENTS) assert.ok(surfaceMix(12, env, GAS).every(([role]) => !CREATURE_ROLES.has(role)));
});

test('the same seed deals the same seats, no seat twice', () => {
  const roles = ['flak', 'generator', 'flak', 'battery', 'flak', 'generator'];
  for (let s = 1; s < 200; s++) for (const n of [3, 4]) {
    const dealt = dealSeats(s, n, roles, 12);
    assert.deepEqual(dealt, dealSeats(s, n, roles, 12));
    assert.equal(new Set(dealt.map((d) => d.i * 10 + d.seat)).size, dealt.length);
    assert.deepEqual(dealt.filter((d) => !d.guard).map((d) => d.role), roles);
  }
});

test('they sway with their deck, and the works are solid to ships and to shots', () => {
  const sim = over(5, 3), e = sim.enemies.find((o) => o.objective), at = e.flight.position.clone();
  sim.invincible = true;
  const on = sim.works.find((w) => w.flight.position.distanceTo(at) < 90), local = at.clone().sub(on.flight.position).applyQuaternion(on.flight.quaternion.clone().invert());
  fly(sim, 9);
  assert.ok(e.flight.position.distanceTo(at) > 0.5, 'it hangs still');
  assert.ok(e.flight.position.clone().sub(on.flight.position).applyQuaternion(on.flight.quaternion.clone().invert()).distanceTo(local) < 1e-6);
  quiet(sim);
  sim.projectiles.spawn({ pos: on.flight.position.clone().add(new Vector3(30, -90, 0)), vel: new Vector3(0, 200, 0), damage: 1, owner: 'player', life: 2, radius: 0.4 });
  let high = -Infinity;
  for (let k = 0; k < 60; k++) { sim.step(DT, controls(sim)); sim.projectiles.forEachActive((b) => { if (b.owner === 'player') high = Math.max(high, b.pos.y); }); }
  assert.ok(high < on.flight.position.y, `a shot from below got to ${high - on.flight.position.y} over its deck`);
  const f = sim.player.flight;
  f.position.copy(on.flight.position).add(new Vector3(0, 0, 40));
  assert.ok(hullGap(on, f.position) <= 0, 'not in its deck to begin with');
  for (let k = 0; k < 60; k++) sim.step(DT, controls(sim));
  assert.ok(hullGap(on, f.position) >= sim.player.radius * 0.8 - 0.5, 'you stand in its deck');
});

test('every target can be hit from most of the sky over it, and from near by, with a clear line and room for any ship', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 12; seed++) for (const sim of [over(12, seed)]) for (const e of sim.enemies.filter((o) => o.objective)) {
    const at = e.flight.position, wide = Math.max(...Object.values(SHIPS).map((s) => s.params?.radius ?? 5), 8);
    const clear = (reach, pad) => {
      let open = 0, all = 0;
      for (let a = 0; a < 24; a++) for (const up of [10, 25, 45, 70]) {
        const h = (a / 24) * Math.PI * 2, t = (up * Math.PI) / 180;
        const from = at.clone().add(new Vector3(Math.cos(h) * Math.cos(t), Math.sin(t), Math.sin(h) * Math.cos(t)).multiplyScalar(reach));
        const to = at.clone().add(from.clone().sub(at).setLength(e.radius));
        all++;
        if (sim.works.every((w) => shipHit(w, from, to, pad, 1) === null)) open++;
      }
      return open / all;
    };
    assert.ok(clear(400, 0.5) > 0.5, `${e.role}: a shot from far has ${clear(400, 0.5)} of the sky`);
    assert.ok(clear(90, wide) > 0.3, `${e.role}: a ship close by has ${clear(90, wide)}`);
    seen.add(e.role);
  }
  assert.ok(seen.size >= 4);
});

/** The places `reach` from target `e`, 25 to 65 degrees over it, that a shot `wide` across reaches it from past every works: the bearing of each. */
function sidesOnto(sim, e, reach, wide) {
  const out = [];
  for (let a = 0; a < 360; a += 15) for (const up of [25, 45, 65]) {
    const way = new Vector3().setFromSphericalCoords(1, ((90 - up) * Math.PI) / 180, (a * Math.PI) / 180), at = e.flight.position.clone().addScaledVector(way, reach);
    if (sim.works.every((w) => shipHit(w, at, e.flight.position.clone().addScaledVector(way, e.radius), wide, 1) === null)) { out.push({ a, at }); break; }
  }
  return out;
}

test('every weapon reaches every target from two sides well apart', () => {
  const armed = (kind) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === kind && ITEMS[id].damageKind);
  for (const id of [...armed('primary'), ...armed('secondary')]) {
    const second = ITEMS[id].kind === 'secondary', gun = { id, level: 1 }, reach = id === 'mines' ? 30 : 80;
    const sim = over(12, 4, { side: ITEMS[id].side ?? 'compact', loadout: mergeLoadout(second ? { secondaries: [gun] } : { primary: gun }) });
    const targets = sim.enemies.filter((e) => e.objective), { player } = sim, f = player.flight, look = new Matrix4();
    sim.enemies.length = 0;
    sim.enemies.push(...targets);
    sim.invincible = true;
    sim.hazards.bolt.timer = Infinity;
    for (const e of targets) {
      const sides = sidesOnto(sim, e, reach, 3), one = sides[0], apart = (s) => Math.abs(((s.a - one.a + 540) % 360) - 180);
      const other = sides.reduce((p, q) => (apart(q) > apart(p) ? q : p));
      assert.ok(sides.length > 1 && apart(other) >= 90, `${e.role} is open from ${sides.map((s) => s.a)}`);
      for (const side of [one, other]) {
        Object.assign(e.dmg, { hull: 1e6, hullMax: 1e6 });
        if (second) player.secondaries[0].charges = 1;
        const before = e.dmg.hull + e.dmg.shield;
        let left = before;
        for (let k = 0; k < 5 / DT && left >= before; k++) {
          sim.spawnTimer = 100;
          f.position.copy(side.at);
          f.velocity.set(0, 0, 0);
          f.quaternion.setFromRotationMatrix(look.lookAt(f.position, e.flight.position, UP));
          sim.step(DT, controls(sim, { aimDir: e.flight.position.clone().sub(f.position).normalize(), fire: !second, secondary: second && k % 100 < 80 }));
          left = e.dmg.hull + e.dmg.shield;
        }
        assert.ok(left < before, `${id} never harms a ${e.role} from ${side.a}`);
      }
    }
  }
});

test('your ship and your shots go through the cloud; their shots and missiles end at it, and everyone else is borne up by it, unhurt', () => {
  const sim = quiet(over(5, 2));
  sim.invincible = true;
  const from = new Vector3(0, 40, -300);
  const spawn = (owner, pool, extra) => pool.spawn({ pos: from.clone(), vel: new Vector3(0, -100, 0), damage: 1, owner, life: 3, radius: 0.5, ...extra });
  const mine = spawn('player', sim.projectiles), theirs = spawn('enemy', sim.projectiles);
  fly(sim, 1);
  const live = [];
  sim.projectiles.forEachActive((b) => live.push([b.owner, Math.round(b.pos.y)]));
  assert.deepEqual(live, [['player', -60]]);
  for (const owner of ['player', 'enemy']) sim.ordnance.spawn({ kind: 'missile', pos: from.clone(), vel: new Vector3(0, -100, 0), damage: 1, owner, life: 3, blast: 0, turnRate: 0, speed: 100, source: -1 });
  fly(sim, 1);
  const left = [];
  sim.ordnance.forEachActive((o) => left.push(o.owner));
  assert.deepEqual(left, ['player']);
  const [e] = sim.spawnGroup('dart', new Vector3(200, 120, 200), 1), hull = e.dmg.hull + e.dmg.shield;
  e.stun = 9; // limp, straight down
  e.flight.velocity.set(0, -90, 0);
  let low = Infinity;
  for (let k = 0; k < 180; k++) { e.flight.velocity.y = Math.min(e.flight.velocity.y, -60); sim.step(DT, controls(sim)); low = Math.min(low, e.flight.position.y); }
  assert.ok(e.alive && e.dmg.hull + e.dmg.shield === hull && low > 0, `at ${low}, ${e.dmg.hull}`);
});

test('a flare goes on through the cloud, as your ship and your shots do', () => {
  const sim = quiet(over(5, 2));
  sim.flares.spawn({ pos: new Vector3(0, 20, -200), vel: new Vector3(0, -60, 0), life: 3, owner: 'player', from: sim.player, seek: 0, speed: 60, accel: 0, turnRate: 0 });
  let low = Infinity;
  for (let k = 0; k < 90; k++) { sim.step(DT, controls(sim)); sim.flares.forEachAlive((fl) => { low = Math.min(low, fl.flight.position.y); }); }
  assert.ok(low < -20, `down to ${low}`);
});

test('in the cloud you are unseen, your shield waits, and there are no points for flying low over it', () => {
  const sim = quiet(over(5, 2)), { dmg } = sim.player;
  dmg.shield = 10;
  assert.equal(held(sim, 30, 8).lost, 0);
  assert.ok(sim.player.unseen && dmg.shield === 10);
  const score = sim.score;
  const events = fly(sim, 4, () => ({ throttle: 1, aimDir: new Vector3(0, 0.02, -1) }));
  sim.player.flight.position.y = 12;
  events.push(...fly(sim, 3, () => ({ throttle: 1, boost: true, aimDir: new Vector3(0, 0, -1) })));
  assert.ok(!events.some((ev) => ev.type === 'lowFlight') && sim.score === score);
  assert.ok(!sim.player.unseen && dmg.shield > 10);
});

test('missiles and locks on you lose you as you go into the cloud, warnings and all, and do not find you again', () => {
  const sim = quiet(over(8, 2)), f = sim.player.flight;
  const missile = (x) => sim.ordnance.spawn({
    kind: 'missile', pos: new Vector3(x, 120, 260), vel: new Vector3(0, -10, -120), speed: 120, turnRate: 3, life: 9, damage: 20, owner: 'enemy', target: sim.player, targetId: sim.player.id, source: -1,
  });
  sim.enemies.length = 0;
  f.position.set(0, 60, 0);
  const all = [missile(-30), missile(30)];
  sim.step(DT, controls(sim));
  assert.equal(incomingMissiles(sim).length, 2, 'over the cloud they are after you');
  const { dmg } = sim.player, before = dmg.hull + dmg.shield;
  held(sim, 25, DT);
  assert.equal(incomingMissiles(sim).length, 0, 'the warning stands on in the cloud');
  assert.ok(all.every((o) => o.target === null));
  held(sim, 25, 1);
  f.position.y = 60;
  sim.step(DT, controls(sim));
  assert.equal(incomingMissiles(sim).length, 0);
  assert.equal(dmg.hull + dmg.shield, before);
});

test('an enemy that is locking you lets go as you dive', () => {
  const sim = quiet(over(8, 2)), f = sim.player.flight;
  sim.invincible = true;
  const e = sim.spawnGround('battery', 0, -300, 1, { guard: true, floor: 200 });
  let locked = 0;
  for (let k = 0; k < 20 / DT && !locked; k++) {
    f.position.set(0, 230, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    locked = incomingMissiles(sim).length + sim.lockingPlayer.length;
  }
  assert.ok(locked && e.alive, 'it never went for you');
  held(sim, 25, 0.5);
  assert.deepEqual([sim.lockingPlayer.length, incomingMissiles(sim).length], [0, 0]);
  held(sim, 25, 12);
  assert.equal(incomingMissiles(sim).length, 0, 'it fires on you where you hide');
});

test('a dip costs nothing; deeper the alarm sounds at once and the comms say it; two seconds on the hull goes, 4 a second, 12 below 160', () => {
  const dip = held(quiet(over(5, 2)), 59, 20);
  assert.ok(dip.lost === 0 && !dip.events.some((ev) => ev.type === 'tooDeep' || ev.type === 'callout'));
  for (const [deep, dps] of [[70, DEEP.dps], [150, DEEP.dps], [170, DEEP.crushDps]]) {
    const sim = quiet(over(5, 2)), first = held(sim, deep, DEEP.grace);
    assert.equal(first.lost, 0, 'two seconds are free');
    assert.equal(first.events[0].type === 'callout' || first.events.some((ev) => ev.type === 'callout' && ev.text === 'Too deep. Climb.'), true);
    assert.ok(first.events.filter((ev) => ev.type === 'tooDeep').length >= 2);
    const shield = sim.player.dmg.shield, then = held(sim, deep, 3);
    assert.ok(Math.abs(then.lost - 3 * dps) < 0.3, `${then.lost} at ${deep}`);
    assert.equal(sim.player.dmg.shield, shield, 'the pressure is past the shield');
    assert.ok(!then.events.some((ev) => ev.type === 'callout'), 'said once');
  }
});

test('every ship is turned up by itself at 220, whatever you hold, and given back to you by 160, its hull not gone', () => {
  for (const id of Object.keys(SHIPS)) for (const boost of [false, true]) {
    const sim = quiet(over(5, 2, { ship: shipStats(startingProgress(1), id) })), f = sim.player.flight;
    f.position.y = 100;
    let low = 0, back = null, turning = 0;
    for (let k = 0; k < 60 / DT && back === null; k++) {
      sim.step(DT, controls(sim, { aimDir: new Vector3(0, -1, 0.01).normalize(), throttle: 1, boost }));
      low = Math.min(low, f.position.y);
      if (sim.dive.turning) turning += DT;
      else if (turning > 0) back = f.position.y;
    }
    assert.ok(back !== null && back > -165 && low < -215 && low > -420, `${id}: down to ${low}, let go at ${back}`);
    assert.ok(sim.player.alive && turning < 9, `${id} took ${turning} s`);
  }
});

test('your wingmen stay over the cloud while you hide in it, and find you again', () => {
  const sim = quiet(over(5, 2, { ship: shipStats({ ...startingProgress(1), side: 'compact' }) }));
  sim.invincible = true;
  sim.callBeacon();
  fly(sim, 5);
  assert.ok(sim.wing.length > 0, 'no wing to look at');
  let low = Infinity;
  for (let k = 0; k < 20 / DT; k++) {
    sim.player.flight.position.y = Math.min(sim.player.flight.position.y, -40);
    sim.step(DT, controls(sim, { throttle: 0.6, aimDir: new Vector3(Math.sin(k / 300), 0, Math.cos(k / 300)) }));
    for (const w of sim.wing) low = Math.min(low, w.flight.position.y);
  }
  assert.ok(low > 0, `one was at ${low}`);
  for (const w of sim.wing) assert.ok(w.flight.position.distanceTo(sim.player.flight.position) < 500);
});

test('lightning: a glow of 1.8 s where it will stand, then 25 to all in 45 across at any height, once, never by a works', () => {
  assert.equal(HAZARD_OF[GAS], 'lightning');
  const sim = quiet(over(5, 4)), b = sim.hazards.bolt;
  b.timer = 0.1;
  const p = sim.player.flight.position;
  let told = null, struck = null;
  const [e] = sim.spawnGroup('dart', new Vector3(900, 500, 900), 1);
  const hulls = () => [sim.player, e].map((s) => s.dmg.hull + s.dmg.shield);
  let before = null;
  for (let k = 0; k < 4 / DT && struck === null; k++) {
    if (told) { p.set(told.pos.x + 15, 500, told.pos.z); e.flight.position.set(told.pos.x, 80, told.pos.z + 15); before = hulls(); } else p.set(0, 300, 0);
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'boltTell') told = { ...ev, at: sim.time };
      if (ev.type === 'bolt') struck = { ...ev, at: sim.time };
    }
  }
  assert.ok(Math.abs(struck.at - told.at - BOLT_TELL) < 0.05 && struck.pos.equals(told.pos));
  for (let k = 0; k < 15; k++) { p.set(told.pos.x + 15, 500, told.pos.z); e.flight.position.set(told.pos.x, 80, told.pos.z + 15); sim.step(DT, controls(sim)); }
  const after = hulls();
  assert.ok(Math.abs(before[0] - after[0] - BOLT.hurt) < 1e-6 && before[1] - after[1] > 0, `${before} to ${after}`);
  assert.equal(BOLT.radius * 2, 45);
});

test('over many bolts none stands by a works, half of them where you are heading', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const sim = quiet(over(5, seed)), w = sim.works[0].flight.position;
    sim.invincible = true;
    sim.hazards.bolt.timer = 1;
    let bolts = 0;
    for (let k = 0; k < 120 / DT; k++) {
      sim.player.flight.position.set(w.x + 100 * Math.cos(k / 400), 280, w.z + 100 * Math.sin(k / 400));
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'bolt') {
        bolts++;
        for (const o of sim.works) assert.ok(Math.hypot(ev.pos.x - o.flight.position.x, ev.pos.z - o.flight.position.z) > 150, 'on a works');
      }
    }
    assert.ok(bolts >= 6, `${bolts} in two minutes`);
  }
  let ahead = 0, all = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const sim = quiet(over(5, seed)), f = sim.player.flight;
    sim.invincible = true;
    sim.hazards.bolt.timer = 1;
    for (let k = 0; k < 90 / DT; k++) {
      f.position.set(0, 280, 0);
      f.velocity.set(130, 0, 0);
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'boltTell') { all++; if (Math.hypot(ev.pos.x - 130 * BOLT_TELL, ev.pos.z) < 45) ahead++; }
    }
  }
  assert.ok(ahead > 0.3 * all && ahead < 0.75 * all, `${ahead} of ${all}`);
});

test('a ship that turns as the glow shows is out of it before the bolt; one that flies on is struck', () => {
  for (const id of ['wayfarer', 'mattock', 'ironclad']) for (const turns of [true, false]) {
    const sim = quiet(over(5, 2, { ship: shipStats(startingProgress(1), id) })), f = sim.player.flight, b = sim.hazards.bolt;
    f.position.set(0, 300, 0);
    f.quaternion.identity();
    fly(sim, 3, () => ({ throttle: 1 }));
    Object.assign(b, { phase: 'tell', timer: BOLT_TELL, x: f.position.x + f.velocity.x * BOLT_TELL, z: f.position.z + f.velocity.z * BOLT_TELL });
    const events = fly(sim, BOLT_TELL + 0.4, (t) => ({ throttle: 1, boost: turns, aimDir: turns && t > 0.4 ? new Vector3(1, 0, 0) : new Vector3(0, 0, -1) }));
    const { dmg } = sim.player, hurt = dmg.shield < dmg.shieldMax || dmg.hull < dmg.hullMax;
    assert.ok(events.some((ev) => ev.type === 'bolt'));
    assert.equal(hurt, !turns, `${id}, turning ${turns}`);
  }
});

test('nothing flies in from inside a works, nor does the gate open on one', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const sim = quiet(over(9, seed)), at = sim.works[0].flight.position;
    sim.player.flight.position.set(at.x + 190, at.y + 40, at.z + 190);
    let came = 0;
    for (let k = 0; k < 200; k++) {
      const [e] = sim.spawnGroup('strafer', undefined, 1);
      if (!e) continue;
      came++;
      assert.ok(sim.works.every((w) => hullGap(w, e.flight.position) > 30), `${hullGap(sim.works[0], e.flight.position)} from a works`);
      sim.enemies.length = 0;
    }
    assert.ok(came > 100, `${came} came`);
  }
  for (let seed = 1; seed <= 3; seed++) for (const [x, z] of [[230, 0], [0, 230], [-230, 0], [0, -230]]) { // cleared close by a works, facing it
    const sim = createSim({ seed, environment: 'belt', surface: { biome: GAS }, sector: { number: 5, boss: null, planet: true, spaceWaves: 1, stage: 'surface', hull: null, score: 0, slot: 0 } });
    const f = sim.player.flight, w = sim.works[1].flight.position;
    sim.invincible = true;
    for (let k = 0; k < 40 / DT && !sim.gate; k++) {
      f.position.set(w.x + x, w.y, w.z + z);
      f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, w, UP));
      if (k % 30 === 0) sim.killAllEnemies();
      sim.step(DT, controls(sim));
      sim.drainEvents();
    }
    for (const o of sim.works) assert.ok(hullGap(o, sim.gate.pos) > sim.gate.radius + 5, `${hullGap(o, sim.gate.pos)} from a works`);
  }
});

test('an enemy\'s aim line ends at the cloud, and an elite\'s lance with it', () => {
  const sim = quiet(over(12, 2)), f = sim.player.flight;
  sim.invincible = true;
  f.position.set(0, 12, 0);
  const [e] = sim.spawnGroup('sniper', new Vector3(0, 200, 260), 1);
  sim.makeElite(e);
  sim.armKit(e, { primary: null, secondaries: ['lance'], level: 1 });
  let lines = 0, beams = 0, low = Infinity; // how far under the level they run: without the cloud, 400 and more
  for (let k = 0; k < 40 / DT; k++) {
    f.position.set(0, 12, 0);
    sim.step(DT, controls(sim));
    if (e.ai.reach > 0 && e.ai.aim) {
      lines++;
      low = Math.min(low, e.flight.position.y + e.ai.aim.y * e.ai.reach); // (it turns a little after its reach is taken)
    }
    for (const ev of sim.drainEvents()) if (ev.type === 'beam' && ev.owner === 'enemy') {
      beams++;
      low = Math.min(low, ev.to.y);
    }
  }
  assert.ok(lines > 20 && beams > 0, `${lines} lines, ${beams} beams`);
  assert.ok(low > -80, `down to ${low}`);
});

test('you come in 250 over it; its targets down, the gate opens over the cloud clear of its works, or the climb past the ceiling is the way to the boss', () => {
  const leg = (seed, boss) => createSim({ seed, environment: 'belt', surface: { biome: GAS }, sector: { number: 5, boss, planet: true, spaceWaves: 1, stage: 'surface', hull: null, score: 0, slot: 0 } });
  for (let seed = 1; seed <= 6; seed++) {
    const sim = leg(seed, null);
    sim.invincible = true;
    assert.equal(sim.player.flight.position.y, 250);
    for (let k = 0; k < 40 && !sim.gate; k++) { sim.killAllEnemies(); fly(sim, 0.5); }
    assert.ok(sim.gate.pos.y - sim.gate.radius > 0 && sim.gate.pos.y + sim.gate.radius < sim.terrain.ceiling);
    for (const w of sim.works) assert.ok(hullGap(w, sim.gate.pos) > sim.gate.radius + 5);
  }
  const sim = leg(1, 'carrier');
  sim.invincible = true;
  sim.player.flight.position.y = sim.terrain.ceiling + 5;
  assert.ok(fly(sim, 0.1).some((ev) => ev.type === 'atmosphere' && !ev.entering));
});

test('a siege lock pressed that deep does not hold you there', () => {
  const siege = { hegemony: { id: 'siegelock', level: 1 } };
  const sim = quiet(over(5, 2, { ship: shipStats({ ...startingProgress(1), side: 'hegemony' }), loadout: { abilities: siege } })), f = sim.player.flight;
  f.position.y = -DEEP.turn + 6;
  f.velocity.set(0, -60, 0);
  let pressed = 0, low = 0;
  for (let k = 0; k < 9 / DT; k++) {
    const ability = !pressed && f.position.y < -DEEP.turn + 2;
    if (ability) pressed = k;
    sim.step(DT, controls(sim, { throttle: 1, ability }));
    sim.drainEvents();
    low = Math.min(low, f.position.y);
  }
  assert.ok(pressed && sim.player.alive, 'it held you till you were crushed');
  assert.ok(f.position.y > -DEEP.crush - 5 && low > -DEEP.turn - 60, `down to ${low}, now at ${f.position.y}`);
});

test('scripted hands come round to a side with a clear line, and seldom fire into a works', () => {
  let struck = 0, shots = 0;
  const { sim, done } = flySurface({ biome: GAS, number: 5, seed: 2, hands: 'average', each: (s, events) => {
    for (const { pos, dir } of events.filter((e) => e.type === 'shot' && e.owner === 'player' && s.player.target?.objective)) {
      const { target } = s.player, end = pos.clone().addScaledVector(dir, pos.distanceTo(target.flight.position) - target.radius);
      shots++;
      if (s.works.some((w) => shipHit(w, pos, end, 0.4, 1) !== null)) struck++;
    }
  } });
  assert.ok(done && sim.time < 150, `${sim.time} s`);
  assert.ok(shots > 50 && struck < 0.2 * shots, `${struck} of ${shots}`);
});

test('its guards are of many kinds in every sector', () => {
  for (const n of [5, 9, 16]) {
    const met = {};
    for (let s = 1; s <= 60; s++) for (const g of dealSeats(s, 4, Array(6).fill('flak'), n)) if (g.guard) met[g.role] = (met[g.role] ?? 0) + 1;
    const all = Object.values(met).reduce((a, b) => a + b, 0);
    assert.ok(met.radar > 5 && Object.keys(met).length >= 5, `sector ${n}: ${JSON.stringify(met)}`);
    assert.ok(all === 360 && met.flak <= 240, `sector ${n}: ${met.flak} flak of ${all}`);
  }
});

test('a mine mortar hangs its mines over its own deck', () => {
  const sim = quiet(over(7, 2)), w = sim.works[0], at = w.flight.position;
  sim.invincible = true;
  sim.player.flight.position.set(at.x, 330, at.z);
  const m = sim.spawnGround('mortar', at.x, at.z, 1, { guard: true, floor: at.y + 1 });
  const mines = [];
  for (let k = 0; k < 40 / DT; k++) {
    sim.player.flight.position.set(at.x + 150, at.y + 170, at.z);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && !(o.arm > 0) && !o.target) mines.push(o.pos.y - m.flight.position.y); });
  }
  assert.ok(mines.length > 0 && Math.min(...mines) > 0, `${mines.length} seen, the lowest ${Math.min(...mines)} over it`);
});

test('the room its missing creatures leave goes to darts, not to the heavies', () => {
  for (const env of ENVIRONMENTS) for (const s of [5, 8, 12, 20]) {
    const odds = Object.fromEntries(surfaceMix(s, env, GAS)), rocky = Object.fromEntries(surfaceMix(s, env, 'rocky'));
    assert.ok(Math.abs(Object.values(odds).reduce((a, b) => a + b, 0) - 1) < 1e-9);
    for (const role of ['frigate', 'gunboat', 'sniper']) assert.equal(odds[role], rocky[role], role);
  }
});
