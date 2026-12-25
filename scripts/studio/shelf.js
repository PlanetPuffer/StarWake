// The parts shelf set out, one model a part on just enough to hold it: what the drawing check is run on, and what the
// contact sheet shows (docs/drawing.md "The parts shelf").
//
//   node tests/tools/modelcheck.mjs --from scripts/studio/shelf.js
//   node scripts/studio/draw.mjs scripts/studio/shelf.js <out dir> --no-films
import { cable as groundCable, run } from '../../src/gen/shipkit/groundparts.js';
import { engine, hoop } from '../../src/gen/shipkit/raiderparts.js';
import { capacitorBank, foldingArm, landingLeg, ram, roundLiftPod, squareLiftPod, trackPod } from '../../src/gen/shipkit/shelf.js';
import { ARSENAL } from '../../src/gen/warships/arsenal.js';
import { bank, face, hatch } from '../../src/gen/warships/fittings.js';
import { cable as hungCable } from '../../src/gen/warships/ringwork.js';

const block = (k, size, at, paint = 'body') => k.box(size, at, { paint, both: false });

/** A lever hinged over a bed, the ram that throws it over. */
function lever(k) {
  const hinge = [0, 0.3, -0.5], pin = [0, 0.3, 0.7];
  const crank = (s) => { const a = 0.7 * s.act, c = Math.cos(a), n = Math.sin(a); return [0, hinge[1] + 0.5 * c, hinge[2] + 0.5 * n]; };
  block(k, [0.5, 0.14, 1.9], [0, 0.12, 0.1], 'dark');
  for (const z of [-0.5, 0.72]) block(k, [0.3, 0.1, 0.16], [0, 0.2, z], 'metal'); // the brackets of the lever's hinge and the ram's pin
  k.move(hinge, (s) => ({ turn: [0.7 * s.act, 0, 0] }), () => block(k, [0.14, 0.62, 0.14], [0, 0.56, -0.5], 'accent'), { far: true });
  ram(k, pin, crank({ act: 0 }), crank);
}

/** A crane of three joints on a turntable. */
function crane(k) {
  block(k, [0.7, 0.14, 0.7], [0, -0.14, 0], 'dark');
  k.rod([0, -0.1, 0], [0, 0.05, 0], 0.14, { paint: 'metal' });
  const joint = (at, turn, size, mid, long) => ({ at, pose: (s) => ({ turn: [turn * s.act, 0, 0] }), knuckle: [size, at], draw: () => block(k, long, mid) });
  foldingArm(k, [
    joint([0, 0.18, 0], -0.28, [0.24, 0.26, 0.3], [0, 0.2, 0.8], [0.15, 0.17, 1.6]),
    joint([0, 0.22, 1.55], 0.7, [0.24, 0.16, 0.2], [0, 0.3, 0.95], [0.11, 0.12, 1.3]),
    joint([0, 0.32, 0.35], 0.8, [0.17, 0.14, 0.14], [0, 0.32, 0.12], [0.07, 0.08, 0.5]),
  ]);
}

/** A hull slab on four telescoping legs. */
function legs(k) {
  block(k, [8, 2.4, 14], [0, -0.8, 0]);
  for (const z of [-5, 5]) landingLeg(k, 3.4, z, { top: -1.6, foot: -4.95 });
}

/** A lift engine of each kind on a spar, both tilting. */
function lifts(k) {
  block(k, [5, 1.4, 4], [0, 0, 0]);
  for (const [x, draw] of [
    [4.4, () => squareLiftPod(k, [4.4, 0, 0], { size: [3.7, 4.1, 5.4], back: 0.4, cut: 0.5, bandAt: 1.4, bandLong: 0.9, bandCut: 0.4, bell: [1.6, 1.75, 3.9], intake: true, both: false })],
    [-4.4, () => roundLiftPod(k, [-4.4, 0, 0], { rows: [[-3.0, 1.5], [-2.3, 2.05], [1.6, 1.9]], paint: 'patch', bell: [1.8, 3.8, 14], both: false, dress: () => hoop(k, [-4.4, 0], -0.7, -0.1, 1.8, 2.25, 'dark', { both: false }) })],
  ]) {
    k.rod([0, 0, 0], [x * 0.7, 0, 0], 0.5, { paint: 'metal' });
    k.move([x * 0.55, 0, 0], (s) => ({ turn: [(Math.PI / 2) * s.act, 0, 0] }), draw, { far: true });
  }
}

