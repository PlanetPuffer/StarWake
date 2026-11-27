// A capital ship's parts in the sim, and crippling it (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §1
// and "Built: PR 2"): each part breaks on its own; its turrets fire the side's damage kind; a ring's emitters keep the
// turrets and bays of its section from harm while they stand; its engines drive it; and with most of its turrets and
// all of its bays down it is crippled: guns silent, launching nothing, drifting, never destroyed. A bay down takes no
// one in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CAPITAL_ARRIVAL, CAPITAL_SPEED } from '../src/sim/capital.js';
import { crippled } from '../src/sim/capitalraid.js';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { riding } from '../src/sim/boss.js';
import { approachOf } from '../src/sim/landing.js';
import { DT, arena, controls, run } from './simkit.js';
import { ALONG, AT, breakPart, partsOf, typed, withParts } from './capitalkit.js';
import { approach, flyIn, quiet } from './landingkit.js';

const CRIPPLE_TURRETS = MERIDIAN.cripple;

test('with parts, every part mount carries its part, pinned on, fenced and of its side; without them none', () => {
  const { sim, cap } = withParts();
  assert.equal(cap.parts.length, cap.plan.partMounts.length);
  for (const p of cap.parts) {
    assert.ok(sim.enemies.includes(p), p.role);
    assert.ok(riding(p) && p.mount.host === cap);
    assert.equal(p.fenced, true, 'nothing counts it as a quarry');
    assert.equal(p.side, cap.side);
  }
  const t = partsOf(cap, 'pdturret')[0], m = cap.plan.partMounts[0];
  const spot = new Vector3(...m.pos).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  assert.ok(t.flight.position.distanceTo(spot) < t.radius, 'on its mount');
  assert.equal(cap.hullBar, null, 'its hull has no health: only its parts break');
  const plain = arena({}, {}, 6).warpCapital(AT, ALONG);
  assert.equal(plain.parts, undefined);
});

test('nothing hurts its parts while it is jumping in', () => {
  const sim = arena();
  const cap = sim.warpCapital(AT, ALONG, 'meridian', { parts: true });
  sim.step(DT, controls(sim));
  const e = partsOf(cap, 'emitter')[0], hp = e.dmg.hull + e.dmg.shield;
  breakPart(sim, e);
  assert.equal(e.dmg.hull + e.dmg.shield, hp);
  assert.ok(e.alive);
});

test('its turrets fire at you on their side of the hull, dealing its side\'s damage kind (the Compact\'s energy)', () => {
  const { sim, cap } = withParts();
  const t = partsOf(cap, 'pdturret').find((p) => p.mount.up.y > 0.9);
  sim.player.flight.position.copy(t.flight.position).add(new Vector3(0, 200, 0));
  const shots = [];
  for (let i = 0; i < 5 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && b.source === t.id) shots.push(b.damageKind); });
    sim.drainEvents();
  }
  assert.ok(shots.length > 0, 'it fires');
  assert.ok(shots.every((k) => k === 'energy'), `kinds ${[...new Set(shots)]}`);
});

test('while its ring\'s emitters stand, a section\'s turrets and bays take no damage; with both down they break', () => {
  const { sim, cap } = withParts();
  const turret = partsOf(cap, 'pdturret').find((p) => p.mount.section === 0);
  const bay = partsOf(cap, 'bay').find((p) => p.mount.section === 0);
  const other = partsOf(cap, 'pdturret').find((p) => p.mount.section === 1);
  for (const p of [turret, bay]) {
    const hp = p.dmg.hull + p.dmg.shield;
    const ev = breakPart(sim, p);
    assert.equal(p.dmg.hull + p.dmg.shield, hp, `${p.role} unhurt`);
    assert.ok(typed(ev, 'hit').some((h) => h.targetId === p.id && h.shield), 'the hit shows on its shield');
  }
  const [a, b] = partsOf(cap, 'emitter').filter((p) => p.mount.shields === 0);
  breakPart(sim, a);
  assert.equal(a.alive, false, 'an emitter is not shielded');
  breakPart(sim, turret);
  assert.ok(turret.alive, 'one emitter still stands');
  breakPart(sim, b);
  breakPart(sim, turret);
  breakPart(sim, bay);
  assert.equal(turret.alive, false);
  assert.equal(bay.alive, false);
  const hp = other.dmg.hull + other.dmg.shield;
  breakPart(sim, other, 5);
  assert.equal(other.dmg.hull + other.dmg.shield, hp, 'the middle section still shielded');
});

