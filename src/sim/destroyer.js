// The two navies' destroyers as they fight (docs/superpowers/specs/2026-12-31-destroyers-design.md): what both share. Their figures, the boxes they are
// hit by, what can be shot off them, the Hegemony's plates, their small guns and whose turn it is to attack. Each one's own attacks are in a file of its
// own (destroyerhegemony.js). Places are in a ship's own frame, its nose to -z, as it is drawn (gen/shipkit/destroyers.js). Pure.
import { FLIGHT_DEFAULTS } from './flight.js';

const flight = (maxSpeed, yawRate) => Object.freeze({ ...FLIGHT_DEFAULTS, maxSpeed, minSpeed: 0, pitchRate: yawRate, yawRate, rollRate: 0.5, alignRate: 0.6 });
/** Each navy's: its hull and shield before the sector's scale, its flight, and the nearest and farthest it holds off its mark (`blind`: with its dish gone). */
export const DESTROYERS = Object.freeze({
  hegemony: Object.freeze({ hull: 860, shield: 60, flight: flight(36, 0.32), hold: Object.freeze([350, 600]) }),
  compact: Object.freeze({ hull: 920, shield: 160, flight: flight(40, 0.4), hold: Object.freeze([450, 750]), blind: Object.freeze([300, 500]) }),
});
/** Whether `role` is a navy's destroyer. */
export const isDestroyer = (role) => role.startsWith('destroyer');

/** The boxes each is hit by (centre, half sizes). The Hegemony's: its gun, its bow, its waist, its stern's two houses, the block on the higher one's roof and its low end, and its engines. The Compact's: its bow and its shoulders, its waist, a rack on either flank, the dish folded on its back in two steps, its stern, and its tower in two steps with the mast. */
export const BOXES = Object.freeze({
  hegemony: Object.freeze([[0, 7.5, -47.6, 11.7, 6.4, 9.1], [0, 3.1, -33.5, 11.7, 11.6, 5], [0, 2, 2, 19, 13.2, 30.5], [13.4, 4.2, 37.7, 7.3, 12.9, 5.2], [-7.3, 2.9, 37.7, 13.4, 11.7, 5.2], [12.5, 17.9, 39.1, 3.2, 0.85, 2.7], [0, 0.8, 46.5, 20.7, 9.6, 3.6], [0, -1.9, 53, 20.7, 9.1, 2.9]].map(Object.freeze)),
  compact: Object.freeze([[0, -1.2, -36, 22.2, 6.8, 11.7], [0, -0.7, -16, 25.2, 7.5, 8.5], [0, -0.3, 11, 25, 7.7, 19], [28, -0.4, 10.5, 4.2, 6.6, 18], [-28, -0.4, 10.5, 4.2, 6.6, 18], [0, 9.1, -19, 12, 3.1, 6], [0, 10.2, -7, 12, 4.2, 6], [0, 0, 40, 22.4, 7, 10.4], [0, 12, 35.5, 17, 5, 5.5], [0, 13, 37.3, 10, 6.4, 6.4], [0, 21.3, 41, 1.2, 2.2, 2.2]].map(Object.freeze)),
});

/** How far from its middle one reaches; and the boxes of its hull that keep a shot from the parts behind them (pieces.js): the waist, and what stands between the engines. */
export const REACH = 58;
export const COVERS = Object.freeze({ hegemony: Object.freeze([[0, 2, 2, 19, 13.2, 30.5], [0, 0, 44, 5, 12, 12]].map(Object.freeze)), compact: Object.freeze([[0, -0.3, 3, 21, 7.5, 27], [0, 0, 44, 7, 7, 7]].map(Object.freeze)) });

const ENGINE = { does: 'engine', share: 0.2, r: 6 }, RACK = { does: 'rack', share: 0.12, r: 12 };
/** What can be shot off one (pieces.js), by the name it is drawn under: each its `share` of the hull. */
export const PARTS = Object.freeze({
  hegemony: [{ name: 'gun', does: 'gun', share: 0.25, r: 8, at: [0, 7.5, -48] }, { name: 'engine-r', at: [12.5, 0.15, 50], ...ENGINE }, { name: 'engine-l', at: [-12.5, 0.15, 50], ...ENGINE }],
  compact: [{ name: 'dish', does: 'dish', share: 0.22, r: 11, at: [0, 10, -13] }, { name: 'rack-r', at: [27.5, -0.5, 11.75], ...RACK }, { name: 'rack-l', at: [-27.5, -0.5, 11.75], ...RACK }, { name: 'engine-r', at: [15.75, 0, 47], ...ENGINE }, { name: 'engine-l', at: [-15.75, 0, 47], ...ENGINE }],
});

