// The armies of a battle on a planet's ground as the encounters tab knows them: the battle itself, and each of its units that nothing else has a page for.
import { fieldPaint } from '../gen/palettes.js';
import { onField } from '../gen/shipkit/vehicles.js';
import { planVehicle } from '../gen/shipplan.js';
import { createDamageable } from './damage.js';
import { BUNKER, LARGER } from './groundwar.js';
import { VEHICLES } from './vehicles.js';
import { CRAWLER } from './warcrawler.js';

/** The page of the battle. */
export const FRONT_PAGE = 'frontline';
/** Each page's vehicles as they are staged (vehicles.js kinds): the battle's a squad. */
export const WAR_UNITS = Object.freeze({ [FRONT_PAGE]: ['tank', 'flaktank', 'tank'], bunker: ['bunker'], shieldvehicle: ['shield'], greatrockets: ['greatrockets'], arcgun: ['arcgun'], commandcrawler: ['crawler'] });
const PAGE_OF = new Map(Object.entries(WAR_UNITS).filter(([id]) => id !== FRONT_PAGE).map(([id, [kind]]) => [kind, id]));
/** The page of a vehicle drawn as `design` (`hegemony field-shield`), or null: a tank has none of its own. */
export const unitPage = (design) => PAGE_OF.get(design?.split(' ').at(-1).replace('field-', '')) ?? null;

/** What one of `kind` takes before the sector's scale: the first of a page's. */
export const unitHull = (id) => ({ bunker: BUNKER, crawler: CRAWLER }[WAR_UNITS[id][0]] ?? VEHICLES[WAR_UNITS[id][0]]).hull;

/** Page `id`'s vehicles of `side` stood on `sim`'s bare ground, side by side, their looks drawn from `rng`. */
export function stageUnits(sim, id, side, rng) {
  WAR_UNITS[id].forEach((kind, i, all) => {
    const e = sim.spawnGround('vehicle', (i - (all.length - 1) / 2) * APART, 0, rng.int(0, 0xffffffff), { objective: false, side, yaw: TURNED, body: planVehicle(rng, side, onField(side, kind), LARGER), paint: fieldPaint(side) });
    e.dmg = createDamageable({ hull: unitHull(id), shield: 0 });
  });
}
const APART = 34, TURNED = Math.PI * 0.8;
