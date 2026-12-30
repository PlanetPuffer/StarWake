// The Crescent's two later ways (src/sim/crescentbrood.js, crescentcharge.js): the packs it bears out of its stern with
// nothing to haul, and the charge its horns light for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { hullPoint } from '../src/sim/boss.js';
import { closedBy } from '../src/sim/targeting.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { DYING } from '../src/gen/cruiserplan.js';
import { LINE } from '../src/sim/crescent.js';
import { PACK, PACK_TIME } from '../src/sim/crescentbrood.js';
import { BEAM, CHARGE, beamsOf, inTheWay, stepCharge } from '../src/sim/crescentcharge.js';
import { dodgeControls } from '../src/sim/wing.js';
import { broadsideWarning } from '../src/ui/hud.js';
import { createCrescentView } from '../src/render/crescentview.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const parts = (c, role) => c.parts.filter((p) => p.role === role);
/** The Crescent alone; `wrecks`: what it brings stays on its lines; `brood`, `charge`: seconds to its first of each (never, unless given); its spitters and thorns quiet. */
function here({ seed = 3, wrecks = false, brood = Infinity, charge = Infinity, wing = 0, sector = null } = {}) {
  const sim = openSpace(wing ? squadronSim({ wing, seed }) : arena({}, {}, seed, sector ? { sector: { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0 } } : {})), c = sim.callCrescent(new Vector3(0, 0, -1));
  for (let i = 0; i < (CAPITAL_ARRIVAL + 0.1) / DT; i++) sim.step(DT, controls(sim));
  if (!wrecks) for (const l of c.lines) if (l.wreck) l.wreck.husk.alive = false;
  for (const s of parts(c, 'pdturret')) s.stun = 1e9;
  c.thorns.next = Infinity;
  c.pack.next = brood;
  c.charge.next = charge;
  sim.invincible = false;
  sim.drainEvents();
  return { sim, c };
}
/** `seconds` with `each(t)` before every step (false: enough); what happened. */
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && each(i * DT) !== false; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
/** You at `at` of the ship's own frame, under way with it. */
function hold(sim, c, at) {
  hullPoint(c, at, sim.player.flight.position);
  sim.player.flight.velocity.copy(c.flight.velocity);
}
const kill = (sim, e) => { sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 8, 0)), vel: new Vector3(0, -400, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 }); return run(sim, 0.12); };
const shootOff = (sim, p) => { sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 2, radius: 0.6 }); return run(sim, 0.12); };
const life = (sim) => sim.player.dmg.hull + sim.player.dmg.shield;
const heal = (sim) => { const d = sim.player.dmg; d.hull = d.hullMax; d.shield = d.shieldMax; };
const of = (events, type) => events.filter((e) => e.type === type);
const ABEAM = new Vector3(-420, 30, 0);

// ---------- its brood ----------

test('with nothing to haul its gate opens and three small creatures of the Bloom come out behind it, one after another', () => {
  const { sim, c } = here({ brood: 0 }), out = [];
  let opened = false;
  const events = run(sim, PACK.waits + PACK_TIME + 1, (t) => { hold(sim, c, ABEAM); if (c.gateOpen) opened = true; if (closedBy({ domes: [] }, c.gate) === null) opened = true; });
  assert.equal(of(events, 'broodStirs').length, 1);
  for (const e of of(events, 'broodOut')) out.push(sim.enemies.find((x) => x.id === e.ship));
  assert.equal(out.length, PACK.pack);
  assert.ok(opened, 'its gate stood open to your fire');
  for (const e of out) {
    assert.ok(e.side === 'bloom' && e.role === 'skimmer', e.role);
    assert.ok(!e.onStrip && !e.idle, 'loose');
  }
  assert.ok(!c.gateOpen, 'and it has shut again');
});

test('a wreck comes first: none is borne while one hangs on its lines or lies within its reach', () => {
  const { sim, c } = here({ brood: 0, wrecks: true });
  const early = run(sim, 12, () => { hold(sim, c, ABEAM); return c.lines.some((l) => l.wreck); });
  assert.equal(of(early, 'broodStirs').length, 0);
  const two = here({ brood: 0 });
  run(two.sim, PACK.waits - 1, () => hold(two.sim, two.c, ABEAM));
  const [e] = two.sim.spawnGroup('strafer', two.c.flight.position.clone().add(new Vector3(0, LINE.reach - 200, 0)), 1, undefined, undefined, { side: 'hegemony' });
  e.stun = 60;
  kill(two.sim, e);
  assert.ok(two.c.wrecks.length === 1, 'a wreck within its reach');
  assert.equal(of(run(two.sim, 8, () => hold(two.sim, two.c, ABEAM)), 'broodStirs').length, 0);
  assert.ok(two.c.lines.some((l) => l.wreck), 'it threw to it instead');
});

