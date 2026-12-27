// The Bastion's bolt-on armour (README.md): three ways of it on ships of different build, whole, half gone and coming away.
//   node tests/tools/modelcheck.mjs --from docs/mockups/bolt-on-armour/design.js
//   npm run round -- docs/mockups/bolt-on-armour/design.js <out folder>
import { createRng } from '../../../src/core/rng.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { arm } from '../../../src/gen/shipkit/arsenal.js';
import { DRAW } from '../../../src/gen/shipkit/ships.js';
import { ROLE_RADIUS, planShip } from '../../../src/gen/shipplan.js';
import { hardware, specOf } from '../../../src/render/kitbuild.js';
import { WAYS } from './ways.js';

const item = (id) => ({ id, level: 5 });
/** Each ship with all the racks and modules it can carry: armour must clear them. */
const fit = (primary, racks, modules = ['drone', 'coolant']) => ({ primary: item(primary), secondarySlots: racks.length, secondaries: racks.map(item), moduleSlots: modules.length, modules: modules.map(item) });
const FIT = {
  wayfarer: fit('pulse', ['seeker', 'swarm', 'penetrator']), interceptor: fit('pulse', ['seeker', 'swarm', 'penetrator']), ironclad: fit('rail', ['seeker', 'penetrator', 'swarm']),
  shepherd: fit('rail', ['seeker', 'swarm']), switchblade: fit('pulse', ['seeker', 'swarm']),
  nightjar: fit('pulse', ['seeker', 'swarm']), gunship: fit('pulse', ['seeker', 'swarm']), tendership: fit('pulse', ['seeker', 'swarm']), mattock: fit('rail', ['seeker', 'swarm']),
  grafter: fit('pulse', ['seeker', 'swarm']), starwake: fit('pulse', ['seeker', 'swarm']),
};
/** What the check finds in the ships as they are, armour or none (as on the stock ones: `modelcheck.mjs ironclad shepherd switchblade`), some of it only in some of its random poses. */
const own = (kind, part, into) => ({ kind, part, into, why: "the ship's own, as it flies today" }), PIPE = 'moving part 0 (hinge 0.22, -0.06, 3.54)', HEADS = [6, 9], GUNS = [7, 10], on = (n) => `moving part ${n} (hinge ${n < 9 ? -0.96 : 0.96}, 0.22, 0.06)`;
const OWN = {
  ironclad: [own('loose', PIPE), own('carried', PIPE), ...GUNS.flatMap((g, i) => [own('carried', on(g)), own('cuts', on(g), 'the hull'), own('cuts', on(g), on(HEADS[i]))])],
  shepherd: [own('carried', 'moving part 1 (hinge 0, 0.2, 1.35)')], switchblade: [own('loose', 'moving part 13 (hinge 0.27, 0, 2.65)')],
  gunship: [1, -1].map((s) => own('loose', `moving part ${s > 0 ? 2 : 3} (hinge ${s * 1.52}, 0.33, 1.89)`)), tendership: [1, -1].map((s) => own('carried', `moving part ${s > 0 ? 2 : 3} (hinge ${s * 0.3}, -0.46, 1.9)`)),
  grafter: [own('loose', 'moving part 6 (hinge -0.36, 0.14, 2.63)')],
};
export const ship = (id, way = null) => ({
  name: way ? `${id} ${way}` : id, palette: wornPalette(createRng(3), 'hegemony'), radius: ROLE_RADIUS[id][0], flame: 1.3, origin: true, allow: OWN[id],
  draw(k) {
    const spec = specOf(planShip(createRng(3), id, null, FIT[id])), made = DRAW[id](k, { turrets: spec.turrets, mounts: spec.mounts });
    arm(k, made, spec);
    hardware(k, made, spec, (slot, draw) => draw());
    if (way) WAYS[way](k, id, made);
  },
});
export const IDS = ['wayfarer', 'interceptor', 'ironclad'], NAMES = Object.keys(WAYS);
const tracer = { name: 'shot', origin: true, paints: { lamp: 0xff8a4c }, palette: { ...wornPalette(createRng(3), 'hegemony'), glow: 0xff6a3c }, radius: 1, flame: 1, draw(k) { k.rod([0, 0, -1.3], [0, 0, 1.3], 0.05, { paint: 'lamp' }); } };
/** The three ways, by the letter the owner chooses by. */
export const TITLES = { clamped: 'A. Axe plates, clamped on', ahead: 'B. A blade carried ahead', lapped: 'C. Scales, lapped like tiles' };
export const MODELS = [
  ...IDS.map((id) => ship(id)), ...NAMES.flatMap((way) => IDS.map((id) => ship(id, way))), tracer, { name: 'bastion', origin: true, show: { kind: 'capital', id: 'bastion' } },
];

const FLY = { speed: 0.5, burn: 8 };
/** The state with plates `gone` long since and, `now` ({ number: seconds }), some coming away. */
const lost = (gone, now = {}) => ({ ...FLY, ...Object.fromEntries(gone.map((n) => [`off${n}`, 9])), ...Object.fromEntries(Object.entries(now).map(([n, t]) => [`off${n}`, t])) });

