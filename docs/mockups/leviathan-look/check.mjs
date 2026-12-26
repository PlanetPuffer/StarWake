// The second round's two for the drawing check, each through the whole of every move it makes, one move a model:
//   node tests/tools/modelcheck.mjs --from docs/mockups/leviathan-look/check.mjs --no-tones [name ...]
import { BARREL, CLAW, RAY2, arms } from './d-ray.js';
import { mixState } from './arms.js';
import { KRAKEN2, stances } from './e-kraken.js';

/** `model` through `steps` (states), as one dial of 17 stops. */
export const through = (model, says, steps, allow = []) => ({ ...model, name: `${model.name}: ${says}`, travel: { time: [0, 1] }, allow, pose({ time = 0, ...rest }, p) {
  const u = time * (steps.length - 1), i = Math.min(steps.length - 2, Math.floor(u));
  model.pose({ ...rest, ...mixState(steps[i], steps[i + 1], u - i, model.base) }, p);
} });
const FOLDED = { ...arms(CLAW.folded, BARREL.folded), flap: 0 }, FIGHT = { ...arms(CLAW.guard, BARREL.level), lift: 0.5, flap: 0 };
export const RAY_MOVES = [
  ['its beat', [{ flap: 1, beat: 0 }, { flap: 1, beat: 6.28 }]],
  ['wings down and up', [{ ...FOLDED, lift: -0.8 }, { ...FOLDED, lift: 1 }]],
  ['opens its arms', [FOLDED, FIGHT]],
  ['a wing for a shield', [{ ...FIGHT, ...arms([CLAW.folded, CLAW.guard], [BARREL.folded, BARREL.level]) }, { ...FIGHT, ...arms([CLAW.folded, CLAW.guard], [BARREL.folded, BARREL.level]), shieldR: 1 }]],
  ['the swat', [FIGHT, { ...FIGHT, crushR: CLAW.back }, { ...FIGHT, crushR: CLAW.reach }, { ...FIGHT, crushR: CLAW.across }, FIGHT]],
  ['wings shut round it', [FOLDED, { ...FOLDED, shut: 1 }]],
  ['the arms close', [FIGHT, { ...FIGHT, ...arms(CLAW.wide, BARREL.level), lift: 1 }, { ...FIGHT, ...arms(CLAW.hug, BARREL.hug), lift: 0.8 }]],
  ['the tail strikes', [{ ...FOLDED }, { ...FOLDED, cock: 1 }, { ...FOLDED, cock: 0.2, thrust: 1 }]],
];
const SHUT = stances('shut', 'shut', 'shut'), GUARD = stances('guard', 'guard', 'guard'), WIDE = stances('wide', 'wide', 'wide'), HUG = stances('hug', 'hug', 'hug');
export const KRAKEN_MOVES = [
  ['its fins', [{ ripple: 1, beat: 0 }, { ripple: 1, beat: 6.28 }]],
  ['opens to fight', [SHUT, GUARD]],
  ['opens wide', [SHUT, WIDE]],
  ['the closing', [WIDE, { ...HUG, act: 1 }]],
  ['the throw', [GUARD, { ...GUARD, ...stances(['wide', 'guard'], 'guard', 'guard') }, { ...GUARD, ...stances(['back', 'guard'], 'guard', 'guard') }, { ...GUARD, ...stances(['thrown', 'guard'], 'guard', 'guard') }, GUARD]],
  ['the swat', [GUARD, { ...GUARD, ...stances(['wide', 'guard'], 'guard', 'guard') }, { ...GUARD, ...stances(['across', 'guard'], 'guard', 'guard') }, GUARD]],
  ['the long line', [GUARD, { ...GUARD, outR: 40, outL: 40 }], ['R', 'L'].map((side) => ({ kind: 'carried', part: `hook${side}`, why: 'thrown on its line, which the pictures draw' }))],
];
export const MODELS = [...RAY_MOVES.map((m) => through(RAY2, ...m)), ...KRAKEN_MOVES.map((m) => through(KRAKEN2, ...m))];