test('from sector 5 the last of its first pack is a striker, or a skimmer while one flies already; every other is a skimmer', () => {
  for (const [sector, flies, first] of [[4, false, 'skimmer'], [6, false, 'striker'], [6, true, 'skimmer']]) {
    const { sim, c } = here({ brood: 0, sector }), born = [];
    const there = flies ? sim.spawnEnemy('striker', new Vector3(0, 0, 3000), new Quaternion()) : null;
    run(sim, 2 * (PACK.every + PACK_TIME + PACK.waits), (t) => {
      hold(sim, c, ABEAM);
      heal(sim);
      for (const e of sim.enemies) if (!e.mount && !e.onStrip && e !== there) e.alive = false; // the sector's own gone, and what it bore
      const last = c.pack.born.at(-1)?.ship;
      if (last && !born.includes(last)) born.push(last);
      return born.length < 2 * PACK.pack;
    });
    assert.deepEqual(born.map((e) => e.role), ['skimmer', 'skimmer', first, 'skimmer', 'skimmer', 'skimmer'], `sector ${sector}`);
  }
});
test('no more of its brood live at once than PACK.alive, and there is a rest between packs', () => {
  const { sim, c } = here({ brood: 0 });
  let most = 0;
  const stirs = [];
  run(sim, 90, (t) => {
    hold(sim, c, ABEAM);
    heal(sim);
    heal(sim);
    const live = sim.enemies.filter((e) => e.alive && e.borne);
    most = Math.max(most, live.length);
    if (live.length === PACK.pack && live.every((e) => !e.onStrip) && t > 40) for (const e of live) e.dmg.hull = 0.01, e.alive = false;
    if (c.pack.t === 0) stirs.push(t);
  });
  assert.equal(most, PACK.alive);
  assert.ok(stirs.length >= 2, `${stirs.length} packs`);
  for (let i = 1; i < stirs.length; i++) assert.ok(stirs[i] - stirs[i - 1] >= PACK.every, `${stirs[i] - stirs[i - 1]} s apart`);
});

