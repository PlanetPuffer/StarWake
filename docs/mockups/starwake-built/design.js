// The Starwake as built (src/gen/shipkit/starwake.js), for the studio: armed, in each side's paint and bare, in every one
// of its motions, beside the Gunship and the Wayfarer at one scale.
//
//   node scripts/studio/draw.mjs docs/mockups/starwake-built/design.js <out folder> [starwake]
//   npm run round -- docs/mockups/starwake-built/design.js <out folder>
import { createRng } from '../../../src/core/rng.js';
import { STARWAKE_BARE, wornPalette } from '../../../src/gen/palettes.js';
import { arm } from '../../../src/gen/shipkit/arsenal.js';
import { DRAW } from '../../../src/gen/shipkit/ships.js';
import { ROLE_RADIUS, planShip } from '../../../src/gen/shipplan.js';
import { hardware, specOf } from '../../../src/render/kitbuild.js';

const item = (id) => ({ id, level: 5 });
const FIT = {
  starwake: { primary: item('rail'), secondarySlots: 4, secondaries: ['seeker', 'penetrator', 'swarm', 'lance'].map(item), shield: item('bulwark'), moduleSlots: 3, modules: ['drone', 'coolant', 'repair'].map(item) },
  gunship: { primary: item('scatter'), secondarySlots: 3, secondaries: ['seeker', 'flak', 'mines'].map(item) },
  wayfarer: { primary: item('pulse'), secondarySlots: 1, secondaries: [item('seeker')] },
};
/** Your ship `id` fitted, in `palette`. */
function ship(id, name, palette, more = {}) {
  const spec = specOf(planShip(createRng(3), id, null, FIT[id])), grown = id === 'starwake';
  return {
    name, palette, radius: ROLE_RADIUS[id][0], flame: 1.4,
    ...(grown && { paints: { flesh: palette.accent, vein: palette.glow }, flame: 2.3 }),
    draw(k) {
      const made = DRAW[id](k, { turrets: spec.turrets, mounts: spec.mounts });
      arm(k, made, spec);
      hardware(k, made, spec, (slot, draw) => draw());
    },
    ...more,
  };
}
const poses = {
  Boosting: { boost: 1, breath: 1, burn: 40 }, 'The breath runs out': { boost: 1, breath: 0.6, burn: 30 }, Braking: { brake: 1, speed: 0.1 }, Turning: { yaw: 1, roll: 0.9, pitch: 0.3 }, Climbing: { pitch: 1 },
  Firing: { kick: 1 }, 'Hurt on its right': { tornR: 6, tornL: 2 }, Mending: { tornR: 1, tornL: 1 },
};
const SIDES = { Compact: 'compact', Hegemony: 'hegemony', Bloom: 'bloom' };

export const MODELS = [
  ship('starwake', 'starwake', wornPalette(createRng(3), 'compact'), { poses, travel: { breath: [0, 2], tornR: [0, 6], tornL: [0, 6] } }),
  ...Object.entries(SIDES).slice(1).map(([name, side]) => ship('starwake', `starwake ${name}`, wornPalette(createRng(3), side))),
  ship('starwake', 'starwake no side', STARWAKE_BARE),
  ship('gunship', 'gunship', wornPalette(createRng(3), 'compact')),
  ship('wayfarer', 'wayfarer', wornPalette(createRng(3), 'compact')),
];
