// The outposts on the four hills round Cairn, at level I: the hills from high up, one bought on the build map, its plane off to Cairn, down on the
// strip and home again; in an attack a shield filled low along its strip, raiders going for it, hit and burnt; and mended. The seconds are those of
// the traffic's round: node tests/tools/cairntraffic.mjs --states outposts --when.
import { OUTPOSTS, POST_FLOOR, POST_STRIP, STRIP, STRIP_DECK, onPost } from '../../../src/gen/baseplan.js';
import { attackBase, clearAir, eye, f, fight, hour, label, moverBy, overCairn, overlay, park, ride, roundAt, run, sim, until, v } from '../kit.js';
import { leaveDock, tab, work } from './base-store.mjs';

const AWAY = () => park(v(900, 320, 900)), WEST = OUTPOSTS[0], $ = (key) => `.bm-at[data-at="${key}"]`;
/** Along and across the west outpost's strip, `up` over its ground. */
const on = (along, across, up) => { const [x, z] = onPost(WEST, along, across); return v(x, WEST.top + POST_FLOOR + up, z); };
let plane = null;
const peace = (state, h, at = 0) => { leaveDock(); overCairn(state); hour(h); AWAY(); roundAt(at); run(1); };
const SHOP = 5.8, STRIP_ON = 7;
/** Your ship's way in this attack: in from beyond the outpost, low along its strip, and on to Cairn. */
const PASS = [[-330, 95, 60], [-190, 48, 14], [-90, POST_STRIP.off, 6.5], [0, POST_STRIP.off, 6], [90, POST_STRIP.off, 9], [220, 20, 40], [420, 10, 75]];
const pass = (t) => { const k = Math.min(PASS.length - 1.001, Math.max(0, t * 0.82)), i = Math.floor(k), u = k - i, p = (j) => PASS[Math.min(PASS.length - 1, Math.max(0, j))], at = [0, 1, 2].map((n) => { const [a, b, c, d] = [p(i - 1)[n], p(i)[n], p(i + 1)[n], p(i + 2)[n]]; return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3); }); return on(...at); };
const raiders = () => fight.fliers.filter((e) => e.raid?.far && e.alive);
/** The attack, on till those who go for the west outpost are `near` it. */
const goingFor = (near) => { leaveDock(); attackBase({ how: 'outposts', posts: ['west'] }); hour(16.6); until(() => fight.wave > 0 && !fight.breath, 400); until(() => raiders().some((e) => Math.hypot(e.flight.position.x - WEST.x, e.flight.position.z - WEST.z) < near), 200); for (const e of raiders()) { e.dmg.hull = e.dmg.hullMax = 1e5; e.raid.left = 6; } };

export const SCENES = {
  hills: {
    words: 'Four hills round Cairn: a place for an outpost on each', seconds: 5, rigid: true, fov: 48, fly: AWAY,
    set() { peace('fullport', 11); clearAir(); overlay(() => { for (const { id, x, z, top } of OUTPOSTS) label(id.toUpperCase(), [x, top + 90, z], '#ffd49a'); }); },
    eye: (u) => v(-420 + 260 * u, 1250, 1760), at: () => v(0, 40, 90),
  },
  bought: {
    words: 'Bought on the build map, each by itself', seconds: SHOP, set: () => tab([[1.2, 'click', $('postwest')], [3.6, 'click', '.bm-panel .bm-do']], { posts: {}, port: { level: 2 } }),
    fly: (u) => work(SHOP, u), eye: () => eye, at: () => f.position,
  },
  stands: {
    words: 'Level I: houses, a short strip, a plane with people for Cairn', seconds: 6, rigid: true, fov: 50, fly: AWAY,
    set() { peace('outposts', 10.5, 200); plane = moverBy([-1030, 254, 256], 203); },
    eye: (u) => on(-92 + 14 * u, 78, 30 + 6 * u), at: (u) => plane().lerp(on(0, 0, 4), Math.max(0, 0.75 - 1.6 * u)),
  },
  lands: {
    words: 'Down on Cairn\'s strip, and home again', seconds: 5, rigid: true, fov: 46, fly: AWAY,
    set() { peace('outposts', 10.5, 232.5); plane = moverBy([-38, 191, 268], 245); },
    eye: () => v(-22, STRIP_DECK + 7, STRIP.z + 13), at: () => plane(),
  },
  home: {
    words: '', seconds: 4, rigid: true, fov: 50, fly: AWAY,
    set() { peace('outposts', 10.5, 283); plane = moverBy([-1030, 254, 256], 295); }, eye: () => on(-88, 58, 15), at: () => plane(),
  },
  shield: {
    words: 'In an attack: low along its lamps, once, and your shield is full', seconds: STRIP_ON, seat: true,
    set() { leaveDock(); attackBase({ how: 'outposts' }); hour(18.2); until(() => sim.time > 30, 60); sim.player.dmg.shield = 2; }, fly: (u) => ride(pass, u * STRIP_ON),
  },
  raid: {
    words: 'Raiders may go for one of them', seconds: 5.5, hud: 'comms', rigid: true, fov: 46, fly: AWAY,
    set: () => goingFor(430), eye: (u) => on(75 - 20 * u, 88, 26), at: () => { const all = raiders(); return all.length ? all.reduce((p, e) => p.add(e.flight.position), v(0, 0, 0)).divideScalar(all.length).lerp(on(-10, 0, 10), 0.35) : on(-10, 0, 10); },
  },
  burnt: {
    words: 'Ten shells and it burns. Nothing else is lost by it', seconds: 5.5, hud: 'comms', rigid: true, fov: 52, fly: AWAY,
    set() { goingFor(300); until(() => fight.broken.includes('postwest'), 90); run(1); }, eye: (u) => on(-100 + 40 * u, 105, 34 + 10 * u), at: () => on(-4, 0, 14),
  },
  mended: {
    words: 'Fixed for a quarter of its price', seconds: 4, rigid: true, fov: 50, fly: AWAY,
    set() { peace('outpostmended', 9); }, eye: (u) => on(-86 + 20 * u, 82, 30), at: () => on(0, 2, 3),
  },
};
