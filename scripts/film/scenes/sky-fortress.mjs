// The sky fortress, its look (no sector has it yet, and it fights nobody): the Hegemony's coming on over a city, from its side, from
// below, its jaws and its rockets' lids opening, its fans shot out one after another, listing with its core bare, breaking up; then
// the Compact's, over lava and over the gas giant.
//
//   npm run film -- sky-fortress <out> [--stills] [--only city,below]
import { f, gasGiant, inShip, key, planet, point, sim, sw, v } from '../kit.js';

let w = null;
/** A point of its own frame, level with the world, turned as it is. */
const at = (x, y, z) => { const p = w.body.flight.position, c = Math.cos(w.place.yaw), s = Math.sin(w.place.yaw); return v(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c); };
const mix = (a, b, u) => at(...a.map((n, i) => n + (b[i] - n) * u));
const ease = (u) => u * u * (3 - 2 * u);
const alone = () => { for (const e of sim.enemies) e.alive = false; sim.spawnTimer = 1e9; };
/** Over a `biome`, `side`'s fortress `up` over its ground, `then` done to it and `on` seconds gone by. */
function stand(biome, side, up, then = () => {}, on = 1) {
  if (sim?.terrain?.plan.biome !== biome || !w || sim.fort !== w) {
    inShip('wayfarer', { side: side === 'compact' ? 'hegemony' : 'compact' });
    if (biome === 'gas') gasGiant(); else planet(biome, { n: 8, sectorSeed: 5290 });
  }
  let top = -1e9;
  for (let i = 0; i < 40; i++) top = Math.max(top, sim.terrain.surfaceAt(Math.sin(i) * i * 8, Math.cos(i) * i * 8));
  sim.fort = null;
  for (let i = 0; i < 2 && sim.fort?.side !== side; i++) { key('Tab'); key('Backslash'); key('Backslash', false); key('Tab', false); } // (Tab+\\ stands it)
  w = sim.fort;
  w.body.flight.position.set(0, top + up, 0);
  w.place.yaw = 0.4;
  then();
  for (let t = 0; t < on; t += 0.1) { alone(); f.position.copy(at(-300, 60, -500)); f.velocity.set(0, 0, 0); sw.advance(0.1); }
}
/** It seen from outside, the camera from `a` to `b` looking from `la` to `lb`, all of its own frame; you fly past from `from` to `to`; `when` ([[second, what]]) is done as it goes. */
const seen = (words, seconds, set, { a, b, la = [0, 0, 0], lb = la, fov = 48, from = [-420, 60, -520], to = from, when = [] }) => {
  let done = 0;
  return {
    words, seconds, rigid: true, fov, set() { done = 0; set(); },
    fly(u) {
      alone();
      for (; done < when.length && u * seconds >= when[done][0]; done++) when[done][1]();
      f.position.copy(mix(from, to, u)); f.velocity.copy(at(...to)).sub(at(...from)).divideScalar(seconds);
      if (from !== to) point(at(...to.map((n, i) => n * 2 - from[i])));
    },
    eye: (u) => mix(a, b, ease(u)), at: (u) => mix(la, lb, ease(u)),
  };
};
const open = () => { w.launching = true; }, UP = 400;

export const SCENES = {
  city: seen('A sky fortress of the Hegemony. It flies on four fans.', 5, () => stand('city', 'hegemony', UP), { a: [-215, 62, -380], b: [-205, 82, -290], from: [-190, 51, -345], to: [-165, 70, -235] }),
  side: seen('From the side.', 3, () => stand('city', 'hegemony', UP), { a: [-420, 5, -60], b: [-400, 0, 50], la: [0, -5, 0], fov: 44 }),
  below: seen('Its beam gun hangs under it.', 3.5, () => stand('city', 'hegemony', UP, () => { w.lit.beam = 1; }), { a: [-60, -190, -210], b: [130, -190, -160], la: [0, -20, 0], fov: 56 }),
  jaws: seen('Its bow opens. Fighters will leave by it.', 3.5, () => stand('city', 'hegemony', UP), { a: [-90, 25, -300], b: [-50, 10, -250], la: [0, 0, -90], when: [[0.6, open]] }),
  guns: seen('Six guns, flak, and rockets under lids.', 3.5, () => stand('city', 'hegemony', UP), { a: [-150, 130, -130], b: [-90, 110, -150], la: [0, 25, 0], when: [[0.3, () => { w.lit.guns = w.lit.flak = 1; w.rockets.open = w.hatches = true; }], [2.6, () => { w.turrets.forEach((g, i) => { g.kicked = sim.time + i * 0.05; }); w.flak.kicked = sim.time; }], [3.2, () => { w.flak.kicked = sim.time; }]] }),
  fans: seen('Shoot out its fans.', 4.5, () => stand('city', 'hegemony', UP), { a: [-260, 60, -190], b: [-230, 70, -120], la: [-50, 0, 0], when: [[0.8, () => w.lose(2)], [2.6, () => w.lose(3)]] }),
  bare: seen('With two gone it lists and sinks. Its core hangs bare.', 4.5, () => stand('city', 'hegemony', UP, () => { w.lose(2); w.lose(3); w.fighters = 0; }, 5), { a: [-210, -120, -120], b: [-110, -170, -110], la: [0, -40, 0], fov: 50, when: [[2.5, () => { w.left = 0.4; }]] }),
  end: seen('It breaks up in the air.', 5.5, () => stand('city', 'hegemony', UP, () => { w.lose(2); w.lose(3); w.left = 0.1; }, 8), { a: [-330, 170, -330], b: [-400, 170, -400], lb: [0, -70, 0], when: [[0.4, () => w.die()]] }),
  compact: seen('The Compact builds the same machine its own way.', 3.5, () => stand('lava', 'compact', 230, open), { a: [-250, 70, -330], b: [-180, 90, -240], from: [-330, 30, -520], to: [-60, 40, -170] }),
  gas: seen('They will come to cities, to lava and to the gas giant.', 3.5, () => stand('gas', 'compact', 230, open), { a: [330, 40, -200], b: [280, 80, -300] }),
};
