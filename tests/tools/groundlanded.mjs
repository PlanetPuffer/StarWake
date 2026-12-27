// What a Bloom pilot's own ground does for them, the figures curvekit.js GROUND_LANDED and GROUND_BESIDE take: the
// damage a second its spitters and its nests' young land on the landing force and the fliers with it (over the growth a
// wing's fire has, so one figure serves every sector), and how many ships' worth beside you they draw the quarry roles
// off you as. Both navies, sectors 4, 8 and 12, `--seeds` seeds each, 100 s from the first landing, the pilot over the
// nests, still and out of harm, their guns quiet, the nests and spitters kept standing. Then, the same with nothing kept
// standing, when each nest burns and the ground is lost if nobody defends it: the clock a pilot has.
//
//   node tests/tools/groundlanded.mjs [--seeds n]
//
// About two minutes at five seeds.
import { groundSim } from '../groundkit.js';
import { DT, controls } from '../simkit.js';
import { QUARRY_ROLES, QUARRY_YOU } from '../../src/sim/ai.js';
import { fireKind } from '../../src/sim/sides.js';
import { wingGrowth } from '../../src/sim/wing.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const at = process.argv.indexOf('--seeds'), seeds = at > 0 ? Number(process.argv[at + 1]) : 5;
const SECONDS = 100;
const mean = (a) => a.reduce((n, x) => n + x, 0) / a.length;
const life = (e) => e.dmg.hull + e.dmg.shield + (e.dmg.flesh ?? 0);
const hover = (sim) => {
  const p = sim.player.flight.position, [x, z] = [0, 1].map((k) => mean(sim.enemies.filter((e) => e.nest).map((e) => e.flight.position.getComponent(k * 2))));
  p.set(x, sim.terrain.surfaceAt(x, z) + 160, z);
  sim.player.flight.velocity.set(0, 0, 0);
};

for (const side of ['compact', 'hegemony']) {
  for (const sector of [4, 8, 12]) {
    const landed = [];
    let mine = 0, picks = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const sim = groundSim({ seed, sector, territory: { kind: 'yours', sides: [side] }, invincible: true });
      const kept = sim.enemies.filter((e) => e.friendly && e.grounded), was = new Map();
      let dealt = 0, seconds = 0;
      while (seconds < SECONDS) {
        hover(sim);
        for (const e of kept) e.dmg.hull = e.dmg.hullMax;
        sim.step(DT, controls(sim));
        sim.drainEvents();
        if (!sim.landing.fires.length) continue;
        seconds += DT;
        for (const e of sim.enemies) {
          if (e.friendly || e.grounded) continue;
          const now = e.alive ? life(e) : 0;
          if (was.has(e)) dealt += Math.max(0, was.get(e) - now);
          was.set(e, now);
          if (!e.alive || !QUARRY_ROLES.includes(e.role)) continue;
          picks++;
          if (!e.ai.quarry || e.ai.quarry === sim.player) mine++;
        }
      }
      landed.push(dealt / seconds / wingGrowth(sim.difficulty.damage));
    }
    const lost = [], first = [];
    for (let seed = 1; seed <= seeds; seed++) {
      const sim = groundSim({ seed, sector, territory: { kind: 'yours', sides: [side] }, invincible: true });
      for (let t = 0; t < 400 && !sim.objective.lost; t += DT) {
        hover(sim);
        sim.step(DT, controls(sim));
        for (const ev of sim.drainEvents()) {
          if (ev.type === 'nestLost' && first.length < seed) first.push(sim.time);
          if (ev.type === 'groundLost') lost.push(sim.time);
        }
      }
    }
    console.log(`${side.padEnd(9)} sector ${String(sector).padStart(2)}: lands ${mean(landed).toFixed(2)}/s (${landed.map((x) => x.toFixed(1)).join(' ')}), beside ${((picks / mine - 1) / QUARRY_YOU).toFixed(2)}; undefended: first nest at ${mean(first).toFixed(0)} s, lost at ${lost.length ? mean(lost).toFixed(0) : '-'} s (${lost.length}/${seeds}); fires ${fireKind(side, 'dropship') ?? 'untyped'}`);
  }
}
