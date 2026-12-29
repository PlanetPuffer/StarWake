// The armies of a battle on a planet's ground as the encounters tab knows them: the battle itself, and each of its units that nothing else has a page for.
import { fieldPaint } from '../gen/palettes.js';
import { onField } from '../gen/shipkit/vehicles.js';
import { planVehicle } from '../gen/shipplan.js';
import { createDamageable } from './damage.js';
import { FRONT_PLACES, FRONT_WIN, frontPay } from './fronts.js';
import { BUNKER, LARGER } from './groundwar.js';
import { VEHICLES } from './vehicles.js';
import { CRAWLER } from './warcrawler.js';
import { WORTH, worthOf } from './warend.js';
import { SQUAD, forcesOf } from './warforces.js';

/** The page of the battle. */
export const FRONT_PAGE = 'frontline';
/** Each page's vehicles as they are staged (vehicles.js kinds): the battle's a squad. (A site's concrete cover is the `bunker` of gen/sites.js.) */
export const WAR_UNITS = Object.freeze({ [FRONT_PAGE]: ['tank', 'flaktank', 'tank'], postbunker: ['bunker'], shieldvehicle: ['shield'], greatrockets: ['greatrockets'], arcgun: ['arcgun'], commandcrawler: ['crawler'] });
const PAGE_OF = new Map(Object.entries(WAR_UNITS).filter(([id]) => id !== FRONT_PAGE).map(([id, [kind]]) => [kind, id]));
/** The page of a vehicle drawn as `design` (`hegemony field-shield`), or null: a tank has none of its own. */
export const unitPage = (design) => PAGE_OF.get(design?.split(' ').at(-1).replace('field-', '')) ?? null;

/** What one of `kind` takes before the sector's scale: the first of a page's. */
export const unitHull = (id) => ({ bunker: BUNKER, crawler: CRAWLER }[WAR_UNITS[id][0]] ?? VEHICLES[WAR_UNITS[id][0]]).hull;

/** What page `id` pays, in points, in the attacks of sector `k`: the battle all of it, a unit its share of their force. */
export function unitPoints(id, k) {
  if (id === FRONT_PAGE) return 10 * frontPay(k);
  const { theirs, drops } = forcesOf('attack', k), [, , posts] = FRONT_PLACES.attack, sum = (list) => list.reduce((n, of) => n + of, 0);
  const force = SQUAD * sum(theirs) + WORTH.dropship * sum(theirs.map((squads, w) => (w > 0 ? Math.min(squads, drops?.theirs ?? 0) : 0))) + posts * (WORTH.gun + WORTH.bunker);
  return Math.round((10 * frontPay(k) * (1 - FRONT_WIN) * worthOf(WAR_UNITS[id][0])) / force);
}

/** Page `id`'s vehicles of `side` stood on `sim`'s bare ground, side by side, their looks drawn from `rng`. */
export function stageUnits(sim, id, side, rng) {
  WAR_UNITS[id].forEach((kind, i, all) => {
    const e = sim.spawnGround('vehicle', (i - (all.length - 1) / 2) * APART, 0, rng.int(0, 0xffffffff), { objective: false, side, yaw: TURNED, body: planVehicle(rng, side, onField(side, kind), kind === 'bunker' ? 1 : LARGER), paint: fieldPaint(side, kind) });
    e.dmg = createDamageable({ hull: unitHull(id), shield: 0 });
  });
}
const APART = 34, TURNED = Math.PI * 0.8;
