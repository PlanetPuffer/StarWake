// What each picture of the cruisers is of. A scene is `(p, save) => …`: `p` the page (stage.js on `window.cruisers`),
// `save(name, jpeg)`. Places are the stage's own: the cruiser at its middle, forward -z.
import { seedFor } from '../../../src/gen/scene.js';

/** An empty sector under the sky of `seed` (scripts/shot-scenarios.mjs SKIES), the star `bearing` round from the bow. */
export const SKY = { dark: seedFor('belt', 4248), red: seedFor('belt', 4242), bright: seedFor('nebula', 4285), blue: 6562, teal: 5920, gold: 6691, rose: 5290 };
const empty = (p, { sky = 'rose', bearing = 0.9 } = {}) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  cruisers.clear(); cruisers.S.ships = {}; cruisers.rocks(false);
  return cruisers.stand({ bearing });
}, { seed: SKY[sky], bearing });

const SHIPS = ['vigil-a', 'vigil-b', 'bombard-a', 'bombard-b', 'trawler-a', 'trawler-b'];
/** Drafts: each ship alone, close, from four sides. */
const draft = (name) => async (p, save) => {
  console.log(name, JSON.stringify(await empty(p)), await p.evaluate((n) => { const t = cruisers.put(n); cruisers.you([0, 0, 900], [0, 0, 0]); return `${t} triangles`; }, name));
  for (const [view, eye] of Object.entries({ side: [330, 70, -30], front: [190, 80, -300], behind: [-190, 110, 330], over: [150, 330, -60] })) {
    save(`draft-${name}-${view}`, await p.evaluate(({ eye }) => cruisers.snap({ eye, look: [0, 0, 0], fov: 50 }), { eye }));
  }
};
export const SCENES = Object.fromEntries(SHIPS.map((n) => [`draft-${n}`, draft(n)]));