test('shot in the gate one takes twice the harm, and with the gate gone it bears none', () => {
  const { sim, c } = here({ brood: 0 });
  run(sim, 20, () => { hold(sim, c, ABEAM); return !c.pack.born.some((b) => b.z > 9); });
  const { ship } = c.pack.born[0], hull = ship.dmg.hull = ship.dmg.hullMax = 100, astern = new Vector3(0, 0, 1).applyQuaternion(c.flight.quaternion);
  sim.projectiles.spawn({ pos: ship.flight.position.clone().addScaledVector(astern, 40), vel: astern.clone().multiplyScalar(-400), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.12);
  const loose = sim.spawnGroup(ship.role, ship.flight.position.clone().add(new Vector3(0, 400, 0)), 1)[0];
  loose.dmg.hull = loose.dmg.hullMax = 100;
  loose.idle = true;
  loose.flight.velocity.set(0, 0, 0);
  sim.projectiles.spawn({ pos: loose.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -400, 0), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.1);
  assert.ok(hull - ship.dmg.hull > 0 && Math.abs((hull - ship.dmg.hull) / (hull - loose.dmg.hull) - 2) < 0.01, `${hull - ship.dmg.hull} and ${hull - loose.dmg.hull}`);
  const petal = hullPoint(c, new Vector3(1.75 * 21, 0, 8.25 * 21), new Vector3()); // between them the shot goes on, at what is flying out
  sim.projectiles.spawn({ pos: petal.addScaledVector(astern, 30), vel: astern.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.12);
  assert.ok(!c.gate.alive);
  assert.ok(!c.pack.born.some((b) => b.z !== null && b.ship.alive), 'those in it went with it');
  assert.equal(of(run(sim, 40, () => hold(sim, c, ABEAM)), 'broodStirs').length, 0);
});

test('its first packs pay a woken wreck\'s share, those after nothing: no credits, no combo, no drop', () => {
  const { sim, c } = here({ brood: 0 }), paid = [];
  run(sim, 130, () => {
    hold(sim, c, ABEAM);
    heal(sim);
    heal(sim);
    const e = sim.enemies.find((x) => x.alive && x.borne && !x.onStrip);
    if (!e) return;
    const before = { score: sim.score, combo: sim.comboTimer }, pack = c.pack.packs + (c.pack.t < 0 ? 0 : 1);
    sim.comboTimer = 0;
    e.flight.velocity.set(0, 0, 0);
    kill(sim, e);
    if (!e.alive) (paid[pack] ??= []).push([sim.score - before.score, sim.comboTimer]);
  });
  assert.ok(paid.length > PACK.paid + 1, `${paid.length - 1} packs met`);
  paid.forEach((list, pack) => { for (const [points, timer] of list) assert.ok(pack <= PACK.paid ? points > 0 && points <= 100 : points === 0 && timer === 0, `pack ${pack}: ${points}`); });
});

test('its brood goes with it: once it has broken nothing of it is left to hold the wave', () => {
  const { sim, c } = here({ brood: 0 });
  run(sim, 30, () => { hold(sim, c, ABEAM); return !(c.pack.t < 0 && c.pack.packs === 1); });
  assert.equal(sim.enemies.filter((e) => e.alive && e.borne).length, PACK.pack);
  const kills = sim.kills;
  for (const p of c.vital) shootOff(sim, p);
  assert.ok(!c.alive);
  run(sim, DYING);
  assert.equal(sim.enemies.filter((e) => e.alive && e.borne).length, 0);
  assert.ok(sim.kills - kills <= c.vital.length + 1);
});

// ---------- its charge ----------

/** Run till its charge is in `phase`, you held at the place `at(c)` gives, or the ship's ABEAM. */
const till = (sim, c, phase, at = null) => run(sim, 40, () => { if (at) sim.player.flight.position.copy(at); else hold(sim, c, ABEAM); return c.charge.phase !== phase; });

test('it swings its bow round on you, winds up, and comes: a warning of over a second and a half, no beam before it', () => {
  const { sim, c } = here({ charge: 0 }), at = hullPoint(c, ABEAM, new Vector3()), events = [];
  events.push(...till(sim, c, 'wind', at));
  assert.equal(of(events, 'crescentTurns').length, 1);
  const nose = new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion);
  assert.ok(nose.angleTo(at.clone().sub(c.flight.position)) < 0.15, 'its bow on you');
  assert.equal(beamsOf(c).length, 0);
  let wind = 0;
  events.push(...run(sim, 10, () => { sim.player.flight.position.copy(at); wind += DT; return c.charge.phase !== 'run'; }));
  assert.ok(wind > 1.6, `${wind.toFixed(2)} s`);
  const was = life(sim);
  run(sim, BEAM.grows + 0.05, () => { sim.player.flight.position.copy(at); });
  const [upper, lower] = beamsOf(c);
  assert.ok(upper.to.distanceTo(lower.to) < 1e-6, 'they meet at one point');
  assert.ok(was >= life(sim));
});

/** What a charge at you costs, you flying `ways(t, right, up)` (units a second) from when it has come out of its wind-up for `late` s, `far` off as it begins. */
function dodged(ways, { late = 0, far = 420, off = [] } = {}) {
  const { sim, c } = here({ charge: 0 }), at = hullPoint(c, new Vector3(-far, 20, -60), new Vector3());
  for (const p of off.map((n) => c.parts.find((q) => q.of === n))) { c.charge.next = Infinity; sim.player.flight.position.copy(at); shootOff(sim, p); }
  c.charge.next = 0;
  let gone = 0, taken = 0, before = null, fast = 0;
  const right = new Vector3(), up = new Vector3(), vel = new Vector3();
  run(sim, 40, () => {
    const s = c.charge;
    if (s.phase === 'wind' && s.t >= late) gone = 1;
    if (s.phase === 'run' && late >= CHARGE.wind && s.t >= late - CHARGE.wind) gone = 1;
    if (!right.lengthSq() && gone) { right.set(1, 0, 0).applyQuaternion(c.flight.quaternion); up.set(0, 1, 0).applyQuaternion(c.flight.quaternion); }
    if (gone) at.addScaledVector(vel.copy(right).multiplyScalar(ways[0]).addScaledVector(up, ways[1]), DT);
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    if (before !== null) taken += Math.max(0, before - life(sim));
    heal(sim);
    before = life(sim);
    fast = Math.max(fast, c.flight.velocity.length());
    return s.phase !== 'spent';
  });
  return { taken, fast, sim, c };
}

test('sat still it burns you; breaking aside or over it as its horns are lit you take nothing', () => {
  const still = dodged([0, 0]);
  assert.ok(still.taken >= 30 && still.taken <= 110, `${still.taken.toFixed(0)} taken sitting still`);
  for (const way of [[60, 0], [-60, 0]]) assert.equal(dodged(way, { late: 0.8 }).taken, 0, `at a cruise, ${way}`);
  for (const way of [[0, 110], [0, -110]]) assert.equal(dodged(way, { late: 0.5 }).taken, 0, `over or under it, ${way}`);
  assert.equal(dodged([130, 0], { late: CHARGE.wind + 0.4, far: 640 }).taken, 0, 'late, on a boost');
});

test('beside its beams, behind its horns and between them nothing burns', () => {
  const { sim, c } = here({ charge: 0 }), far = hullPoint(c, ABEAM, new Vector3());
  for (const place of [new Vector3(60, 0, -300), new Vector3(-75, 60, -200), new Vector3(0, 0, -260), new Vector3(0, 40, 330)]) {
    c.charge.phase = null; c.charge.next = 0; c.charge.due = false;
    till(sim, c, 'run', far);
    heal(sim);
    const was = life(sim);
    run(sim, 1, () => hold(sim, c, place));
    assert.ok(life(sim) >= was - 1e-6, `at ${place.toArray()}`);
  }
});

test('one peak shot off is one beam, both is none, and an engine off is a slower run', () => {
  const beams = (off) => { const { sim, c } = here(); for (const n of off) shootOff(sim, c.parts.find((p) => p.of === n)); c.charge.next = 0; till(sim, c, 'run', hullPoint(c, ABEAM, new Vector3())); return beamsOf(c).map((b) => b.n); };
  assert.deepEqual(beams([]), [0, 1]);
  assert.deepEqual(beams(['peak-1']), [1]);
  assert.deepEqual(beams(['peak-1', 'peak-2']), []);
  const whole = dodged([60, 0], { far: 700 }).fast, limps = dodged([60, 0], { far: 700, off: ['drive-1'] }).fast;
  assert.ok(whole > CHARGE.speed * 0.9 && limps < whole * 0.85, `${whole.toFixed(0)} and ${limps.toFixed(0)}`);
});

test('it lies spent past you: slow, its gate open, its guns quiet, and all on it takes more', () => {
  const { sim, c } = dodged([60, 0]);
  assert.equal(c.charge.phase, 'spent');
  run(sim, 2.5);
  assert.ok(c.flight.velocity.length() < 12, `${c.flight.velocity.length()}`);
  assert.equal(closedBy({ domes: [] }, c.gate), null);
  assert.ok(parts(c, 'pdturret').every((p) => p.idle));
  const hurt = () => { const was = c.vital[0].dmg.hull, p = c.vital[0]; sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 10, owner: 'player', life: 2, radius: 0.6 }); run(sim, 0.12); return was - c.vital[0].dmg.hull; };
  const open = hurt();
  run(sim, CHARGE.spent);
  assert.equal(c.charge.phase, null);
  c.charge.next = Infinity;
  assert.ok(Math.abs(open / hurt() - CHARGE.opens) < 0.01);
  run(sim, 60);
  const nose = new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion);
  assert.ok(Math.abs(nose.dot(c.flight.position.clone().normalize())) < 0.35, 'it is going round again');
});

