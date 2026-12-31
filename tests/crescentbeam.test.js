// The Crescent's two later ways (src/sim/crescentbrood.js, crescentbeam.js): the packs it bears out of its stern with
// nothing to haul, and the beam its horns feed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { hullPoint, shipHit } from '../src/sim/boss.js';
import { PEAKS } from '../src/gen/warships/crescent.js';
import { closedBy } from '../src/sim/targeting.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { DYING } from '../src/gen/cruiserplan.js';
import { LINE } from '../src/sim/crescent.js';
import { PACK, PACK_TIME } from '../src/sim/crescentbrood.js';
import { CRESCENT_SOUNDS } from '../src/audio/crescent.js';
import { BEAM, BURNS, ballOf, beamsOf, fromLine, inTheWay, lineOf, stepBeam } from '../src/sim/crescentbeam.js';
import { dodgeControls } from '../src/sim/wing.js';
import { broadsideWarning } from '../src/ui/hud.js';
import { createCrescentView } from '../src/render/crescentview.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const parts = (c, role) => c.parts.filter((p) => p.role === role);
/** The Crescent alone; `wrecks`: what it brings stays on its lines; `brood`, `beam`: seconds to its first of each (never, unless given); its spitters and thorns quiet. */
function here({ seed = 3, wrecks = false, brood = Infinity, beam = Infinity, wing = 0, sector = null } = {}) {
  const sim = openSpace(wing ? squadronSim({ wing, seed }) : arena({}, {}, seed, sector ? { sector: { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0 } } : {})), c = sim.callCrescent(new Vector3(0, 0, -1));
  for (let i = 0; i < (CAPITAL_ARRIVAL + 0.1) / DT; i++) sim.step(DT, controls(sim));
  if (!wrecks) for (const l of c.lines) if (l.wreck) l.wreck.husk.alive = false;
  for (const s of parts(c, 'pdturret')) s.stun = 1e9;
  c.thorns.next = Infinity;
  c.pack.next = brood;
  c.beam.next = beam;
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

test('from sector 5 the last of a pack is a gunner, then a striker, or a skimmer while one of it flies already', () => {
  for (const flies of [false, true]) {
    const { sim, c } = here({ brood: 0, sector: 6 }), lasts = [];
    const there = flies ? sim.spawnEnemy('gunner', new Vector3(0, 0, 3000), new Quaternion()) : null;
    run(sim, 2 * (PACK.every + PACK_TIME + PACK.waits), (t) => {
      hold(sim, c, ABEAM);
      heal(sim);
      for (const e of sim.enemies) if (!e.mount && !e.onStrip && e !== there) e.alive = false; // the sector's own gone, and what it bore
      if (c.pack.of === PACK.pack && c.pack.t >= 0 && lasts.length <= c.pack.packs) lasts.push(c.pack.born.at(-1).ship.role);
      return lasts.length < 2;
    });
    assert.deepEqual(lasts, [flies ? 'skimmer' : 'gunner', 'striker']);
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

// ---------- its beam ----------

/** `ship` at `at`, not moving. */
const stay = (ship, at) => { ship.flight.position.copy(at); ship.flight.velocity.set(0, 0, 0); };
/** Run till its beam is in `phase`, you held at the place `at`, or the ship's ABEAM. */
const till = (sim, c, phase, at = null) => run(sim, 40, () => { if (at) stay(sim.player, at); else hold(sim, c, ABEAM); return c.beam.phase !== phase; });
const noseOf = (c) => new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion);

/**
 * One beam at you, `far` off as it winds up, `off` it the parts named. You sit `still`; or fly on at a cruise across its line of sight, turned `tilt` about that (`across`); or do so and break off sideways on a boost
 * `late` s after its line shows (`aside`): flown, not carried. `each(sim, c)` at every step. What it did: `hits`, how much you had `taken`, how far it `moved` from its winding up on.
 */
function shotAt(how, { far = 420, tilt = 0, late = 0.3, off = [], seed = 3, sector = null, each = () => {} } = {}) {
  const { sim, c } = here({ seed, sector }), p = sim.player, f = p.flight, at = hullPoint(c, new Vector3(-far, 20, -60), new Vector3());
  for (const name of off) { f.position.copy(at); shootOff(sim, c.parts.find((q) => q.of === name)); }
  c.beam.next = 0;
  const events = till(sim, c, 'wind', at), sight = at.clone().sub(c.flight.position).normalize(), way = new Vector3(0, 1, 0).cross(sight).normalize().applyAxisAngle(sight, tilt), from = c.flight.position.clone();
  let hits = 0, taken = 0;
  f.position.copy(at);
  f.velocity.copy(way).multiplyScalar(how === 'still' ? 0 : 60);
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), way);
  for (let i = 0; i < 8 / DT && c.beam.phase !== 'spent' && c.beam.phase; i++) {
    heal(sim);
    const was = life(sim), breaks = how === 'aside' && (c.beam.phase === 'fire' || c.beam.t > BEAM.shown + late);
    each(sim, c);
    if (how === 'still') stay(p, at);
    sim.step(DT, controls(sim, how === 'still' ? {} : { throttle: 1, boost: breaks, aimDir: breaks ? way.clone().cross(sight).normalize() : way.clone() }));
    events.push(...sim.drainEvents());
    if (was - life(sim) > 1 && sim.hurtYou.by === c.id) { hits++; taken += was - life(sim); }
  }
  return { sim, c, events, hits, taken, moved: c.flight.position.distanceTo(from) };
}

test('it swings its bow round on you and winds up, its line on you for over a second, before anything burns', () => {
  const { sim, c } = here({ beam: 0 }), at = hullPoint(c, ABEAM, new Vector3()), events = till(sim, c, 'wind', at), from = new Vector3(), to = new Vector3();
  assert.equal(of(events, 'crescentTurns').length, 1);
  assert.ok(noseOf(c).angleTo(at.clone().sub(c.flight.position)) < 0.15, 'its bow on you');
  let wind = 0, shown = 0;
  run(sim, 5, () => {
    stay(sim.player, at);
    if (c.beam.phase !== 'wind') return false;
    heal(sim);
    wind += DT;
    if (lineOf(c, from, to)) shown += DT;
    if (c.beam.t > BEAM.shown + 1) assert.ok(fromLine(at, from, to) < 1, 'its line on you');
    assert.ok(beamsOf(c).every((b) => b.wide === BEAM.feeds), 'only its horns feeding the light');
    return true;
  });
  assert.ok(wind > 1.75 && wind < 1.85, `${wind.toFixed(2)} s`);
  assert.ok(shown > 1.2, `${shown.toFixed(2)} s of its line`);
});

test('it fires from where it is: from its winding up on it only creeps, and does not come at you', () => {
  for (const off of [[], ['peak-1']]) {
    const { moved, c, events } = shotAt('still', { far: 700, off });
    assert.equal(of(events, 'crescentFires').length, 1);
    assert.ok(moved < 60, `${moved.toFixed(0)} units on`);
    assert.ok(c.flight.velocity.length() < 12, `${c.flight.velocity.length().toFixed(1)} a second`);
  }
});

test('its line holds still for the last of its winding up, whatever you do', () => {
  let was = null, held = 0, before = 0;
  shotAt('aside', { each: (sim, c) => {
    const s = c.beam;
    if (s.phase !== 'wind') return;
    if (was && s.t > BURNS.wind - BEAM.still + DT * 1.5) held = Math.max(held, s.way.angleTo(was));
    else if (was && s.t > BEAM.shown + 0.4) before = Math.max(before, s.way.angleTo(was));
    was = s.way.clone();
  } });
  assert.ok(before > 1e-3, 'it led you till then');
  assert.ok(held < 1e-6, `${held} turned`);
  assert.ok(BEAM.still >= 0.35);
});

test('both its horns feed one light just ahead of its bow, clear of its hull, and one beam burns out of that at you', () => {
  const at = new Vector3(), looked = { fire: 0 };
  shotAt('still', { each: (sim, c) => {
    if (c.beam.phase !== 'fire' || c.beam.t < BEAM.grows) return;
    const [beam, ...feeds] = beamsOf(c), share = ballOf(c, at);
    looked.fire++;
    assert.equal(share, 1);
    assert.equal(feeds.length, 2);
    for (const [n, b] of feeds.entries()) {
      assert.ok(b.from.distanceTo(hullPoint(c, new Vector3().fromArray(PEAKS[n]), new Vector3())) < 1e-6, `horn ${n}'s peak`);
      assert.ok(b.to.distanceTo(at) < 1e-6, 'to the one light');
    }
    assert.ok(beam.from.distanceTo(at) < 1, 'out of the light');
    assert.ok(noseOf(c).angleTo(at.clone().sub(c.flight.position)) < 0.1, 'ahead of its bow');
    assert.equal(shipHit(c, at, at.clone().addScaledVector(noseOf(c), 1), BEAM.meet, 1), null, 'clear of its hull');
    assert.equal(shipHit(c, beam.from, beam.to, BEAM.wide, 1), null, 'and so is the beam');
    assert.ok(fromLine(sim.player.flight.position, beam.from, beam.to) < 1, 'at you');
  } });
  assert.ok(looked.fire > 60);
});

test('one who flies on across its sight is hit, near and far; one who breaks aside as its line shows is not', () => {
  const tally = { across: 0, aside: 0, most: 0 }, tries = [];
  for (const far of [300, 550, 800]) for (let k = 0; k < 4; k++) tries.push({ far, tilt: k * Math.PI / 2 + far, seed: 3 + k });
  for (const o of tries) {
    if (shotAt('across', o).hits > 0) tally.across++;
    const { hits } = shotAt('aside', o);
    if (hits === 0) tally.aside++;
    tally.most = Math.max(tally.most, hits);
  }
  assert.ok(tally.across >= 0.8 * tries.length, `${tally.across} of ${tries.length} hit flying on`);
  assert.ok(tally.aside >= 0.8 * tries.length && tally.most <= 1, `${tally.aside} of ${tries.length} clear breaking aside, ${tally.most} hits at the most`);
});

test('with one horn off the other burns straight at you by itself, half as hard', () => {
  const whole = shotAt('still');
  for (const [n, name] of [[0, 'peak-1'], [1, 'peak-2']]) {
    let looked = 0;
    const half = shotAt('still', { off: [name], each: (sim, c) => {
      if (c.beam.phase !== 'fire' || c.beam.t < BEAM.grows) return;
      const beams = beamsOf(c), [b] = beams;
      looked++;
      assert.equal(beams.length, 1);
      assert.equal(ballOf(c, new Vector3()), 0, 'no light ahead of its bow');
      assert.ok(b.from.distanceTo(hullPoint(c, new Vector3().fromArray(PEAKS[1 - n]), new Vector3())) < 1, 'from the peak it has');
      assert.ok(fromLine(sim.player.flight.position, b.from, b.to) < 1, 'at you');
      assert.equal(shipHit(c, b.from.clone().addScaledVector(c.beam.way, BEAM.wide * 2), b.to, BEAM.wide, 1), null, 'clear of its hull');
    } });
    assert.ok(looked > 60);
    assert.equal(half.hits, whole.hits);
    assert.ok(Math.abs(half.taken / whole.taken - 0.5) < 0.02, `${half.taken.toFixed(1)} of ${whole.taken.toFixed(1)}`);
  }
});

test('sat still in all of a beam you lose no more than a third of a healthy ship, in a late sector too', () => {
  for (const sector of [3, 8, 12, 20]) {
    const { taken, hits, sim } = shotAt('still', { sector });
    assert.ok(hits === 4 && taken > 20 && taken <= (sim.player.dmg.hullMax + sim.player.dmg.shieldMax) / 3, `sector ${sector}: ${hits} hits, ${taken.toFixed(0)} of ${sim.player.dmg.hullMax + sim.player.dmg.shieldMax}`);
  }
});

test('a horn broken as it winds up or burns ends its beam there, and with both off it has none', () => {
  for (const phase of ['wind', 'fire']) {
    const { sim, c } = here({ beam: 0 }), at = hullPoint(c, ABEAM, new Vector3());
    till(sim, c, phase, at);
    run(sim, 0.6, () => { stay(sim.player, at); });
    assert.equal(c.beam.phase, phase);
    shootOff(sim, c.peaks[0]);
    run(sim, 0.1, () => { stay(sim.player, at); });
    assert.equal(c.beam.phase, 'spent', phase);
    assert.equal(beamsOf(c).length, 0);
  }
  const { sim, c } = here();
  for (const n of [1, 2]) shootOff(sim, c.parts.find((p) => p.of === `peak-${n}`));
  c.beam.next = 0;
  assert.equal(of(run(sim, 20, () => { hold(sim, c, ABEAM); heal(sim); }), 'crescentTurns').length, 0);
});

test('beside its beam, behind its light and within its horns nothing burns; in the light and in what feeds it you do', () => {
  const { sim, c } = here({ beam: 0 }), far = hullPoint(c, ABEAM, new Vector3());
  const took = (place) => {
    Object.assign(c.beam, { phase: null, next: 0, due: false });
    c.ai.marks = undefined;
    till(sim, c, 'fire', far);
    run(sim, BEAM.grows + 0.1, () => { stay(sim.player, far); });
    c.beam.hit.clear();
    heal(sim);
    const was = life(sim);
    run(sim, 0.3, () => hold(sim, c, place));
    return was - life(sim);
  };
  for (const place of [[60, 0, -330], [0, 45, -300], [0, 0, -170], [0, 40, 330]]) assert.ok(took(new Vector3(...place)) < 1, `at ${place}`);
  const ball = new Vector3(0, (PEAKS[0][1] + PEAKS[1][1]) / 2, -BEAM.ahead);
  assert.ok(took(ball) > 5, 'in the light');
  assert.ok(took(new Vector3().fromArray(PEAKS[0]).lerp(ball, 0.5)) > 5, 'in what feeds it');
});

test('it turns after you as it burns, but too slowly for one who has broken aside, and never through its own hull', () => {
  const { sim, c } = here({ beam: 0 }), far = hullPoint(c, ABEAM, new Vector3()), aside = new Vector3();
  till(sim, c, 'fire', far);
  const began = c.beam.way.clone(), wide = far.clone().sub(c.flight.position).applyAxisAngle(new Vector3(0, 1, 0), 1.4).add(c.flight.position);
  run(sim, 1, () => { sim.player.flight.position.copy(wide); });
  assert.ok(Math.abs(c.beam.way.angleTo(began) - BEAM.follows) < 0.01, `${c.beam.way.angleTo(began)} in a second`);
  Object.assign(c.beam.way, aside.copy(noseOf(c)).applyAxisAngle(new Vector3(0, 1, 0), 2));
  run(sim, DT * 1.5, () => { sim.player.flight.position.copy(wide); });
  assert.ok(c.beam.way.angleTo(noseOf(c)) <= BEAM.bound + 1e-3, `${c.beam.way.angleTo(noseOf(c))} off its nose`);
});

test('its beam ends at the first great hull in it, and burns nobody behind that', () => {
  const { sim, c } = here({ beam: 0 }), at = hullPoint(c, new Vector3(-700, 0, 0), new Vector3());
  till(sim, c, 'fire', at);
  const between = c.beam.from.clone().lerp(at, 0.5), hull = { ...c, id: -5, flight: { ...c.flight, position: between } };
  sim.solidHulls.push(hull);
  c.beam.hit.clear();
  run(sim, 0.1, () => { stay(sim.player, at); if (!sim.solidHulls.includes(hull)) sim.solidHulls.push(hull); });
  assert.ok(c.beam.to.distanceTo(c.beam.from) < between.distanceTo(c.beam.from), 'short of its middle');
  c.beam.hit.clear();
  heal(sim);
  const was = life(sim);
  run(sim, 0.5, () => { stay(sim.player, at); if (!sim.solidHulls.includes(hull)) sim.solidHulls.push(hull); });
  assert.ok(was - life(sim) < 1, `${was - life(sim)} through a hull`);
});

test('it fires at nobody behind a body or another great hull, and breaks the rocks in its way', () => {
  const { sim, c } = here(), at = hullPoint(c, new Vector3(-600, 0, 0), new Vector3()), between = hullPoint(c, new Vector3(-320, 0, 0), new Vector3());
  stay(sim.player, at);
  const begins = (world) => {
    c.beam.next = 0;
    c.beam.phase = null;
    stepBeam(c, { sim, emit() {}, clearOf: [], seen: () => true, free: () => true, strike() {}, cut() {}, ...world }, DT);
    return c.beam.phase === 'turn';
  };
  assert.ok(begins({}));
  assert.ok(!begins({ clearOf: [{ pos: between, harm: 60 }] }), 'a body between');
  sim.solidHulls.push({ ...c, id: -5, flight: { ...c.flight, position: between } });
  assert.ok(!begins({}), 'a hull between');
  sim.solidHulls.pop();
  c.beam.phase = null;
  c.beam.next = 0;
  till(sim, c, 'fire', at);
  const rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity);
  rock.pos.copy(c.beam.from).lerp(c.beam.to, 0.3);
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  till(sim, c, 'spent', at);
  assert.ok(!rock.alive, 'it burst as the beam met it');
});