// The film: out of the Bastion's bay in each, then under fire.
const BAY = { y: -26, z: 128 };
function leaving(way, eye, look) {
  const line = [[0, 124], [1.4, 140], [2.8, 162], [4.2, 190]];
  return { words: [TITLES[way], 'out of the Bastion\'s bay'], seconds: 3.6, things: [{ model: `wayfarer ${way}`, path: line.map(([t, x], i) => [t, [x, BAY.y + i * 0.6, BAY.z], { yaw: -Math.PI / 2, roll: i === 3 ? 0.25 : 0 }]) }, { model: 'bastion', at: [0, 0, 0] }], eye, look, fov: 40, keys: [[0, { speed: 0.3, burn: 5 }], [1.4, { speed: 0.4, burn: 14 }], [2.8, { speed: 1, boost: 1, burn: 30 }], [4.2, { speed: 1, boost: 1, burn: 34 }]] };
}
/** Under fire: `hits` ([second, plate's number, place on the ship]), each taking a plate. */
function under(way, line, hits, seconds, eye, look = [0, 0, -0.6]) {
  const at = (t) => ({ ...FLY, burn: 14, roll: Math.sin(t * 1.3) * 0.5, ...Object.fromEntries(hits.map(([h, n]) => [`off${n}`, Math.max(0, t - h)])) }), times = [...new Set([0, ...hits.map(([h]) => h), ...Array.from({ length: Math.floor(seconds / 0.4) }, (_, i) => i * 0.4), seconds])].sort((a, b) => a - b);
  const shots = hits.map(([h, , p], i) => { const from = [p[0] + (i % 2 ? -14 : 11), p[1] + 9 + (i % 3) * 3, p[2] - 46], d = p.map((v, j) => v - from[j]), turn = { yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; return { model: 'shot', path: [[h - 0.3, from, turn], [h, p, turn]] }; });
  return { words: [TITLES[way], line], seconds, things: [{ model: `wayfarer ${way}`, at: [0, 0, 0] }, ...shots], blasts: hits.map(([h, , p]) => [h, p, 0.05]), eye, look, fov: 31, keys: times.map((t) => [t, at(t)]) };
}
const both = (n, [x, y, z]) => [[n, [x, y, z]], [n + 1, [-x, y, z]]];
const SPOTS = {
  ahead: Object.fromEntries([...both(1, [0.3, -0.1, -3.1]), ...both(3, [0.85, -0.1, -2.8]), ...both(5, [1.35, -0.1, -2.3])]),
  lapped: Object.fromEntries([...both(1, [0.42, 0.2, -1.7]), ...both(3, [0.52, 0.25, -1.25]), ...both(5, [0.63, 0.3, -0.8]), ...both(7, [0.74, 0.35, -0.3]), ...both(9, [1.65, 0.1, 1.4]), ...both(11, [1.95, 0.0, 1.4]), ...both(13, [2.2, -0.1, 1.4])]),
};
const hits = (way, list) => list.map(([t, n]) => [t, n, SPOTS[way][n]]);
const CHASE = [[-1.5, 5.2, 8.6], [2.2, 4.8, 8.4]], AHEAD = [[-5.6, 3.6, -7.4], [-6.8, 3.3, -5]], NOSE = [0, 0, -1.2];
/** A way's three scenes, the same for each: out of the bay, under fire as you fly it, and the same from ahead. */
const film = (way, says, back, fore) => [leaving(way, [[142, -21.5, 119], [181, -21, 118]], [[126, -25.5, 128], [181, -24, 128]]), under(way, says, hits(way, back), 6, CHASE), under(way, 'the same from ahead', hits(way, fore), 5, AHEAD, NOSE)];
const scenes = [
  ...film('ahead', 'each hit takes one of its six pieces', [[0.7, 4], [1.9, 5], [3.1, 1], [4.3, 3]], [[0.7, 4], [1.8, 1], [2.9, 6]]),
  ...film('lapped', 'fourteen small ones: it goes bit by bit', [[0.6, 11], [1.4, 4], [2.2, 14], [3.0, 7], [3.8, 9], [4.6, 2]], [[0.6, 4], [1.3, 8], [2.0, 12], [2.7, 2], [3.4, 6]]),
];

const NAMED = { wayfarer: 'Wayfarer', interceptor: 'Interceptor', ironclad: 'Ironclad' };
const seen = (eye, look, fovs) => (label, model, state = FLY, more = {}) => ({ label, model, state, eye, look, fov: fovs[model.split(' ')[0]], ...more });
const behind = seen([0, 5.4, 7.4], [0, 0, -0.2], { wayfarer: 32, interceptor: 30, ironclad: 43, shepherd: 38, switchblade: 42 }), front = seen([-4.6, 3.0, -7], [0, -0.1, -0.7], { wayfarer: 29, interceptor: 27, ironclad: 38 });
export const ROUND = {
  place: 'space', sky: ['rose', 4.2],
  rows: [{ title: 'As they fly today', height: 330, shots: IDS.map((id) => behind(NAMED[id], id)) }, ...NAMES.flatMap((way) => [
    { title: TITLES[way], height: 360, shots: IDS.map((id) => behind(`${NAMED[id]}, from behind`, `${id} ${way}`)) },
    { height: 310, shots: IDS.map((id) => front('From ahead', `${id} ${way}`)) },
  ])],
  scenes,
};
export { behind, front, lost };