/** A deck on a pair of track pods. */
function tracks(k) {
  block(k, [1.7, 0.3, 3.4], [0, 1.0, 0]);
  for (const x of [1.15, -1.15]) trackPod(k, x, -1.5, 1.5);
}

function capacitors(k) {
  block(k, [0.3, 2.6, 2.6], [-0.1, 0, 0]);
  capacitorBank(k, { x: 0.15, y: -0.62, z: -0.62 });
}

/** The engine nozzle (kit.js `bell`), round and square, each in its seat (raiderparts.js `engine`). */
function nozzles(k) {
  block(k, [3, 1.2, 1], [0, 0, -0.5]);
  engine(k, [-0.8, 0, 1.2], 0.5, 0.5, -0.2, { both: false });
  engine(k, [0.8, 0, 1.2], 0.5, 0.5, -0.2, { both: false, ring: 'square' });
}

/** Cable runs: hung between two posts (ringwork.js), a pipe run down a face and a buried one off a plinth (groundparts.js). */
function cables(k) {
  block(k, [2, 0.3, 1.7], [0, 0.15, 0], 'dark');
  for (const x of [-0.7, 0.7]) k.rod([x, 0.2, 0], [x, 1.6, 0], 0.12, { paint: 'metal', both: false });
  hungCable(k, [-0.7, 1.5, 0], [0.7, 1.5, 0], 0.4, [0, -1, 0], { r: 0.06, n: 6 });
  run(k, [[0.7, 1.2, 0.1], [0.7, 0.5, 0.35], [0, 0.25, 0.6]], 0.06);
  groundCable(k, Math.PI, 0.7, 2.2);
}

/** A warship's piece on a slab: `draw` with the Arsenal's look, one fitting. Its lamps and what rises out of it stand free, as on the Arsenal. */
const onWarship = (name, draw) => ({
  name,
  warship: {
    ...ARSENAL, id: name, scars: [], cuts: [], fittings: ARSENAL.fittings.filter((f) => f.name === 'reload'),
    draw(k, rig) {
      block(k, [5, 2.8, 0.4], [0, 0, 0.2]);
      draw(k, rig, face([0, 0, 0], [-1, 0, 0], [0, 1, 0]));
    },
  },
  poses: { Open: { open: 1 } },
  allow: [{ kind: 'loose', part: 'reload', why: 'lamps just off the walls of their cells, and a missile rising out of its own as it is launched' }],
});

const part = (name, draw, more = {}) => ({ name, draw, ...more });
const act = { travel: { act: [0, 1] } };

export const MODELS = [
  part('ram', lever, { ...act, poses: { Thrown: { act: 1 } } }),
  part('folding arm', crane, { ...act, poses: { Unfolded: { act: 1 } } }),
  part('landing legs', legs, {
    ...act, base: { act: 1 }, poses: { 'Drawn up': { act: 0 } },
    allow: [-5, 5].flatMap((z) => [3.4, -3.4].map((x, i) => ({ kind: 'cuts', part: `moving part ${(z > 0 ? 2 : 0) + i} (hinge ${x}, -2.6, ${z})`, into: 'the hull', why: 'its strut draws up into the hull' }))),
  }),
  part('track pods', tracks, { ground: 0, allow: [1.8, -1.8].map((x) => ({ kind: 'loose', part: 'the hull', at: [x, 0.3, 0], why: 'the plate down a pod stands 0.02 proud of its belt, as on the trucks' })) }),
  part('lift engines', lifts, { ...act, poses: { Tilted: { act: 1 } } }),
  part('capacitor bank', capacitors),
  part('engine nozzles', nozzles, { view: 'From behind' }),
  part('cable runs', cables, { ground: 0 }),
  onWarship('launch doors', (k, rig, f) => bank(k, rig, 'reload', f, { L: 4.4, H: 2.4, D: 0.9, lost: false, sides: 10 })),
  onWarship('great hatch', (k, rig, f) => hatch(k, rig, 'reload', f, { L: 4.4, H: 2.2, D: 0.9 })),
];

/** draw.mjs sets every model and pose of it on one sheet too (seen from its `view`), under this title. */
export const CONTACT = 'The parts shelf';