const dishOff = (p) => p.does === 'dish' && p.off;
/** Whether the Compact's still has its dish. */
export const dishStands = (ship) => !ship.pieces.list.some(dishOff);

/** `flight` with `lost` of the two engines gone: one, half its turn; both, no turn and 0.35 of its speed. */
export function limping(flight, lost) {
  const turn = [1, 0.5, 0][lost], pace = lost > 1 ? 0.35 : 1;
  return { ...flight, maxSpeed: flight.maxSpeed * pace, accel: flight.accel * pace, yawRate: flight.yawRate * turn, pitchRate: flight.pitchRate * turn, rollRate: flight.rollRate * turn };
}

/** How each dies (breakup.js): blasts along it, then it breaks across the waist, where it is drawn to (gen/shipkit/destroyers.js CUT): its bow's half and its stern's, each with the spheres that stand for it. */
export const FALL = Object.freeze({
  hegemony: {
    breaks: [{ center: [0, 2, -22], spheres: [[0, 6, -44, 10], [0, 3, -26, 12], [0, 2, -8, 14]] }, { center: [0, 2, 28], spheres: [[0, 2, 14, 13], [0, 2, 28, 14], [0, 1, 44, 15]] }],
    falls: { runs: [[0.2, [0, 8, -30], 5], [0.8, [14, 4, 12], 6], [1.4, [-12, 2, 38], 6], [2, [0, 12, -8], 7]], at: [[0, 2, 6]], large: 14 },
  },
  compact: {
    breaks: [{ center: [0, 1, -22], spheres: [[12, -1, -36, 11], [-12, -1, -36, 11], [0, 3, -12, 16]] }, { center: [0, 2, 26], spheres: [[17, 0, 13, 13], [-17, 0, 13, 13], [0, 7, 36, 16]] }],
    falls: { runs: [[0.2, [0, 12, -12], 5], [0.8, [27, 0, 12], 6], [1.4, [-16, 0, 44], 6], [2, [0, 8, 20], 7]], at: [[0, 2, 1]], large: 14 },
  },
});

/** What it does to whatever is near as it breaks in two. */
export const LAST_BLAST = Object.freeze({ damage: 25, radius: 40 });

// ---------- the plates ----------
/** A plate's hull before the sector's scale; a blow of `heavy` or more blows it off and `through` of it reaches the hull; its `bare` place takes more. `edges`: where along the flank each begins and the last ends, as they lap, at the keel's height; they lean ahead, `lean` for each unit up; from `out` of the keel on. */
export const PLATES = Object.freeze({ hull: 40, heavy: 12, through: 0.3, bare: 1.25, edges: Object.freeze([3, 14.3, 21.8, 29.6]), lean: 0.4, out: 12 });
/** One ship's plates, whole: three to starboard, three to port, named as they are drawn. */
export const createPlates = (scale) => ['r', 'l'].flatMap((s) => [1, 2, 3].map((n) => ({ name: `plate-${s}${n}`, side: s, left: PLATES.hull * scale, off: false })));
/** The plate, standing or gone, over the place `at` of a flank, or null. */
export function plateAt(plates, at) {
  if (Math.abs(at.x) < PLATES.out) return null;
  const along = at.z + at.y * PLATES.lean, n = PLATES.edges.findLastIndex((z) => along >= z); // (past the last edge there is none of that name)
  return plates.find((p) => p.name === `plate-${at.x > 0 ? 'r' : 'l'}${n + 1}`) ?? null;
}
/** What the hull takes of a `blow` that got past the shield at `plate` (null: none there), which is worn or blown off by it. */
export function throughPlate(plate, blow) {
  if (!plate) return blow;
  if (plate.off) return blow * PLATES.bare;
  if (blow >= PLATES.heavy) {
    plate.off = true;
    plate.left = 0;
    return blow * PLATES.through;
  }
  const over = Math.max(0, blow - plate.left);
  plate.left = Math.max(0, plate.left - blow);
  plate.off = plate.left === 0;
  return over;
}
/** Whether `side` ('r' or 'l') has lost two plates or more: its weak side. */
export const isBare = (plates, side) => plates.filter((p) => p.side === side && p.off).length > 1;

