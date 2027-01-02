// When your base is attacked (the home-planet design's §4 and §5): what you do to a navy or to the Bloom that brings it, the sector it comes
// at, its card beside the route's, and what it breaks when you are not there to fight it, or no longer: its force against
// what guards the base. Pure, all from forks of its own. The run holds and settles it (run.js atWarp); basefight.js is the
// fight.
import { createRng, hashSeed } from '../core/rng.js';
import { LANDINGS, OUTPOSTS, WAYS } from '../gen/baseplan.js';
import { seedFor } from '../gen/scene.js';
import { DEFENCES, SCHOOL, breakAt, garageBegins, garageKept, garageLine, keysOf, levelOf, levelStands, onDuty, placeOf, postKey, postLeft, standingOf, thingAt, wreckedIn } from './base.js';
import { UP_MOST } from './baseships.js';
import { battlePay } from './bosspay.js';
import { BULWARK_COMES } from './bulwark.js';
import { DIGGER_COMES } from './digger.js';
import { SKYGUARD_COMES } from './skyguard.js';
import { CAPITALS } from './capitalraid.js';
import { afterSquads, vehiclesGuard } from './garagealone.js';
import { bloomHeld } from './territory.js';

/** An attack comes from this sector of a run on, for what was done from sector HURT_FROM on. */
export const ATTACK_FROM = 5, HURT_FROM = 3;
/** The attack's sector's mix: none of the route's kinds. */
const BASE_MIX = Object.freeze({ kind: 'base' });
export const isBaseFight = (mix) => mix?.kind === BASE_MIX.kind;
/** Bosses that are no navy's warship: downing one angers nobody. */
const NO_WARSHIP = new Set(['devilfish', 'ovarch', 'droneswarm']);
const NAVIES = Object.keys(CAPITALS), BLOOM = 'bloom';

/** The first sector with sieges, and with the largest assaults. */
const SIEGE_FROM = 8;
/** An assault's dropships from sector SIEGE_FROM on, in whatever sector… */
export const ASSAULT_DROPS = 6;
/** …and over sector `s` (its place on the curve). */
const assaultDrops = (s) => (s < SIEGE_FROM ? Math.max(1, 3 + Math.floor((s - 4) / 2)) : ASSAULT_DROPS); // most of them land, each with three to fight
/**
 * The time in an attack of each size, in s: a wave ends `lasts` after its first dropship, or sooner with nothing of it left, then a `breath` before the next (waves.js); `next`: how long after a
 * wave's first its second comes; `fliers`: between two groups of theirs.
 */
export const PACE = Object.freeze({
  raid: { lasts: 45, breath: 25, next: 10, fliers: [15, 20] }, assault: { lasts: 45, breath: 48, next: 19, fliers: [18, 25] }, siege: { lasts: 40, breath: 60, next: 15, fliers: [15, 22] },
});
/** A siege's dropships, in whatever sector. */
export const SIEGE_DROPS = 9;
/**
 * The three sizes of attack (the ground war's design, section 13b), each at its PACE. `drops(s)`: the dropships over sector `s`; `force`, what skipping it meets, and `pay`, of an assault's; `waves(n)`:
 * how many waves `n` of them come in, the later ones the larger; `shields`: how many of them bring a shield vehicle (see shieldsAmong); `always`: whether fliers come in a breath too; `light`: tanks and flak tanks alone, on two landing grounds; `minutes(s)`: about how long it
 * takes a middling pilot, for its card.
 */
export const SIZES = Object.freeze({
  raid: { name: 'Raid on', over: 'Raid over', drops: (s) => Math.max(2, Math.ceil(assaultDrops(s) / 2)), force: 0.5, pay: 0.6, shields: 0, waves: (n) => (n < 3 ? 1 : 2), ...PACE.raid, always: true, light: true, minutes: () => 2 },
  assault: { name: 'Assault on', over: 'Assault over', drops: assaultDrops, force: 1, pay: 1, shields: 0, waves: () => 3, ...PACE.assault, minutes: (s) => (s < SIEGE_FROM ? 3 : 5) },
  siege: { name: 'Siege of', over: 'Siege over', drops: () => SIEGE_DROPS, force: 1.5, pay: 1.8, shields: 2, waves: () => 5, ...PACE.siege, minutes: () => 8 },
});
/**
 * Which of the loads of an attack of `size` that comes in `waves` (wavesOf's, or baseboth.js bothWaves') come behind a wall of light, a shield vehicle in place of their squad's two tanks, by their place in it: never of the first wave, so that you have met what comes, never one of `stalkers`, and of
 * two one in either half of the rest.
 */
