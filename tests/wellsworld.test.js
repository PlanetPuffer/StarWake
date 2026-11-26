// Gravity wells and danger zones in the world, carried by any ship by data (here a stunned dart): the pull on free
// ships, the bend of unguided shots, the zone's drain (see world.js stepWells, bendShots, stepZones).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createWell } from '../src/sim/wells.js';
import { createZone } from '../src/sim/zones.js';
import { DT, arena, controls } from './simkit.js';

const WELL = Object.freeze({ strength: 30, core: 100, reach: 600, swirl: 0, bend: 4, at: [0, 0, 0], pulse: null });
const ZONE = Object.freeze({ radius: 100, share: false, dps: 10, core: 4, at: [0, 0, 0] });

/** An arena with a stunned dart at `at` carrying `well` and `zone` (either may be null), the player still at the origin. */
function withCarrier({ well = WELL, zone = null, at = new Vector3(0, 0, -200) } = {}) {
  const sim = arena();
  const e = sim.spawnEnemy('dart', at.clone());
  e.stun = 1e6;
  e.flight.velocity.set(0, 0, 0);
  e.flight.throttle = 0;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  if (well) e.well = createWell(well);
  if (zone) e.zone = createZone(zone, e);
  sim.player.flight.velocity.set(0, 0, 0);
  sim.player.flight.throttle = 0;
  sim.drainEvents();
  return { sim, e };
}
const stepFor = (sim, seconds, make = () => controls(sim)) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT, make());
};
/** A bolt of `owner` (and `source`) from `pos` along `vel`, and the slot it took. */
function bolt(sim, pos, vel, { owner = 'player', source = -1 } = {}) {
  sim.projectiles.spawn({ pos, vel, damage: 1, owner, life: 2, radius: 0.5, source });
  let slot = null;
  sim.projectiles.forEachActive((s) => { if (s.pos.equals(pos) && s.life === 2) slot = s; });
  return slot;
}

test('a carrier\'s well pulls the player toward it, and never its carrier', () => {
  const strong = { ...WELL, strength: 100 }; // past a ship's thrust (40), so its flight can't take it all back
  const plain = withCarrier({ well: null }), pulled = withCarrier({ well: strong });
  stepFor(plain.sim, 1);
  stepFor(pulled.sim, 1);
  const gained = pulled.sim.player.flight.velocity.clone().sub(plain.sim.player.flight.velocity);
  assert.ok(gained.z < -20, `toward it: ${gained.toArray().map((v) => v.toFixed(1)).join()}`);
  assert.ok(pulled.e.flight.velocity.distanceTo(plain.e.flight.velocity) < 1e-9, 'its carrier flies as it would without it');
});

test('a carrier still jumping in pulls and burns nothing, and a dead one stops pulling the step after it dies', () => {
  const { sim, e } = withCarrier({ zone: { ...ZONE, radius: 400 } });
  sim.warpIn(e);
  const hull = sim.player.dmg.hull + sim.player.dmg.shield;
  sim.step(DT, controls(sim));
  assert.equal(sim.wells.length, 0, 'none while it arrives');
  assert.equal(sim.zones.length, 0);
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, hull, 'the player, inside its zone-to-be, unburnt');
  stepFor(sim, 2);
  assert.equal(sim.wells.length, 1, 'landed');
  e.dmg.hull = 1;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 5, 0)), vel: new Vector3(0, -400, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  stepFor(sim, 0.1);
  assert.equal(e.alive, false);
  assert.equal(sim.wells.length, 0, 'gone with it');
});

test('a player\'s bolt fired past a swirling well curves round it, the same way every time', () => {
  const fly = () => {
    const { sim } = withCarrier({ well: { ...WELL, swirl: 0.5 } });
    const s = bolt(sim, new Vector3(-100, 0, 0), new Vector3(420, 0, 0));
    stepFor(sim, 0.5);
    return s.pos.clone();
  };
  const a = fly(), b = fly();
  assert.ok(a.equals(b), 'deterministic');
  const straight = new Vector3(-100 + 420 * 0.5, 0, 0);
  assert.ok(a.distanceTo(straight) > 10, `bent ${a.distanceTo(straight).toFixed(1)} off its line`);
  assert.ok(a.z < 0, 'toward the well');
});

test('a carrier\'s own bolts fly straight through its well; a wingman\'s bend', () => {
  const { sim, e } = withCarrier();
  const own = bolt(sim, new Vector3(-100, 0, -150), new Vector3(420, 0, 0), { owner: 'enemy', source: e.id });
  const wing = bolt(sim, new Vector3(-100, 0, -250), new Vector3(420, 0, 0), { owner: 'wing', source: 9999 });
  stepFor(sim, 0.4);
  assert.ok(Math.abs(own.pos.z + 150) < 1e-6 && own.vel.equals(new Vector3(420, 0, 0)), 'its own straight');
  assert.ok(wing.pos.z > -250 + 1, `the wing's bent: ${wing.pos.z.toFixed(2)}`);
});

