// What each choice of a route is on the war map: its kind and what it is in words, and its picture, out of the traced ships
// (mapshapes.js) and flat worlds. Pure: a card in, words and pieces out.
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { CAPITALS } from '../sim/capitalraid.js';
import { bossSector } from '../sim/run.js';
import { BOSS_NAMES, CAPITAL_NAMES } from './messages.js';
import { BASE_NAME } from '../sim/base.js';
import { isBaseFight } from '../sim/baseattack.js';
import { SIDES } from '../sim/sides.js';
import { FRONT_PLACES, FRONT_WORDS } from '../sim/fronts.js';
import { rogueHeld } from '../sim/territory.js';
import { attackName } from './routemodel.js';
import { SHAPES } from './mapshapes.js';

/** A side's two tones on the map, its body's and what the light strikes, the same whoever looks at it; you are white. */
export const TONES = { compact: ['#4f86d6', '#a9ccff'], hegemony: ['#b87a62', '#f3c1a9'], bloom: ['#159a86', '#8ff0dd'], rogue: ['#a3903f', '#f0e08c'], you: ['#9db4cc', '#ffffff'] };
/** A world by its ground: its colour, its shade, its one mark and the mark's colour. */
export const WORLDS = {
  rocky: ['#a08c7c', '#6f5f54', 'spots', '#c4b2a2'], ice: ['#a9d3ee', '#6d9fc4', 'cap', '#f4fbff'], desert: ['#dcae68', '#a97d42', 'band', '#f2d29b'], lava: ['#5a4248', '#3a2a30', 'cracks', '#ff8a4c'],
  compact: ['#3a70bb', '#254f8c', 'sea', '#6a9bdb'], hegemony: ['#9c6552', '#6d4538', 'ring', '#bd8b78'], // no ground of a landing: a world of the side's own
  forest: ['#4f7a44', '#31532f', 'sea', '#7fae66'],
  ocean: ['#3f8fce', '#2a659c', 'sea', '#8fd0f2'], city: ['#66749a', '#444f70', 'lights', '#ffe2a0'], alien: ['#1f8a7c', '#125a55', 'spots', '#8ff0dd'], gas: ['#b98a5e', '#7a543f', 'belts', '#f2e2c6'],
  shore: ['#4f9fc8', '#4a5fa8', 'sea', '#e6c4b4'],
};
const WORLD_NAMES = { rocky: 'Rocky world', forest: 'Forest world', ice: 'Ice world', desert: 'Desert world', lava: 'Lava world', ocean: 'Ocean world', city: 'City world', alien: 'Alien world', gas: 'Gas giant', shore: 'The Breaking Shore' };
/** The same beside a boss's name, where there is room for a word. */
const besideBoss = (biome) => (biome === 'shore' ? 'Shore' : WORLD_NAMES[biome].replace(' world', ''));
const LIVING = new Set(['devilfish', 'ovarch', 'hiveark']); // the Bloom's own, whoever holds the sector
/** A name as the HUD has it (`STORM FORT`), as the map writes it: `Storm Fort`. */
const plain = (name) => name.toLowerCase().replace(/(^| )[a-z]/g, (c) => c.toUpperCase());

