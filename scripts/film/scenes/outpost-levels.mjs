// The outposts round Cairn at levels II to IV: what each brings, one improved on the build map; in an attack its ships rising from their pads,
// its guns at the raiders that come for it, seen from near; its top level lost and what is under it standing; and the last one by night.
import { OUTPOSTS, POST_FLOOR, POST_PADS, onPost } from '../../../src/gen/baseplan.js';
import { attackBase, eye, f, fight, hour, overCairn, park, run, sim, until, v } from '../kit.js';
import { leaveDock, tab, work } from './base-store.mjs';

const AWAY = () => park(v(900, 320, 900)), WEST = OUTPOSTS[0], $ = (key) => `.bm-at[data-at="${key}"]`;
/** Along and across the west outpost's strip, `up` over its ground. */
const on = (along, across, up) => { const [x, z] = onPost(WEST, along, across); return v(x, WEST.top + POST_FLOOR + up, z); };
const peace = (state, h) => { leaveDock(); overCairn(state); hour(h); AWAY(); run(1); };
/** An attack on a base with all four at `state`, on till `when`. */
const attacked = (state, h, when, most = 400) => { leaveDock(); attackBase({ how: state, posts: ['west'] }); hour(h); sim.invincible = true; until(when, most); };
const raiders = () => fight.fliers.filter((e) => e.raid?.far && e.alive), by = (e) => e.flight.position.distanceTo(on(0, 0, 40));
const level = (n, words, from, to) => ({ words, seconds: 5.5, rigid: true, fov: 50, fly: AWAY, set() { peace(`outposts${n}`, 10.5); }, eye: (u) => on(...from.map((a, i) => a + (to[i] - a) * u)), at: () => on(4, -6, 6) });
let rising = null;

export const SCENES = {
  two: level(2, 'Level II: two flak guns, a greenhouse, a shed', [84, 78, 40], [58, 88, 34]),
  three: level(3, 'Level III: a watch tower, a flak battery, a ship of its own', [112, 70, 46], [88, 84, 38]),
  four: level(4, 'Level IV: a wall, a second battery, a second ship', [-104, 88, 60], [-70, 100, 46]),
  bought: {
    words: 'Improved on the build map', seconds: 5.5, set: () => tab([[1, 'click', $('postwest')], [3.6, 'click', '.bm-panel .bm-do']], { posts: { west: { level: 2 }, east: { level: 1 } }, port: { level: 2 } }),
    fly: (u) => work(5.5, u), eye: () => eye, at: () => f.position,
  },
  rise: {
    words: 'As the first dropship sets out, its ship goes up', seconds: 6.5, rigid: true, fov: 50, fly: AWAY,
    set() { attacked('outposts4', 9, () => fight.ships.ships.some((w) => w.home?.x === WEST.x), 60); rising = fight.ships.ships.find((w) => w.home?.x === WEST.x); },
    eye: (u) => on(92 - 14 * u, 66, 15), at: (u) => (rising?.flight.position.clone() ?? on(...POST_PADS[0].at, 4)).lerp(on(60, 0, 20), 0.35),
  },
  guns: {
    words: 'Its guns wake when an enemy flies near', seconds: 8.5, hud: 'comms', rigid: true, fov: 64, fly: AWAY,
    set() { attacked('outposts4', 16.4, () => raiders().some((e) => by(e) < 520)); }, eye: (u) => on(66 - 20 * u, 96, 40), at: () => on(-26, -60, 38),
  },
  lost: {
    words: 'Ten shells break its top level alone: it works on as level III', seconds: 6, hud: 'comms', rigid: true, fov: 54, fly: AWAY,
    set() { attacked('outposts4', 16.4, () => { for (const { ship } of fight.postGuns.all) ship.ai.quarry = null; if (fight.posts.undecided && raiders().length) for (const e of raiders()) e.dmg.hull = e.dmg.hullMax; return fight.broken.includes('postwest'); }); run(1.2); },
    eye: (u) => on(-104 + 36 * u, 84, 52), at: () => on(-8, -14, 8),
  },
  night: { ...level(4, 'And by night', [96, 84, 40], [60, 98, 34]), seconds: 4.5, set() { peace('outposts4', 23); } },
};