test('it charges the sooner the more its hull is worn, and never as a horn is lit or a pack is coming out', () => {
  const rests = [1, 0.3].map((share) => {
    const { sim, c } = dodged([60, 0]);
    c.dmg.hull = c.dmg.hullMax * share;
    run(sim, CHARGE.spent + 0.1);
    return c.charge.next;
  });
  assert.ok(rests[0] > rests[1] + 8, `${rests}`);
  const { sim, c } = here({ brood: 0, charge: 3 });
  c.thorns.next = 0;
  let seen = 0;
  run(sim, 150, () => {
    if (c.charge.phase === null) hold(sim, c, new Vector3(-280, 60, -90)); // else you stay where you were
    heal(sim);
    for (const e of sim.enemies) if (e.borne && !e.onStrip) e.alive = false;
    const at = [c.charge.phase !== null, c.thorns.horn >= 0, c.pack.t >= 0].filter(Boolean).length;
    assert.ok(at <= 1, 'two at once');
    if (c.charge.phase === 'run') seen++;
  });
  assert.ok(seen > 0 && c.pack.packs > 0 && Math.max(...c.thorns.thrown) > 0, `all three were seen: ${seen}, ${c.pack.packs}, ${Math.max(...c.thorns.thrown)}`);
});

test('it charges a squadmate now and then, and whoever is in its way gets out of it', () => {
  const { sim, c } = here({ charge: 0, wing: 2 });
  let mates = 0, yours = 0;
  for (let i = 0; i < 24; i++) {
    c.charge.phase = null; c.charge.next = 0;
    for (const w of sim.wing) { hullPoint(c, new Vector3(-400, 60 * (w.id % 2 ? 1 : -1), 40), w.flight.position); w.dmg.hull = w.dmg.hullMax; }
    const [ev] = of(run(sim, 3, () => { hold(sim, c, ABEAM); return c.charge.phase === null; }), 'crescentTurns');
    if (!ev && !c.charge.phase) continue;
    if (c.charge.at === sim.player) yours++; else mates++;
    c.ai.marks = undefined;
  }
  assert.ok(mates > 0 && yours > mates, `${yours} at you, ${mates} at a squadmate`);
  const w = sim.wing.find((x) => x.flying?.dodge);
  assert.ok(w, 'a squadmate that dodges');
  {
    c.charge.at = sim.player;
    Object.assign(c.charge, { phase: 'run', t: 0.5 });
    hullPoint(c, new Vector3(10, 0, -600), w.flight.position);
    assert.ok(inTheWay(c, w.flight.position));
    w.flying.dodge.left = w.flying.dodge.rest = 0;
    w.flying.dodge.lined = 5;
    dodgeControls(w, sim, { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false }, DT);
    assert.ok(w.flying.dodge.left > 0, 'it breaks away');
  }
});

