// The Bloom's flyers (src/sim/bloomflyers.js): what the striker, the gunner and the shutter do, what warns of each and what beats it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { FLYERS_FROM, FLYER_ROLES, GUNNER, SHUTTER, STRIKER, gunnerTurn, throwsFrom, thrownWay } from '../src/sim/bloomflyers.js';
import { createRng } from '../src/core/rng.js';
import { planWaves } from '../src/sim/run.js';
import { PRIMARY_IDS } from '../src/sim/arsenal.js';
import { DT, arena, controls, inRun, landed } from './simkit.js';

/** A quiet arena, you in the middle of it with a deep hull and no shield; at `at` (-z ahead of you) one of `role`, facing you. */
function meets(role, at = [0, 0, -220], loadout = {}) {
  const sim = arena(loadout);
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

test('shut, a shutter takes little of a first gun\'s shot from ahead and all of what comes from behind', () => {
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
  for (let i = 0; i < 16 && e.ai.mode === 'shut'; i++) { shoot(sim, e, 10, [0, 0, 1]); cues.push(...go(sim, 0.08, { each: still(sim) })); }
  assert.equal(e.ai.mode, 'runs');
  cues.push(...go(sim, SHUTTER.runs + 0.1, { until: has('shutterOpens'), each: still(sim) }));
  assert.ok(has('shutterRuns')(cues) && has('shutterOpens')(cues));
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
  assert.ok(!has('shutterOpens')(go(sim, SHUTTER.calm + SHUTTER.fades, { each: still(sim) })), 'nobody of its side is near to load it');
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

test('a missile hurts a shut shutter well, and still fills it by its full weight', () => {
  const { sim, e } = meets('shutter', [0, 0, -150]), was = e.dmg.hull;
  sim.ordnance.spawn({ kind: 'missile', pos: e.flight.position.clone().add(new Vector3(0, 0, 12)), vel: new Vector3(0, 0, -200), damage: 20, owner: 'player', life: 1, turnRate: 0, speed: 200, targetId: e.id, source: sim.player.id });
  go(sim, 0.2, { each: still(sim) });
  assert.ok(Math.abs(was - e.dmg.hull - 20 * SHUTTER.letsHeavy) < 1e-6, `${was - e.dmg.hull}`);
  assert.ok(Math.abs(e.ai.load - 20 / (SHUTTER.full * e.dmg.hullMax)) < 1e-6, `${e.ai.load}`);
});

test('hold your fire and a gunner loads its shutter: it breaks off for a run at a time, hurts it not at all, and you are shot at', () => {
  const { sim, e } = meets('shutter', [0, 0, -140]), g = sim.spawnEnemy('gunner', new Vector3(20, 0, -200)), was = e.dmg.hull, loads = [];
  let runs = 0, feeding = false, at = 0;
  const evs = go(sim, 30, { until: has('throwBack'), each: () => { still(sim)(); at += DT; const now = Boolean(g.ai.feeds); if (now && !feeding) runs++; feeding = now; loads.push(e.ai.load); } });
  assert.ok(has('throwBack')(evs), `it holds ${e.ai.load}`);
  assert.ok(at > 10 && at < 17, `${at.toFixed(1)} s`);
  assert.ok(runs >= 2, `${runs} runs`);
  assert.equal(e.dmg.hull, was);
  assert.ok(evs.filter((ev) => ev.type === 'shutterFed').length > 20);
  assert.ok(evs.filter((ev) => ev.type === 'shutterFills').length >= 2, 'it is told in steps');
  assert.equal(e.ai.quarry ?? sim.player, sim.player);
});

// Any first gun, and any ship, beats each of them: no way of playing is forced. A plain pilot: it flies to where the thing is bare, and shoots.
for (const role of FLYER_ROLES) test(`each first gun alone brings down a ${role} in good time`, () => {
  for (const id of PRIMARY_IDS) {
    const { sim, e } = meets(role, [0, 0, -160], { primary: { id, level: 1 } });
    let t = 0;
    const p = sim.player.flight, nose = new Vector3(), m = new Matrix4(), up = new Vector3(0, 1, 0);
    for (; t < 60 && e.alive; t += DT) { // round its side, 90 off, always moving, the trigger held
      const a = 0.5 * t;
      p.position.copy(e.flight.position).add(new Vector3(Math.sin(a) * 90, 20, Math.cos(a) * 90));
      p.velocity.set(0, 0, 0);
      p.quaternion.setFromRotationMatrix(m.lookAt(p.position, e.flight.position, up));
      sim.step(DT, controls(sim, { fire: true }));
      sim.drainEvents();
    }
    assert.ok(!e.alive, `${id}: still ${Math.round(e.dmg.hull)} of its hull after ${t.toFixed(0)} s`);
    assert.ok(t < 30, `${id}: ${t.toFixed(0)} s`);
  }
});

test('with no gunner, another of its side with a gun loads it; with the feeder dead, nobody does', () => {
  const { sim, e } = meets('shutter', [0, 0, -140]), s = sim.spawnEnemy('skimmer', new Vector3(0, 0, -220));
  const hold = () => { still(sim)(); s.flight.position.set(0, 0, -220); s.flight.velocity.set(0, 0, 0); s.flight.quaternion.set(0, 1, 0, 0); };
  go(sim, 9, { each: hold });
  assert.ok(e.ai.load > 0.2, `${e.ai.load}`);
  s.alive = false;
  go(sim, SHUTTER.calm + SHUTTER.fades + 1, { each: still(sim) });
  assert.equal(e.ai.load, 0);
});

/** A full shutter sent at you from `far` ahead, you flying away at `speed`: what it threw that landed, a share of the whole, and how long it ran. */
function thrownAt(far, speed, seconds = 24) {
  const { sim, e } = meets('shutter', [0, 0, -far]);
  let z = 0, ran = 0;
  const flies = () => { z += speed * DT; sim.player.flight.position.set(0, 0, z); sim.player.flight.velocity.set(0, 0, speed); if (e.ai.mode === 'runs') ran += DT; };
  e.ai.load = 1;
  const evs = go(sim, seconds, { until: has('throwBack'), each: flies }), near = e.flight.position.distanceTo(sim.player.flight.position);
  assert.ok(has('shutterRuns')(evs) && has('throwBack')(evs));
  assert.equal(e.ai.load, 0);
  go(sim, 2.7, { each: flies });
  return { share: lost(sim) / (SHUTTER.bolts * SHUTTER.damage * sim.difficulty.damage), ran, near, sim, e };
}
test('full, a shutter comes at you before it opens, and all it throws lands on one who holds still; it does not fly into you', () => {
  const { share, ran, near, sim, e } = thrownAt(180, 0);
  assert.ok(ran > 1 && ran < SHUTTER.runs, `${ran.toFixed(1)} s`);
  assert.ok(near <= throwsFrom(e, sim.player.radius) * 1.05 && near > e.radius + sim.player.radius + 4, `${near}`);
  assert.ok(share > 0.9 && share < 1.05, `${share}`);
});
test('flown away from at full speed it cannot get near: it opens where it is after so long, and little of it lands', () => {
  const { share, ran } = thrownAt(130, 60);
  assert.ok(Math.abs(ran - SHUTTER.runs) < 0.1, `${ran.toFixed(1)} s`);
  assert.ok(share < 0.25, `${share}`);
});

test('full and far off, it closes in still shut before its run, and lands its throw as from near', () => {
  const { sim, e } = meets('shutter', [0, 0, -500]);
  e.ai.load = 1;
  go(sim, 13, { until: has('shutterRuns'), each: still(sim) });
  const began = e.flight.position.length();
  assert.ok(began <= SHUTTER.from + 2 && began > SHUTTER.from - 20, `its run began ${began} off`);
  const { share, ran } = thrownAt(500, 0);
  assert.ok(ran < SHUTTER.runs, `${ran.toFixed(1)} s`);
  assert.ok(share > 0.9 && share < 1.05, `${share}`);
});
test('closing in it stays shut and is loaded no further; kept off so long, it runs from where it is, and little lands', () => {
  const { sim, e } = meets('shutter', [0, 0, -500]);
  e.ai.load = 1;
  let z = 0, t = 0;
  const flies = () => { z += 60 * DT; t += DT; sim.player.flight.position.set(0, 0, z); sim.player.flight.velocity.set(0, 0, 60); };
  go(sim, 4, { each: flies });
  assert.equal(e.ai.mode, 'closes');
  const was = e.dmg.hull;
  shoot(sim, e, 5, [0, 0, 1]);
  go(sim, 0.1, { each: flies });
  assert.ok(Math.abs(was - e.dmg.hull - 5 * SHUTTER.lets) < 1e-6 && e.ai.load === 1, `lost ${was - e.dmg.hull}, ${e.ai.load}`);
  go(sim, 13, { until: has('shutterRuns'), each: flies });
  const began = e.flight.position.distanceTo(sim.player.flight.position);
  assert.ok(Math.abs(t - SHUTTER.closes) < 0.1 && began > SHUTTER.from, `after ${t.toFixed(1)} s, ${began} off`);
  const flown = thrownAt(500, 60);
  assert.ok(flown.ran <= SHUTTER.runs + 0.05, `${flown.ran.toFixed(1)} s`);
  assert.ok(flown.share < 0.25, `${flown.share}`);
});
test('against a great hull, which it throws from further off than that, its run begins once it is near enough to throw', () => {
  const { sim, e } = meets('shutter', [0, 0, -500]);
  sim.player.radius = 46; // as wide as a station it may be for
  e.ai.load = 1;
  let t = 0;
  go(sim, SHUTTER.closes, { until: has('shutterRuns'), each: () => { still(sim)(); t += DT; } });
  assert.ok(t < SHUTTER.closes - 1, `after ${t.toFixed(1)} s, ${e.flight.position.length()} off`);
});
test('a full shutter that cannot see you neither closes on you nor runs', () => {
  const { sim, e } = meets('shutter', [0, 0, -180]);
  e.ai.load = 1;
  const evs = go(sim, 1, { each: () => { still(sim)(); sim.player.smoked = true; } });
  assert.equal(e.ai.mode, 'shut');
  assert.ok(!has('shutterRuns')(evs));
});
test('gone from its sight as it opens, it throws along its nose, not after you', () => {
  const { sim, e } = meets('shutter', [0, 0, -130]);
  e.ai.load = 1;
  go(sim, SHUTTER.runs, { until: has('shutterOpens'), each: still(sim) });
  const hidden = () => { sim.player.smoked = true; sim.player.flight.position.set(90, 0, 0); sim.player.flight.velocity.set(0, 0, 0); };
  const thrown = go(sim, 1.5, { until: has('throwBack'), each: hidden }).find((ev) => ev.type === 'throwBack');
  const after = sim.player.flight.position.clone().sub(thrown.pos).normalize();
  assert.ok(thrown.dir.angleTo(after) > 0.3, `${thrown.dir.angleTo(after)}`);
});
test('a striker\'s shot aimed dead at you does not strike your hull short of its burst', () => {
  for (let back = 0; back < 7; back++) { // wherever its step falls against your hull
    const { sim } = meets('striker', [0, 0, -2000]);
    sim.projectiles.spawn({ pos: new Vector3(0, 0, -100 - back), vel: new Vector3(0, 0, 420), damage: 10, owner: 'enemy', life: 2, radius: 0.5, near: STRIKER.blast, kind: 'strike', side: 'bloom' });
    const burst = go(sim, 1, { until: has('burst'), each: still(sim) }).find((ev) => ev.type === 'burst');
    assert.ok(burst && Math.abs(burst.pos.z) < 0.5, `from ${-100 - back}: ${burst?.pos.toArray().join()}`);
  }
});
test('a lance goes through its plates as a missile does', () => {
  const { sim, e } = meets('shutter', [0, 0, -120], { secondaries: [{ id: 'lance', level: 1 }, null, null] }), was = (e.dmg.hull = e.dmg.hullMax = 1e4), took = () => was - e.dmg.hull;
  for (let i = 0; i < 100; i++) { still(sim)(); sim.player.flight.quaternion.identity(); e.flight.position.set(0, 0, -120); sim.step(DT, controls(sim, { secondary: i < 80, aimDir: e.flight.position.clone().normalize() })); }
  const load = e.ai.load * SHUTTER.full * e.dmg.hullMax;
  assert.ok(took() > 0 && Math.abs(took() - load * SHUTTER.letsHeavy) < 1e-6, `${took()} of ${load}`);
});
test('the striker\'s ring stands where its line passes you', () => {
  const { sim, e } = meets('striker');
  go(sim, 8, { until: () => e.ai.locked, each: still(sim) });
  assert.ok(Math.abs(e.ai.far - e.flight.position.length()) < 8, `${e.ai.far}`);
});
test('full, it goes for a wingman who filled it, and never for one turned against you', () => {
  for (const turned of [false, true]) {
    const { sim, e } = winged('shutter'), [w] = sim.wing;
    sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 0, 14)), vel: new Vector3(0, 0, -300), damage: 4, owner: 'wing', life: 0.3, radius: 0.6, source: w.id });
    go(sim, 0.2, { each: still(sim) });
    assert.ok(e.harm?.has(w.id), 'who hurt it is noted');
    if (turned) w.side = 'bloom';
    e.ai.load = 1;
    const runs = go(sim, SHUTTER.closes, { until: has('shutterRuns'), each: still(sim) }).find((ev) => ev.type === 'shutterRuns');
    assert.equal(runs.mate === w.id, !turned);
  }
});
test('gone from its sight, a full shutter does not open on you, and is not spent', () => {
  const { sim, e } = meets('shutter', [0, 0, -180]);
  e.ai.load = 1;
  go(sim, 1, { until: has('shutterRuns'), each: still(sim) });
  assert.ok(!has('shutterOpens')(go(sim, SHUTTER.runs + 1, { each: () => { still(sim)(); sim.player.smoked = true; } })));
  assert.ok(e.ai.load > 0.5, 'it fades, as ever, but is not spent');
});
test('a shutter guarding what clings to your hull keeps out of it', () => {
  const { sim, e } = meets('shutter', [0, 0, -140]), leech = sim.spawnEnemy('leech', new Vector3(0, 0, -20), new Quaternion());
  let near = Infinity;
  go(sim, 12, { each: () => { still(sim)(); near = Math.min(near, e.flight.position.length()); } });
  assert.ok(leech && near > e.radius + sim.player.radius + 4, `${near}`);
});
test('a stun stops each at what it does, and a stunned feeder feeds nothing', () => {
  const s = meets('striker');
  go(s.sim, 6, { until: has('strikeCue'), each: still(s.sim) });
  s.e.stun = 0.5;
  assert.ok(!has('strike')(go(s.sim, STRIKER.line + 1, { each: still(s.sim) })));
  const g = meets('gunner', [0, 0, -160]);
  go(g.sim, 6, { until: () => g.e.ai.mode === 'fire', each: still(g.sim) });
  g.e.stun = 0.2;
  go(g.sim, 0.1, { each: still(g.sim) });
  assert.equal(g.e.ai.mode, 'rest');
  const h = meets('shutter', [0, 0, -100]);
  h.e.ai.load = 1;
  go(h.sim, 8, { until: has('shutterOpens'), each: still(h.sim) });
  h.e.stun = 0.2;
  assert.ok(!has('throwBack')(go(h.sim, SHUTTER.opens + 0.3, { each: still(h.sim) })));
  assert.ok(h.e.ai.load < 0.1);
  const f = meets('shutter', [0, 0, -150]), dart = f.sim.spawnEnemy('skimmer', new Vector3(0, 0, -230), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
  const hold = () => { still(f.sim)(); dart.stun = 9; };
  Object.assign(f.e.ai, { feeder: dart, sips: 4, feedT: 0, born: -10 });
  assert.ok(!go(f.sim, 1, { each: hold }).some((ev) => ev.type === 'shot' && ev.id === dart.id));
});
test('over the ground, each stays clear of it', () => {
  for (const role of FLYER_ROLES) {
    const sim = inRun('desert', 8, 3), p = sim.startPoint, at = p.clone().add(new Vector3(0, 0, -160));
    at.y = sim.terrain.surfaceAt(at.x, at.z) + 12;
    const e = sim.spawnEnemy(role, at, new Quaternion());
    let low = Infinity;
    go(sim, 12, { each: () => { sim.player.flight.position.set(p.x, sim.terrain.surfaceAt(p.x, p.z) + 8, p.z); sim.player.dmg.hull = sim.player.dmg.hullMax; const q = e.flight.position; if (e.alive) low = Math.min(low, q.y - sim.terrain.surfaceAt(q.x, q.z)); } });
    assert.ok(low > e.radius * 0.8, `${role}: ${low.toFixed(1)} up`);
  }
});

test('they come only where the Bloom holds, each from its sector, one of each to a wave, and never two at once', () => {
  const from = {};
  for (let s = 1; s <= 12; s++) for (let seed = 1; seed <= 60; seed++) {
    const waves = planWaves(createRng(seed), s, 'belt', { territory: { kind: 'rival', sides: ['bloom'] }, sideRng: createRng(seed).fork('wave sides'), eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits') });
    for (const w of waves) {
      for (const role of FLYER_ROLES) {
        const n = w.filter((g) => g.role === role).reduce((k, g) => k + g.count, 0);
        assert.ok(n <= 1);
        if (n) from[role] = Math.min(from[role] ?? 99, s);
      }
    }
    assert.ok(!planWaves(createRng(seed), s, 'belt', { territory: { kind: 'rival', sides: ['hegemony'] }, sideRng: createRng(seed).fork('wave sides'), eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits') }).flat().some((g) => FLYER_ROLES.includes(g.role)));
  }
  assert.deepEqual(from, { ...FLYERS_FROM });
});

test("a gunner's muzzle flash is the Bloom's acid green, and no wider than the muzzle", async () => {
  const { flashSize, muzzleColor } = await import('../src/render/effects.js');
  const { color, look } = { color: muzzleColor('enemy', undefined, ROLE_STATS.gunner.boltLook), look: ROLE_STATS.gunner.boltLook };
  assert.ok(color.g > 1.5 * color.r && color.g > 5 * color.b, `${color.r.toFixed(2)} ${color.g.toFixed(2)} ${color.b.toFixed(2)}`);
  assert.ok(muzzleColor('enemy').r > muzzleColor('enemy').g, 'a plain one is as it was');
  assert.ok(1.8 * 1.3 * flashSize(look) <= 2 * 0.39, 'its star at its widest, across the mouth of its smaller guns as drawn');
  assert.equal(flashSize(undefined), 1);
});
