// What a trap adds to the sector behind it, by the difficulty model: its first wave is the sector's own, so only the holder's hull H (before the sector's hull multiplier) is new, met under that wave's fire.
import { sectorWaves, bossSoak, cost, MAXED, STOCK } from '../../curvekit.js';
import { difficulty, waveCount } from '../../../src/sim/run.js';
const ref = cost(3, STOCK, {});
const hullOf = (waves, d, p) => Object.entries(waves.perSlotBy).reduce((n, [k, v]) => n + (v * d) / p.against(k === 'none' ? null : k), 0);
for (const s of [4, 5, 6, 7, 8, 9, 10, 12, 15]) {
  const waves = sectorWaves(s), boss = bossSoak(s), b = cost(s, MAXED, { waves, boss }), st = cost(s, STOCK, { waves, boss });
  const n = waveCount(s), by = Array(n).fill(0), slots = Array(n).fill(0), d = difficulty(s);
  waves.waves.forEach((w, i) => { by[i % n] += w.soak / waves.plans; slots[i % n] += w.slots / waves.plans; });
  const all = by.reduce((x, y) => x + y, 0), secs0 = by.map((v) => v * d.hull / b.dps);
  const row = [0, 300, 450, 600, 900].map((H) => {
    const secs = (H * d.hull) / b.dps, extra = secs * Math.min(slots[0], waves.field) * hullOf(waves, d.damage, MAXED) / 2; // the field halves as the wave dies
    return `${H}: ${((b.killTime + secs) / ref.killTime).toFixed(2)}/${((b.attrition + extra) / ref.attrition).toFixed(2)}`;
  });
  console.log(`s${s} maxed waves ${secs0.map((x) => x.toFixed(0)).join('+')} s, first ${(100 * by[0] / all).toFixed(0)}% (stock ${(by[0] * d.hull / st.dps).toFixed(0)} s); kill/attr with holder ${row.join(' | ')}  band ${s <= 12 ? '2/1.5' : '2.2/2'}; dps ${b.dps.toFixed(0)} ${st.dps.toFixed(0)}`);
}
