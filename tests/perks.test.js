// The mastery perks' rules, each where its system lives: the item numbers (modules, secondaries, the primary), the
// flight numbers, and in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statsFor } from '../src/sim/arsenal.js';
import { moduleStats } from '../src/sim/modules.js';
import { createSecondary, secondaryStats, stepSecondary } from '../src/sim/weapons.js';
import { createPrimary, primaryShot } from '../src/sim/guns.js';
import { scaledParams } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { BASE_SHIP, mergeProgress, shipStats } from '../src/sim/progress.js';

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

/** Ship `id` as it flies with `perks` chosen (its ranks reached), its tracks stock. */
export function perked(id, perks) {
  const points = [0, 10, 30, 60][perks.length];
  return shipStats(mergeProgress({ fleet: { wayfarer: {}, [id]: {} }, ship: id, mastery: { [id]: { points, perks } } }, 0));
}

// ---- The item numbers ----

test('Deep weld: repair mends 40% more, the drone hits 20% softer; Twin wing: the drone fires 30% faster, repair mends 20% less', () => {
  const weld = perked('tendership', ['a', 'a']), twin = perked('tendership', ['a', 'b']);
  const repair = statsFor('repair', 2), drone = statsFor('drone', 2);
  close(moduleStats('repair', 2, weld).amount, repair.amount * 1.25 * 1.25 * 1.4, 'Deep weld, with Relay and Long shift');
  close(moduleStats('drone', 2, weld).damage, drone.damage * 0.8, 'Deep weld: drone damage');
  close(moduleStats('drone', 2, weld).fireRate, drone.fireRate, 'Deep weld: drone rate');
  close(moduleStats('drone', 2, twin).fireRate, drone.fireRate * 1.3, 'Twin wing: drone rate');
  close(moduleStats('repair', 2, twin).amount, repair.amount * 1.25 * 1.25 * 0.8, 'Twin wing: repair');
});

test('Long shift stacks with Relay; Turnaround cuts the cooldowns and shortens the runs', () => {
  const od = statsFor('overdrive', 1);
  const long = moduleStats('overdrive', 1, perked('tendership', ['a']));
  close(long.duration, od.duration * 1.5625, 'about 56% longer');
  close(long.cooldown, od.cooldown * 1.1, 'cooldown +10%');
  const turn = moduleStats('overdrive', 1, perked('tendership', ['b']));
  close(turn.duration, od.duration * 1.25 * 0.8, 'runs 20% shorter');
  close(turn.cooldown, od.cooldown * 0.85, 'cooldown −15%');
});

test("the Mattock's perks: Heavy loads, Fast loaders, Barrage and Hard lock", () => {
  const seeker = statsFor('seeker', 1), flak = statsFor('flak', 1), mines = statsFor('mines', 1), swarm = statsFor('swarm', 1);
  const heavy = perked('mattock', ['a']);
  close(secondaryStats('seeker', 1, heavy).damage, seeker.damage * 1.1, 'Heavy loads: damage');
  close(secondaryStats('seeker', 1, heavy).recharge, seeker.recharge * 1.1, 'Heavy loads: recharge');
  const fast = perked('mattock', ['b']);
  close(secondaryStats('seeker', 1, fast).recharge, seeker.recharge * 0.85, 'Fast loaders: recharge');
  close(secondaryStats('seeker', 1, fast).damage, seeker.damage * 0.9, 'Fast loaders: damage');
  const barrage = perked('mattock', ['a', 'a', 'a']);
  close(secondaryStats('flak', 1, barrage).blast, flak.blast * 1.2, 'Barrage: wider');
  close(secondaryStats('flak', 1, barrage).damage, flak.damage * 1.1 * 0.9, 'Barrage: damage, with Heavy loads');
  const lock = perked('mattock', ['b', 'a', 'b']);
  close(secondaryStats('seeker', 1, lock).lockTime, seeker.lockTime * 0.75, 'Hard lock: the seeker locks faster');
  close(secondaryStats('swarm', 1, lock).paintInterval, swarm.paintInterval * 0.75, 'Hard lock: the swarm paints faster');
  close(secondaryStats('mines', 1, lock).blast, mines.blast * 0.9, 'Hard lock: smaller blasts');
  assert.equal(secondaryStats('emp', 1, lock).radius, statsFor('emp', 1).radius, 'the EMP is no blast');
});

test("Hair trigger: the Lance charges 20% faster and hits 15% softer", () => {
  const lance = statsFor('lance', 1), st = secondaryStats('lance', 1, perked('interceptor', ['b']));
  close(st.chargeTime, lance.chargeTime / 1.2, 'charge');
  close(st.damage, lance.damage * 0.85, 'damage');
  close(st.range, lance.range * 4 / 3, 'Long reach still');
});

test('secondaries keep at least one charge (Spare parts)', () => {
  const spare = perked('tendership', ['a', 'a', 'a']);
  assert.equal(secondaryStats('lance', 1, spare).charges, 1, 'a 1-charge Lance');
  assert.equal(secondaryStats('flak', 1, spare).charges, statsFor('flak', 1).charges - 1, 'flak loses one');
});

test('Needle: the rail driver pierces one more ship, a tenth slower; the other primaries as they were', () => {
  const needle = perked('interceptor', ['a']), stock = perked('interceptor', []);
  const rail = createPrimary('rail', 1), plain = createPrimary('rail', 1);
  const shot = { ...primaryShot(rail, TUNING_DEFAULTS, null, needle) }, base = { ...primaryShot(plain, TUNING_DEFAULTS, null, stock) };
  assert.equal(shot.pierce, base.pierce + 1);
  close(shot.period, base.period / 0.9, 'rate −10%');
  const pulse = primaryShot(createPrimary('pulse', 1), TUNING_DEFAULTS, null, needle);
  assert.equal(pulse.pierce, 1);
  close(pulse.period, primaryShot(createPrimary('pulse', 1), TUNING_DEFAULTS, null, stock).period, 'the pulse blasters unchanged');
});

test('an enemy lock slowed (Low signature) takes that much longer to lock', () => {
  const target = { alive: true, hidden: false, role: 'player', flight: {} };
  const lockIn = (slow) => {
    const s = createSecondary('seeker', 1);
    stepSecondary(s, { held: true, target, candidates: [], slow }, 1 / 60); // the press
    let t = 0;
    while (s.phase !== 'locked' && t < 10) { stepSecondary(s, { held: true, target, candidates: [], slow }, 0.01); t += 0.01; }
    return t;
  };
  const plain = lockIn(1), slowed = lockIn(1.25);
  assert.ok(Math.abs(slowed - plain * 1.25) < 0.02, `${slowed} vs ${plain} × 1.25`);
});

test("Field kit's refill cost slows the boost's refill only", () => {
  const kit = perked('wayfarer', ['a', 'a', 'b']);
  const p = scaledParams(TUNING_DEFAULTS, kit), base = scaledParams(TUNING_DEFAULTS, BASE_SHIP);
  close(p.boostRefill, base.boostRefill * 0.9, 'refill');
  close(p.boostMax, base.boostMax, 'capacity');
});