test('then it lies spent for six seconds: slow, its gate open, its guns quiet, and all on it takes twice the harm', () => {
  const { sim, c } = shotAt('aside');
  assert.equal(c.beam.phase, 'spent');
  run(sim, 2.5);
  assert.ok(c.flight.velocity.length() < 12, `${c.flight.velocity.length()}`);
  assert.equal(closedBy({ domes: [] }, c.gate), null);
  assert.ok(parts(c, 'pdturret').every((p) => p.idle));
  const hurt = () => { const was = c.vital[0].dmg.hull, p = c.vital[0]; sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 10, owner: 'player', life: 2, radius: 0.6 }); run(sim, 0.12); return was - c.vital[0].dmg.hull; };
  const open = hurt();
  let lay = c.beam.t;
  run(sim, 10, () => { if (c.beam.phase) lay = c.beam.t; return c.beam.phase !== null; });
  assert.ok(Math.abs(lay - 6) < 0.05, `${lay} s`);
  c.beam.next = Infinity;
  assert.ok(Math.abs(open / hurt() - 2) < 0.01);
  run(sim, 60);
  assert.ok(Math.abs(noseOf(c).dot(c.flight.position.clone().normalize())) < 0.35, 'it is going round again');
});

test('it fires the sooner the more its hull is worn, and never as a horn is lit or a pack is coming out', () => {
  const rests = [1, 0.3].map((share) => {
    const { sim, c } = shotAt('aside');
    c.dmg.hull = c.dmg.hullMax * share;
    run(sim, BURNS.spent + 0.1);
    return c.beam.next;
  });
  assert.ok(rests[0] > rests[1] + 8, `${rests}`);
  const { sim, c } = here({ brood: 0, beam: 3 });
  c.thorns.next = 0;
  let seen = 0;
  run(sim, 150, () => {
    if (c.beam.phase === null) hold(sim, c, new Vector3(-280, 60, -90)); // else you stay where you were
    heal(sim);
    for (const e of sim.enemies) if (e.borne && !e.onStrip) e.alive = false;
    const at = [c.beam.phase !== null, c.thorns.horn >= 0, c.pack.t >= 0].filter(Boolean).length;
    assert.ok(at <= 1, 'two at once');
    if (c.beam.phase === 'fire') seen++;
  });
  assert.ok(seen > 0 && c.pack.packs > 0 && Math.max(...c.thorns.thrown) > 0, `all three were seen: ${seen}, ${c.pack.packs}, ${Math.max(...c.thorns.thrown)}`);
});

