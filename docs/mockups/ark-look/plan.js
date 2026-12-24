// What the mock build puts in the place of src/gen/hiveplan.js: today's plan with this ship's solids and its parts
// where it has them. The counts, kinds, sections and sizes are today's.
import * as today from '../../../src/gen/hiveplan.js?today';
import { PLAN, SHIFT } from './ark.js';

const plan = PLAN;
export const { SAC_X, SAC_Y } = today;
export const MAW = Object.freeze({ ...today.MAW, center: Object.freeze([0, -30, today.MAW.center[2] + SHIFT]) });
export const HEART = Object.freeze([0, -30, today.HEART[2] + SHIFT]);

const sectionOf = (z) => (z < -135 ? 0 : z > 135 ? 2 : 1);
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const mounts = plan.spitters.map(([pos, up], i) => ({ ...today.HIVE.mounts[i], pos, up: unit(up) }));
const cone = today.HIVE.partMounts.find((m) => m.kind === 'pdturret').cone;
const partMounts = [
  ...mounts.map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: sectionOf(m.pos[2]), cone })),
  ...plan.sacs.map(([pos, side], bay) => ({ kind: 'bay', bay, pos, normal: [side, 0, 0], section: sectionOf(pos[2]), twin: `sacs ${Math.floor(bay / 2)}` })),
  ...plan.bladders.map((pos) => ({ kind: 'engine', pos, normal: [0, 0, 1] })),
  ...plan.glands.map(([pos, up], i) => ({ kind: 'emitter', shields: Math.floor(i / 2), pos, normal: unit(up) })),
  ...plan.knots.map(([pos, normal], section) => ({ kind: 'firenode', section, pos, normal })),
].map((m) => ({ ...m, variant: 'hiveark' }));
export const HIVE = {
  ...today.HIVE,
  solids: plan.solids, mounts, partMounts, maw: MAW,
  bays: plan.sacs.map(([[x, y, z], side]) => ({ center: [x + side * 18, y, z], half: [18, 18, 18], open: [side, 0, 0] })),
  fill: 0.42,
  colors: { ...today.HIVE.colors, engine: 0x2f6b59 },
  partColors: { body: 0xcbbfb0, accent: 0x6b4048, horn: 0xe8dcc2, dark: 0x1a1720, glow: 0x5fe0b0, rim: 0x6a9c8c },
  engines: plan.bladders.map(([x, y, z]) => ({ pos: [x, y, z - 3], radius: plan.nozzle })),
};