export function shieldsAmong(rng, size, stalkers, waves) {
  const { shields } = SIZES[size], n = waves.flat().length, first = waves[0].length, out = new Set();
  for (let i = 0; i < shields; i++) {
    const from = first + Math.ceil(((n - first) * i) / shields), to = first + Math.ceil(((n - first) * (i + 1)) / shields), free = Array.from({ length: to - from }, (_, k) => from + k).filter((k) => !stalkers.has(k));
    if (free.length) out.add(rng.pick(free));
  }
  return out;
}
/** The dropships of an attack of `size` over sector `s`. */
export const drops = (s, size = 'assault') => SIZES[size].drops(s);
/** In an attack fought on the ground and over it (baseboth.js), as in one in space, their cruiser counts for so many of its dropships; beside it come the others, never fewer than BOTH_LEAST. */
export const ABOVE_WORTH = 2;
/** What one landing is worth, in vehicles of full size (how many of the smaller it is: smallforce.js LANDS). */
export const SQUAD = 3;
const BOTH_LEAST = 3;
export const bothDrops = (s, size) => Math.max(BOTH_LEAST, drops(s, size) - ABOVE_WORTH);
/** An attack's dropships in waves, as waves.js takes them: a dropship a lot, `next` s after the one before it; `n`, how many there are, in `waves` waves. */
export function wavesOf(s, size, next = SIZES[size].next, n = drops(s, size), waves = SIZES[size].waves(n)) {
  const many = Math.min(n, waves);
  return Array.from({ length: many }, (_, w) => Array.from({ length: Math.floor(n / many) + (many - w <= n % many ? 1 : 0) }, (_, i) => ({ count: 1, after: i * next })));
}
/**
 * What comes out of its pods is as many over every sector from 8 on, and a base and a pilot grow: the soldiers' hulls grow so instead. By the size of the attack, this many times the usual over the first
 * sector that is attacked, by so much more over each after it till 8, and by `then` over each past that: where the great ship comes there are two and three times a raid's by then, and a full base left alone was overrun. A siege's lose a little of it: a navy's too is at its hardest at 8, before a base has grown. `both`: what is otherwise where it is fought above and below at once: there a full base has its ships over it too and an assault's are the stouter for it, and both sizes' are about the same from 8 on.
 */
export const PACK_STOUT = Object.freeze({ raid: { least: 0.75, by: 0.36, then: 0.36 }, assault: { least: 0.65, by: 0.4, then: 0.15 }, siege: { least: 1.2, by: 0.56, then: -0.06 }, both: { assault: { least: 0.65, by: 0.68, then: 0.02 }, siege: { least: 1.2, by: 0.48, then: 0 } } });
const stoutAt = (s, { least, by, then }) => least + by * Math.min(8 - ATTACK_FROM, Math.max(0, s - ATTACK_FROM)) + then * Math.max(0, s - 8);
const POD_APART = Object.freeze([0.7, 2.4]); // s between two pods of a wave let go
/** The Bloom's pods by the size of its attack, wave by wave, and which of those waves come off its ship, the Crescent, all of its eight seats (the design of its attack on Cairn, section 3); and how many soldiers are in one. */
const POD_WAVES = Object.freeze({ raid: [3, 3], assault: [4, 4, 4], siege: [4, 4, 4, 3, 3] }), OFF_SHIP = Object.freeze({ raid: [], assault: [1, 2], siege: [1, 2] });
/**
 * The Bloom sees your satellite, whose warning has your ships up sooner: over a base with one, one of the first pods stays behind where the Crescent comes, and a second the likelier the higher its level (`SECOND_LAST`, by level). They come last of all, as a wave of their own;
 * the rest of its waves are the same, and it sends no more in all for it (what a satellite adds to that is MORE_AT_SAT).
 */