test('it fires at a squadmate now and then and burns him, and whoever is in its way gets out of it', () => {
  const { sim, c } = here({ beam: 0, wing: 2 });
  let mates = 0, yours = 0;
  for (let i = 0; i < 24; i++) {
    c.beam.phase = null; c.beam.next = 0;
    for (const w of sim.wing) { hullPoint(c, new Vector3(-400, 60 * (w.id % 2 ? 1 : -1), 40), w.flight.position); w.dmg.hull = w.dmg.hullMax; }
    const [ev] = of(run(sim, 3, () => { hold(sim, c, ABEAM); return c.beam.phase === null; }), 'crescentTurns');
    if (!ev && !c.beam.phase) continue;
    if (c.beam.at === sim.player) yours++; else mates++;
    c.ai.marks = undefined;
  }
  assert.ok(mates > 0 && yours > mates, `${yours} at you, ${mates} at a squadmate`);
  const w = sim.wing.find((x) => x.flying?.dodge), ahead = hullPoint(c, new Vector3(-420, 0, -40), new Vector3());
  assert.ok(w, 'a squadmate that dodges');
  Object.assign(c.beam, { phase: 'turn', t: 0, at: w, sat: null });
  hold(sim, c, new Vector3(0, 0, 700));
  let took = 0;
  run(sim, 30, () => {
    const { hull, shield = 0, hullMax, shieldMax = 0 } = w.dmg;
    if (c.beam.phase === 'fire') took += hullMax + shieldMax - hull - shield;
    Object.assign(w.dmg, { hull: hullMax, shield: shieldMax });
    stay(w, ahead);
    if (c.beam.phase === 'fire' && c.beam.t > 1) { assert.ok(inTheWay(c, w.flight.position)); return false; }
    return c.beam.phase !== null && c.beam.phase !== 'spent';
  });
  assert.equal(c.beam.phase, 'fire');
  assert.ok(took > 5, `${took} off him`);
  w.flying.dodge.left = w.flying.dodge.rest = 0;
  w.flying.dodge.lined = 5;
  dodgeControls(w, sim, { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false }, DT);
  assert.ok(w.flying.dodge.left > 0, 'he breaks away');
});

