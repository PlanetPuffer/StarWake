// Each kind of vehicle of both armies as it stands in the war on the strip, from 150 up, a number over it and no name: for somebody who has not seen them to
// say what each is and whose. Which number is what is below, in KINDS: do not show it to them. Take a frame out of each second at full size.
//
//   npm run film -- vehicle-kinds <out folder>
import { eye, f, groundWar, label, overlay, park, sim, sw, v } from '../kit.js';

export const KINDS = [[1, 'rack'], [0, 'siegegun'], [1, 'shield'], [0, 'tank'], [1, 'flaktank'], [0, 'rack'], [0, 'shield'], [1, 'tank'], [0, 'flaktank'], [1, 'siegegun'], [1, 'greatrockets'], [0, 'arcgun'], [0, 'greatrockets'], [1, 'arcgun'], [1, 'crawler'], [0, 'crawler']]; // (0 the Compact, 1 the Hegemony)
const SEEDS = [4242, 5, 77, 1234];
let who = null;
export const SCENES = Object.fromEntries(KINDS.map(([a, kind], i) => [`n${i + 1}`, {
  words: '', seconds: 1, fov: 50, rigid: true,
  set: () => {
    const battle = (sectorSeed) => { groundWar('push', { n: 8, sectorSeed }); sim.invincible = true; for (let t = 0; t < 45; t += 1 / 60) { park(v(0, 900, 0)); sw.advance(1 / 60); } };
    if (!sim?.groundFight?.places) battle(SEEDS[0]);
    const fits = (x) => x.kind === kind && x.ship.alive && !x.ship.ai.war.dug && x.ship.dmg.hull > 0.7 * x.ship.dmg.hullMax && (!x.salvo || (x.salvo.mode === 'pack' && x.salvo.timer === 0)); // (whole, and a rack with its rockets in it: they are gone 11 seconds of a salvo's 14)
    const find = () => { if (kind === 'crawler') { const { v: x } = sim.groundFight.crawlers[a]; return x.ship.alive && x.ship.dmg.hull > 0.8 * x.ship.dmg.hullMax ? x : undefined; } return sim.groundFight.armies[a].driven.list.find(fits); };
    who = null;
    for (const seed of [null, ...SEEDS]) { // (an army has one of a heavy kind at a time, and may have none: then another battle)
      if (who) break;
      if (seed) battle(seed);
      for (let t = 0; t < 90 && !(who = find()); t += 1 / 30) { park(v(0, 900, 0)); sw.advance(1 / 30); }
    }
    if (!who) throw new Error(`no ${kind} of army ${a}`);
    const p = who.ship.flight.position, yaw = who.yaw + 0.7;
    eye.set(p.x + 105 * Math.sin(yaw), p.y + 150, p.z + 105 * Math.cos(yaw));
    overlay(() => { const q = who.ship.flight.position; label(`${i + 1}`, [q.x, q.y + (kind === 'crawler' ? 40 : 17), q.z]); });
  },
  fly: () => park(v(f.position.x, 900, f.position.z)), eye: () => eye, at: () => who.ship.flight.position,
}]));