export const SECOND_LAST = Object.freeze([0, 1 / 9, 2 / 9, 1 / 3]);
/** How many it holds back in the attack fought from `seed`, over a satellite at `level` (0: none): one draw an attack, above, below and for the Radar station. */
export const lastOfAll = (seed, level) => (level > 0 ? 1 + Number(createRng(seed).fork('held back').chance(SECOND_LAST[level - 1])) : 0);
/** How many pods more it sends in its last usual wave, above or in both places, over a satellite of each level, by the size of its attack: a siege goes for no other so hard as one at IV. */
export const MORE_AT_SAT = Object.freeze({ siege: Object.freeze([0, 0, 0, 2]) });
/** …and over one at `level` (0: none). */
export const podsMore = (size, level) => MORE_AT_SAT[size]?.[level - 1] ?? 0;
function podWaves(size, held, more = 0) {
  const waves = [...POD_WAVES[size]], last = OFF_SHIP[size].length ? held : 0;
  waves[waves.length - 1] += more;
  waves[0] -= last;
  return last ? [...waves, last] : waves;
}
/** The seed that an attack settled by `own` is fought from. */
const foughtFrom = (own) => seedFor('belt', own);
/** The first sector that a pod may bear a bulwark over, a digger, and a sky guard, never in a raid (bulwark.js, digger.js, skyguard.js). */
const BULWARK_FROM = 7;
const DIGGER_FROM = 6;
const SKYGUARD_FROM = 8;
const inOne = (s, size) => (s >= 8 ? 6 : size === 'assault' && s < 6 ? 3 : 4);
/**
 * What the Bloom sends over sector `s` in an attack of `size` in place of dropships: shell pods, `each` soldiers in one, in `waves` as waves.js takes them, those of one let go one after another, unevenly by `rng`;
 * `ship`: which waves are the Crescent's to let go; `bulwarks`: one of each wave bears a bulwark, in the place of so many soldiers; `diggers`: another a digger; `skyguards`: a third a sky guard; `falling`: where that comes, the first wave is on its way as you arrive, all of it at once. As strong together as a navy's attack of that size. `both`: fought on the ground and over it at once; `held`: how many of the first it holds back (lastOfAll).
 */
