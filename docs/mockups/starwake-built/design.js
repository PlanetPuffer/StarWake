// The Starwake as built (src/gen/shipkit/starwake.js), for the studio: armed, in each side's paint and bare, in every one
// of its motions, beside the Gunship and the Wayfarer at one scale.
//
//   node scripts/studio/draw.mjs docs/mockups/starwake-built/design.js <out folder> [starwake]
//   npm run round -- docs/mockups/starwake-built/design.js <out folder>
import { createRng } from '../../../src/core/rng.js';
import { starwakePalette, wornPalette } from '../../../src/gen/palettes.js';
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
    ...(grown && { paints: { flesh: palette.accent, vein: palette.glow }, flame: 1.8 }),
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
  ship('starwake', 'starwake', starwakePalette('compact'), { poses, travel: { breath: [0, 2], tornR: [0, 6], tornL: [0, 6] } }),
  ...Object.entries(SIDES).slice(1).map(([name, side]) => ship('starwake', `starwake ${name}`, starwakePalette(side))),
  ship('starwake', 'starwake no side', starwakePalette(null)),
  ship('gunship', 'gunship', wornPalette(createRng(3), 'compact')),
  ship('wayfarer', 'wayfarer', wornPalette(createRng(3), 'compact')),
];

const seen = (label, state, eye, look = [0, 0, 0], more = {}) => ({ label, model: 'starwake', state, eye, look, fov: 50, ...more });
const CRUISE = { speed: 0.5, burn: 14 }, BOOST = { speed: 1, boost: 1, burn: 40 };
// The game's own camera behind you, a fifth further back and higher for this ship (render/camera.js; the story design, Part 5).
const SEAT = { eye: [0, 3.84, 13.2], look: [0, 0, -40], fov: 70 };
const BEHIND = [0, 7, 17], OVER = [0, 0.5, 0];
export const ROUND = {
  place: 'space',
  rows: [
    { height: 740, shots: [{ label: 'As you fly it, from the game\'s own camera', model: 'starwake', state: CRUISE, ...SEAT }] },
    { height: 430, shots: [seen('From the front', CRUISE, [-7.5, 3.4, -11], [0, 0, -0.6]), seen('From above', CRUISE, [0, 18, 0.6], [0, 0, -0.2])] },
    { height: 330, shots: [seen('Boosting: nozzles open, plates lift', { ...BOOST, breath: 0.72 }, [-5, 6, 13.5], [-0.5, -0.9, 1.5]), seen('Braking: flaps split', { brake: 1, speed: 0.1, burn: 4 }, [-7, 4.6, 14], [-0.6, -0.8, 1.5]), seen('Turning: flaps and tails', { yaw: 1, roll: 1, burn: 14 }, [-5, 6, 14], [-0.3, -0.9, 1])] },
    { height: 420, shots: [seen('Hurt on its right: plates stand open', { tornR: 6, tornL: 1, burn: 14 }, [7.6, 5.6, 10.5], [3.2, 0, 2]), seen('Mending: they shut, both ends first', { tornR: 2, tornL: 0, burn: 14 }, [7.6, 5.6, 10.5], [3.2, 0, 2])] },
    { height: 270, shots: [['starwake', 'Compact'], ['starwake Hegemony', 'Hegemony'], ['starwake Bloom', 'Bloom'], ['starwake no side', 'No side']].map(([model, label]) => seen(label, CRUISE, [-7.5, 7.5, 15], [0.4, -1.1, 0.4], { model })) },
    { height: 330, shots: [{ label: 'Beside the Gunship and the Wayfarer, at one scale', things: [{ model: 'starwake', at: [-7, 0, 0], yaw: -0.35 }, { model: 'gunship', at: [6.5, 0, 0], yaw: -0.35 }, { model: 'wayfarer', at: [13, 0, 0], yaw: -0.35 }], state: { speed: 0.5, burn: 3 }, eye: [0.5, 45, 100], look: [0.5, -0.9, 0], fov: 11 }] },
  ],
  scenes: [
    { words: ['The Starwake', 'every motion it has'], model: 'starwake', seconds: 3.4, eye: [[-11, 5, -11], [-13, 6, 8]], fov: 46, keys: [[0, CRUISE], [3.4, CRUISE]] },
    { words: ['Turn, climb and roll', 'its flaps and its two tails answer'], model: 'starwake', seconds: 5, eye: [BEHIND, [-3, 7, 16.5]], look: OVER, fov: 50, keys: [[0, CRUISE], [0.6, CRUISE], [0.9, { ...CRUISE, roll: 1, yaw: 1 }], [1.7, { ...CRUISE, roll: 1, yaw: 1 }], [2.1, { ...CRUISE, roll: -1, yaw: -1 }], [2.9, { ...CRUISE, roll: -1, yaw: -1 }], [3.3, { ...CRUISE, pitch: 1 }], [4.2, { ...CRUISE, pitch: 1 }], [4.5, CRUISE], [5, CRUISE]] },
    { words: ['Boost', 'the nozzles open, and its plates lift in turn: it breathes'], model: 'starwake', seconds: 5.6, eye: [[-6, 6.5, 13], [-4, 7, 13.5]], look: [-0.5, 0, 1.4], fov: 50, keys: [[0, CRUISE], [0.6, CRUISE], [0.9, { ...BOOST, breath: 0.27 }], [1.7, { ...BOOST, breath: 1 }], [3.4, { ...BOOST, breath: 1 }], [3.7, { ...CRUISE, breath: 1.27 }], [4.5, { ...CRUISE, breath: 2 }], [5.6, { ...CRUISE, breath: 2 }]] },
    { words: ['Brake', 'each flap splits in two, lit inside'], model: 'starwake', seconds: 3.4, eye: [[-7, 4.6, 13], [-8.5, 5, 12]], look: [-0.6, 0, 1.5], fov: 46, keys: [[0, CRUISE], [0.6, CRUISE], [0.8, { brake: 1, speed: 0.1, burn: 4 }], [2.4, { brake: 1, speed: 0.1, burn: 4 }], [2.7, CRUISE], [3.4, CRUISE]] },
    { words: ['Fire', 'the guns kick back, and a vent snaps open behind each'], model: 'starwake', seconds: 3.2, eye: [[8.6, 4.4, 7.5], [8.2, 4.8, 7.5]], look: [4, 0.2, 0.2], fov: 42, keys: [[0, CRUISE], ...[0.5, 1.1, 1.7, 2.3].flatMap((t) => [[t, CRUISE], [t + 0.03, { ...CRUISE, kick: 1 }], [t + 0.36, CRUISE]]), [3.2, CRUISE]] },
    { words: ['Hurt', 'its wing plates open over the wound, on the side that was hit'], model: 'starwake', seconds: 3.6, eye: [[7.6, 5.6, 11], [7.2, 6, 10.5]], look: [3, 0, 2], fov: 46, keys: [[0, CRUISE], [0.6, CRUISE], [0.9, { ...CRUISE, tornR: 2 }], [1.5, { ...CRUISE, tornR: 2 }], [1.9, { ...CRUISE, tornR: 5 }], [2.4, { ...CRUISE, tornR: 5 }], [2.7, { ...CRUISE, tornR: 6 }], [3.6, { ...CRUISE, tornR: 6 }]] },
    { words: ['Mend', 'they shut one by one (here far faster than in play)'], model: 'starwake', seconds: 4.4, eye: [[7.2, 6, 10.5], [5.6, 6.6, 12]], look: [3, 0, 2], fov: 46, keys: [[0, { ...CRUISE, tornR: 6 }], ...[6, 5, 4, 3, 2, 1].flatMap((n, i) => [[0.4 + i * 0.55, { ...CRUISE, tornR: n }], [0.75 + i * 0.55, { ...CRUISE, tornR: n - 1 }]]), [4.4, CRUISE]] },
  ],
};
