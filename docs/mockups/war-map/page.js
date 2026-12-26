// The page shoot.mjs opens, and what it can show: the phone sheet (every symbol, a map with four choices, the War tab) and
// the sheet of sizes, ends and sides. The strip's words are the game's own (routemodel.js).
import { cardLines } from '../../../src/ui/routemodel.js';
import { BOSS_DRAW } from '../../../src/sim/run.js';
import { choose, draw, drawShip, node, picture, say } from './map.js';
import { land } from '../../../src/ui/mapplaces.js';
import { symbolOf } from './symbols.js';
import { fly } from './flown.js';

const fonts = Promise.all(['600 22px "Chakra Petch"', '500 15px "IBM Plex Mono"', '600 22px "IBM Plex Mono"'].map((f) => document.fonts.load(f)));
const el = (style, parent, text = '') => { const e = document.createElement('div'); e.style.cssText = style; e.textContent = text; parent.appendChild(e); return e; };
const page = (width) => { document.body.style.cssText = `margin:0;width:${width}px;background:#0b0f18;color:#fff;font-family:"Chakra Petch",sans-serif`; return document.body; };

const RIVAL = { kind: 'rival', sides: ['hegemony'] }, YOURS = { kind: 'yours', sides: ['hegemony'] }, OPEN = { kind: 'open', sides: ['rogue'] }, BLOOM = { kind: 'rival', sides: ['bloom'] }, SHORE = { kind: 'border', sides: ['hegemony', 'bloom'] }, SOLO = { kind: 'solo' };
const card = (more) => ({ index: 0, environment: 'belt', planet: false, biome: null, boss: null, mix: SOLO, territory: RIVAL, capital: null, battle: null, twist: null, spaceWaves: null, ...more });
const squad = (role, wing, more = {}) => ({ mix: { kind: 'squadron', role, wing, ...more }, territory: role === 'attack' ? RIVAL : YOURS });
const KINDS = [
  card({ mix: { kind: 'battle', wing: 0 }, battle: { rival: 'hegemony' } }), card({ capital: 'bastion' }), card(squad('attack', 3, { duel: { theirs: 3 } })), card(squad('attack', 3)), card(squad('defence', 4)),
  card({ mix: { kind: 'escort', wing: 2 } }), card({ mix: { kind: 'defend', wing: 2 }, territory: YOURS }), card({ mix: { kind: 'intercept', wing: 2 } }), card({ environment: 'nebula' }), card({ territory: SHORE, environment: 'wrecks' }),
  card({ territory: BLOOM, environment: 'corona' }), card({ territory: BLOOM, capital: 'hiveark' }), card({ territory: OPEN, environment: 'ringed' }), card({ planet: true, biome: 'desert', boss: 'dreadnought', spaceWaves: 1 }), card({ ...squad('attack', 2), boss: 'arsenal' }),
];
const WORLDS = ['rocky', 'ice', 'desert', 'lava', 'ocean', 'city', 'alien'].map((biome) => card({ planet: true, biome, spaceWaves: 1 }));
const BOSSES = Object.keys(BOSS_DRAW).map((boss) => card({ boss, territory: boss === 'ghost' || boss === 'arsenal' ? OPEN : RIVAL }));

/** Symbols side by side, `across` to a row, each with its name under it: a boss's or a world's its own, else its kind over it. */
function symbols(parent, cards, across, width, { side = 'compact', high = 118, one = false } = {}) {
  const w = width / across, rows = Math.ceil(cards.length / across), h = high + (one ? 44 : 74), svg = node('svg', { width, height: rows * h, style: 'display:block' }, parent);
  cards.forEach((c, i) => {
    const s = symbolOf(c, side), x = (i % across + 0.5) * w, y = Math.floor(i / across) * h, k = Math.min(1.5, (w - 20) / s.w, (high - 14) / s.h);
    picture(s, x, y + high / 2 + 4, k, svg);
    if (!one) say(x, y + high + 26, s.kind, 28, '#ffffff', {}, svg);
    say(x, y + high + (one ? 24 : 52), s.what, one ? 25 : 21, one ? '#ffffff' : '#9fe2ff', one ? {} : { mono: true, weight: 500 }, svg);
  });
}
const FOUR = [card({ mix: { kind: 'battle', wing: 0 }, battle: { rival: 'hegemony' }, environment: 'nebula' }), card({ boss: 'dreadnought', environment: 'wrecks' }), card({ boss: 'stormfort', environment: 'corona' }), card({ planet: true, biome: 'alien', territory: BLOOM, spaceWaves: 2 })];
/** A run's view with other cards on its last warp. */
const flownTo = (cards, more) => { const v = fly({ line: 18, ...more }); return { ...v, cards, on: 0, seed: v.seed }; };
const mapBox = (parent, w, h, view, scale = 1) => { const box = el(`position:relative;width:${w * scale}px;height:${h * scale}px;overflow:hidden`, parent), inner = el(`position:absolute;width:${w}px;height:${h}px;transform-origin:0 0;transform:scale(${scale})`, box); return draw(inner, w, h, view); };