test('the middle of the screen says so only once its line is laid on you, and not beside it', () => {
  const words = { none: new Set(), laid: new Set(), beside: new Set() };
  const { c, sim } = here({ beam: 0 }), at = hullPoint(c, new Vector3(-790, 0, 0), new Vector3()), side = new Vector3(), was = new Vector3();
  till(sim, c, 'turn', at);
  run(sim, 40, () => {
    const f = sim.player.flight, { phase, t } = c.beam;
    f.position.copy(at);
    heal(sim);
    (phase === 'fire' || (phase === 'wind' && t >= BEAM.shown) ? words.laid : words.none).add(broadsideWarning(sim));
    if (phase === 'fire') { f.position.copy(was.copy(at)).add(side.crossVectors(c.beam.way, new Vector3(0, 1, 0)).setLength(90)); words.beside.add(broadsideWarning(sim)); f.position.copy(was); }
    return phase !== 'spent';
  });
  assert.deepEqual([...words.none], ['']);
  assert.deepEqual([...words.laid], ['BREAK ASIDE']);
  assert.deepEqual([...words.beside], ['']);
});

test('its spitters fire while it turns and hold from its winding up on; its lines haul nothing meanwhile', () => {
  const { sim, c } = here({ beam: 0, wrecks: true }), guns = parts(c, 'pdturret'), seen = new Set(), far = hullPoint(c, ABEAM, new Vector3());
  let hauled = null;
  run(sim, 40, () => {
    stay(sim.player, far);
    heal(sim);
    const { phase } = c.beam;
    if (!phase) return !seen.has('spent');
    seen.add(phase);
    for (const e of c.raiders) e.alive = false; // room for the next, but for its beam
    const on = c.lines.map((l) => l.state).join();
    hauled ??= on;
    assert.ok(on.includes('wait') && !c.load);
    assert.equal(on, hauled);
    if (c.beam.t > DT * 1.5) assert.ok(guns.every((g) => g.idle === (phase !== 'turn')), phase);
    return true;
  });
  assert.deepEqual([...seen], ['turn', 'wind', 'fire', 'spent']);
});

