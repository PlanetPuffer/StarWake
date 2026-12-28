// When your base is attacked (the home-planet design's §4 and §5): what you do to a navy that brings it, the sector it comes
// at, its card beside the route's, and what it breaks when you are not there to fight it, or no longer: its force against
// what guards the base. Pure, all from forks of its own. The run holds and settles it (run.js atWarp); basefight.js is the
// fight.
import { createRng, hashSeed } from '../core/rng.js';
import { LANDINGS } from '../gen/baseplan.js';
import { seedFor } from '../gen/scene.js';
import { DEFENCES, SCHOOL, breakAt, keysOf, levelOf, onDuty, placeOf, standingOf, thingAt } from './base.js';
import { UP_MOST } from './baseships.js';
import { CAPITALS } from './capitalraid.js';

/** An attack comes from this sector of a run on, for what was done from sector HURT_FROM on. */
export const ATTACK_FROM = 5, HURT_FROM = 3;
/** The attack's sector's mix: none of the route's kinds. */
const BASE_MIX = Object.freeze({ kind: 'base' });
export const isBaseFight = (mix) => mix?.kind === BASE_MIX.kind;
/** Bosses that are no navy's warship: downing one angers nobody. */
const NO_WARSHIP = new Set(['devilfish', 'ovarch', 'droneswarm']);
const NAVIES = Object.keys(CAPITALS);

/** The dropships that come over sector `s` (its place on the curve), and the most there ever are. */
export const drops = (s) => Math.min(DROPS_MOST, Math.max(1, 3 + Math.floor((s - 4) / 2)));
export const DROPS_MOST = 5; // most of them land, each with three to fight: more than this and the tower goes
/** The force of an attack at `s`, what it breaks with nobody to meet it: it grows on where its dropships no longer do. */
export const forceAt = (s) => 2 * Math.min(8, Math.max(1, 4 + Math.floor((s - 4) / 2)));

/**
 * The navy the sector just cleared, `done`, hurt so badly that it comes for your base, or null: the one whose warship `boss` was
 * downed where it holds or attacks, whose `capital` was crippled, or that lost a fleet battle (`beaten`). Never your own (`side`);
 * the Bloom does not come: it has nothing to land.
 */
export function angered({ sector, side, boss, territory, capital, beaten }) {
  if (sector < HURT_FROM) return null;
  const by = beaten ?? (capital ? NAVIES.find((n) => CAPITALS[n] === capital) : boss && !NO_WARSHIP.has(boss) ? territory?.sides[0] : null);
  return NAVIES.includes(by) && by !== side ? by : null;
}

/**
 * The sector the attack comes at for what was done in sector `n`: it has to gather first. Null where one may not come so soon, `quiet`
 * more sectors to be flown before the next: what you do in the quiet brings nothing.
 */
export function comesAt(n, quiet) {
  const at = Math.max(ATTACK_FROM, n + 2);
  return at - n > quiet ? at : null;
}

/** Whether anything you bought is whole at `base`: the store and the reserve too, or an empty base with a full store would never be attacked. */
export const worthTaking = (base) => keysOf(base).some((at) => { const t = thingAt(base, at); return !t.broken && !(t.free && t.level === 1); });

const KINDS = Object.freeze([['ground', 9], ['both', 6], ['space', 5]]), BOTH_FROM = 7; // of 20
/** Where an attack at sector `k` is fought, `{ kind, first }`: on the ground, in space or both, `first` (both alone) where it begins. */
export function drawKind(rng, k) {
  let left = rng.range(0, 20);
  const first = rng.chance(0.5) ? 'space' : 'ground', [kind] = KINDS.find(([, share]) => (left -= share) < 0) ?? KINDS[0];
  return kind !== 'both' ? { kind, first: null } : k < BOTH_FROM ? { kind: 'ground', first: null } : { kind, first };
}
const GROUND = Object.freeze({ kind: 'ground', first: null });
/** Till the fights in space and in both are built (the design's PRs 10 and 11) every attack is flown and settled as one on the ground. */
const asBuilt = (_drawn) => GROUND;

/**
 * The attack's card beside a route's, whole, for the run from `seed` at sector `k`, its place on the curve `curve`: going there is that
 * sector. Its `fight`: who comes, where it is fought, how many dropships, on
 * which landing grounds in turn, and the seed it is settled by if nobody flies it.
 */
export function attackCard({ seed, k, curve, by }) {
  const own = hashSeed(seed, 'base attack', k), rng = createRng(own), { kind, first } = asBuilt(drawKind(rng.fork('kind'), k));
  const from = LANDINGS.map(({ id }) => id), order = rng.fork('landings');
  for (let i = from.length - 1; i > 0; i--) {
    const j = order.int(0, i);
    [from[i], from[j]] = [from[j], from[i]];
  }
  return {
    index: 'base', sectorSeed: seedFor('belt', own), environment: 'belt', planet: true, biome: null, boss: null, twist: null, capital: null, battle: null, spaceWaves: null,
    leg: kind === 'ground' || first === 'ground' ? 'surface' : 'space', mix: BASE_MIX, territory: Object.freeze({ kind: 'open', sides: Object.freeze([by]) }),
    fight: { by, kind, first, drops: drops(curve), force: forceAt(curve), from, seed: own },
  };
}

