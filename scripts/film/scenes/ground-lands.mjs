// The battle on the ground of a lava, an ice and a rocky world, 15 s each: down out of the haze, among the tanks, then you on a column of theirs. The helpers are ground-war.mjs's.
//
//   npm run film -- ground-lands <out folder> [--stills] [--sound --mb 12.5]
import { eye, f, point, ride, sim } from '../kit.js';
import { along, begin, field, flown, fresh, front, hot, over, settle, strafe, war } from './ground-war.mjs';

const WORDS = { lava: ['A lava world: ash, and pits gone through its crust', 'Molten rock goes up with the shells'], ice: ['An ice world: snow, soot and broken ice', ''], rocky: ['A rocky world: the valley between its ridges', ''] };

/** The three scenes of the battle on `biome`, for some seconds of film of their own. */
const land = (biome) => {
  let low = null, aside = 0;
  /** The widest of the pits near the front, to pass over. */
  const pit = () => field.pits.filter((p) => Math.abs(p.u - front) < 260 && Math.abs(p.v) < 200).sort((a, b) => b.r - a.r)[0] ?? { u: front, v: 0 };
  return {
    [`${biome}-down`]: {
      words: WORDS[biome][0], seconds: 6, seat: true, hud: false,
      set: () => { war(biome); const p = pit(); begin(along([front - 520, hot() - 100, 230], [p.u - 90, (p.v + hot()) / 2, 70], 6)); }, fly: flown(6),
    },
    [`${biome}-among`]: {
      words: WORDS[biome][1], seconds: 4, fov: 55, rigid: true,
      set: () => { war(biome); aside = hot(); low = along([front - 420, 40, 150], [front - 330, 30, 170], 4); ride(low, 0); eye.copy(over(front - 100, aside + 30, 13)); },
      fly: (u) => ride(low, 4 * u), eye: (u) => over(front - 105 + 40 * u, aside + 32 - 14 * u, 14 + 5 * u), at: () => over(front + 70, aside - 5, 10),
    },
    [`${biome}-column`]: {
      words: '', seconds: 6, seat: true,
      set: () => { war(biome); fresh(); f.position.copy(over(front - 330, hot() - 60, 120)); point(over(front + 40, hot(), 5)); settle(); sim.invincible = true; },
      fly: () => strafe(),
    },
  };
};

export const SCENES = { ...land('lava'), ...land('ice'), ...land('rocky') };
