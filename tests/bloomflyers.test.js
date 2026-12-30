// The Bloom's flyers (src/sim/bloomflyers.js): what the striker, the gunner and the shutter do, what warns of each and what beats it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { FLYER_ROLES, GUNNER, SHUTTER, STRIKER, gunnerTurn, thrownWay } from '../src/sim/bloomflyers.js';
import { DT, arena, controls, landed } from './simkit.js';

/** A quiet arena, you in the middle of it with a deep hull and no shield; at `at` (-z ahead of you) one of `role`, facing you. */
function meets(role, at = [0, 0, -220], options = {}) {
  const sim = arena({}, {}, 5, options);
  sim.invincible = false;
  Object.assign(sim.player.dmg, { hull: 1e4, hullMax: 1e4, shield: 0, shieldMax: 0 });
  sim.player.flight.position.set(0, 0, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  sim.player.flight.throttle = 0;
  const p = new Vector3(...at), e = sim.spawnEnemy(role, p, new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(p, new Vector3(), new Vector3(0, 1, 0))));
  sim.drainEvents();
  return { sim, e };
}
/** Step until `until(events)` or `seconds` are up, `each(t)` before each; every event. */
function go(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const all = [];
  for (let t = 0; t < seconds; t += DT) {
    each(t);
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    all.push(...now);
    if (until(now)) break;
  }
  return all;
}
const has = (type) => (evs) => evs.some((ev) => ev.type === type);
const still = (sim) => () => { sim.player.flight.velocity.set(0, 0, 0); sim.player.flight.position.set(0, 0, 0); };
const lost = (sim) => 1e4 - sim.player.dmg.hull;

test('each is tougher than a frigate and less so than a gunboat, and the Bloom\'s', () => {
  const all = (role) => ROLE_STATS[role].hull + ROLE_STATS[role].shield;
  for (const role of FLYER_ROLES) {
    assert.ok(all(role) > all('frigate') && all(role) < all('gunboat'), role);
    assert.equal(meets(role).e.side, 'bloom');
  }
});

test('a striker shows its line for a second and a half, held for the last of it, then its shot goes off beside you', () => {
  const { sim, e } = meets('striker');
  let shown = 0, held = 0, turned = 0;
  const was = new Vector3();
  const evs = go(sim, 12, { until: has('strike'), each: () => {
    still(sim)();
    if (e.ai.mode !== 'line') return;
    shown += DT;
    if (e.ai.locked) { if (held > 0) turned = Math.max(turned, was.angleTo(e.ai.aim)); held += DT; was.copy(e.ai.aim); }
  } });
  assert.ok(has('strikeCue')(evs) && has('strike')(evs));
  assert.ok(Math.abs(shown - STRIKER.line) < 0.06, `shown for ${shown}`);
  assert.ok(held >= STRIKER.lock - 0.03 && turned < 1e-6, `held ${held}, turned ${turned}`);
  const after = go(sim, 2, { until: has('burst'), each: still(sim) }), burst = after.find((ev) => ev.type === 'burst');
  assert.equal(burst.kind, 'strike');
  assert.equal(burst.radius, STRIKER.blast);
  assert.ok(burst.pos.length() < STRIKER.blast + 4);
  assert.ok(lost(sim) > STRIKER.damage * 0.5, `lost ${lost(sim)}`);
});

test('off its line by more than its rings, the striker\'s shot goes by', () => {
  const { sim, e } = meets('striker');
  let x = 0;
  const flees = () => { if (e.ai.locked || x > 0) x += 45 * DT; sim.player.flight.position.set(x, 0, 0); sim.player.flight.velocity.set(x > 0 ? 45 : 0, 0, 0); };
  assert.ok(has('strike')(go(sim, 14, { until: has('strike'), each: flees })));
  assert.ok(x > 5, 'it had held its line');
  go(sim, 2, { each: flees });
  assert.equal(lost(sim), 0);
});

