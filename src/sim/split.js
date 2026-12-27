// The third chapter's sector, "The split" (the story design, "The five sectors"): somebody has cut the memory core with the
// Starwake's crew list in two, and two couriers run with the halves, one to each navy. It is an intercept (intercept.js)
// with two couriers in open space, flown by a pilot of any side or none, the rogues' both: they part ahead of you, one to
// each side, and jump as the one clock runs out. One is enough; both can be stopped. Here are its two ways and its
// mission; the world flies it with the intercept's own director (world.js directIntercept). Its card is storycard.js's.
import { INTERCEPT_TIME } from './intercept.js';
import { routeAt } from './escort.js';

/** Whose half each courier runs with, in the order they are met: the navy it is bound for. */
export const BOUND_FOR = Object.freeze(['compact', 'hegemony']);
/** How far each runs, from where they part to its warp point… */
export const WAY_LENGTH = 1100;
/** …this far round to either side of the way you face (radians)… */
export const WAY_ROUND = (75 * Math.PI) / 180;
/** …from where you start, this far behind where they part. */
export const START_OFF = 550;
/** They warp in this far down their ways, clear of each other. */
const APART = 40;

/** The two ways for a heading `angle` (escort.js routeAt's), the way you face: `{ start, end, dir, across, length }` each, as a route's. */
export function splitWays(angle) {
  return [-WAY_ROUND, WAY_ROUND].map((round) => {
    const { dir, across } = routeAt(angle + round, 0);
    return { start: dir.clone().multiplyScalar(APART), end: dir.clone().multiplyScalar(WAY_LENGTH), dir, across, length: WAY_LENGTH - APART };
  });
}

/** Where you start for a heading `angle`: `{ pos, facing }`, behind where they part and facing it. */
export function splitStart(angle) {
  const facing = routeAt(angle, 0).dir;
  return { pos: facing.clone().multiplyScalar(-START_OFF), facing };
}

/** The sector's mission: an intercept's, of two; `won` is true from the first stopped, `done` once neither flies. */
export const splitMission = (routes, attacks) => ({
  kind: 'split', total: 2, saved: 0, done: false, won: null, left: INTERCEPT_TIME, elapsed: 0, charging: false, routes, attacks,
});