test('the middle of the screen says so only as it is about to be on you', () => {
  const { sim, c } = here({ charge: 0 }), at = hullPoint(c, new Vector3(-790, 0, 0), new Vector3());
  till(sim, c, 'turn', at);
  assert.equal(broadsideWarning(sim), '');
  till(sim, c, 'run', at);
  const words = [];
  run(sim, 6, () => { sim.player.flight.position.copy(at); words.push(broadsideWarning(sim)); return c.charge.phase === 'run' && c.flight.position.distanceTo(at) > 440; });
  assert.equal(words[1], '');
  assert.equal(words.at(-1), 'BREAK ASIDE');
  sim.player.flight.position.copy(hullPoint(c, new Vector3(140, 0, -500), new Vector3()));
  assert.equal(broadsideWarning(sim), '');
});

test('it never runs at one behind a body or another great hull, and breaks the rocks in its way', () => {
  const { sim, c } = here(), at = hullPoint(c, new Vector3(-600, 0, 0), new Vector3()), between = hullPoint(c, new Vector3(-320, 0, 0), new Vector3());
  sim.player.flight.position.copy(at);
  const begins = (world) => {
    c.charge.next = 0;
    c.charge.phase = null;
    stepCharge(c, { sim, emit() {}, clearOf: [], seen: () => true, free: () => true, strike() {}, cut() {}, ...world }, DT);
    return c.charge.phase === 'turn';
  };
  assert.ok(begins({}));
  assert.ok(!begins({ clearOf: [{ pos: between, harm: 60 }] }), 'a body between');
  sim.solidHulls.push({ ...c, id: -5, flight: { ...c.flight, position: between } });
  assert.ok(!begins({}), 'a hull between');
  sim.solidHulls.pop();
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity);
  rock.pos.copy(between);
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  c.charge.phase = null;
  c.charge.next = 0;
  till(sim, c, 'spent', at);
  assert.ok(!rock.alive, 'it burst as the beams met it');
});

