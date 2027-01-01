// Whether every kit model is drawn here exactly as in another checkout: for a change that moves drawing code about, or to
// the kit's own sums, and must change nothing that is seen (a part moved onto the shelf, gen/shipkit/shelf.js).
//
//   node --max-old-space-size=8000 tests/tools/samedrawing.mjs <other checkout>
//
// Every model of scripts/studio/kitmodels.js, the ground's defences and works and the Storm Fort, drawn fine and coarse
// by each checkout's own kit: every number of every triangle to the last bit (place, paint, part, normals, worn edges,
// shade), the engines, and where each moving part stands in states that work every dial, to a millionth. Then all that the
// game builds of them near and far (render/kitbuild.js): your ships with every gun, secondary, shield and module, grown over and
// plated, every raider of each builder in each layout, bare and grown over, the ground's, and the warships cut and ready to break up. What the base
// draws from its own shapes (`soup`) is not the kit's, and left out. Exits 1 and names what differs. Over two
// minutes, and up to 8 GB: `node --max-old-space-size=8000`.
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { KIT_DIALS } from '../../scripts/studio/check.js';

const root = resolve(import.meta.dirname, '../..'), other = process.argv[2];
if (!other || resolve(other) === root) throw new Error('node tests/tools/samedrawing.mjs <other checkout>');

const round = (v) => JSON.stringify(v, (_, x) => (typeof x === 'number' ? Math.round(x * 1e6) / 1e6 + 0 : x));

// Every dial alone at each end of its travel and halfway, all of them together at each, and some mid-move with others.
const dials = Object.entries(KIT_DIALS), at = ([lo, hi]) => [lo, (lo + hi) / 2, hi];
const states = [{}, ...dials.flatMap(([dial, travel]) => at(travel).map((v) => ({ [dial]: v }))),
  ...[0, 1, 2].map((n) => Object.fromEntries(dials.map(([dial, travel]) => [dial, at(travel)[n]]))),
  { act: 0.3 }, { act: 0.6, time: 3.1, hurt: 1, spin: 2 }, { turretYaw: 0.7, turretPitch: 0.5, turretKick: 1, act: 0.5 }];

/** Every model of the checkout at `dir`, by name: what it draws, as one string. */
async function drawn(dir) {
  const from = (path) => import(pathToFileURL(join(resolve(dir), path)).href);
  const [{ MODELS }, { createKit }, { KIT_BASE, kitState }, { createRig }, { GROUND, drawGround }, { WORKS }, { STORMFORT, dart }, { overgrow }, { createRng }] = await Promise.all(
    ['scripts/studio/kitmodels.js', 'src/gen/shipkit/kit.js', 'scripts/studio/check.js', 'src/gen/warships/fittings.js', 'src/gen/shipkit/ground.js', 'src/gen/shipkit/works.js', 'src/gen/warships/stormfort.js', 'src/gen/shipkit/ships.js', 'src/core/rng.js'].map(from));
  const all = [...MODELS.flatMap((m) => (m.pieces ? Object.entries(m.pieces).map(([key, { draw }]) => ({ name: `${m.name} ${key}`, draw })) : [m])).filter((m) => m.draw || m.warship), // (a whole walker is its body and its legs, listed themselves)
    ...Object.keys(GROUND).map((id) => ({ name: `ground ${id}`, draw: (k) => drawGround(k, id) })), ...Object.entries(WORKS).map(([id, draw]) => ({ name: `works ${id}`, draw })), { name: 'storm fort', warship: STORMFORT },
    { name: 'storm fort dart', draw: dart }, { name: 'the Bloom\'s growth', draw: (k) => overgrow(k, [{ at: { x: 0, y: 0, z: 0 }, on: -1 }], createRng(3)) }];
  return new Map(all.map((model) => [model.name, () => [true, false].map((fine) => {
    const k = createKit({ fine });
    let acts = null;
    if (model.warship) {
      const rig = createRig(k, model.warship.fittings.map((f) => f.name)), steps = model.warship.draw(k, rig);
      if (steps?.next) while (!steps.next().done);
      acts = rig.acts;
    } else model.draw(k);
    const g = k.finish();
    const poses = model.warship ? [] : k.parts.map((p) => states.map((s) => p.pose(kitState({ ...KIT_BASE, ...s }))));
    return [...Object.entries(g.attributes).map(([name, a]) => `${name} ${Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength).toString('base64')}`),
      round([k.parts.map(({ at, on, mirror, name }) => [at, on, mirror, name]), poses, k.engines, acts])].join('\n');
  }).join('\n')]));
}

