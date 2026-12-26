// Runs to try the war map with (warmap.js), apart from the page: the game's own route cards, dealt from a seed and one picked at
// each warp, no fight flown. Used by the war map's tests (tests/warroute.test.js and others) and tests/tools/mapfit.mjs.
import { createRng, hashSeed } from '../src/core/rng.js';
import { createRun, routeCards } from '../src/sim/run.js';
import { land, lineOn, markOf } from '../src/ui/mapplaces.js';
import { choose, trailOf } from '../src/ui/warmap.js';

/** How wide a text is, near enough, apart from the page: no letter of the display font is wider on average, and the other has one width. */
export const textWidth = (text, size, mono = false) => text.length * size * (mono ? 0.6 : 0.56);
/** A route card or a run's sector with nothing on it, but `more`. */
export const card = (more) => ({ index: 0, environment: 'belt', planet: false, biome: null, boss: null, mix: { kind: 'solo' }, territory: { kind: 'rival', sides: ['hegemony'] }, capital: null, battle: null, twist: null, spaceWaves: null, ...more });

/**
 * Every warp of run `seed` for `side` with the line at `line` from that side, to `sectors`, on a map `w` by `h`: the views the
 * warp screen would draw (frontmapmodel.js routeMapView), the route's `cards` on each (and `more`), with the choices as `placed`, how
 * long that took (`ms`) and the land (`L`). `long`: how wide a text is (warmap.js choose).
 */
export function flown({ seed, side = 'compact', line = 0, sectors = 12, w = 960, h = 540, campaign = 7, front = 'Lorrick Verge', extra = 0, more = [], long = textWidth }) {
  const near = side === 'hegemony' ? 'hegemony' : 'compact', L = land(w, h, lineOn(line, near), side), rng = createRng(hashSeed(seed, 'picks')), warps = [];
  let run = createRun(seed, [], 'wayfarer', side, {}, side === 'compact' || side === 'hegemony' ? line : null), way = [];
  for (;;) {
    const dealt = routeCards(run, { routeExtra: extra }), cards = [...dealt, ...more];
    const view = { side, near, far: near === 'compact' ? 'hegemony' : 'compact', aligned: near === side, line, from: null, pending: null, seed: campaign, runSeed: seed, name: front, marks: [], way, leaving: run, cards, sector: run.sector };
    const at = performance.now(), trail = trailOf(view, L, long), placed = choose(cards, L, { ...view, trail }, long), ms = performance.now() - at;
    warps.push({ ...view, trail, placed, ms, L });
    if (run.sector >= sectors) return warps;
    const i = rng.int(0, dealt.length - 1), next = dealt[i];
    way = [...trail.slice(1), markOf(placed[i], L)];
    run = { ...run, ...next, sector: run.sector + 1, route: [...run.route, next.index], lastPlanet: run.planet ? run.sector : run.lastPlanet, lastBattle: next.battleOffered ? run.sector + 1 : run.lastBattle, capitalRaids: run.capitalRaids + (next.capital && next.capital !== 'hiveark' ? 1 : 0) };
  }
}

/** Gives the stand-in page (domkit.js) a pen, so that warmap.js can measure its texts there: as wide as textWidth says. */
export function installPen() {
  document.documentElement = document.body;
  globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => name });
  const create = document.createElement;
  document.createElement = (tag) => {
    const e = create(tag);
    if (tag === 'canvas') e.getContext = () => ({ font: '', measureText(text) { return { width: textWidth(text, parseFloat(this.font.split(' ')[1]), this.font.includes('mono')) }; } });
    return e;
  };
}