test('its engines drive it: each one down slows it and its turn, all three down and it stops', () => {
  const { sim, cap } = withParts();
  const speed = () => cap.flight.velocity.length();
  assert.ok(Math.abs(speed() - CAPITAL_SPEED) < 1e-6);
  const engines = partsOf(cap, 'engine');
  breakPart(sim, engines[0]);
  run(sim, 0.5, () => controls(sim));
  assert.ok(Math.abs(speed() - (CAPITAL_SPEED * 2) / 3) < 1e-6, `${speed()}`);
  breakPart(sim, engines[1]);
  breakPart(sim, engines[2]);
  cap.flight.position.set(1200, 0, 0); // past the turn-back, heading out: it would turn for the centre
  cap.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(1, 0, 0));
  const turned = cap.flight.quaternion.clone();
  run(sim, 2, () => controls(sim));
  assert.equal(speed(), 0);
  assert.ok(cap.flight.quaternion.angleTo(turned) < 1e-6, 'nor turns'); // its turn would be 0.05 rad
});

test(`crippled once ${CRIPPLE_TURRETS} of its turrets and all its bays are down: silent, launching nothing, drifting and rolling, never destroyed`, () => {
  const { sim, cap } = withParts();
  for (const e of partsOf(cap, 'emitter')) breakPart(sim, e);
  const turrets = partsOf(cap, 'pdturret').toSorted((a, b) => a.mount.up.y - b.mount.up.y); // its top's last
  for (const t of turrets.slice(0, CRIPPLE_TURRETS)) breakPart(sim, t);
  const bays = partsOf(cap, 'bay');
  for (const b of bays.slice(0, -1)) breakPart(sim, b);
  assert.equal(cap.crippled, false, 'a bay still stands');
  assert.equal(crippled(cap), false);
  const ev = breakPart(sim, bays.at(-1));
  assert.equal(cap.crippled, true);
  assert.deepEqual(typed(ev, 'capitalCrippled').map((e) => e.id), [cap.id]);
  assert.ok(sim.capitals.includes(cap) && cap.alive, 'not destroyed');
  // Its last turrets hold their fire.
  const left = turrets.find((t) => t.alive && t.mount.up.y > 0.9);
  sim.player.flight.position.copy(left.flight.position).add(new Vector3(0, 200, 0));
  let fired = 0;
  for (let i = 0; i < 4 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && b.source === left.id) fired++; });
    sim.drainEvents();
  }
  assert.equal(fired, 0, 'its guns are silent');
  const v0 = cap.flight.velocity.length(), up0 = new Vector3(0, 1, 0).applyQuaternion(cap.flight.quaternion);
  run(sim, 20, () => controls(sim));
  assert.ok(cap.flight.velocity.length() < v0 / 2, 'it drifts to a stop');
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(cap.flight.quaternion).angleTo(up0) > 0.05, 'rolling, dead in space');
});

test('a bay whose part is down takes no one in: its mouth is only an opening, and the HUD cues none there', () => {
  const sim = quiet('compact');
  const cap = sim.warpCapital(AT, ALONG, 'meridian', { side: 'compact', parts: true }); // your side's, its parts on: the rule's test
  sim.invincible = true;
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  const bay = partsOf(cap, 'bay').find((p) => p.mount.bay === 0);
  const parts = [...partsOf(cap, 'emitter').filter((p) => p.mount.shields === bay.mount.section), bay];
  for (const p of parts) breakPart(sim, p);
  assert.equal(bay.alive, false);
  approach(sim, cap, 20, { bay: 0 });
  assert.equal(approachOf(sim), null, 'no cue');
  const events = flyIn(sim);
  assert.equal(sim.player.landing, null);
  assert.equal(typed(events, 'landing').length, 0);
});
