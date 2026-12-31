// The ground units each from three sides, plain, to look at while they are drawn (ONLY=soldier,bulwark: those alone); and all, with the flyers, for modelcheck (--from this).
//   npm run round -- docs/mockups/bloom-army/units-try.js <out>
import { on } from './field.js';
import { ROLLERS } from './otherworld.js';
import { SKY } from './sky.js';
import { SCALE, UNITS } from './units.js';

const GUARD = ROLLERS.filter((m) => m.name === 'A sky guard'), GROUND = [...UNITS, ...GUARD];
export const MODELS = [...GROUND, ...SKY];
const node = globalThis.process?.versions?.node, only = ((node && process.env.ONLY) || '').split(',').filter(Boolean), SPOT = [150, 40], here = ([x, y, z]) => on(SPOT[0] + x, SPOT[1] + z, y), WAYS = [[-0.6, 0.3, -0.85], [-1, 0.2, -0.35], [0.55, 0.6, 0.85]];
export const ROUND = { place: 'cairn', wide: 1800, rows: GROUND.filter((m) => !only.length || only.some((o) => m.name.startsWith(o))).map((m) => {
  const far = Math.hypot(...m.size) * SCALE * 1.65, y = m.size[1] * SCALE * 0.48;
  return { height: 560, shots: WAYS.map((way, i) => ({ label: i ? '' : m.name, things: [{ model: m.name, at: on(...SPOT), yaw: 0, scale: SCALE, state: i === 2 ? { lids: 1, lift: 1 } : {} }], eye: here(way.map((x, k) => (x / Math.hypot(...way)) * far + (k === 1 ? y : 0))), look: here([0, y, 0]), fov: 34, near: [SPOT, 30] })) };
}) };
if (node) for (const m of MODELS) console.log(m.name, JSON.stringify(m.cost()));
