// A landing drives, or walks, out of its dropship: down the ramp and off without touching each other or the ship, and seven come to the wall abreast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { offWall } from '../src/gen/baseplan.js';
import { DROPSHIPS } from '../src/gen/shipkit/dropships.js';
import { LANDS, SMALLER, STALKERS } from '../src/sim/smallforce.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';
import { outlineOf, overlap, plotOf } from './vehiclekit.js';

const WALLS = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 3 }])), OTHER = { hegemony: 'compact', compact: 'hegemony' };
/** Half as wide as there is room in `side`'s open dropship, in its own units: between its hold's walls, and on its ramp. */
const roomIn = (side) => Math.min(DROPSHIPS[side].hold.wide / 2, ...DROPSHIPS[side].solids.landed.filter(([x, y, , , hy]) => x === 0 && y - hy < 1).map(([, , , hx]) => hx));
/** How wide a landing's widest tank is: who stand so far apart across their way have each a clear shot past the other. */
const WIDE = Math.max(...['hegemony tank', 'compact tank'].map((id) => { const x = outlineOf(id, 1).map(([u]) => u * SMALLER); return Math.max(...x) - Math.min(...x); }));
const step = (sim) => { for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; const c = controls(sim); c.fire = false; sim.step(DT, c); };
/** The next dropship of `by` that has set down `of` (stalkers, or a squad of seven), alone on the ground. */
function landed({ by, seed, walks }) {
  const sim = baseSim({ seed, sector: walks ? 8 : 5, by, side: OTHER[by], base: { ...baseWith({}, { free: false }), walls: WALLS } }), ours = (k) => k.squad?.length === (walks ? STALKERS : LANDS) && (k.squad[0].kind === 'stalker') === walks;
  sim.player.flight.position.set(0, 1500, 0);
  for (let i = 0; i < 700 / DT; i++) {
    step(sim);
    for (const f of sim.baseFight.fliers) f.alive = false;
    const k = sim.baseFight.landings.find(ours);
    if (k) return { sim, k };
    for (const v of sim.baseFight.vehicles) v.ship.alive = false;
    for (const l of sim.baseFight.landings) if (l.phase === 'landed') l.ship.alive = false;
  }
  throw new Error('no such dropship came');
}

for (const by of ['hegemony', 'compact']) for (const walks of [false, true]) test(`${walks ? 'a pair of stalkers walks' : 'seven drive'} out of the ${by}'s dropship touching neither each other, its hold nor its ramp${walks ? '' : ', and stand before the wall four abreast'}`, () => {
  const q = new Quaternion(), p = new Vector3(), room = roomIn(by), tip = DROPSHIPS[by].hold.way[1][2];
  for (const seed of [1, 2, 3]) {
    const { sim, k } = landed({ by, seed, walks }), { squad, ship } = k, alone = () => { step(sim); for (const v of sim.baseFight.vehicles) if (!squad.includes(v)) v.ship.alive = false; };
    let inside = 0;
    for (let t = 0; t < 60 && !squad.every((v) => v.next > v.exits + 2); t += DT) {
      alone();
      const plots = squad.map(plotOf);
      plots.forEach((plot, i) => {
        for (let j = 0; j < i; j++) assert.equal(overlap(plot, plots[j]), 0, `${seed}: ${squad[j].kind} ${j} and ${squad[i].kind} ${i} at ${t.toFixed(1)} s`);
        if (k.phase !== 'unload' || squad[i].next >= squad[i].exits) return; // (then it is off the ramp, and turns for its lane)
        for (const [x, z] of plot) {
          p.set(x - ship.flight.position.x, 0, z - ship.flight.position.z).applyQuaternion(q.copy(ship.flight.quaternion).invert()).divideScalar(ship.lander.size);
          if (p.z > tip) { inside++; assert.ok(Math.abs(p.x) < room, `${seed}: ${squad[i].kind} ${i} is ${Math.abs(p.x).toFixed(2)} off the middle, of ${room}`); }
        }
      });
    }
    assert.ok(inside > 0 && squad.every((v) => v.ship.alive && v.next > v.exits + 2), `${seed}: all are out`);
    if (walks) continue;
    const tanks = squad.filter((v) => v.kind === 'tank'), stands = ({ ship: { flight: f } }) => f.velocity.length() === 0 && offWall(f.position.x, f.position.z) < 130;
    for (let t = 0; t < 60 && !tanks.every(stands); t += DT) alone();
    assert.ok(tanks.every(stands), `${seed}: they stand before it`);
    const [{ yaw, ship: { flight: { position: o } } }] = tanks, across = tanks.map(({ ship: { flight: { position: at } } }) => (at.x - o.x) * Math.cos(yaw) - (at.z - o.z) * Math.sin(yaw)).sort((a, b) => a - b);
    const files = across.reduce((n, x) => (x - n.last >= WIDE ? { last: x, of: n.of + 1 } : n), { last: -Infinity, of: 0 }).of;
    assert.ok(files >= 4, `${seed}: ${files} abreast, at ${across.map(Math.round)}`);
  }
});