/** The strip's lines by kind, as the game has them; one that had only its icon in colour has its words in it. */
const LINES = { incursion: '#00d0b0', planet: '#ffb24a', boss: '#ff5a4a', attacker: '#ff5a4a', capital: '#ff5a4a', finale: '#c4a2ff', twist: '#c4a2ff', battle: '#c4a2ff', reward: '#6ff3ff', stake: '#6ff3ff', squadron: '#8fbcff', wing: '#8fbcff', objective: '#8fbcff', yourcapital: '#8fbcff' };

/** The whole warp screen in a window `W` by `H`, as the page's rules would lay it out. */
function screen(parent, W, H, view, label) {
  const box = el(`position:relative;width:${W}px;height:${H}px;overflow:hidden;background:url(tunnel.jpg) center / cover;outline:1px solid #2a3850`, parent), wide = W > 1100, slim = W <= 600;
  const w = slim ? W - 32 : Math.round(Math.max(Math.min(560, W - 32), Math.min(960, W - 32 - (wide ? 266 : 0), (H - 232) * (16 / 9)))), h = Math.round(slim ? w * (4 / 3) : Math.max(360, (w * 9) / 16)), left = (W - w - (wide ? 266 : 0)) / 2, y = slim ? 78 : 74;
  const words = 'position:absolute;left:12px;right:12px;text-align:center;text-shadow:0 0 6px #000,0 0 3px #000;';
  el(`${words}top:${slim ? 14 : 20}px;font-weight:600;font-size:15px;letter-spacing:.3em`, box, slim ? 'SECTOR 7 · CHOOSE' : 'SECTOR 7 · CHOOSE YOUR ROUTE');
  el(`${words}top:${slim ? 38 : 46}px;font:500 12px "IBM Plex Mono";letter-spacing:.12em;color:#9fe2ff`, box, `WAR · LORRICK VERGE · LINE ${view.line < 0 ? '−' : '+'}${Math.abs(view.line)} OF 100 · RUN 5 · +3 PENDING`);
  const at = el(`position:absolute;left:${left}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden;outline:1px solid rgba(159,226,255,.32)`, box), got = draw(at, w, h, view);
  if (wide) { const shop = el(`position:absolute;left:${left + w + 16}px;top:${y}px;width:250px;padding:12px 14px;box-sizing:border-box;background:rgba(6,12,22,.82);outline:1px solid rgba(159,226,255,.32);display:grid;gap:8px;font:600 12px "Chakra Petch"`, box); for (const t of ['WARP SHOP', 'CREDITS 1,240', 'REPAIR KIT · 190', 'WING BEACON · 315', 'DECOY · 150', 'SCANNER PULSE · 150']) el(`padding:${t.includes(' · ') ? '11px 10px;outline:1px solid rgba(159,226,255,.32)' : '0'};letter-spacing:.1em`, shop, t); }
  const strip = el(`position:absolute;left:${left}px;top:${y + h + 10}px;width:${w}px;box-sizing:border-box;padding:10px 16px;background:rgba(6,12,22,.82);outline:1px solid rgba(159,226,255,.32);display:grid;grid-template-columns:repeat(${slim ? 1 : 2},1fr);gap:5px 20px;font:600 13px "Chakra Petch";letter-spacing:.12em`, box);
  for (const l of cardLines(view.cards[view.on], 7, view.side !== null)) el(`color:${LINES[l.kind] ?? '#e6edf7'}`, strip, l.text);
  if (!slim) el(`${words}bottom:14px;font:500 11px "IBM Plex Mono";letter-spacing:.14em;color:#9fe2ff`, box, `CLICK A DESTINATION OR PRESS 1–${view.cards.length}`);
  el('position:absolute;left:0;top:0;padding:2px 8px;background:#fff;color:#000;font:600 15px sans-serif', box, label);
  return got;
}

