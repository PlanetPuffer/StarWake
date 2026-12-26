// The Organ's six sound satellites (docs/superpowers/specs/2026-12-25-organ-design.md), a drawing of their own beside the fort's
// (organ.js), in its units and its frame: each is one moving part, so that it can lie in its berth, fly out and turn, its panels
// laid back along it or swung out, and its small cannon rides on it. All six are one mesh, as any warship is (render/warship.js).
// Drawn as they would lie facing straight ahead; render/organview.js stands them where the sim has them.
import { Vector3 } from 'three';
import { ORGAN } from './organ.js';
import { BERTHS, PIVOT, SAT, SATGUN, SEAT, UNIT, berthAt } from './organlayout.js';
import { satPanel, satellite, turretHead, turretRing, turretYoke } from './organparts.js';

const STILL = Object.freeze({ turn: [0, 0, 0], slide: [0, 0, 0] });
const SWUNG = 1.2; // how far (radians) a panel swings out from along its side
/** Where each lies in its berth, in the fort's units. */
export const SEATS = BERTHS.map((b) => new Vector3(...SEAT).applyMatrix4(berthAt(b)).toArray());

function one(k, rig, i) {
  const seat = SEATS[i], name = `sat-${i + 1}`, on = ([x, y, z]) => [x, y, z].map((v, j) => v * SAT + seat[j]), stood = (draw) => k.turned(on, draw);
  k.move(seat, ({ fittings }) => fittings[name].stands ?? STILL, (at) => {
    rig.act(name, {}, () => stood(() => satellite(k)));
    for (const s of [1, -1]) rig.act(name, { how: 'turn', hinge: on([1.68 * s, 0, 1]), axis: [0, 1, 0], turn: SWUNG * s }, () => stood(() => satPanel(k, s)));
    for (const x of [-0.5, 0.5]) k.engines.push([...on([x, -0.25, 4.35]), 0.36, 0.36, at]);
    const { at: foot, s } = SATGUN, own = (draw) => stood(() => k.turned((p) => p.map((v, j) => v * s + foot[j]), draw)), pivot = on([foot[0], foot[1] + PIVOT * s, foot[2]]);
    rig.act(name, {}, () => {
      own(() => turretRing(k));
      k.move(pivot, ({ fittings }) => ({ turn: [0, fittings[name].yaw, 0] }), () => {
        own(() => turretYoke(k));
        k.move(pivot, ({ fittings }) => ({ turn: [fittings[name].pitch, 0, 0], slide: [0, 0, 0.5 * s * SAT * fittings[name].kick] }), () => own(() => k.turned((p) => [p[0], p[1] + PIVOT, p[2]], () => turretHead(k))));
      });
    });
  });
}

function* draw(k, rig) {
  for (let i = 0; i < BERTHS.length; i++) { one(k, rig, i); yield; }
}

/** Their design, as the fort's own: worn the same, in the same paint. */
export const ORGAN_SATS = Object.freeze({
  id: 'organ satellites', name: "Organ's satellites", unit: UNIT, length: ORGAN.length, scars: [], draw,
  fittings: BERTHS.map((_, i) => ({ name: `sat-${i + 1}`, kind: 'organsat', at: SEATS[i].map((v) => v * UNIT), normal: [0, 0, -1], size: [60, 60], wound: null })),
  look: { ...ORGAN.look, flame: { ...ORGAN.look.flame, long: 26, radius: 20 } },
});
