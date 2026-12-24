// The Snare's plan and its fight (see src/gen/snareplan.js and src/sim/snare.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { SOLO } from '../src/sim/sectormix.js';
import { hullGap, shipHit } from '../src/sim/boss.js';
import { SNARE_AHEAD, SNARE_CLEARING, createSnare, snapClaw, tearPoint } from '../src/sim/snare.js';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { HANDS } from './handskit.js';
import { snareHand } from './snarekit.js';
import { DT, controls } from './simkit.js';

const trapRun = (number = 8, side = 'compact', over = {}) => ({
  ...createRun(3, [], 'wayfarer', side), sector: number, boss: null, planet: false, twist: null, mix: SOLO,
  territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), leg: 'trap', snared: true, ...over,
});
const trapSim = (run = trapRun(), level = 3) => createSim({
  ...sectorOptions(run), tuning: { ...TUNING_DEFAULTS },
  loadout: mergeLoadout({ primary: { id: 'pulse', level }, secondaries: [{ id: 'seeker', level }], shield: { id: 'standard', level }, modules: [] }),
});

test('each joint is hit from the open air outside it, and two or more from where you drop in', () => {
  const sim = trapSim();
  /** Whether a shot from `from` reaches `part` with no hull in the way. */
  const open = (from, part) => {
    const at = part.flight.position, skin = at.clone().add(from.clone().sub(at).setLength(part.radius));
    return shipHit(sim.snare, from, skin, 0.6, 1) === null;
  };
  for (const part of sim.snare.parts) {
    const out = new Vector3(...part.mount.normal).applyQuaternion(sim.snare.flight.quaternion).setLength(150).add(part.flight.position);
    assert.ok(open(out, part), 'open air from its joint out');
  }
  const seen = sim.snare.parts.filter((part) => open(sim.player.flight.position, part)).length;
  assert.ok(seen >= 2, `${seen} joints seen from the start`);
});

test('it stands ahead in a bare field, built by whoever holds the space (rogues in open space), and you drop in clear of it', () => {
  const sim = trapSim();
  assert.equal(sim.snare.side, 'hegemony');
  assert.equal(trapSim(trapRun(8, 'compact', { territory: null })).snare.side, 'rogue');
  assert.ok(Math.abs(sim.snare.flight.position.length() - SNARE_AHEAD) < 1e-6);
  assert.ok(hullGap(sim.snare, sim.player.flight.position) > 150);
  for (const a of sim.asteroids) assert.ok(a.pos.distanceTo(new Vector3(0, 0, -SNARE_AHEAD / 2)) - a.radius >= SNARE_CLEARING);
  assert.ok(sim.solidHulls.includes(sim.snare));
});

test('a claw broken loses its talon; with the third the tear is the warp gate, where it was, and flying in warps', () => {
  const sim = trapSim();
  sim.invincible = true;
  const solids = sim.snare.hull.solids.length, events = [];
  const step = (extra) => { sim.step(DT, controls(sim, extra)); events.push(...sim.drainEvents()); };
  sim.snare.parts[0].alive = false;
  step();
  assert.ok(sim.snare.hull.solids.length < solids);
  assert.equal(sim.gate, null);
  for (const part of sim.snare.parts) part.alive = false;
  step();
  assert.equal(sim.phase, 'gate');
  assert.ok(sim.gate.pos.distanceTo(tearPoint(sim.snare)) < 1e-6);
  assert.equal(events.filter((e) => e.type === 'clawDown').length, 3);
  assert.ok(events.some((e) => e.type === 'gateOpen' && e.snare));
  sim.player.flight.position.copy(sim.gate.pos).addScaledVector(sim.gate.normal, 30);
  sim.player.flight.velocity.copy(sim.gate.normal).multiplyScalar(-90);
  for (let i = 0; i < 120 && sim.phase === 'gate'; i++) step({ throttle: 1, aimDir: sim.gate.normal.clone().negate() });
  assert.equal(sim.phase, 'warped');
});

test('the way through the gate is open: no solid lies across it', () => {
  const snare = createSnare(1, 'rogue');
  const gate = tearPoint(snare), from = gate.clone().addScaledVector(gate.clone().negate().normalize(), 120);
  assert.equal(shipHit(snare, from, gate, 6, 1), null);
  [0, 1, 2].forEach((i) => snapClaw(snare, i));
  assert.equal(shipHit(snare, from, gate, 20, 1), null);
});

test('a scripted pilot shoots all three joints off', () => {
  const sim = trapSim(trapRun(6), 5);
  sim.invincible = true;
  const pilot = snareHand(HANDS.good, 1);
  for (let i = 0; i < 120 / DT && sim.phase !== 'gate'; i++) {
    for (const e of sim.enemies) if (!e.mount) e.alive = false; // the claws alone
    sim.step(DT, pilot(sim));
  }
  assert.equal(sim.phase, 'gate', `${sim.snare.parts.filter((p) => p.alive).length} joints left`);
});