/** Placing measured on `runs` runs of 12 warps for a pilot of `side`, the line at `line` from that side, on a map `w` by `h`, with a fifth thing in open space if `five`: how many warps have full-size pictures, the smallest, how many fell to two by two or have two choices over each other, the milliseconds, and how many of the last three sectors' dots show. */
async function measure({ side, line, w, h, runs = 60, five = false }) {
  await fonts;
  const out = { warps: 0, full: 0, least: 1, grid: 0, over: 0, ms: 0, worst: 0, dots: 0 }, box = el(`position:relative;width:${w}px;height:${h}px`, document.body);
  let late = 0;
  for (let seed = 1; seed <= runs; seed++) for (const { got, ms, ...v } of fly({ seed, side, line, w, h, sectors: 13, perks: seed % 2, more: five ? [card({ territory: OPEN, planet: true, biome: 'ocean', spaceWaves: 1 })] : [] }).states.slice(0, -1)) {
    const small = Math.min(...got.map((c) => c.small));
    out.warps += 1; out.full += small === 1; out.least = Math.min(out.least, small); out.ms += ms; out.worst = Math.max(out.worst, ms);
    out.grid += got.some((c) => c.nofit);
    out.over += got.some((a, i) => got.slice(0, i).some((b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 10 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 8));
    if (seed <= 15 && v.trail.length > 4) { late += 1; box.replaceChildren(); draw(box, w, h, { ...v, on: 0 }); out.dots += box.querySelectorAll('.flown').length; }
  }
  box.remove();
  return { ...out, full: Math.round((100 * out.full) / out.warps), ms: +(out.ms / out.warps).toFixed(1), worst: Math.round(out.worst), dots: +(out.dots / late).toFixed(2) };
}

window.maps = {
  measure,
  fly, choose, land, symbolOf, draw, fonts, drawShip,
  /** Any views `[{ w, h, view }]`, `across` to a row. */
  async show(views, across = 1) {
    await fonts;
    document.body.style.cssText = `margin:0;background:#04060c;display:grid;grid-template-columns:repeat(${across},max-content);gap:10px`;
    for (const { w, h, view } of views) mapBox(document.body, w, h, view);
  },
  async sheet() {
    await fonts;
    const W = 1400, body = page(W), title = (t) => el('height:62px;line-height:62px;padding-left:20px;font-size:36px;font-weight:600', body, t);
    title('Choosing your route');
    mapBox(body, 960, 540, flownTo(FOUR, { seed: 2, sectors: 5 }), W / 960);
    title('Every kind of choice');
    symbols(body, KINDS, 5, W);
    title('Landings');
    symbols(body, WORLDS, 7, W, { one: true });
    title('Bosses');
    symbols(body, BOSSES, 6, W, { one: true });
    title('The War tab in the hangar');
    mapBox(body, 960, 430, { ...fly({ seed: 6, line: 18, sectors: 1 }), cards: null, trail: null, from: 6 }, W / 960);
  },
  /** A Hegemony pilot's map: choosing, and the War tab. */
  async hegemony() {
    await fonts;
    const W = 1400, body = page(W), title = (t) => el('height:62px;line-height:62px;padding-left:20px;font-size:36px;font-weight:600', body, t), foe = { kind: 'rival', sides: ['compact'] };
    title('A Hegemony pilot choosing a route');
    mapBox(body, 960, 540, flownTo([card({ mix: { kind: 'battle', wing: 0 }, battle: { rival: 'compact' }, territory: foe }), card({ ...squad('attack', 3), territory: foe }), card({ boss: 'carrier', territory: foe }), card({ planet: true, biome: 'alien', territory: BLOOM, spaceWaves: 2 })], { seed: 3, side: 'hegemony', sectors: 6 }), W / 960);
    title('Their War tab');
    mapBox(body, 960, 430, { ...fly({ seed: 6, side: 'hegemony', line: 18, sectors: 1 }), cards: null, trail: null, from: -6 }, W / 960);
  },
  async sizes() {
    await fonts;
    const body = page(2030);
    body.style.cssText += ';display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start';
    const v = (more, cards) => { const r = fly({ line: 0, sectors: 6, ...more }); return { ...r, cards: cards ?? r.cards, on: 0 }; }, three = [FOUR[1], FOUR[2], FOUR[0]];
    screen(body, 1280, 720, v({ seed: 2, line: 18, w: 868, h: 488, sectors: 5 }, FOUR), '1280 × 720');
    screen(body, 375, 812, v({ seed: 2, line: 18, w: 343, h: 457, sectors: 5 }, FOUR), '375 × 812');
    { const box = el('position:relative', body); mapBox(box, 343, 257, { ...fly({ seed: 6, line: 18, w: 343, h: 257, sectors: 1 }), cards: null, trail: null, from: 6 }); el('position:absolute;left:0;top:0;padding:2px 8px;background:#fff;color:#000;font:600 15px sans-serif', box, 'War tab, 375 wide'); }
    for (const [more, cards, label] of [
      [{ seed: 3, line: 99 }, three, 'The line at the rival\'s end'], [{ seed: 8, line: -99 }, [card({ ...squad('defence', 3) }), card({ ...squad('defence', 2), planet: true, biome: 'city', spaceWaves: 1 }), card({ capital: 'bastion' })], 'The line at your end'],
      [{ seed: 4, side: 'hegemony', line: 30 }, null, 'A Hegemony pilot'], [{ seed: 9, side: 'bloom', line: 20 }, [card({ territory: { kind: 'yours', sides: ['compact'] }, mix: { kind: 'squadron', role: 'defence', wing: 0 }, planet: true, biome: 'alien', spaceWaves: 1 }), card({ territory: { kind: 'border', sides: ['compact', 'hegemony'] }, environment: 'wrecks' })], 'A Bloom pilot'],
    ]) { const box = el('position:relative', body); mapBox(box, 960, 540, { ...v(more, cards), met: more.side === 'hegemony' ? [{ sector: 5, name: 'ANVIL' }, { sector: 6, name: 'KILN' }] : [] }); el('position:absolute;left:0;top:0;padding:2px 10px;background:#fff;color:#000;font:600 18px sans-serif', box, label); }
  },
};
