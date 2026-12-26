// The vehicles as the studio and the drawing check take them: node tests/tools/modelcheck.mjs --from docs/mockups/vehicle-look/design.js
import { createRng } from '../../../src/core/rng.js';
import { pickSidePalette } from '../../../src/gen/sidepaints.js';
import { lift, splay, twin } from './bodies.js';

export const WAYS = { A: twin, B: lift, C: splay }, KINDS = ['tank', 'siege', 'flak'], NAVIES = ['compact', 'hegemony'];
// What the check finds that is meant: what slides or turns in what it is let into (a finding's own name for the part, and why).
const RECOIL = 'the gun runs back into its housing as it fires', CRADLE = 'the barrel runs back through its cradle as it fires', WELL = 'the weight behind the hinge sinks into the well in the hull as the barrel rises', RING = 'the turning plate is let into the deck';
const cut = (n, hinge, into, why) => ({ part: `moving part ${n} (hinge ${hinge})`, into, why }), HULL = 'the hull';
const MEANT = {
  'A tank': [cut(2, '0, 1.25, -1.6', HULL, RECOIL)], 'B tank': [cut(4, '0, 1.75, -3.3', HULL, RECOIL)], 'C tank': [cut(8, '0, 1.15, -3.1', HULL, RECOIL)],
  'A compact siege': [cut(5, '0, 2.5, 2.4', 'moving part 4 (hinge 0, 2.5, 3.4)', CRADLE)], 'A hegemony siege': [cut(4, '0, 2.5, 3.4', HULL, WELL), cut(5, '0, 2.5, 2.4', HULL, WELL)],
  'B compact siege': [cut(7, '0, 3.9, 1.9', 'moving part 6 (hinge 0, 3.9, 2.9)', CRADLE)], 'B hegemony siege': [cut(7, '0, 3.9, 1.9', HULL, WELL)],
  'C compact siege': [cut(11, '0, 3.5, 2', 'moving part 10 (hinge 0, 3.5, 3)', CRADLE)], 'C hegemony siege': [cut(10, '0, 3.5, 3', HULL, WELL), cut(11, '0, 3.5, 2', HULL, WELL)],
  'B flak': [cut(4, '0, 3.4, 0.2', HULL, RING)], 'C compact flak': [cut(8, '0, 2.95, 0.2', HULL, RING)],
};
export const MODELS = Object.entries(WAYS).flatMap(([way, draw]) => NAVIES.flatMap((side) => KINDS.map((kind) => ({
  name: `${way} ${side} ${kind}`, draw: (k) => draw(k, side, kind), palette: { ...pickSidePalette(createRng(3), side, 'dropship'), rim: null },
  unit: 1, ground: 0, allow: MEANT[`${way} ${side} ${kind}`] ?? MEANT[`${way} ${kind}`] ?? [], travel: { act: [0, 1], kick: [0, 1], ...(kind === 'flak' && { turretYaw: [-3.1, 3.1] }) }, poses: { Packed: { act: 0 }, Out: { act: 1 } },
}))));
