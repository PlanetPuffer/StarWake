// The shape of each sign of the Gate's (not a test file itself): the places on it, and where its fire will be, that tell a pilot which
// attack it is; read by tests/gateseen.test.js and tests/tools/gatesigns.mjs, which ask how much of it is on the screen.
import { Vector3 } from 'three';
import { HORN, HORNS, HULLS, N, POINTS, UNIT, along } from '../src/gen/warships/gate/rig.js';
import { FIRE } from '../src/sim/gateshapes.js';

const ring = (r, z, n = 16) => Array.from({ length: n }, (_, k) => new Vector3(r * Math.cos((k * 2 * Math.PI) / n), r * Math.sin((k * 2 * Math.PI) / n), z));
const points = (names) => (ai) => names.map((name) => { const { on, at } = POINTS[name]; return new Vector3(...at).applyMatrix4(ai.stand[on]).multiplyScalar(UNIT); });
const every = (name, from = Array.from({ length: N }, (_, i) => i)) => points(from.map((i) => `${name}${i}`));
/** By fire: `(ai, fire)` its places, in the Gate's frame. */
const SIGNS = {
  wall: () => [...ring(220, -240), ...ring(440, -240)],
  arms: every('engine'),
  lid: () => ring(FIRE.lid.r, -130),
  hollow: every('mouth'), filled: () => ring(FIRE.filled.r, -60),
  face: () => [...ring(FIRE.face.r, -FIRE.face.ahead), ...ring(FIRE.face.r + FIRE.face.wide, -FIRE.face.ahead)],
  war: every('point', HULLS), slot: () => [-1, -0.5, 0, 0.5, 1].flatMap((x) => [1, -1].flatMap((side) => [150, 350].map((z) => new Vector3(680 * x, side * FIRE.slot.high, -z)))), // (the near end of its two grids)
  wheel: every('point'), rope: every('point'),
  cut: (ai, fire) => { const n = ai.body.lash.findIndex((l) => l.fire === fire), horn = ai.stand[`horn${HORNS[Math.max(0, n)]}`]; return Array.from({ length: 8 }, (_, k) => new Vector3(...along((k * (HORN + 4)) / 7).slice(0, 3)).applyMatrix4(horn).multiplyScalar(UNIT)); },
  ship: (ai, fire) => { const arc = ai.stand[`arc${ai.act?.arc ?? 0}`]; return Array.from({ length: 6 }, (_, k) => new Vector3(28 + 5 * k, 12 * (k % 3) - 12, 0).applyMatrix4(arc).multiplyScalar(UNIT)); },
  mill: () => ring(FIRE.mill.hole + 200, -FIRE.mill.face), geysers: () => ring(450, -FIRE.geysers.from),
  lane: () => ring(FIRE.lane.half, 0), petals: () => ring(420, -40), whole: () => ring(FIRE.whole.ring, 0),
};
/** Where the sign of `fire` of the Gate `boss` shows, in the world. */
export const signOf = (boss, fire) => SIGNS[fire.kind](boss.ai, fire).map((p) => p.applyQuaternion(boss.flight.quaternion).add(boss.flight.position));