// ---------- the small guns ----------
/** Its four small guns: a bolt's harm before the sector's scale, its speed and spread (degrees), seconds between two of one gun, and how far off they fire. */
export const SMALL = Object.freeze({ damage: 2, speed: 240, spread: 1.5, every: 1.5, range: 500 });
/** The ports they fire out of: either flank, above and below. Set so that one at least bears on any place. */
export const PORTS = Object.freeze({ hegemony: Object.freeze([[19.1, 2, -10], [-19.1, 2, -10], [15, 19.6, 41], [0, -11.5, -29.5]].map(Object.freeze)), compact: Object.freeze([[25.3, 0, -14.5], [-25.3, 0, -14.5], [0, 24.6, 42], [14, -8.3, -20]].map(Object.freeze)) });
/** Whether the way from port `from` to the place `to` is clear of the ship's own `boxes`. */
export function bears(boxes, from, to) {
  for (const b of boxes) if (crosses(b, from, to)) return false;
  return true;
}
/** Whether the way from `from` to `to` goes through box `b`. (Asked each step: nothing is made.) */
function crosses(b, from, to) {
  let near = 0, far = 1;
  for (let i = 0; i < 3; i++) {
    const way = (i === 0 ? to.x : i === 1 ? to.y : to.z) - from[i], gap = from[i] - b[i], half = b[i + 3];
    if (way === 0) { if (Math.abs(gap) >= half) return false; continue; }
    const p = (-half - gap) / way, q = (half - gap) / way;
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
  }
  return near < far;
}

/** How far off your course you may come, of the way you fly: what one of your own side allows you before it looses its slug or its ring (§6). */
export const SWAY = 0.25;

// ---------- whose turn ----------
/** Seconds from the end of one's attack to its next warning, in sector `s`; and from the end of one's harm to the next destroyer's warning. */
export const restOf = (s) => (s < 7 ? 7 : s < 10 ? 6 : 5);
export const TURN_GAP = 2.5;
/** The turns of one side's destroyers: one attacks at a time. `take` from `time` on, true if it is `id`'s now; `end` as its harm is over, or as it is gone. */
export function createTurns() {
  let holder = null, from = -Infinity;
  return {
    take(id, time) {
      if (holder === id) return true;
      if (holder !== null || time < from) return false;
      holder = id;
      return true;
    },
    end(id, time) {
      if (holder !== id) return;
      holder = null;
      from = time + TURN_GAP;
    },
  };
}

// ---------- one attack after another ----------
/** A navy's attacks by name, in the order they are chosen, as `stepTurn` takes them. Each: whether it `fits` now, whether it `catches` you if begun now (none: it picks its marks), how it `starts`, and its `step`, true when its harm is over. */
export const inOrder = (of) => Object.freeze({ of: Object.freeze(of), names: Object.freeze(Object.keys(of)) });
/** In a fleet battle one in this many of a ship's attacks that `breaks` parts is for one of the enemy capital's. */
export const AT_CAPITAL = 3;
/** Whether the next of them is, by its `attacks`. */
export const atCapital = (attacks) => attacks.shots % AT_CAPITAL === AT_CAPITAL - 1;
/** Whether `ship`'s attack now is one on the part `it`, which then takes its harm. */
export const strikesPart = (ship, it) => ship.attacks?.part === it;
/** Whether `ship` may begin `attack`: it fits, and would not catch you if you are of its side. Its side's ships it never waits for (§5). */
function may({ fits, catches }, ship, mark, io) {
  const you = io.friend(ship);
  return fits(ship, mark, io) && !(catches && you && catches(ship, you, io, mark));
}
/** The first it may begin that is not the last it made; that one only if there is nothing else. */
function choose({ of, names }, ship, mark, io) {
  const { last } = ship.attacks;
  for (let i = 0; i < names.length; i++) if (names[i] !== last && may(of[names[i]], ship, mark, io)) return names[i];
  return last !== null && may(of[last], ship, mark, io) ? last : null;
}
/** `ship`, at one of `attacks` (inOrder) at a time in its side's turns, over `dt` at `mark` (a flight, or null), `able` false while it can start none. `ship.attacks`: `rest` seconds to its next, the one it is at `now` and its `last`. `io`: `time()`, `sector()`, `friend(ship)` (you, if of its side, or null), and what the attacks ask of it. */
export function stepTurn(ship, attacks, mark, dt, io, able = true) {
  const a = ship.attacks;
  if (a.now === null) {
    a.rest = Math.max(0, a.rest - dt);
    if (a.rest > 0 || !able || !mark) return;
    const next = choose(attacks, ship, mark, io);
    if (next === null || !ship.turns.take(ship.id, io.time())) return;
    a.now = next;
    if (attacks.of[next].breaks) {
      a.part = ship.ai.quarry?.mount ? ship.ai.quarry : null;
      if (a.part || !atCapital(a)) a.shots++; // (with no part in its sight its turn at one waits)
    }
    attacks.of[next].starts(ship, mark, io);
  } else if (attacks.of[a.now].step(ship, mark, dt, io)) {
    a.last = a.now;
    a.now = null;
    a.rest = restOf(io.sector());
    ship.turns.end(ship.id, io.time());
  }
}