test('however it ends it comes about along its way, and after a beam at a squadmate it rests too', () => {
  const { sim, c } = here({ beam: 0 }), off = () => noseOf(c).angleTo(c.flight.velocity);
  till(sim, c, 'turn', hullPoint(c, new Vector3(0, 30, 420), new Vector3()));
  run(sim, 4, () => { sim.player.flight.position.copy(hullPoint(c, new Vector3(0, 30, 420), new Vector3())); });
  c.beam.t = BURNS.swingFor;
  run(sim, 0.1);
  assert.equal(c.beam.phase, null);
  c.beam.next = Infinity;
  run(sim, 50, () => { hold(sim, c, ABEAM); heal(sim); }); // (it was still out from its ring as it turned: it goes in to that first)
  assert.ok(off() < 0.15, `${off()} off its way`);
  const two = here({ beam: 0, wing: 2 }), mate = two.sim.wing[0], ahead = hullPoint(two.c, new Vector3(-420, 0, -40), new Vector3());
  till(two.sim, two.c, 'turn', ahead);
  two.c.ai.marks = { beam: { at: mate, on: mate, from: two.sim.time, next: 0 } };
  two.c.beam.at = mate;
  const told = run(two.sim, 40, () => { mate.flight.position.copy(ahead); mate.dmg.hull = mate.dmg.hullMax; heal(two.sim); return two.c.beam.phase !== null; });
  assert.equal(of(told, 'crescentFires').length, 1);
  assert.ok(two.c.beam.next >= BURNS.least - 0.1, `${two.c.beam.next} s to the next`);
});

