// Whether every kit model is drawn here exactly as in another checkout: for a change that moves drawing code about and
// must change nothing that is seen (a part moved onto the shelf, gen/shipkit/shelf.js).
//
//   node tests/tools/samedrawing.mjs <other checkout>
//
// Every model of scripts/studio/kitmodels.js, the ground's defences and works and the Storm Fort, drawn fine and coarse
// by each checkout's own kit: every triangle's place, paint and part, the engines, and where each moving part stands in
// states that work every dial, to a millionth. Exits 1 and names what differs.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { KIT_DIALS } from '../../scripts/studio/check.js';

const root = resolve(import.meta.dirname, '../..'), other = process.argv[2];
if (!other) throw new Error('node tests/tools/samedrawing.mjs <other checkout>');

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
  const all = [...MODELS.filter((m) => !m.walker), // (a whole walker is its body and its legs, listed themselves)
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
    const g = k.finish({ shade: false });
    const poses = model.warship ? [] : k.parts.map((p) => states.map((s) => p.pose(kitState({ ...KIT_BASE, ...s }))));
    return [...Object.entries(g.attributes).map(([name, a]) => `${name} ${Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength).toString('base64')}`),
      round([k.parts.map(({ at, on, mirror, name }) => [at, on, mirror, name]), poses, k.engines, acts])].join('\n');
  }).join('\n')]));
}

const [here, there] = await Promise.all([drawn(root), drawn(other)]);
const differ = [...new Set([...here.keys(), ...there.keys()])].filter((name) => here.get(name)?.() !== there.get(name)?.());
for (const name of differ) console.log(`differs: ${name}${here.has(name) ? '' : ' (only there)'}${there.has(name) ? '' : ' (only here)'}`);
console.log(`${here.size} models, drawn fine and coarse: ${differ.length ? `${differ.length} differ` : 'all the same'}`);
process.exitCode = differ.length ? 1 : 0;