/** Everything the game builds in the checkout at `dir`, by name: a fingerprint of it, near and far. */
async function built(dir) {
  const from = (path) => import(pathToFileURL(join(resolve(dir), path)).href);
  const [{ MODELS }, { get, raiderSpec, specOf }, { RAIDER_ROLES, buildersFor, layoutsOf }, { GROUND }, { KIT_DESIGNS }, { MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS }, { planShip }, { createRng }, { DRAW }, { createKit }, { lossesFor }] = await Promise.all(
    ['scripts/studio/kitmodels.js', 'src/render/kitbuild.js', 'src/gen/shipkit/raiders.js', 'src/gen/shipkit/ground.js', 'src/gen/shipkit/fit.js', 'src/sim/arsenal.js', 'src/gen/shipplan.js', 'src/core/rng.js', 'src/gen/shipkit/ships.js', 'src/gen/shipkit/kit.js', 'src/gen/fusion.js'].map(from));
  const nth = (list, i) => list[i % list.length], fits = Math.max(PRIMARY_IDS.length, SECONDARY_IDS.length, SHIELD_IDS.length, MODULE_IDS.length);
  /** How many secondaries and modules ship `id` has places for. */
  const seats = (id) => { const { secondary, hardpoints } = DRAW[id](createKit(), specOf(planShip(createRng(3), id, null, null))); return [secondary.length, hardpoints.module.length]; };
  const yours = KIT_DESIGNS.map((id) => [id, ...seats(id)]).flatMap(([id, racks, bays]) => Array.from({ length: fits }, (_, i) => {
    const slots = [0, 1, 2, 3].slice(0, racks).map((n) => ({ id: nth(SECONDARY_IDS, i + 2 * n), level: 5 })), spec = specOf(planShip(createRng(3), id, null, { primary: { id: nth(PRIMARY_IDS, i), level: 5 }, secondaries: slots, secondarySlots: racks, shield: { id: nth(SHIELD_IDS, i) }, moduleSlots: bays, modules: [0, 1, 2].slice(0, bays).map((n) => ({ id: nth(MODULE_IDS, i + n) })) }));
    return [`${id} fitted ${i}`, { ...spec, growth: id !== 'grafter' && i % 2 === 1, ...(i % 3 === 2 && { plated: true }) }];
  }));
  const raiders = RAIDER_ROLES.flatMap((role) => buildersFor(role).flatMap((side) => layoutsOf(role).flatMap((alt) => [null, ...lossesFor(role, side, alt) ?? []].map((captured) => [`${side} ${role}${alt ? ' other layout' : ''}${captured ? ` captured, lost ${captured}` : ''}`, raiderSpec(role, side, { alt, captured })]))));
  const all = [...yours, ...raiders, ...Object.keys(GROUND).map((ground) => [`ground ${ground}`, { ground }]), ...['drone', 'command', 'flag'].map((swarm) => [`swarm ${swarm}`, { swarm }])];
  const print = (shape) => {
    const h = createHash('sha256');
    for (const g of [shape.geometry, shape.flames, ...(shape.broken ?? []), ...(shape.lots ?? []).flatMap(({ lost, rest }) => [lost, rest])]) if (g) for (const [name, a] of [...Object.entries(g.attributes), ...(g.index ? [['index', g.index]] : [])]) h.update(name).update(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength));
    return h.update(JSON.stringify([shape.geometry.boundingSphere, shape.ranges, shape.anchors, shape.wounds, shape.halo, shape.soot, shape.worn, shape.acts, shape.parts.map(({ at, on, mirror, name }) => [at, on, mirror, name])])).digest('hex');
  };
  return new Map([...all.map(([name, spec]) => [`built ${name}`, () => [true, false].map((fine) => print(get(spec, fine))).join()]), ...MODELS.filter((m) => m.warship).map((m) => [`built ${m.name}`, () => print(get({ warship: m.warship }, true))])]);
}

const compare = async (of) => {
  const [here, there] = await Promise.all([of(root), of(other)]);
  return { count: here.size, differ: [...new Set([...here.keys(), ...there.keys()])].filter((name) => here.get(name)?.() !== there.get(name)?.()).map((name) => `${name}${here.has(name) ? '' : ' (only there)'}${there.has(name) ? '' : ' (only here)'}`) };
};
const [models, ships] = [await compare(drawn), await compare(built)], differ = [...models.differ, ...ships.differ];
for (const name of differ) console.log(`differs: ${name}`);
console.log(`${models.count} models, drawn fine and coarse, and ${ships.count} as the game builds them: ${differ.length ? `${differ.length} differ` : 'all the same'}`);
process.exitCode = differ.length ? 1 : 0;