test('broken as it burns it burns no more, and slows', () => {
  const { sim, c } = here({ beam: 0 }), far = hullPoint(c, new Vector3(-700, 30, -60), new Vector3());
  till(sim, c, 'fire', far);
  run(sim, 1, () => { stay(sim.player, far); heal(sim); });
  for (const w of c.vital) if (w.alive) sim.projectiles.spawn({ pos: w.flight.position.clone().addScaledVector(w.mount.up, w.radius + 4), vel: w.mount.up.clone().multiplyScalar(-400).add(c.flight.velocity), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.2);
  assert.equal(c.alive, false);
  assert.equal(c.beam.phase, null);
  assert.equal(beamsOf(c).length, 0);
});

test('it is said once that it turns on you, and one at a squadmate does not use that up', () => {
  const { sim, c } = here({ wing: 2 }), firsts = [], mate = sim.wing[0], at = hullPoint(c, ABEAM, new Vector3());
  const world = { sim, emit: (e) => firsts.push(e.first), clearOf: [], seen: () => true, free: () => true, strike() {}, cut() {} };
  for (const who of [mate, sim.player, sim.player]) {
    for (const s of [sim.player, ...sim.wing]) s.flight.position.copy(s === who ? at : at.clone().multiplyScalar(9));
    Object.assign(c.beam, { phase: null, next: 0, at: null });
    c.ai.marks = undefined;
    for (let i = 0; i < 600 && !c.beam.phase; i++) stepBeam(c, world, DT);
    assert.equal(c.beam.at, who);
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

test('the same seed is the same beam', () => {
  const told = () => { const path = [], { taken, c } = shotAt('across', { far: 500, tilt: 1, seed: 11, each: (_, s) => path.push(...s.beam.to.toArray()) }); return [taken, ...c.flight.position.toArray(), ...path]; };
  assert.deepEqual(told(), told());
});

// ---------- drawn ----------

test('what is drawn is where the sim burns: the beam, and what its horns feed the light with; from a horn alone only the beam; gone soon after', () => {
  for (const off of [0, 1]) {
    const { sim, c } = here({ beam: 0 }), root = new Group(), seen = { rods: 0, feeds: 0, stray: 0, light: 0, spent: 0 };
    const view = createCrescentView(sim, root, new Proxy({}, { get: () => () => {} }), new Vector3(1, 0, 0));
    if (off) shootOff(sim, c.peaks[0]);
    const at = hullPoint(c, new Vector3(-600, 30, -60), new Vector3()), beams = [], m = new Matrix4(), from = new Vector3();
    const events = run(sim, 40, () => {
      stay(sim.player, at);
      heal(sim);
      view.sync(DT, 1, at, 'high');
      const rods = root.getObjectByName('crescent beams'), { phase, t } = c.beam;
      if (phase === 'wind' && rods.visible) seen.feeds = Math.max(seen.feeds, rods.count);
      if (phase === 'spent' && t > 0.5 && rods.visible) seen.spent++;
      if (phase === 'fire' && t > 0.1) {
        seen.rods = Math.max(seen.rods, rods.visible ? rods.count : 0);
        if (root.getObjectByName('crescent beams meet').visible) seen.light++;
        for (const [i, b] of beamsOf(c, beams).entries()) { rods.getMatrixAt(i, m); seen.stray = Math.max(seen.stray, from.setFromMatrixPosition(m).distanceTo(b.from)); }
      }
      return !(phase === 'spent' && t > 1);
    });
    assert.ok(of(events, 'crescentFires').length === 1);
    assert.equal(seen.rods, off ? 1 : 3);
    assert.equal(seen.feeds, off ? 0 : 2);
    assert.equal(seen.light > 0, !off);
    assert.ok(seen.stray < 6, `${seen.stray} from where it burns`);
    assert.equal(seen.spent, 0);
    for (const w of c.vital) shootOff(sim, w); // and it goes to pieces drawn, as it stands spent
    run(sim, 4, () => view.sync(DT, 1, at, 'high'));
    assert.equal(c.alive, false);
    view.dispose();
    assert.equal(root.getObjectByName('crescent beams'), undefined);
  }
});

test('as it burns it never turns its beam further than 0.9 rad off its nose, a mark crossing from one side to the other or not', () => {
  const { sim, c } = here({ beam: 0 }), mark = hullPoint(c, new Vector3(-30, 0, -640), new Vector3());
  till(sim, c, 'fire', mark);
  assert.equal(c.beam.phase, 'fire');
  let most = 0;
  const off = () => noseOf(c).angleTo(c.beam.to.clone().sub(c.beam.from));
  for (const x of [-900, 900]) {
    hullPoint(c, new Vector3(x, 0, -200), mark);
    // held alight for far longer than one beam burns, so that it has the time to come to its bound
    run(sim, 25, () => { stay(sim.player, mark); if (c.beam.phase !== 'fire') return false; c.beam.t = 0; most = Math.max(most, off()); });
  }
  assert.ok(most > 0.8 && most <= 0.9 + 0.05, `${most}`);
});

/** A Crescent with your satellite, a ball `off` ahead of its bow, to burn at, flown no further than its beam's own steps; `strikes`: what it takes off that. */
function atSat({ off = 600, horns = 2 } = {}) {
  const { sim, c } = here(), strikes = [];
  if (horns < 2) c.peaks[0].alive = false;
  const body = { id: -3, alive: true, radius: 60, flight: { position: noseOf(c).multiplyScalar(off).add(c.flight.position), quaternion: c.flight.quaternion.clone(), velocity: new Vector3() } };
  c.laden = { onSat: true, left: 0, goes: false, rushed: false, waits: 0, prey: { body: () => body, strike: (share) => strikes.push(share) } };
  const world = { sim, emit() {}, clearOf: [], seen: () => true, free: () => true, strike() {}, cut() {} };
  c.beam.next = 0;
  const till = (phase) => { for (let i = 0; i < 900 && c.beam.phase !== phase; i++) stepBeam(c, world, DT); assert.equal(c.beam.phase, phase); };
  return { sim, c, body, strikes, world, till };
}

test('at your satellite a beam of one horn does half the strike of one fed by both', () => {
  for (const [horns, share] of [[2, 1], [1, 0.5]]) {
    const { strikes, till } = atSat({ horns });
    till('spent');
    assert.deepEqual(strikes, [share]);
  }
});

test('its beam ends at your satellite\u2019s hull: nothing behind that is burnt, and the line that warns of it ends there too', () => {
  const { sim, c, body, strikes, world, till } = atSat(), from = new Vector3(), to = new Vector3();
  till('wind');
  for (let i = 0; i < (BEAM.shown + 0.1) / DT; i++) stepBeam(c, world, DT);
  assert.ok(lineOf(c, from, to));
  assert.ok(to.distanceTo(body.flight.position) < body.radius + BEAM.wide + 1 && from.distanceTo(to) < from.distanceTo(body.flight.position), 'the line ends on this side of it');
  sim.player.flight.position.copy(body.flight.position).addScaledVector(c.beam.way, 200);
  let burnt = 0;
  world.strike = (hits) => { burnt += hits.length; };
  till('spent');
  assert.equal(burnt, 0);
  assert.deepEqual(strikes, [1], 'it burns the satellite as before');
});

test('the sound of its beam burning lasts as long as the beam, held till it falls with it', () => {
  const ends = [], voice = (end) => (...args) => ends.push(end(args)), rel = (o) => o?.rel ?? 0;
  const k = { tone: voice((a) => a[3] + a[4] + rel(a[7])), buzz: voice((a) => a[5] + a[6] + rel(a[9])), burst: voice((a) => a[0] + a[1] + rel(a[7])) };
  const sound = CRESCENT_SOUNDS.crescentFires;
  sound.play(k, 0, null);
  assert.ok(Math.abs(sound.dur - BURNS.fire) < 1e-9, `${sound.dur}`);
  assert.ok(Math.abs(Math.max(...ends) - BURNS.fire) < 1e-9, `${ends}`);
});
