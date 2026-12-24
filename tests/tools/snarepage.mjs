// The jump trap driven in the built game (for jumpbreaks.mjs, jumpframes.mjs and the trap's pictures): a jump it lies
// on, found with the run's own rules, and the way out of one.
import { restartSector, routeCards, snared } from '../../src/sim/run.js';

const SOLO_AHEAD = { twist: null, capital: null, battle: null, planet: false, mix: { kind: 'solo', wing: 0 }, lastTrap: 0 };

/**
 * From the sector on screen in `tab`, jump (the debug way) to a sector whose next jump a Snare takes, go through its
 * gate and wait until the cards can be picked: `{ sector, key }`, the sector jumped from and the key that picks the card.
 */
export async function snareAhead(tab) {
  const run = await tab.evaluate(() => JSON.parse(JSON.stringify(starwake.run)));
  for (let sector = 4; sector < 40; sector++) {
    const at = restartSector(run, { sector, ...SOLO_AHEAD });
    const i = routeCards(at).findIndex((card) => snared(at, card));
    if (i < 0) continue;
    const ok = await tab.evaluate(([n, changes]) => starwake.jumpToSector(n, changes), [sector, SOLO_AHEAD]);
    if (!ok) throw new Error('jumpToSector refused');
    await tab.evaluate(() => { starwake.sim.invincible = true; starwake.warpToRoute(); });
    await tab.waitForTimeout(1900); // until the cards can be picked
    return { sector, key: `Digit${i + 1}` };
  }
  throw new Error('no jump trap ahead of this run');
}

/** In the trap on screen in `tab`: its joints broken, and your ship put just short of the gate and flying into it. */
export async function throughGate(tab) {
  await tab.evaluate(() => { starwake.sim.invincible = true; for (const part of starwake.sim.snare.parts) part.alive = false; });
  await tab.waitForFunction(() => starwake.sim.gate !== null, null, { timeout: 20000 });
  await tab.evaluate(() => {
    const { sim, aim } = starwake, f = sim.player.flight, { pos, normal } = sim.gate;
    f.position.copy(pos).addScaledVector(normal, 30);
    f.quaternion.setFromUnitVectors(f.position.clone().set(0, 0, -1), normal.clone().negate());
    f.velocity.copy(normal).multiplyScalar(-80);
    aim.reset(f.quaternion);
  });
  await tab.waitForFunction(() => starwake.mode === 'jump', null, { timeout: 20000 });
}
