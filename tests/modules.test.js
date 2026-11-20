// Shields and modules: their numbers, the module runtime, and what they do in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createModule, endModule, shieldFor, stepModule } from '../src/sim/modules.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf } from '../src/sim/flight.js';
import { arena, controls, dartAhead, killPlayer, respawn, run } from './simkit.js';

// --- Shields ---------------------------------------------------------------

test("the standard shield at level 1 is today's shield at default tuning", () => {
  assert.deepEqual(shieldFor({ id: 'standard', level: 1 }, TUNING_DEFAULTS), { capacity: 100, regenDelay: 3, regenRate: 25, novaRadius: 0, novaDamage: 0 });
});

test("every shield keeps the spec's proportions and follows the sliders", () => {
  const bulwark = shieldFor({ id: 'bulwark', level: 5 }, TUNING_DEFAULTS);
  assert.deepEqual([bulwark.capacity, bulwark.regenRate, bulwark.regenDelay], [280, 25, 5]);
  const literal = shieldFor({ id: 'rapid', level: 1 }, { ...TUNING_DEFAULTS, playerShield: 50, shieldRegen: 15 });
  assert.deepEqual([literal.capacity, literal.regenRate, literal.regenDelay], [35, 25, 1.2], 'at 50 and 15 the table reads literally');
  const nova = shieldFor({ id: 'nova', level: 5 }, TUNING_DEFAULTS);
  assert.deepEqual([nova.capacity, nova.novaRadius, nova.novaDamage, nova.regenDelay], [140, 40, 80, 3]);
});

test('the player arms the equipped shield at launch and respawn', () => {
  const sim = arena({ shield: { id: 'bulwark', level: 1 } });
  const d = sim.player.dmg;
  assert.deepEqual([d.shield, d.shieldMax, d.regenDelay, d.regenRate, d.hullMax], [180, 180, 5, 1000 / 60, 100]);
  sim.setLoadout(mergeLoadout({ shield: { id: 'rapid', level: 1 } }));
  respawn(sim);
  const r = sim.player.dmg;
  assert.deepEqual([r.shield, r.shieldMax, r.regenDelay], [70, 70, 1.2]);
  sim.setLoadout(mergeLoadout({ shield: { id: 'nova', level: 2 } }));
  sim.rearm();
  assert.equal(sim.player.dmg.shieldMax, 2 * (45 + (70 - 45) / 4), 'rearm arms the shield too');
});

test('a nova shield that breaks blasts nearby enemies', () => {
  const sim = arena({ shield: { id: 'nova', level: 1 } });
  sim.invincible = false;
  const near = dartAhead(sim, 20), far = dartAhead(sim, 0, 60);
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3());
  // One enemy bolt for a little more than the shield's 90.
  sim.projectiles.spawn({ pos: p.position.clone().addScaledVector(fwd, -12), vel: fwd.clone().multiplyScalar(300), damage: 95, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, 0.2, () => controls(sim));
  const nova = ev.filter((e) => e.type === 'burst' && e.kind === 'nova');
  assert.equal(nova.length, 1);
  assert.equal(nova[0].radius, 40);
  const lost = 1000 - near.dmg.hull;
  assert.ok(lost >= 20 && lost <= 40, `the near dart lost ${lost}`);
  assert.equal(far.dmg.hull, 1000, 'outside the shockwave');
  assert.ok(sim.player.alive);
});

test('a nova lets out one shockwave, then none until the shield is full again', () => {
  const sim = arena({ shield: { id: 'nova', level: 1 } });
  sim.invincible = false;
  const d = sim.player.dmg;
  const hitFor = (damage) => {
    const p = sim.player.flight;
    const fwd = forwardOf(p.quaternion, new Vector3());
    sim.projectiles.spawn({ pos: p.position.clone().addScaledVector(fwd, -12), vel: fwd.clone().multiplyScalar(300), damage, owner: 'enemy', life: 1, radius: 0.6 });
    const ev = run(sim, 0.2, () => controls(sim));
    assert.ok(ev.some((e) => e.type === 'playerHit'));
    return ev.filter((e) => e.type === 'burst' && e.kind === 'nova').length;
  };
  assert.equal(hitFor(d.shield + 1), 1, 'the full shield breaks: a shockwave');
  d.hull = d.hullMax;
  d.shield = 5; // a sliver regrown since
  assert.equal(hitFor(6), 0, 'breaking a sliver is not another shockwave');
  d.hull = d.hullMax;
  d.shield = d.shieldMax;
  run(sim, 1 / 60, () => controls(sim));
  assert.equal(hitFor(d.shield + 1), 1, 'full again: armed again');
});

// --- Module runtime --------------------------------------------------------

const DT = 1 / 60;
const steps = (m, held, seconds) => {
  const out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) out.push(stepModule(m, held, DT));
  return out.filter(Boolean);
};

test('a module starts on a press, runs its duration, then cools down', () => {
  const m = createModule('cloak', 1, 0);
  assert.deepEqual([m.id, m.level, m.slot, m.active, m.cooldown], ['cloak', 1, 0, 0, 0]);
  stepModule(m, false, DT);
  assert.equal(stepModule(m, true, DT), 'start');
  assert.equal(m.active, 4);
  assert.deepEqual(steps(m, false, 4.05), ['end']);
  assert.equal(m.active, 0);
  assert.ok(m.cooldown > 19.9 && m.cooldown <= 20, `cooldown ${m.cooldown}`);
  assert.equal(stepModule(m, true, DT), null, 'a press while cooling does nothing');
  steps(m, false, 20);
  assert.equal(m.cooldown, 0);
  assert.equal(stepModule(m, true, DT), 'start', 'ready again');
  assert.equal(stepModule(m, false, DT), null);
  assert.equal(stepModule(m, true, DT), null, 'a press while active does nothing');
});