/** Shape `name` so that it fits `w` by `h` with its middle at (x, y), its bow to the right, or `back`: to the left. */
const ship = (name, tone, x, y, w, h = w, back = false) => {
  const s = SHAPES[name], k = Math.min(w / s.w, h / s.h);
  return { ship: name, tone, x, y, w: s.w * k, h: s.h * k, back };
};
/** The Gate face on: six arcs of a ring, a horn standing off every other one and a swallowed ship lying along each between, its hole dark. Flat shapes in the Bloom's tones. */
const GATE_RING = Array.from({ length: 6 }, (_, i) => {
  const at = (r, q) => { const a = ((i + q) * Math.PI) / 3; return `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; };
  const arc = `M${at(41, 0.05)}A41 41 0 0 1 ${at(41, 0.95)}L${at(28, 0.93)}A28 28 0 0 0 ${at(28, 0.07)}Z`;
  const on = i % 2 ? `M${at(41, 0.36)}L${at(56, 0.5)}L${at(41, 0.64)}Z` : `M${at(37, 0.12)}L${at(47, 0.3)}L${at(47, 0.72)}L${at(38, 0.9)}L${at(35, 0.5)}Z`;
  return [{ path: arc, fill: TONES.bloom[0], x: 0 }, { path: on, fill: TONES.bloom[1], x: 0 }];
}).flat();
/** Your base: its tower over the town, on its rock. Flat shapes, each a path and its colour. */
const BASE = [
  ['M-47 6L46 6L38 15L29 17L22 33L8 31L-2 38L-15 32L-24 34L-33 17L-43 14Z', '#6d6377'], ['M-47 6L46 6L38 11L-40 11Z', '#8f8299'],
  ['M-37 6V-3H-27V-9H-16V-4H-9V6ZM9 6V-6H18V-12H28V-2H36V6Z', '#c9bcc4'], ['M-15 6V-1L-9 -6H9L15 -1V6Z', '#efe6da'],
  ['M-5 -5L-8 -24L0 -42L8 -24L5 -5Z', '#efe6da'], ['M0 -30A5 7 0 0 1 0 -14A5 7 0 0 1 0 -30Z', '#ffb27a'], ['M-15 6V3H15V6ZM-37 -3V-5H-27V-3ZM18 -12V-14H28V-12Z', '#e48fb0'],
].map(([path, fill]) => ({ path, fill, x: 0 }));
/** What of it wears the attacker's colours while one is coming: by its own, which of TONES. */
const WORN = Object.freeze({ '#c9bcc4': 0, '#ffb27a': 1, '#e48fb0': 1 }), BLOOM_WEAR = ['#8f3f80', '#86e010']; // (the Bloom's: plum and acid green, as its ships that come)
/** The rogues' mark on a plate, as every ship of theirs bears it (sidemarks.js), at the upper corner of a picture about (x, y). */
const rogueMark = (x, y) => [
  { path: `M${x} ${y - 17}L${x + 17} ${y}L${x} ${y + 17}L${x - 17} ${y}Z`, fill: '#14130c', x: 0 },
  { path: `M${x - 8} ${y - 5}L${x - 5} ${y - 8}L${x} ${y - 3}L${x + 5} ${y - 8}L${x + 8} ${y - 5}L${x + 3} ${y}L${x + 8} ${y + 5}L${x + 5} ${y + 8}L${x} ${y + 3}L${x - 5} ${y + 8}L${x - 8} ${y + 5}L${x - 3} ${y}Z`, fill: '#fff020', x: 0 },
];
/** `n` fighters flying as a wing about (x, y). */
const VEE = [[14, 0], [-10, -20], [-10, 20], [-34, 0]], FIVE = [...VEE.slice(0, 3), [-34, -20], [-34, 20]];
const wing = (name, tone, n, x, y, size, back = false) => (n > 4 ? FIVE : VEE).slice(0, n).map(([dx, dy]) => ship(name, tone, x + (back ? -dx : dx) * (size / 30), y + dy * (size / 30), size, size, back));
/** The Swarm: its drones in a ball, thinner to its edge. */
const SWARM = Array.from({ length: 22 }, (_, i) => { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 22); return [Math.cos(a) * r * 60, Math.sin(a) * r * 32]; });
/** The Carrier's ships on its deck, drawn larger than they are so that they show: shares of its length and its beam. */
const DECK = [[-0.3, -0.16], [-0.12, 0.18], [0.06, -0.16], [0.24, 0.18]];
/** Boss `id` in `tone`, its middle at (x, y), to fit `w` by `h`: a list of pieces. */
function boss(id, tone, x, y, w, h) {
  if (id === 'droneswarm') return SWARM.map(([dx, dy]) => ship('drone', tone, x + (dx * w) / 140, y + (dy * h) / 72, w / 9, w / 9, true));
  const hull = ship(id, tone, x, y, w, h, true);
  if (id !== 'carrier') return [hull];
  const raider = `raider-${tone === 'compact' || tone === 'rogue' ? tone : 'hegemony'}`, size = 0.115 * hull.w;
  return [hull, ...DECK.map(([a, b]) => ({ ...ship(raider, tone, x + a * hull.w, y + b * hull.h, size, size, true), dark: true }))];
}

/**
 * Choice `card` (or the run's sector) for a pilot of `side` (null: of none): `{ kind, what, w, h, pieces }`, its picture `w` by `h` about its
 * middle. One thing decides the kind, the first that holds; its boss, its world and its wing are drawn whatever it is.
 * The Compact's ships fly to the right and the Hegemony's to the left, whoever looks at them, as their grounds lie.
 */
function pictureOf(card, side) {
  if (card.known) return { kind: attackName(card.known), what: `${SIDES[card.known.by].short} attack`, w: 96, h: 82, pieces: BASE.map((p) => (p.fill in WORN ? { ...p, fill: (card.known.by === 'bloom' ? BLOOM_WEAR : TONES[card.known.by])[WORN[p.fill]] } : p)) };
  if (card.yourBase || isBaseFight(card.mix)) return { kind: BASE_NAME, what: 'Your base', w: 96, h: 82, pieces: BASE };
  const { mix, territory: t, planet, biome, capital, battle, environment } = card, foe = t.sides[0], own = Object.hasOwn(CAPITALS, side ?? '') ? side : null;
  const border = t.kind === 'border' && mix.kind === 'solo' && !capital && !battle;
  const turned = border ? foe === 'hegemony' || t.sides[1] === 'compact' : own ? own === 'hegemony' : foe === 'compact'; // drawn below as a Compact pilot sees it
  const has = bossSector(card) ? card.boss : null;
  const incursion = t.kind === 'rival' && foe === 'bloom', wingmen = mix.kind === 'squadron' ? mix.wing : 0;
  const raiders = (who) => (who === 'bloom' ? 'creature' : `raider-${who}`), what = [planet && WORLD_NAMES[biome], has && plain(BOSS_NAMES[has])].filter(Boolean);
  const say = (kind, w, h, pieces, words = what.length > 1 ? `${besideBoss(biome)} · ${plain(BOSS_NAMES[has])}` : what[0] ?? ENVIRONMENT_NAMES[environment]) => ({ kind, what: words, w, h, pieces: turned ? pieces.map((p) => ({ ...p, x: -p.x, back: !p.back })) : pieces });
  if (battle) return say('Fleet battle', 246, 58, [ship(CAPITALS[side], own, -65, 0, 116, 58), ship(CAPITALS[battle.rival], foe, 65, 0, 116, 58, true)], plain(CAPITAL_NAMES[CAPITALS[battle.rival]]));
  if (capital) return say(incursion ? 'Incursion' : 'Raid', 160, 66, [ship(capital, foe, 0, 0, 160, 66, true)], plain(CAPITAL_NAMES[capital]));
  if (mix.duel) {
    const pieces = [...wing(`raider-${own}`, own, mix.wing, -40, 0, 30), ...wing(raiders(foe), foe, mix.duel.theirs, 40, 0, 30, true)];
    return say('Duel', Math.max(...pieces.map((p) => 2 * Math.abs(p.x) + p.w)), 74, pieces, `${mix.wing} against ${mix.duel.theirs}`);
  }
  if (mix.kind === 'escort') return say('Escort', 124, 66, [ship('freighter', own, 32, 0, 60), ship('freighter', own, -32, -19, 60), ship('freighter', own, -32, 19, 60)], 'Three freighters');
  if (mix.kind === 'beacon') return say('Beacon', 78, 104, [ship('gatebeacon', 'rogue', 0, 0, 40, 104)], 'An old tender');
  if (mix.kind === 'wound') return say('Wound', 104, 70, [ship('livinghull', 'rogue', 0, 0, 104, 70)], 'A living hull');
  if (mix.kind === 'standoff') return say('Standoff', 200, 52, [ship('meridian', 'compact', -54, 0, 92, 48, true), ship('bastion', 'hegemony', 54, 0, 92, 48)], 'Two warships');
  if (mix.kind === 'starwake') return say('The Gate', 104, 104, GATE_RING, mix.again ? 'An ending you have not had' : "The Bloom's great ring");
  if (mix.kind === 'lastwatch') return say('Last watch', 96, 104, [ship('gatebeacon', 'rogue', -24, 0, 40, 104), ship('oldguard', 'rogue', 26, 20, 40, 30)], 'One old guard');
  if (mix.kind === 'defend') return say('Defend', 96, 78, [ship(`station-${own}`, own, 0, 0, 96, 78)], 'Your station');
  if (mix.kind === 'intercept') return say('Intercept', 104, 48, [ship(`courier-${foe}`, foe, 0, 0, 104, 48, true)], 'Courier');
  // What is left is flown as a sector is: its world behind, its boss before it.
  const kind = rogueHeld(t) ? 'Rogue space' : mix.kind === 'squadron' ? (mix.role === 'attack' ? 'Attack' : 'Defence') : incursion ? 'Incursion' : planet ? 'Landing' : has ? 'Boss' : t.kind === 'border' ? 'Border' : 'Raiders';
  if (mix.kind === 'squadron') return say(kind, ...squadron({ attack: mix.role === 'attack', world: planet && biome, has, tone: LIVING.has(has) ? 'bloom' : foe, ours: own ?? 'alien', wing: own ? [`raider-${own}`, own, wingmen] : ['creature', 'bloom', 3] }));
  const pieces = [];
  if (planet) pieces.push({ world: biome, x: 0, y: 0, r: 40 });
  if (has) pieces.push(...boss(has, LIVING.has(has) ? 'bloom' : foe, planet ? 14 : 0, planet ? 14 : 0, planet ? 104 : 146, planet ? 46 : 72));
  if (!planet && !has) pieces.push(...(t.kind === 'border' ? [...wing(raiders(foe), foe, 3, -34, 0, 28), ...wing(raiders(t.sides[1]), t.sides[1], 3, 36, 0, 28, true)] : wing(raiders(foe), foe, 3, 0, 0, 36, true)));
  if (rogueHeld(t)) return say(kind, planet ? 136 : 146, 84, [...pieces, ...rogueMark(-50, -24)]);
  return say(kind, has ? (planet ? 132 : 146) : planet ? 80 : t.kind === 'border' ? 140 : 92, planet ? 80 : has ? 2 * Math.max(...pieces.map((p) => Math.abs(p.y) + p.h / 2)) : 78, pieces);
}
/** The five places of a battle on the ground under a picture `h` high, from your end, in their holders' tones (null: nobody's), with a gap where the line runs, as the bar over that battle has them: `{ post, x, y }` each. */
const POST = Object.freeze({ apart: 15, gap: 11, under: 13 });
function postsOf({ role, theirs }, side, h) {
  const held = FRONT_PLACES[role].flatMap((n, i) => Array(n).fill([side, null, theirs][i])), posts = [];
  let x = 0;
  held.forEach((post, i) => { if (i) x += POST.apart + (post !== held[i - 1] ? POST.gap : 0); posts.push({ post, x, y: h / 2 + POST.under }); });
  return posts.map((p) => ({ ...p, x: (side === 'hegemony' ? -1 : 1) * (p.x - x / 2) }));
}
/** Choice `card` for a pilot of `side`: where its planet has a battle on its ground, that is what it is, with the battle's mark under its picture (fronts.js). */
export function symbolOf(card, side) {
  const symbol = pictureOf(card, side), { front } = card;
  if (!front) return symbol;
  const words = FRONT_WORDS[front.role], posts = postsOf(front, front.hired ?? side, symbol.h);
  return { ...symbol, w: Math.max(symbol.w, 2 * Math.max(...posts.map((p) => Math.abs(p.x))) + POST.apart), kind: 'Front line', what: `${words[0].toUpperCase()}${words.slice(1)} · ${WORLD_NAMES[card.biome].replace(' world', '')}`, h: symbol.h + 4 * POST.under, pieces: [...symbol.pieces, ...posts] };
}
/** Your wing at work, `[w, h, pieces]`: attackers break over the front line, defenders stand abreast before a world of yours; past them the world they are flown over, and its boss. */
function squadron({ attack, world, has, tone, ours, wing: [name, colour, n] }) {
  const size = world || has ? 24 : 36, four = n > 3, abreast = (x) => Array.from({ length: n }, (_, i) => ship(name, colour, x + (four ? (i % 2) * 18 - 9 : 0), (i - (n - 1) / 2) * (four ? 17 : 26), 25)); // four stand in two ranks
  if (attack) {
    const at = !world && !has ? 0 : -58, over = [{ stroke: 78, x: at - 2 }, ...wing(name, colour, n, at + 4, 0, size)];
    return [world || has ? 176 : 92, world ? 80 : 78, [...(world ? [{ world, x: has ? 14 : 24, y: 0, r: has ? 32 : 40 }] : []), ...(has ? boss(has, tone, 34, world ? 12 : 0, 108, world ? 44 : 72) : []), ...over]];
  }
  if (!has) return world ? [130, 80, [{ world, x: -24, y: 0, r: 40 }, ...abreast(44)]] : [104, 78, [{ world: ours, x: -26, y: 0, r: 25 }, ...abreast(28)]];
  return [196, 72, [{ world: world || ours, x: world ? -62 : -74, y: 0, r: world ? 34 : 22 }, ...abreast(world ? -14 : -34), ...boss(has, tone, 48, 0, 100, 60)]];
}