export function podsFor(s, size, rng, falling = false, both = false, held = 0, more = 0) {
  const stout = (both && PACK_STOUT.both[size]) || PACK_STOUT[size], waves = podWaves(size, held, more);
  return { each: inOne(s, size), bulwarks: s >= BULWARK_FROM && size !== 'raid' ? Math.min(BULWARK_COMES.for, inOne(s, size) - 1) : 0, diggers: s >= DIGGER_FROM && size !== 'raid' ? Math.min(DIGGER_COMES.for, inOne(s, size) - 1) : 0, skyguards: s >= SKYGUARD_FROM && size !== 'raid' ? SKYGUARD_COMES.for : 0, ship: OFF_SHIP[size], stout: stoutAt(s, stout), waves: waves.map((n, w) => { let after = 0; return Array.from({ length: n }, (_, i) => ({ count: 1, after: (after += i ? rng.range(...POD_APART) : 0) * Number(!(falling && w === 0 && OFF_SHIP[size].length)) })); }) };
}
/** The sides of the base a way in begins on, and so the Bloom's pods fall on; and the stream their order in the attack from `seed` is drawn on, `shuffled` first of all: the first wave takes the first of them (basepods.js, and podsboth.js where it is fought above too: `both`). */
export const POD_SIDES = Object.freeze([...new Set(WAYS.map(({ from }) => from))]);
export const podDraw = (seed, both) => (both ? createRng(seed).fork('both sides') : createRng(seed).fork('base fight').fork('pods'));
/** The most dropships that stand or fly at once: what a field has room for beside its fliers (world.js), and what a frame and a step are held to. */
export const DROPS_MOST = 5;
/** The force of an attack at `s`, what it breaks with nobody to meet it: it grows on where its dropships no longer do. */
export const forceAt = (s, size = 'assault') => 2 * Math.min(8, Math.max(1, 4 + Math.floor((s - 4) / 2))) * SIZES[size].force;
/** What an attack of `size` pays in sector `s`, in whole credits at ×1: an assault what a fleet battle does. */
export const attackPay = (s, size = 'assault') => Math.round(battlePay(s) * SIZES[size].pay);
/** `list` in an order drawn from `rng`, in place. */
export function shuffled(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
/** The near landing grounds, by name, in an order drawn from `rng`: where an attack's waves come down first, in turn. */
export const landingOrder = (rng) => shuffled(rng, LANDINGS.filter(({ far }) => !far).map(({ id }) => id));

/** The share of attacks that go for an outpost too, for one of them; and how often one of level I, II, III or IV breaks with nobody there, for an attack nobody flies to its end. */
export const FOR_POSTS = 0.5, POST_BREAKS = Object.freeze([0.4, 0.3, 0.2, 0.1]);
/** Which outposts an attack would go for, the first whole one in turn (the four sides, drawn), or null: it goes for none. */
export const drawPosts = (rng) => (rng.chance(FOR_POSTS) ? shuffled(rng, OUTPOSTS.map(({ id }) => id)) : null);
/** The side of `base`'s outpost that an attack drawn to go for `posts` goes for, or null: the first whole one. */
export const postFor = (base, posts) => posts?.find((side) => base.posts?.[side] && !base.posts[side].broken) ?? null;

/**
 * Who comes for your base for the sector just cleared, or null: the navy whose warship `boss` was downed where it holds or attacks, whose `capital` was crippled, that lost a fleet battle (`beaten`), or that holds
 * the sector (`territory`); or the Bloom, for one that it holds, whatever was in it. Never your own side (`side`).
 */
export function angered({ sector, side, boss, territory, capital, beaten }) {
  if (sector < HURT_FROM) return null;
  const downed = capital ? NAVIES.find((n) => CAPITALS[n] === capital) : boss && !NO_WARSHIP.has(boss) ? territory?.sides[0] : null;
  return [bloomHeld(territory) ? BLOOM : null, ...[beaten, downed, territory?.kind === 'rival' ? territory.sides[0] : null].filter((by) => NAVIES.includes(by))].find((by) => by && by !== side) ?? null;
}

/** The first sector the attack may come at for what was done in sector `n`: it has to gather first. */
export const comesFrom = (n) => Math.max(ATTACK_FROM, n + 2);

/** How far the front line is pushed towards the navy you fight (campaign.js, of 100) for its attacks to come oftener and larger. */
export const PUSHED = 25;
/** By the sector it is, from the `from`th on: the chance in 100 that an attack still owed comes at it, and the shares in 100 of the three sizes; and, the last row, with the line pushed from the start. */
const ODDS = Object.freeze([
  { from: 5, comes: 45, pushed: 65, sizes: { raid: 40, assault: 60, siege: 0 } }, { from: 8, comes: 65, pushed: 90, sizes: { raid: 35, assault: 40, siege: 25 } }, { from: 11, comes: 90, pushed: 90, sizes: { raid: 20, assault: 40, siege: 40 } },
]);
/** …and how far it is pushed for an attack by `by`: the line is between the navies, so for the Bloom not at all. */
const lineFor = (by, line) => (by === BLOOM ? 0 : line);
const rowAt = (k) => Math.max(0, ODDS.findLastIndex(({ from }) => k >= from));
/**
 * Whether the attack owed to the run from `seed` (`wrath`: `{ by, at }`, who comes and the first sector it may come at) comes at sector `k`, `quiet` sectors of peace left when it is asked, a sector before; `line`: how
 * far the front is pushed. Drawn on a fork of its own, a sector ahead, so that your Radar station can tell of it.
 */
export function comesNext({ seed, k, wrath, quiet, line }) {
  if (!wrath || wrath.at > k || quiet > 0) return false;
  const { comes, pushed } = ODDS[rowAt(k)];
  return createRng(hashSeed(seed, 'base attack comes', k)).chance((lineFor(wrath.by, line) >= PUSHED ? pushed : comes) / 100);
}
/** The size of an attack at sector `k`, by the sector and the line (`line`): the first of a save (`last`, the size of the one before, is null) is a raid, and no siege follows a siege. */
export function drawSize(rng, k, { line = 0, last = null } = {}) {
  if (last === null) return 'raid';
  const { raid, assault, siege } = ODDS[Math.min(ODDS.length - 1, rowAt(k) + (line >= PUSHED ? 1 : 0))].sizes, big = k >= SIEGE_FROM && last !== 'siege' ? siege : 0;
  const x = rng.range(0, raid + assault + siege);
  return x < raid ? 'raid' : x < raid + big ? 'siege' : 'assault';
}

/** Whether anything you bought is whole at `base`, or a level of the port or of an outpost stands: the store and the reserve too, or an empty base with a full store would never be attacked. */
export const worthTaking = (base) => levelStands(base.port) > 0 || keysOf(base).some((at) => { const t = thingAt(base, at); return !t.broken && !(t.free && t.level === 1); });

/** Of twenty attacks, how many are fought on the ground, and the rest in space; and, but for a raid, how many of either from sector BOTH_FROM on are fought in both places instead: ten of the twenty, which leaves six below and four above. */
const GROUND_OF = 15, KINDS_OF = 20, BOTH_FROM = 7, TO_BOTH = Object.freeze({ ground: 9 / 15, space: 1 / 5 });
/** Where an attack of `size` at sector `k` is fought: on the 'ground', in 'space' (over the base, basespace.js) or in 'both' (baseboth.js), drawn on a fork of its own: one that is not drawn so is fought where it was before there were any. */
export function drawKind(rng, k, size) {
  const kind = rng.fork('kind').range(0, KINDS_OF) < GROUND_OF ? 'ground' : 'space';
  return k >= BOTH_FROM && size !== 'raid' && rng.fork('both').chance(TO_BOTH[kind]) ? 'both' : kind;
}
/** About how long one in space takes a middling pilot, by size, and one in both places. */
const SPACE_MINUTES = Object.freeze({ raid: 2, assault: 4, siege: 6 }), BOTH_MINUTES = Object.freeze({ assault: 6, siege: 7 });
const minutesOf = (kind, size, s) => (kind === 'both' ? BOTH_MINUTES[size] : kind === 'space' ? SPACE_MINUTES[size] : SIZES[size].minutes(s));
/** Whether `fight` begins in space, over the base (basespace.js), and not on it. */
export const inSpace = (fight) => fight?.kind === 'space' || fight?.first === 'space';
/** `card`, of an attack fought in both places, begun at `first`: on the 'ground', where it begins if you choose nothing, or in 'space'. */
export const begunAt = (card, first) => ({ ...card, leg: first === 'space' ? 'space' : 'surface', fight: { ...card.fight, first } });

/**
 * The attack's card beside a route's, whole, for the run from `seed` at sector `k`, its place on the curve `curve`: going there is that
 * sector. `line`: how far the front is pushed; `last`: the size of the attack before (see drawSize). Its `fight`: who comes, of what size, where it is fought and (`first`, in both places alone) begun, how many dropships (or the Bloom's pods), about how many minutes it takes, on
 * which landing grounds each wave comes down first, in turn (or the sides of the base the first of the pods fall on), which outposts it goes for (`posts`, see drawPosts), and the seed it is settled by if nobody flies it.
 */
export function attackCard({ seed, k, curve, by, line = 0, last = null }) {
  const own = hashSeed(seed, 'base attack', k), rng = createRng(own);
  const size = drawSize(rng.fork('size'), k, { line: lineFor(by, line), last }), kind = drawKind(rng, k, size), sectorSeed = foughtFrom(own);
  const its = by === BLOOM ? { drops: POD_WAVES[size].reduce((a, b) => a + b), from: shuffled(podDraw(sectorSeed, kind === 'both'), [...POD_SIDES]).slice(0, POD_WAVES[size][0]) }
    : { drops: kind === 'both' ? bothDrops(curve, size) : drops(curve, size), from: landingOrder(rng.fork('landings')).slice(0, SIZES[size].light ? 2 : undefined) };
  return {
    index: 'base', sectorSeed, environment: 'belt', planet: true, biome: null, boss: null, twist: null, capital: null, battle: null, spaceWaves: null,
    leg: kind === 'space' ? 'space' : 'surface', mix: BASE_MIX, territory: Object.freeze({ kind: 'open', sides: Object.freeze([by]) }),
    fight: { by, size, kind, first: kind === 'both' ? 'ground' : null, ...its, force: forceAt(curve, size), minutes: minutesOf(kind, size, curve), from: kind === 'space' ? null : its.from, posts: kind === 'space' ? null : drawPosts(rng.fork('outposts')), seed: own },
  };
}

/** What `base`'s Radar station tells of `fight` as it is offered: who, of what size, whether in space or in both places, and how long; from level I how many dropships or pods; from II the landing grounds, in turn, or the sides the first pods fall on, and the outpost it goes for, if any, and whether its ship has your satellite to go for. */
export function knownOf(base, { by, size, kind, minutes, drops: n, from, posts, seed }) {
  const radar = levelOf(base, 'radar'), post = radar >= 2 ? postFor(base, posts) : null;
  return { by, size, minutes, ...(kind === 'space' && { space: true }), ...(kind === 'both' && { both: true }), ...(radar >= 1 && { drops: n + (by === BLOOM && kind !== 'ground' ? podsMore(size, levelStands(base.sat)) : 0) }), ...(radar >= 2 && from && { from: by === BLOOM && kind === 'both' ? from.slice(0, podWaves(size, lastOfAll(foughtFrom(seed), levelStands(base.sat)))[0]) : from }), ...(post && { post }), ...(radar >= 2 && firedOn(kind, size) && levelStands(base.sat) > 0 && { sat: true }) };
}
/** Who `base`'s Radar station sees coming, at level III, a sector before its attack is offered at the warp to sector `k` (`run`'s `wrath` and `due`), or null. */
export const seenSooner = (base, { wrath, due }, k) => (wrath && due === k + 1 && levelOf(base, 'radar') >= 3 && worthTaking(base) ? wrath.by : null);

const BIG = new Set(['battery', 'flakbattery', 'rocketcarrier', 'beamtower', 'generator']);
const BY_LEVEL = Object.freeze([0, 1, 1.25, 1.5]), ARMOUR = Object.freeze([0, 0, 2, 3]);
const WALL = 0.25;       // a section's guard, a level
const POST = 2;          // an outpost's guard, for each level above the first
const SHIP = 1.5;        // a defending ship's, by its level too: of those that would fly first alone
const OUTER = 3;         // how many times as likely what stands outside, by the strip or on the wall breaks as what is inside, and a ship

/** The ships that would fly against what is left of an attack on `base`, by their keys: the first whole ones of `duty`, as many as fly at once. */
const flown = (base, duty) => duty.filter((at) => !thingAt(base, at).broken).slice(0, UP_MOST);
/** What of it an attack skipped may break: not the armour, nor the outposts, which are gone for apart (settleAlone). */
const standing = (base, ships) => standingOf(base, ships).filter((at) => at !== 'tower' && placeOf(at) !== 'post').filter((at) => !thingAt(base, at).broken);

/** What stands guard at `base`: its whole defences by size and level, its ships, its wall, its Beacon and Medical bay, its outposts past level I, and its tower's armour. `duty`: who was on duty as the attack began (see base.js standingOf). */
export function guardOf(base, duty = onDuty(base)) {
  let guns = 0, rest = ARMOUR[base.tower?.broken ? 0 : base.tower?.level ?? 1] ?? 0;
  for (const at of standing(base, flown(base, duty))) {
    const { id, level = 1 } = thingAt(base, at);
    if (Object.hasOwn(DEFENCES, id)) guns += (BIG.has(id) ? 2 : 1) * BY_LEVEL[level];
    else if (placeOf(at) === 'ship') rest += SHIP * BY_LEVEL[level];
    else if (placeOf(at) === 'wall') rest += WALL * level;
    else if (id === 'beacon' || id === 'medical') rest += level;
  }
  for (const { id } of OUTPOSTS) rest += POST * Math.max(0, postLeft(base, id) - 1);
  return guns * SCHOOL[levelOf(base, 'gunnery')] + rest;
}

/** …and what guards its ground, where the Garage's vehicles fight too: those that stand ready, or in an attack that has begun those its record `kept` has living, wherever they are when the Garage breaks. In space they have no part. */
export const groundGuard = (base, duty = onDuty(base), kept = garageBegins(base)) => guardOf(base, duty) + vehiclesGuard(garageLine(base), kept);

/** How many things an attack of `force` breaks of what `guard` stands against, its fraction the chance of one more. */
export const breaks = (force, guard) => (force > 0 ? (force * force) / (force + 1.5 * guard) : 0);

/** Whether what stands at `at` is inside the wall, or no way leads to it: the port, on the cliff. */
const inside = (at) => at[0] === 'i' || at[0] === 'l' || at === 'port'; // (a ship's key is none of them)
/** How many times as likely as what is inside the thing at `at` is to break, or to be marked (cruiserabove.js). */
export const likely = (at) => (inside(at) ? 1 : OUTER);

/** The keys of `n` things of `base` broken, drawn from `rng`, at most half of what stands, and ships at most half of them: a gun that goes down with its section is one of them, and goes alone where it is the last. `duty` as for guardOf. With `post`, the key of an outpost that breaks too, it is broken in the place of the last of them, or alone. */
export function drawBroken(base, n, rng, duty = onDuty(base), post = null) {
  const ships = flown(base, duty), all = standing(base, ships).length, most = Math.min(Math.floor(n) + (rng.next() < n % 1 ? 1 : 0), Math.ceil(all / 2)), keys = post ? [post] : [];
  let now = base, downed = Math.ceil(most / 2); // …how many more of them may be ships
  while (keys.length < most) {
    const left = standing(now, downed > 0 ? ships : []);
    if (left.length === 0) break;
    let at = rng.pick(left.flatMap((k) => Array(likely(k)).fill(k)));
    const gun = placeOf(at) === 'wall' && left.includes(`w${at.slice(4)}`) ? `w${at.slice(4)}` : null;
    if (gun && most - keys.length < 2) at = gun;
    if (placeOf(at) === 'ship') downed--;
    keys.push(at);
    if (gun && at !== gun) keys.push(gun);
    now = breakAt(now, at);
  }
  return keys;
}

/** Whether `base`'s outpost on `side`, whole (null: none is gone for), breaks in the attack settled by `seed` with nobody to see it out: its key, or null. */
export const postLost = (base, side, seed) => (side && createRng(seed).fork('outpost').chance(POST_BREAKS[base.posts[side].level - 1]) ? postKey(side) : null);

/** The chance that the top level of your satellite, I to IV, breaks in an attack with a cruiser that nobody sees out. */
export const SAT_BREAKS = Object.freeze([0.3, 0.2, 0.08, 0.04]);
/** Whether an attack of `kind` and `size` has a cruiser, which goes for your satellite before Cairn: one of the ground alone fights for no sky, and a raid brings none. */
const firedOn = (kind, size) => (kind === 'space' || kind === 'both') && !SIZES[size].light;
/** `keys`, what an attack of `kind` and `size` settled by `seed` breaks of `base` with nobody to see it out: with your satellite in the place of the last of them, now and then. It breaks nothing more, and a gun still goes down with its section. */
export function satBreaks(base, keys, { kind, size, seed }) {
  const level = levelStands(base.sat);
  if (!firedOn(kind, size) || level === 0 || !createRng(seed).fork('satellite').chance(SAT_BREAKS[level - 1])) return keys;
  const last = keys.findLastIndex((at) => !(at[0] === 'w' && keys.includes(`wall${at.slice(1)}`)));
  return last < 0 ? keys : keys.with(last, 'sat');
}

/** `fight` skipped: `base` holds it off alone, its tower never falling: `{ by, fell, broken (how many things), wrecks (vehicles, if any), base }`, the same every time. Its Garage's vehicles meet every squad of it. */
export function settleAlone(base, { by, force, seed, posts, kind, size, drops: squads = 0 }) {
  const guard = kind === 'space' ? guardOf(base) : groundGuard(base), cars = kind === 'space' ? null : afterSquads(garageBegins(base), garageLine(base), createRng(seed).fork('garage alone'), squads, true);
  const keys = satBreaks(base, drawBroken(base, breaks(force, guard), createRng(seed).fork('alone'), undefined, postLost(base, postFor(base, posts), seed)), { kind, size, seed });
  const after = garageKept(keys.reduce(breakAt, base), cars);
  return { by, fell: false, broken: keys.length, ...wreckedIn(base, after), base: after };
}