test('holding the key does not restart a module, and a key down at arming must be let go', () => {
  const m = createModule('repair', 3, 1);
  assert.deepEqual(steps(m, true, 1), [], 'down since before arming');
  assert.equal(stepModule(m, false, DT), null);
  assert.equal(stepModule(m, true, DT), 'start');
  assert.deepEqual(steps(m, true, 30), ['end'], 'held all along: it runs out and does not restart');
});

test('endModule cuts an active module short and starts the cooldown', () => {
  const m = createModule('overdrive', 5, 0);
  assert.equal(endModule(m), false, 'nothing to end');
  stepModule(m, false, DT);
  stepModule(m, true, DT);
  assert.equal(endModule(m), true);
  assert.deepEqual([m.active, m.cooldown], [0, 15]);
  assert.deepEqual(steps(m, false, 1), [], 'no second end');
});

// --- Modules in the sim -----------------------------------------------------

const E = { modules: [true, false] };
/** Press module key E (after a step with it up), then let go; returns the events. */
function pressE(sim) {
  return [...run(sim, DT, () => controls(sim)), ...run(sim, DT, () => controls(sim, E))];
}

test('the player arms its open, filled module slots, each keeping its slot', () => {
  const sim = arena({ moduleSlots: 2, modules: [null, { id: 'drone', level: 2 }] });
  assert.deepEqual(sim.player.modules.map((m) => [m.id, m.level, m.slot]), [['drone', 2, 1]]);
  const one = arena({ moduleSlots: 1, modules: [{ id: 'repair', level: 1 }, { id: 'drone', level: 1 }] });
  assert.deepEqual(one.player.modules.map((m) => m.id), ['repair'], 'slots past the open count are not armed');
});

test('a module start and end are events', () => {
  const sim = arena({ modules: [{ id: 'overdrive', level: 1 }] });
  const ev = [...pressE(sim), ...run(sim, 5.1, () => controls(sim))].filter((e) => e.type === 'module');
  assert.deepEqual(ev, [{ type: 'module', id: 'overdrive', slot: 0, on: true }, { type: 'module', id: 'overdrive', slot: 0, on: false }]);
  assert.ok(EVENT_TYPES.includes('module'));
});

test('repair restores its amount over three seconds, never past full', () => {
  const sim = arena({ modules: [{ id: 'repair', level: 1 }] });
  const d = sim.player.dmg;
  d.hull = 50;
  pressE(sim);
  run(sim, 3.5, () => controls(sim));
  assert.ok(Math.abs(d.hull - 75) < 0.5, `hull ${d.hull}`);
  const full = arena({ modules: [{ id: 'repair', level: 1 }] });
  full.player.dmg.hull = 90;
  pressE(full);
  run(full, 3.5, () => controls(full));
  assert.equal(full.player.dmg.hull, 100);
});

test('a ship that dies mid-repair does not heal', () => {
  const sim = arena({ modules: [{ id: 'repair', level: 5 }] });
  sim.player.dmg.hull = 50;
  pressE(sim);
  const ev = killPlayer(sim);
  assert.ok(ev.some((e) => e.type === 'module' && e.id === 'repair' && !e.on), 'death ends the repair');
  run(sim, 1, () => controls(sim));
  assert.equal(sim.player.dmg.hull, 0);
});

test("overdrive raises the pulse's fire rate by 1.6 while it runs", () => {
  const shotsIn = (sim) => run(sim, 1, () => controls(sim, { fire: true })).filter((e) => e.type === 'shot' && e.owner === 'player').length;
  const plain = arena({ modules: [{ id: 'overdrive', level: 1 }] });
  const boosted = arena({ modules: [{ id: 'overdrive', level: 1 }] });
  pressE(plain); // let it run out first
  run(plain, 5.1, () => controls(plain));
  const base = shotsIn(plain);
  pressE(boosted);
  const fast = shotsIn(boosted);
  assert.ok(Math.abs(base - 8) <= 1, `plain ${base}`);
  assert.ok(Math.abs(fast - 12.8) <= 1, `overdrive ${fast}`);
});

test('a module key held through death or a pause does not fire on respawn or resume', () => {
  const sim = arena({ modules: [{ id: 'repair', level: 1 }] });
  run(sim, DT, () => controls(sim));
  killPlayer(sim);
  let ev = run(sim, 2.5, () => controls(sim, E));
  assert.ok(ev.some((e) => e.type === 'playerRespawn'));
  ev = run(sim, 0.5, () => controls(sim, E));
  assert.ok(!ev.some((e) => e.type === 'module'), 'E held through the respawn did not start it');
  run(sim, DT, () => controls(sim));
  sim.cancelHolds(); // the game pauses with E down…
  ev = run(sim, 0.5, () => controls(sim, E)); // …and E is still down on resume
  assert.ok(!ev.some((e) => e.type === 'module'), 'E held through a pause did not start it');
  ev = pressE(sim);
  assert.ok(ev.some((e) => e.type === 'module' && e.on), 'a new press starts it');
});