test('each beam burns all along it, and it turns after nobody who is out of its way', () => {
  const { sim, c } = here({ charge: 0 }), far = hullPoint(c, ABEAM, new Vector3());
  till(sim, c, 'run', far);
  run(sim, 0.4, () => { sim.player.flight.position.copy(far); });
  for (const n of [0, 1]) for (const k of [0.25, 0.6]) {
    c.charge.hit.clear();
    heal(sim);
    const was = life(sim);
    run(sim, 0.1, () => { const b = beamsOf(c)[n]; sim.player.flight.position.lerpVectors(b.from, b.to, k); sim.player.flight.velocity.copy(c.flight.velocity); });
    assert.ok(was - life(sim) > 5, `beam ${n}, ${k} along it: ${was - life(sim)}`);
  }
  const wide = hullPoint(c, new Vector3(260, 0, -500), new Vector3()), nose = () => new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion), was = nose();
  assert.equal(inTheWay(c, wide), false);
  run(sim, 1, () => { sim.player.flight.position.copy(wide); });
  assert.ok(nose().angleTo(was) < 1e-6, `${nose().angleTo(was)} turned after you`);
});

test('its spitters fire while it turns and hold from its winding up on; its lines haul nothing as it charges', () => {
  const { sim, c } = here({ charge: 0, wrecks: true }), guns = parts(c, 'pdturret'), seen = new Set(), far = hullPoint(c, ABEAM, new Vector3());
  let hauled = null;
  run(sim, 40, () => {
    sim.player.flight.position.copy(far);
    heal(sim);
    const { phase } = c.charge;
    if (!phase) return !seen.has('spent');
    seen.add(phase);
    for (const e of c.raiders) e.alive = false; // room for the next, but for the charge
    const on = c.lines.map((l) => l.state).join();
    hauled ??= on;
    assert.ok(on.includes('wait') && !c.load);
    assert.equal(on, hauled);
    if (c.charge.t > DT * 1.5) assert.ok(guns.every((g) => g.idle === (phase !== 'turn')), phase);
    return true;
  });
  assert.deepEqual([...seen], ['turn', 'wind', 'run', 'spent']);
});

test('however a charge ends it comes about along its way, and after one at a squadmate it rests too', () => {
  const { sim, c } = here({ charge: 0 }), off = () => new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion).angleTo(c.flight.velocity);
  till(sim, c, 'turn', hullPoint(c, new Vector3(0, 30, 420), new Vector3()));
  run(sim, 4, () => { sim.player.flight.position.copy(hullPoint(c, new Vector3(0, 30, 420), new Vector3())); });
  c.charge.t = CHARGE.swingFor;
  run(sim, 0.1);
  assert.equal(c.charge.phase, null);
  c.charge.next = Infinity;
  run(sim, 25, () => { hold(sim, c, ABEAM); heal(sim); });
  assert.ok(off() < 0.15, `${off()} off its way`);
  const two = here({ charge: 0, wing: 2 }), mate = two.sim.wing[0], ahead = hullPoint(two.c, new Vector3(-420, 0, -40), new Vector3());
  till(two.sim, two.c, 'turn', ahead);
  two.c.ai.marks = { charge: { at: mate, on: mate, from: two.sim.time, next: 0 } };
  two.c.charge.at = mate;
  run(two.sim, 40, () => { mate.flight.position.copy(ahead); mate.dmg.hull = mate.dmg.hullMax; heal(two.sim); return two.c.charge.phase !== null; });
  assert.ok(two.c.charge.next >= CHARGE.least - 0.1, `${two.c.charge.next} s to the next`);
});