test('a striker\'s shot goes off where it passes nearest, not where it first comes within its reach', () => {
  const { sim } = meets('striker', [0, 0, -2000]);
  sim.projectiles.spawn({ pos: new Vector3(8, 0, -100), vel: new Vector3(0, 0, 420), damage: 10, owner: 'enemy', life: 2, radius: 0.5, near: STRIKER.blast, kind: 'strike', side: 'bloom' });
  const burst = go(sim, 1, { until: has('burst'), each: still(sim) }).find((ev) => ev.type === 'burst');
  assert.ok(Math.abs(burst.pos.z) < 0.5 && Math.abs(burst.pos.x - 8) < 0.1, burst.pos.toArray().join());
});

test('the gunner\'s guns take turns with no gap but one short breath in a round', () => {
  const every = ROLE_STATS.gunner.fireInterval, round = GUNNER.turn * GUNNER.runs + GUNNER.breath;
  let silent = 0, longest = 0, gap = 0;
  const used = new Set();
  for (let t = 0; t < 2 * round; t += every) {
    const k = gunnerTurn(t, every);
    if (k < 0) { silent += every; gap += every; longest = Math.max(longest, gap); } else { gap = 0; used.add(k); }
  }
  assert.deepEqual([...used].sort(), [0, 1, 2]);
  assert.ok(longest <= GUNNER.breath + every && silent / (2 * round) < 0.08, `${longest} ${silent}`);
});

test('a gunner lights its lamps, then keeps its fire on you; all three guns bear on whoever is before it', () => {
  const { sim, e } = meets('gunner', [0, 0, -150]);
  const guns = new Set();
  let lamps = 0, firing = 0;
  go(sim, 8, { until: () => e.ai.mode === 'fire', each: () => { still(sim)(); if (e.ai.mode === 'lamps') lamps += DT; } });
  assert.ok(Math.abs(lamps - GUNNER.lamps) < 0.05, `lamps for ${lamps}`);
  const shots = go(sim, 8, { each: () => { still(sim)(); firing += DT; if (e.ai.on >= 0) guns.add(e.ai.on); } }).filter((ev) => ev.type === 'shot' && ev.id === e.id).length;
  assert.equal(guns.size, 3);
  assert.ok(shots / firing > 12, `${(shots / firing).toFixed(1)} shots a second`);
  assert.ok(lost(sim) > 0);
});

test('nothing of a gunner covers its belly or its left side', () => {
  const fires = (off) => {
    const { sim, e } = meets('gunner', [0, 0, -120]), q = e.flight.quaternion.clone(), p = e.flight.position.clone();
    return go(sim, 3, { each: () => {
      e.flight.quaternion.copy(q);
      e.flight.position.copy(p);
      e.flight.velocity.set(0, 0, 0);
      sim.player.flight.position.set(...off).applyQuaternion(q).add(p);
      sim.player.flight.velocity.set(0, 0, 0);
    } }).filter((ev) => ev.type === 'shot' && ev.id === e.id).length;
  };
  assert.ok(fires([0, 0, -120]) > 20, 'ahead');
  assert.ok(fires([110, 10, 10]) > 20, 'its right side');
  assert.equal(fires([10, -110, -20]), 0, 'its belly');
  assert.equal(fires([-110, -25, 30]), 0, 'its left side');
});

/** A hit of `amount` on `e` from your guns, flying `way` in its own frame (+z meets its face). */
const shoot = (sim, e, amount, way) => {
  const v = new Vector3(...way).applyQuaternion(e.flight.quaternion).setLength(400);
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(v, -0.03), vel: v, damage: amount, owner: 'player', life: 0.2, radius: 0.5, source: sim.player.id });
};

test('shut, a shutter takes half of what strikes it from ahead and all of what comes from behind', () => {
  for (const [way, share] of [[[0, 0, 1], SHUTTER.lets], [[0, 0, -1], 1]]) {
    const { sim, e } = meets('shutter', [0, 0, -200]), was = e.dmg.hull;
    shoot(sim, e, 10, way);
    go(sim, 0.1, { each: still(sim) });
    assert.ok(Math.abs(was - e.dmg.hull - 10 * share) < 1e-6, `${was - e.dmg.hull}`);
    assert.equal(e.ai.load > 0, share < 1);
  }
});