/** What `base`'s Radar station tells of `fight` as it is offered: who; from level I how many dropships; from II the landing grounds, in turn. */
export function knownOf(base, { by, drops: n, from }) {
  const radar = levelOf(base, 'radar');
  return { by, ...(radar >= 1 && { drops: n }), ...(radar >= 2 && { from }) };
}
/** The navy `base`'s Radar station sees coming, at level III, a sector before its attack is offered at the warp to sector `k` (`wrath`: the run's), or null. */
export const seenSooner = (base, wrath, k) => (wrath?.at === k + 1 && levelOf(base, 'radar') >= 3 && worthTaking(base) ? wrath.by : null);

const BIG = new Set(['battery', 'flakbattery', 'rocketcarrier', 'beamtower', 'generator']);
const BY_LEVEL = Object.freeze([0, 1, 1.25, 1.5]), ARMOUR = Object.freeze([0, 0, 2, 3]);
const WALL = 0.25;       // a section's guard, a level
const SHIP = 1.5;        // a defending ship's, by its level too: of those that would fly first alone
const OUTER = 3;         // how many times as likely what stands outside, by the strip or on the wall breaks as what is inside, and a ship

/** The ships that would fly against what is left of an attack on `base`, by their keys: the first whole ones of `duty`, as many as fly at once. */
const flown = (base, duty) => duty.filter((at) => !thingAt(base, at).broken).slice(0, UP_MOST);
const standing = (base, ships) => standingOf(base, ships).filter((at) => at !== 'tower').filter((at) => !thingAt(base, at).broken);

/** What stands guard at `base`: its whole defences by size and level, its ships, its wall, its Beacon and Medical bay, and its tower's armour. `duty`: who was on duty as the attack began (see base.js standingOf). */
export function guardOf(base, duty = onDuty(base)) {
  let guns = 0, rest = ARMOUR[base.tower?.broken ? 0 : base.tower?.level ?? 1] ?? 0;
  for (const at of standing(base, flown(base, duty))) {
    const { id, level = 1 } = thingAt(base, at);
    if (Object.hasOwn(DEFENCES, id)) guns += (BIG.has(id) ? 2 : 1) * BY_LEVEL[level];
    else if (placeOf(at) === 'ship') rest += SHIP * BY_LEVEL[level];
    else if (placeOf(at) === 'wall') rest += WALL * level;
    else if (id === 'beacon' || id === 'medical') rest += level;
  }
  return guns * SCHOOL[levelOf(base, 'gunnery')] + rest;
}

/** How many things an attack of `force` breaks of what `guard` stands against, its fraction the chance of one more. */
export const breaks = (force, guard) => (force > 0 ? (force * force) / (force + 1.5 * guard) : 0);

/** Whether what stands at `at` is inside the wall. */
const inside = (at) => at[0] === 'i' || at[0] === 'l'; // (a ship's key is neither)

/** The keys of `n` things of `base` broken, drawn from `rng`, at most half of what stands, and ships at most half of them: a gun that goes down with its section is one of them, and goes alone where it is the last. `duty` as for guardOf. */
export function drawBroken(base, n, rng, duty = onDuty(base)) {
  const ships = flown(base, duty), all = standing(base, ships).length, most = Math.min(Math.floor(n) + (rng.next() < n % 1 ? 1 : 0), Math.ceil(all / 2)), keys = [];
  let now = base, downed = Math.ceil(most / 2); // …how many more of them may be ships
  while (keys.length < most) {
    const left = standing(now, downed > 0 ? ships : []);
    if (left.length === 0) break;
    let at = rng.pick(left.flatMap((k) => (inside(k) ? [k] : Array(OUTER).fill(k))));
    const gun = placeOf(at) === 'wall' && left.includes(`w${at.slice(4)}`) ? `w${at.slice(4)}` : null;
    if (gun && most - keys.length < 2) at = gun;
    if (placeOf(at) === 'ship') downed--;
    keys.push(at);
    if (gun && at !== gun) keys.push(gun);
    now = breakAt(now, at);
  }
  return keys;
}

/** `fight` skipped: `base` holds it off alone, its tower never falling: `{ by, fell, broken (how many things), base }`, the same every time. */
export function settleAlone(base, { by, force, seed }) {
  const keys = drawBroken(base, breaks(force, guardOf(base)), createRng(seed).fork('alone'));
  return { by, fell: false, broken: keys.length, base: keys.reduce(breakAt, base) };
}