test('flak shells and globs bend in a well; missiles and mines don\'t', () => {
  const { sim } = withCarrier();
  const at = (x) => new Vector3(x, 0, -100);
  const shots = ['flak', 'glob', 'mine'].map((kind, i) => sim.ordnance.spawn({ kind, pos: at(i * 30 - 60), vel: new Vector3(0, 50, 0), life: 5, owner: 'enemy' }));
  stepFor(sim, 0.2);
  const [flak, glob, mine] = shots;
  assert.ok(flak.vel.z < -1 && glob.vel.z < -1, `flak ${flak.vel.z.toFixed(2)}, glob ${glob.vel.z.toFixed(2)}`);
  assert.equal(mine.vel.z, 0, 'a mine drifts on its drag alone');
  const missile = sim.ordnance.spawn({ kind: 'missile', pos: at(60), vel: new Vector3(0, 50, 0), speed: 50, life: 5, owner: 'enemy' });
  sim.step(DT, controls(sim));
  assert.equal(missile.vel.z, 0, 'a missile with no target flies straight');
});

test('the player inside a zone is drained its damage a second times the damage scale, once a step', () => {
  const { sim, e } = withCarrier({ well: null, zone: ZONE, at: new Vector3(0, 0, -50) });
  sim.invincible = false;
  const d = sim.player.dmg, before = d.hull + d.shield;
  stepFor(sim, 1, () => {
    sim.player.flight.position.set(0, 0, 0); // held 50 from its centre, at half its radius
    e.flight.position.set(0, 0, -50);
    return controls(sim);
  });
  const lost = before - d.hull - d.shield;
  const want = 25 * sim.difficulty.damage;
  assert.ok(Math.abs(lost - want) < want * 0.05, `${lost.toFixed(2)} of ${want.toFixed(2)}`);
});

test('of two zones over the player, only the higher drains', () => {
  const { sim } = withCarrier({ well: null, zone: ZONE, at: new Vector3(0, 0, -50) });
  const other = sim.spawnEnemy('dart', new Vector3(0, 0, 50));
  other.stun = 1e6;
  other.flight.velocity.set(0, 0, 0);
  other.zone = createZone({ ...ZONE, dps: 20 }, other);
  sim.invincible = false;
  const d = sim.player.dmg, before = d.hull + d.shield;
  sim.step(DT, controls(sim));
  const lost = before - d.hull - d.shield;
  const want = 50 * sim.difficulty.damage * DT;
  assert.ok(Math.abs(lost - want) < want * 0.05, `${lost.toFixed(4)} of ${want.toFixed(4)}`);
});

test('a pulsed well announces each surge as its rise begins', () => {
  const { sim, e } = withCarrier({ well: { ...WELL, pulse: { period: 4, rest: 0.3, rise: 1, hold: 1, fall: 1 } } });
  const surges = [];
  for (let i = 0; i < Math.round(9.5 / DT); i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'wellSurge') surges.push([ev.id, Math.round(sim.time * 10) / 10]);
  }
  assert.deepEqual(surges, [[e.id, 1], [e.id, 5], [e.id, 9]]);
});

test('the player\'s lead follows the bend: bolts fired on it hit a target past a swirling well, and straight at it miss', () => {
  const shoot = (onLead) => {
    const sim = arena({}, { aimAssist: 0 });
    const well = sim.spawnEnemy('dart', new Vector3(0, 0, -150));
    const target = sim.spawnEnemy('dart', new Vector3(25, 0, -330));
    for (const e of [well, target]) {
      e.stun = 1e6;
      e.dmg.hull = e.dmg.hullMax = 1e6;
      e.dmg.shield = e.dmg.shieldMax = 0;
    }
    well.well = createWell({ strength: 80, core: 150, reach: 900, swirl: 0.5, bend: 4, at: [0, 0, 0], pulse: null });
    let hits = 0;
    for (let i = 0; i < 120; i++) {
      for (const e of [well, target]) { e.flight.velocity.set(0, 0, 0); e.flight.throttle = 0; }
      well.flight.position.set(0, 0, -150);
      target.flight.position.set(25, 0, -330);
      const p = sim.player.flight;
      p.position.set(0, 0, 0);
      p.velocity.set(0, 0, 0);
      const aim = (onLead && sim.player.hasLead ? sim.player.lead : target.flight.position).clone().sub(p.position).normalize();
      p.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), aim);
      sim.step(DT, controls(sim, { aimDir: aim, fire: i > 10 }));
      for (const ev of sim.drainEvents()) if (ev.type === 'hit' && ev.targetId === target.id) hits++;
    }
    return hits;
  };
  assert.equal(shoot(false), 0, 'straight at it, every bolt curves off');
  assert.ok(shoot(true) > 5, 'on its lead they land');
});
