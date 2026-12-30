// The watch of rogue space (src/sim/run.js ROGUE_WATCH): seven gunboats out of the wrecks within seconds. It downs a good pilot who only shoots
// about as often as not, and most others; whoever draws off while their shield fills beats it, in the slowest ship and with any first gun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { rogueHeld } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { HANDS, amongPieces, shooter, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

/** The first run from `seed` whose route holds the card with a watch in its space, over its shore: the sector's sim, flown in `hull` with `primary`. */
function watchSim(number, seed, hull, primary) {
  for (const last = seed + 200; seed < last; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0), sector: number - 1, planet: false }, card = routeCards(run).find((c) => rogueHeld(c.territory));
    if (!card?.planet) continue;
    const { territory, planet, boss, spaceWaves, sectorSeed } = card, { level } = HANDS.good, item = (id) => ({ id, level });
    const sim = createSim({
      ...sectorOptions({ ...run, sector: number, territory, planet, boss, spaceWaves, sectorSeed, twist: null, rogue: true, capital: null, battle: null, front: null, leg: 'space' }),
      ship: squadronSim({ side: 'compact', number, wing: 0, level, seed, hull }).ship,
      loadout: mergeLoadout({ primary: item(primary), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
    });
    if (sim.waves.flat().some((g) => g.watch)) return { sim, seed };
  }
  throw new Error('no watch');
}

/** The hands `fly`, who turn from the enemies at full boost with their shield under 0.3, and come back with it at 0.85. */
function drawsOff(fly) {
  let off = false;
  return (sim) => {
    const { dmg, flight: { position } } = sim.player, shield = dmg.shield / dmg.shieldMax, way = new Vector3();
    off = shield < (off ? 0.85 : 0.3);
    if (!off) return fly(sim);
    for (const e of sim.enemies) {
      if (!e.alive || e.friendly) continue;
      const from = position.clone().sub(e.flight.position);
      way.addScaledVector(from, (e.role === 'gunboat' ? 5 : 1) / Math.max(30, from.length()) ** 2);
    }
    if (position.length() > 1100) way.addScaledVector(position, -1e-4); // (the sector's edge)
    return controls(sim, { aimDir: way.normalize(), throttle: 1, boost: true });
  };
}

for (const [number, hull, primary] of [[5, 'mattock', 'pulse'], [9, 'wayfarer', 'needle'], [9, 'wayfarer', 'scatter']]) {
  test(`a watch at sector ${number} is beaten in the ${hull} with the ${primary}, drawing off while the shield fills`, () => {
    const { sim, seed } = watchSim(number, 1, hull, primary), pilot = amongPieces(drawsOff(shooter(HANDS.good, seed, { hunts: true, tires: true })));
    for (let t = 0; t < 400 && sim.player.alive && sim.phase !== 'descend'; t += DT) { sim.step(DT, pilot(sim)); sim.drainEvents(); }
    assert.ok(sim.player.alive, 'shot down');
    assert.equal(sim.phase, 'descend');
  });
}