test('full, it opens with a warning, throws it back at whoever filled it, and its bare eye takes double', () => {
  const { sim, e } = meets('shutter', [0, 0, -130]), cues = [];
  for (let i = 0; i < 12 && e.ai.mode === 'shut'; i++) { shoot(sim, e, 10, [0, 0, 1]); cues.push(...go(sim, 0.08, { each: still(sim) })); }
  assert.equal(e.ai.mode, 'opens');
  assert.ok(has('shutterOpens')(cues));
  const was = e.dmg.hull;
  shoot(sim, e, 5, [0, 0, 1]);
  go(sim, 0.1, { each: still(sim) });
  assert.ok(Math.abs(was - e.dmg.hull - 5 * SHUTTER.eye) < 1e-6, `${was - e.dmg.hull}`);
  let bolts = 0;
  assert.ok(has('throwBack')(go(sim, 1.5, { until: has('throwBack'), each: still(sim) })));
  sim.projectiles.forEachActive((b) => { if (b.source === e.id) bolts++; });
  assert.equal(bolts, SHUTTER.bolts);
  go(sim, 2, { each: still(sim) });
  assert.ok(lost(sim) >= SHUTTER.damage, `you lost ${lost(sim)}`);
  assert.equal(e.ai.mode, 'shut');
});

test('held fire, what a shutter gathered fades and it throws nothing', () => {
  const { sim, e } = meets('shutter', [0, 0, -150]);
  shoot(sim, e, 20, [0, 0, 1]);
  go(sim, 0.1, { each: still(sim) });
  assert.ok(e.ai.load > 0.2);
  assert.ok(!has('shutterOpens')(go(sim, SHUTTER.calm + SHUTTER.fades, { each: still(sim) })));
  assert.equal(e.ai.load, 0);
});

test('a shutter lies between you and the ship of its side nearest you', () => {
  const { sim, e } = meets('shutter', [60, 0, -320]), friend = sim.spawnEnemy('gunner', new Vector3(0, 0, -165));
  go(sim, 6, { each: still(sim) });
  const to = friend.flight.position.clone().normalize(), along = e.flight.position.dot(to), off = e.flight.position.clone().addScaledVector(to, -along).length();
  assert.ok(along < friend.flight.position.length() && off < 14, `${along} ${off}`);
});

test('the throw: one bolt straight at them, the rest about it, none wider than it says', () => {
  const way = new Vector3(0.3, -0.2, -1).normalize();
  const offs = Array.from({ length: SHUTTER.bolts }, (_, i) => thrownWay(i, way, new Vector3()).angleTo(way));
  assert.ok(offs[0] < 1e-6 && Math.max(...offs) <= SHUTTER.wide + 1e-6);
});

/** `meets`, with a beacon's wing beside you, deep-hulled. */
function winged(role) {
  const met = meets(role);
  for (const w of landed(met.sim.callWing({ elite: false }))) Object.assign(w.dmg, { hull: 1e5, hullMax: 1e5 });
  return met;
}

test('one striker\'s shot in four is for a wingman, and says so', () => {
  const { sim, e } = winged('striker');
  const cues = go(sim, 60, { each: () => { still(sim)(); e.dmg.hull = e.dmg.hullMax; if (e.ai.mode === 'rest') e.ai.timer = Math.min(e.ai.timer, 0.5); } }).filter((ev) => ev.type === 'strikeCue');
  const mates = cues.filter((ev) => ev.mate !== undefined).length;
  assert.ok(cues.length >= 8, `${cues.length} shots`);
  assert.ok(mates >= Math.floor(cues.length / STRIKER.mate), `${mates} of ${cues.length} at a wingman`);
});

test('each turns on a wingman that hurts it, though you are nearer', () => {
  for (const role of FLYER_ROLES) {
    const { sim, e } = winged(role), [w, other] = sim.wing;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    go(sim, 5, { each: () => { still(sim)(); w.flight.position.set(80, 0, -120); w.flight.velocity.set(0, 0, 0); other.flight.position.set(0, 0, 400); e.harm = new Map([[w.id, { amount: 50, at: sim.time }]]); if (e.ai.mode === 'rest' && role === 'striker') e.ai.timer = 3; } });
    assert.equal(e.ai.quarry?.id, w.id, `${role}: you ${sim.player.id}, them ${w.id} ${e.flight.position.toArray().map(Math.round)}`);
  }
});
