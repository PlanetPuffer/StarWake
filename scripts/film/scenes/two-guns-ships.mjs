// The two guns beside every ship you fly, from your seat, the wingman drone out, the Switchblade's blades open and folded: for where they
// stand beside a ship (src/gen/shipkit/gunberth.js). For `--stills`, a row a ship.
import { inShip, f, run, sector, sim, sw } from '../kit.js';

const STORY = { heard: 12, done: 3, rank: 6, opened: 0, openedIn: 0, waiting: [], relic: 'twoguns' };
const SHIPS = ['wayfarer', 'interceptor', 'tendership', 'nightjar', 'ironclad', 'gunship', 'grafter', 'shepherd', 'switchblade', 'mattock', 'starwake'];
const seat = (id) => ({
  words: id, seconds: 2, seat: true,
  set: () => {
    inShip(id, { modules: ['drone'] });
    sector(6, { sectorSeed: 5, mix: { kind: 'solo', wing: 0 }, voyage: STORY });
    alone(4);
  },
  fly: (u) => { alone(); f.throttle = 1; sw.input.boost = u > 0.45; },
});
function alone(seconds = 0) {
  for (const e of sim.enemies) if (!e.friendly) e.alive = false;
  const drone = sim.player.modules.find((m) => m.id === 'drone');
  if (drone) drone.active = 6;
  if (seconds > 0) { run(0.2); alone(seconds - 0.2); }
}
export const SCENES = Object.fromEntries(SHIPS.map((id) => [id, seat(id)]));