test('broken in mid-run it charges no more: it slows, and its hull is only a hull', () => {
  const { sim, c } = here({ charge: 0 }), far = hullPoint(c, new Vector3(-700, 30, -60), new Vector3());
  till(sim, c, 'run', far);
  run(sim, 1.5, () => { sim.player.flight.position.copy(far); heal(sim); });
  assert.ok(c.flight.velocity.length() > 80);
  for (const w of c.vital) if (w.alive) sim.projectiles.spawn({ pos: w.flight.position.clone().addScaledVector(w.mount.up, w.radius + 4), vel: w.mount.up.clone().multiplyScalar(-400).add(c.flight.velocity), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.2);
  assert.equal(c.alive, false);
  assert.equal(c.charge.phase, null);
  run(sim, 2);
  assert.ok(c.flight.velocity.length() < 25, `${c.flight.velocity.length()}`);
});

test('it turns after you as it runs no quicker than CHARGE.steer, and its hull hurts you no more than a ram', () => {
  const { sim, c } = here({ charge: 0 }), nose = () => new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion), was = new Vector3();
  till(sim, c, 'run', hullPoint(c, new Vector3(-700, 0, -60), new Vector3()));
  for (let i = 0; i < 60; i++) {
    was.copy(nose());
    run(sim, DT * 1.5, () => { hullPoint(c, new Vector3(40, 0, -600), sim.player.flight.position); heal(sim); });
    assert.ok(nose().angleTo(was) <= 2 * CHARGE.steer * DT + 1e-6, `${nose().angleTo(was) / DT} a second`);
  }
  c.charge.hit.clear();
  heal(sim);
  const whole = life(sim);
  hullPoint(c, new Vector3(0, 0, -120), sim.player.flight.position); // it runs into you, you flying at it
  run(sim, 0.5, () => { sim.player.flight.velocity.copy(nose()).multiplyScalar(-60); });
  const took = whole - life(sim);
  assert.ok(took > 0 && took <= CHARGE.ram * sim.difficulty.damage + 1e-6, `${took} of its hull`);
});

test('it is said once that it turns on you, and one at a squadmate does not use that up', () => {
  const { sim, c } = here({ wing: 2 }), firsts = [], mate = sim.wing[0], at = hullPoint(c, ABEAM, new Vector3());
  const world = { sim, emit: (e) => firsts.push(e.first), clearOf: [], seen: () => true, free: () => true, strike() {}, cut() {} };
  for (const who of [mate, sim.player, sim.player]) {
    for (const s of [sim.player, ...sim.wing]) s.flight.position.copy(s === who ? at : at.clone().multiplyScalar(9));
    Object.assign(c.charge, { phase: null, next: 0, at: null });
    c.ai.marks = undefined;
    for (let i = 0; i < 600 && !c.charge.phase; i++) stepCharge(c, world, DT);
    assert.equal(c.charge.at, who);
  }
  assert.deepEqual(firsts, [false, true, false]);
});

test('a peak or an engine shot off wounds the ship', () => {
  for (const name of ['peak-1', 'drive-1']) {
    const { sim, c } = here(), was = c.dmg.hull;
    shootOff(sim, c.parts.find((p) => p.of === name));
    assert.ok(was - c.dmg.hull > 60, `${name}: ${was - c.dmg.hull}`);
  }
});

// ---------- drawn ----------

test('what is drawn is where the sim burns: a beam from each peak to one point, gone soon after its run, and none from a peak shot off', () => {
  for (const off of [0, 1]) {
    const { sim, c } = here({ charge: 0 }), root = new Group(), seen = { rods: 0, stray: 0, wind: 0, spent: 0 };
    const view = createCrescentView(sim, root, new Proxy({}, { get: () => () => {} }), new Vector3(1, 0, 0));
    if (off) shootOff(sim, c.peaks[0]);
    const at = hullPoint(c, new Vector3(-600, 30, -60), new Vector3()), beams = [], m = new Matrix4(), from = new Vector3();
    const events = run(sim, 40, () => {
      sim.player.flight.position.copy(at);
      heal(sim);
      view.sync(DT, 1, at, 'high');
      const rods = root.getObjectByName('crescent beams'), { phase, t } = c.charge;
      if (phase === 'wind' && rods.visible) seen.wind++;
      if (phase === 'spent' && t > 0.5 && rods.visible) seen.spent++;
      if (phase === 'run' && t > 0.1) {
        seen.rods = Math.max(seen.rods, rods.visible ? rods.count : 0);
        for (const [i, b] of beamsOf(c, beams).entries()) { rods.getMatrixAt(i, m); seen.stray = Math.max(seen.stray, from.setFromMatrixPosition(m).distanceTo(b.from)); }
      }
      return !(phase === 'spent' && t > 1);
    });
    assert.ok(of(events, 'crescentCharges').length === 1);
    assert.equal(seen.rods, 2 - off);
    assert.ok(seen.stray < 6, `${seen.stray} from where it burns`);
    assert.deepEqual([seen.wind, seen.spent], [0, 0]);
    for (const w of c.vital) shootOff(sim, w); // and it goes to pieces drawn, as it stands spent
    run(sim, 4, () => view.sync(DT, 1, at, 'high'));
    assert.equal(c.alive, false);
    view.dispose();
    assert.equal(root.getObjectByName('crescent beams'), undefined);
  }
});
