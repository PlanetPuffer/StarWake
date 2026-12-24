// What each picture of the Arsenal and the Ghost is of. A scene is `(p, save) => …`: `p` the page (stage.js on
// `window.warships`), `save(name, jpeg)`. Places are the stage's own: the warship at its middle, forward -z.
import { seedFor } from '../../../src/gen/scene.js';

const SKY = { dark: seedFor('belt', 4248), red: seedFor('belt', 4242), bright: seedFor('nebula', 4285), blue: 6562, teal: 5920, gold: 6691, rose: 5290 };
export const empty = (p, { sky = 'blue', bearing = 0.9 } = {}) => p.evaluate(({ seed, bearing }) => {
  starwake.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed });
  starwake.loop.setPaused(true);
  starwake.sim.invincible = true;
  warships.clear(); warships.S.ships = {}; warships.rocks(false);
  return warships.stand({ bearing });
}, { seed: SKY[sky], bearing });
export const snap = (p, view) => p.evaluate((v) => warships.snap(v), view);

/** `[eye, look, your ship's place, where it looks]` for each of the three views, by how long the ship is (232). */
const VIEWS = {
  front: { eye: [150, 72, -215], look: [-4, 0, -8], me: [104, 42, -158], to: [0, 0, 0] },
  side: { eye: [252, 34, 0], look: [0, 4, 0], me: [150, -34, 24], to: [0, -20, -60] },
  behind: { eye: [-140, 84, 208], look: [6, 0, 10], me: [-98, 46, 142], to: [0, 0, 0] },
};
const look = (name, sky) => async (p, save) => {
  for (const [view, { eye, look: to, me, to: aim }] of Object.entries(VIEWS)) {
    await empty(p, { sky, bearing: view === 'behind' ? -2.5 : view === 'side' ? 1.1 : 0.9 });
    const made = await p.evaluate(({ name, me, aim }) => { const m = warships.put(name); warships.you(me, aim, 20); return m; }, { name, me, aim });
    if (view === 'front') console.log(name, JSON.stringify(made));
    save(`${name}-${view}`, await snap(p, { eye, look: to, fov: 34 }));
  }
};
export const SCENES = Object.fromEntries([['arsenal-a', 'rose'], ['arsenal-b', 'rose'], ['ghost-a', 'blue'], ['ghost-b', 'blue']].map(([n, sky]) => [`look-${n}`, look(n, sky)]));
