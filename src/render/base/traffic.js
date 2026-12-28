// What flies and drives about Cairn at peace, and why (the timetable, timetable.js, says when). Each craft has one errand and keeps to it, between
// things that stand there: freight from space to the lift, ammunition from the lift to the guns, parts to the ships, people between the houses and
// the tower and from space to it, a pair on patrol from the strip, and trade by the port. What is not bought, or is broken, is nobody's errand.
import { BASE_PLAN, CARTWAYS, DOME_REACH, FILL, LEVEL, LOTS, LOT_HALF, OUTPOSTS, PADS, PLATES, POST_FLOOR, POST_STRIP, SPOTS, STRIP, STRIP_DECK, TOWN_FOOT, grownBy, offWay, onPost, plateSize, topAt } from '../../gen/baseplan.js';
import { levelStands } from '../../sim/base.js';
import { PORT_YAW, portAt, portPlan } from '../../gen/baseport.js';
import { BRIDGE, berthBy, stackBy } from './cliff.js';
import { BED, ammunition, bulker, cart, cutter, freight, freighter, hauler, pad, parts, party, plane, shuttle, skiff, trader } from './craft.js';
import { menders } from './mending.js';
import { BEAT, ROUND, ROWS, lay, load, people, placed, wayFrom } from './timetable.js';
import { TAU } from './soup.js';
const DEG = Math.PI / 180, AWAY = 1850; // how far off, in cloud and haze, a craft is gone from sight
const polar = (deg, r) => [Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r];

/** How high (x, z) lies on what stands there, or null where `r` round it is not level. `rough`: how much is level enough; `top(x, z)`: the highest thing at a place (shade.js). */
export function level(top, [x, z], r, rough = 0.9) {
  let low = Infinity, high = -Infinity;
  for (let a = -r; a <= r; a += 1.1) for (let b = -r; b <= r; b += 1.1) {
    if (Math.hypot(a, b) > r) continue;
    const y = Math.max(top(x + a, z + b), topAt(x + a, z + b));
    low = Math.min(low, y); high = Math.max(high, y);
    if (high - low >= rough) return null;
  }
  return high;
}
/** Whether (x, z) lies `by` off the carts' ways. */
export const offWays = ([x, z], by) => CARTWAYS.every((way) => offWay(way, x, z) > by);

// ---------- where they come down ----------
/** Everything that may stand on Cairn off the town's terraces, for the carts: { id, off(x, z): how far a place is from its walls }. */
const THINGS = [
  ...SPOTS.map(({ id, x, z, r }) => ({ id, off: (p, q) => Math.hypot(p - x, q - z) - r })),
  ...LOTS.map(({ id, x, z, yaw }) => ({ id, off: (p, q) => { const c = Math.cos(yaw), s = Math.sin(yaw), u = (p - x) * c - (q - z) * s, v = (p - x) * s + (q - z) * c; return Math.hypot(Math.max(0, Math.abs(u) - LOT_HALF[0]), Math.max(0, Math.abs(v) - LOT_HALF[1])); } })),
  ...FILL.map(({ x, z }, i) => ({ id: `fill${i}`, off: (p, q) => Math.hypot(p - x, q - z) - 18 })),
];
/** The middle of each that people come from. */
const CENTRES = Object.fromEntries([...LOTS.map((l) => [l.id, [l.x, l.z]]), ...FILL.map((f, i) => [`fill${i}`, [f.x, f.z]]), ['hands', PADS[1]]]);
/** Where people who land at `at` go in: the first wall towards `to`, or a little to a side of it. */
export function doorBy(at, [p, q], top) {
  const long = Math.min(34, Math.hypot(p - at[0], q - at[2])), way = Math.atan2(q - at[2], p - at[0]);
  let door;
  for (const aside of [0, 0.2, -0.2, 0.4, -0.4]) {
    const c = Math.cos(way + aside), s = Math.sin(way + aside), on = (d, side = 0) => [at[0] + c * d - s * side, at[2] + s * d + c * side]; // (they walk abreast)
    let d = 7, y = at[1], high = y;
    for (; d < long; d += 0.5) { high = Math.max(topAt(...on(d)), ...[-1.6, 0, 1.6].map((side) => top(...on(d, side)))); if (Math.abs(high - y) > 1.4) break; y = high; }
    const [x, z] = on(d + 0.5), found = [x, y, z];
    if (high > y) return found;
    door ??= found;
  }
  return door;
}
/** Whether a tree or a rock `w` across the half may be at (x, z): on no plate, nor where a craft comes down to one. */
export const offPlates = (x, z, w) => Object.entries(PLATES).every(([id, p]) => Math.hypot(x - p[0], z - p[1]) > plateSize(id) + 9 + w);
/** The landing places on the town's terraces at the tower's foot, by bearing and how far out: for shuttles, and lower down for skiffs. */
const LEDGES = { shuttle: [90, 32, 282, 150, 215, 340].map((deg) => polar(deg, 54)), skiff: [180, 225, 135, 285, 75, 330].map((deg) => polar(deg, 78)) };
const domesOf = ({ spots }) => SPOTS.filter(({ id }) => spots[id]?.id === 'generator' && !spots[id].broken);
const open = (domes, [x, z], r) => domes.every((o) => Math.hypot(x - o.x, z - o.z) > DOME_REACH + r + 5);
/** Level places on the terraces by `marks` over `top`, clear of `domes`: [x, y, z] each. */
function ledges(marks, r, top, domes) {
  const out = [];
  for (const [x, z] of marks) mark: for (let d = 0; d <= 14; d += 2) for (let a = 0; a < (d ? 12 : 1); a++) {
    const p = [x + Math.cos((a / 12) * TAU) * d, z + Math.sin((a / 12) * TAU) * d], y = open(domes, p, r) && out.every((o) => Math.hypot(o[0] - p[0], o[2] - p[1]) > 44) ? level(top, p, r) : null;
    if (y !== null) { out.push([p[0], y + 0.1, p[1]]); break mark; }
  }
  return out;
}
const towerPads = (state, top) => (state.tower.hurt ? { shuttle: [], skiff: [] } : { shuttle: ledges(LEDGES.shuttle, 8, top, domesOf(state)), skiff: ledges(LEDGES.skiff, 9.5, top, domesOf(state)) });
/** Where craft come down on the town's terraces, [x, y, z]: no tree is planted there. */
export const landings = (state, top) => Object.values(towerPads(state, top)).flat();

// ---------- the errands ----------
const GUNS = { flak: 'flak gun', fieldgun: 'field gun', popup: 'pop-up gun', pointdef: 'missile stopper', smokegun: 'smoke gun', mortar: 'mortar', rocketcarrier: 'rocket carrier', battery: 'battery', flakbattery: 'flak battery' };
const WORKS = { homes: 'the Homes', workshop: 'the Workshop', hangar: 'the Hangar', builders: "the Builders' yard", power: 'the Power station', medical: 'the Medical bay', gunnery: 'the Gunnery school', radar: 'the Radar station', beacon: 'the Beacon' };
/**
 * A place outside the town that an errand may begin or end at. `leaves`: where the one before it is left for, if a craft comes to it another way than it goes from it. `space(deg)`: the way in, over the drop, on that bearing. `postStrip(o)`: the strip of an
 * outpost, where they come down on the way out from Cairn and leave the other way, home by; whoever steps out walks to the houses.
 */
const space = (deg, up = 330) => ({ name: 'space', at: [polar(deg, AWAY)[0], LEVEL + up, polar(deg, AWAY)[1]], gone: true });
const runway = { name: 'the strip', by: 'strip', at: [-80, STRIP_DECK + 0.3, STRIP.z], yaw: Math.PI / 2, run: 70, landed: 42 };
function postStrip(o) {
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw), in_ = -(o.x * c - o.z * s) > 0 ? 1 : -1, y = o.top + POST_FLOOR + 0.35, [x, z] = onPost(o, -26 * in_, POST_STRIP.off), [p, q] = onPost(o, in_ > 0 ? -22 : 9, in_ > 0 ? 1 : -2); // `in_`: which way along it Cairn lies
  const place = { name: `the ${o.id} outpost`, by: `post${o.id}`, at: [x, y, z], yaw: Math.atan2(c * in_, -s * in_), run: 68, landed: 46 };
  return { ...place, leaves: { ...place, yaw: Math.atan2(-c * in_, s * in_) }, door: [p, y, q] };
}
/** All that stands of `state`, off the terraces, clear of its domes and of what hangs over its plate (a crane, by `top`): `at(id, name)`: the place by it, or null. */
function standing(state, top) {
  const { lots, spots } = state, domes = domesOf(state), whole = (list) => Object.entries(list).filter(([, t]) => t && !t.broken);
  const at = (id, name) => { const p = PLATES[id], r = plateSize(id); return p && open(domes, p, r) && level(top, p, r, 6) !== null ? { name, by: id, at: [p[0], plateHigh(p, r), p[1]], plate: r } : null; };
  const owned = grownBy(state);
  return {
    works: (kind) => { const found = whole(lots).find(([, t]) => t.id === kind); return found ? at(found[0], WORKS[kind]) : null; },
    mended: () => { const found = [...Object.entries(lots), ...Object.entries(spots)].find(([, t]) => t?.broken && t.mending); return found ? at(found[0], 'what is being mended') : null; },
    guns: (zones) => SPOTS.filter(({ id, zone }) => zones.includes(zone) && GUNS[spots[id]?.id] && !spots[id].broken).sort((a, b) => zones.indexOf(a.zone) - zones.indexOf(b.zone)).map(({ id }) => at(id, `the ${GUNS[spots[id].id]} at ${id}`)).filter(Boolean),
    houses: () => [...FILL.map(({ what, from }, i) => (what === 'houses' && owned >= from ? at(`fill${i}`, 'the houses') : null))].filter(Boolean),
    crew: (id) => at(id, 'the crew by the strip'),
  };
}
/** How high a plate `r` wide lies at [x, z]: over the highest ground under it. */
function plateHigh([x, z], r) {
  let y = topAt(x, z);
  for (let i = 0; i < 24; i++) for (const k of [0.5, 1]) y = Math.max(y, topAt(x + Math.cos((i / 24) * TAU) * r * k, z + Math.sin((i / 24) * TAU) * r * k));
  return y + 0.25;
}

// Each kind of craft: how fast it goes, how steeply it climbs, the room it takes, how high over the plateau it goes, how much of the round it spends on its way.
const FREIGHTER = { what: 'freighter', fast: 27, slope: 0.28, room: 26, size: 1.9, soft: 8, high: 105, aloft: 0.75 }, HAULER = { what: 'hauler', fast: 21, slope: 1.1, room: 14, size: 1.2, soft: 6, high: 58, aloft: 0.6 };
const SHUTTLE = { fast: 19, slope: 0.8, room: 7, size: 1.6, soft: 5, high: 48, aloft: 0.6 }, SKIFF = { fast: 38, slope: 0.42, room: 10, size: 1.9, soft: 7, high: 100, aloft: 0.75 };
/** The ways of an outpost's planes that are no line: the east's go round by north of the town, clear of your way in to the strip. */
const VIA = { east: [[[520, -240], [-120, -310], [-430, 20]], [[-400, 80], [-90, -380], [600, -330]]] };
const PLANE = { what: 'plane', fast: 36, slope: 0.4, room: 11, size: 1.25, soft: 7, high: 96, aloft: 0.5 };
/** Who calls at the port, by its berth: `out`: how far it goes straight before it climbs or turns away, `back`: how far of that it backs. */
const PORT_CRAFT = { skiff: { ...SKIFF, high: 40, aloft: 0.5, out: 45, back: 24 }, trader: { fast: 32, slope: 0.35, room: 17, size: 1, soft: 8, high: 60, aloft: 0.5, out: 60, back: 34 }, bulker: { fast: 20, slope: 0.16, room: 45, size: 1, soft: 14, high: 20, aloft: 0.4, out: 160, back: 110 } };
/**
 * Who flies over `state`, what for, and between what: { what, errand, from: the key it should begin at, round: its stops in turn, each { name, by: the id of what it is
 * there for ('tower', 'lift', 'strip' too), at, … }, or `gone`; `carry`: with its load on from there }. None goes to what does not stand.
 */
export function errands(state, top) {
  const there = standing(state, top), pads = towerPads(state, top), out = [], tower = (at) => ({ name: 'the tower', by: 'tower', at, plate: 7 }), nearest = (list, [x, , z]) => list.sort((a, b) => Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z)).shift();
  const by = (at, to) => ({ door: doorBy(at, to, top) });
  const lift = { name: 'the lift', by: 'lift', ...BRIDGE, brief: 16 }, carry = (o) => ({ ...o, carry: true });
  if ([-190, -135, -80, -20, 40, 110].every((x) => open(domesOf(state), [x, STRIP.z], 10))) out.push({ ...SKIFF, what: 'cutter', size: 1.7, fast: 56, room: 13, high: 120, from: 0, errand: 'patrol from the strip and back to it', pair: { late: 2, gap: 34, by: [-27, 5, 22] }, round: [runway, { ...space(215, 160), leaves: space(48) }], via: [[[175, 400]], [[-740, -160], [-640, 190]]] });
  for (const [i, o] of OUTPOSTS.entries()) if (levelStands(state.posts?.[o.id]) > 0) {
    const at = [-38, ...runway.at.slice(1)], strip = { ...runway, at, yaw: -Math.PI / 2, leaves: { ...runway, at } }; // (off again to the west: the other end is your ship's)
    out.push({ ...PLANE, from: 210 + i * 230, high: PLANE.high + 12 * i, errand: `people between the ${o.id} outpost and the strip`, load: 'people', round: [{ ...postStrip(o), carry: true, wait: 9 }, { ...strip, ...by(strip.at, [strip.at[0], STRIP.z - 60]), brief: 14 }], ...(VIA[o.id] && { via: VIA[o.id] }) });
  }
  for (const [e, deg, back] of [[1, 70, 58], [-1, 142, 128]]) out.push({ ...FREIGHTER, from: e > 0 ? 40 : 520, errand: 'freight from space to the lift', load: 'freight', side: e, round: [{ ...lift, ...berthBy(e) }, { ...carry(space(back)), leaves: space(deg) }] });
  for (const [zones, from] of [[['strip', 'outside'], 130], [['inside'], 430]]) { // the lift between any two guns
    const guns = there.guns(zones).slice(0, 3);
    if (guns.length) out.push({ ...HAULER, from, errand: 'ammunition from the lift to the guns', load: 'ammunition', round: guns.flatMap((gun) => [{ ...gun, wait: 4 }, carry(lift)]) });
  }
  const mended = there.works('builders') && there.mended(), ships = mended ?? there.works('hangar') ?? there.crew('crew'), shop = there.works(mended ? 'builders' : 'workshop');
  const source = shop && ships && Math.hypot(shop.at[0] - ships.at[0], shop.at[2] - ships.at[2]) > 60 ? shop : lift; // (next door it is wheeled over)
  if (ships) out.push({ ...HAULER, from: 760, errand: `parts from ${source.name} to ${ships.name}`, load: 'parts', round: [{ ...ships, wait: 4 }, carry(source)] });
  for (const [i, home] of [there.crew('hands'), there.works('homes'), ...there.houses()].filter(Boolean).slice(0, 5).entries()) {
    const at = nearest(pads.shuttle, home.at);
    if (at) out.push({ ...SHUTTLE, what: `shuttle ${i % 3}`, from: 90 + i * 210, errand: `people between ${home.name} and the tower`, load: 'people', round: [{ ...carry(home), ...by(home.at, CENTRES[home.by]), wait: 9 }, { ...tower(at), ...by(at, [0, 0]), wait: 5 }] });
  }
  for (const [i, [deg, back]] of [[112, 84], [152, 97], [66, 124]].entries()) if (pads.skiff[i]) out.push({ ...SKIFF, what: `skiff ${i}`, from: 170 + i * 330, errand: 'visitors from space to the tower', load: 'people', round: [{ ...tower(pads.skiff[i]), ...by(pads.skiff[i], [0, 0]), wait: 6 }, { ...carry(space(back)), leaves: space(deg) }] });
  return [...out, ...called(state, there)];
}
/**
 * Who calls at the port, each at a berth of its own as long as that stands: ships from space, and from level III, off its piers, small haulers that take what they brought to the
 * buildings nobody else flies to. In a bay a ship comes straight in from over the drop, and backs out before it turns; on a pier it comes down from over its pad.
 */
function called({ port }, there) {
  if (!port) return [];
  const { berths } = portPlan(port.level, port.broken), inTown = ['medical', 'gunnery', 'power', 'beacon', 'radar'].map(there.works).filter(Boolean), out = [];
  let small = 0;
  berths.forEach(({ kind, at, yaw, mouth }, i) => {
    const place = { name: 'the port', by: 'port', at: portAt(at), yaw: PORT_YAW + yaw }, fly = PORT_CRAFT[kind], [near, far] = i % 2 ? [54 + 5 * (i % 5), 122 + 6 * (i % 4)] : [148 - 5 * (i % 5), 76 - 5 * (i % 4)];
    const stop = !mouth ? place : { ...place, yaw: PORT_YAW, run: fly.out, landed: fly.out, backs: fly.back, leaves: { ...place, run: fly.out, landed: fly.out } };
    const to = kind === 'skiff' && !mouth && small++ % 2 === 0 ? inTown[(small - 1) / 2] : null, from = 60 + i * 131;
    if (to) out.push({ ...HAULER, from, errand: `goods from the port to ${to.name}`, load: 'parts', round: [{ ...to, wait: 4 }, { ...place, carry: true, wait: 6 }] });
    else out.push({ ...fly, what: kind === 'bulker' ? kind : `${kind} ${i % 3}`, from, errand: 'goods from space to the port', round: [{ ...stop, wait: 9 }, { ...space(near, 260 + 20 * (i % 4)), leaves: space(far, 280) }] });
  });
  return out;
}
const WIDE = 624, CELL = 6, SIDE = (2 * WIDE) / CELL; // what the base stands on, its port over the drop too, and the squares it is looked at in
/** The highest thing in each square of the base: a mast between two looks at `top` would be missed. In steps: a million looks. */
function* talls(top) {
  const map = new Float32Array(SIDE * SIDE).fill(-Infinity);
  for (let i = 0; i < SIDE * 5; i++) {
    if (i % 40 === 39) yield null;
    for (let j = 0; j < SIDE * 5; j++) { const k = Math.floor(i / 5) * SIDE + Math.floor(j / 5), y = top((j + 0.5) * (CELL / 5) - WIDE, (i + 0.5) * (CELL / 5) - WIDE); if (y > map[k]) map[k] = y; }
  }
  return map;
}
/** Whether (x, z) is over the part of the strip where your ship runs, or your way in to it. */
const overRun = (x, z) => x > 180 && Math.abs(z - STRIP.z) < 50;
/** Whether a way goes by the shorter side of the tower: out and back by the same side, no craft ever goes round it. */
function shortWay(keys) {
  const swing = (a) => Math.atan2(Math.sin(a), Math.cos(a)), on = keys.map(({ at: [x, , z] }) => Math.atan2(z, x));
  return Math.abs(on.reduce((sum, a, i) => sum + (i ? swing(a - on[i - 1]) : 0), 0) - swing(on.at(-1) - on[0])) < 0.1;
}
/** What whoever flies over `state` keeps clear of: { over(wide): (x, z) => the least height there for a craft so wide, round: { domes, tower, barred }, as wayFrom asks them }; in steps. */
export function* passing(state, top) {
  const domes = domesOf(state), tall = yield* talls(top), square = (v) => Math.min(SIDE - 1, Math.max(0, Math.floor((v + WIDE) / CELL)));
  for (const [x, y, z] of menders(state, top)) for (let i = square(z - 14); i <= square(z + 14); i++) for (let j = square(x - 14); j <= square(x + 14); j++) tall[i * SIDE + j] = Math.max(tall[i * SIDE + j], y + 12); // (those who mend hang there)
  const over = (wide) => (x, z) => {
    if (Math.hypot(x, z) > 800) return OUTPOSTS.some((o) => Math.hypot(x - o.x, z - o.z) < 260) ? BASE_PLAN.land(x, z) + 22 : 290; // the tops beyond, and what grows on them
    let y = topAt(x, z) + 24;
    for (let i = square(z - wide), last = square(z + wide); i <= last; i++) for (let j = square(x - wide), end = square(x + wide); j <= end; j++) y = Math.max(y, tall[i * SIDE + j] + 13);
    for (const d of domes) y = Math.max(y, LEVEL + Math.sqrt(Math.max(0, (DOME_REACH + 12) ** 2 - Math.max(0, Math.hypot(x - d.x, z - d.z) - wide * 0.7) ** 2)));
    return y;
  };
  return { over, round: { domes: domes.map(({ x, z }) => [x, z, DOME_REACH + 12]), tower: [0, 0, 60], barred: overRun } };
}
/** The ways of each of the `errands` from stop to stop: over all that stands, round the tower and the domes. */
function* flown(state, top) {
  const list = errands(state, top);
  yield null;
  const { over, round: clear } = yield* passing(state, top);
  yield null;
  for (const f of list) {
    const least = over(f.room > 20 ? f.room : Math.max(8, f.room)), round = f.pair ? { ...clear, tower: [0, 0, 100] } : clear;
    // Its round laid twice, not quite alike: each way bends a little, to one side or the other, and it goes them by turns.
    const rounds = [0, 1].map((turn) => f.round.map((from, i) => {
      const next = f.round[(i + 1) % f.round.length], to = next.leaves ?? next, [p, q] = [from.at, to.at], long = Math.hypot(q[0] - p[0], q[2] - p[2]), bow = Math.min(46, long * 0.14) * (turn ? -0.8 : 1) * (i % 2 ? 1 : -1);
      const ways = (f.via ? [f.via[i].map(([x, z]) => [x + turn * 50, z + turn * 40])] : [1, -1, 2.4, -2.4].map((k) => [[(p[0] + q[0]) / 2 + ((q[2] - p[2]) / long) * bow * k, (p[2] + q[2]) / 2 - ((q[0] - p[0]) / long) * bow * k]])).values();
      const flies = () => { const via = ways.next().value; return via && wayFrom(from, to, { ...f, high: LEVEL + f.high * (1 + 0.16 * turn), via, over: least, ...round }); };
      let keys = flies();
      while (keys.some(({ at: [x, , z] }) => overRun(x, z)) || (!f.via && !shortWay(keys))) { const other = flies(); if (!other) break; keys = other; }
      const { backs } = from, clear = backs && keys.findIndex(({ at }) => Math.hypot(at[0] - p[0], at[2] - p[2]) > backs);
      return { keys, backs: clear, wait: from.gone ? 1 : from.wait ?? 3, brief: from.brief, gone: from.gone, carry: from.carry };
    }));
    yield { ...f, rounds, times: Math.max(1, Math.min(14, Math.round((f.aloft * ROUND) / rounds[0].reduce((n, { keys }) => n + keys.length, 0)))) };
  }
}

// The carts: how many may be on each way, and the key each begins at.
const CARTS = [[0, 300, 560, 840], [60, 190, 370, 490, 700, 880]];
/** How far off the middle of its road a cart stands. */
export const BAY = 7;
const KERB = 16; // the way it takes to get there
/** A way of the carts as a line one can measure along: `at(d)`: [x, z] at `d`, `aside` off it to the right. */
function road(points) {
  const legs = points.map((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), long = legs.reduce((a, b) => a + b, 0);
  const on = (d) => { let r = ((d % long) + long) % long, i = 0; while (r > legs[i] && i < legs.length - 1) r -= legs[i++]; const p = points[i], q = points[(i + 1) % points.length]; return [p[0] + ((q[0] - p[0]) * r) / legs[i], p[1] + ((q[1] - p[1]) * r) / legs[i]]; };
  return { long, at(d, aside) { const [p, q, o] = [on(d - 4), on(d + 4), on(d)], n = Math.hypot(q[0] - p[0], q[1] - p[1]); return [o[0] - ((q[1] - p[1]) / n) * aside, o[1] + ((q[0] - p[0]) / n) * aside]; } };
}
/** Where a cart may stand by a road, off it and by the door of something that stands: { d: how far along, side, by }, `NEXT` apart at the least. */
function bays({ long, at }, doors, top) {
  const out = [], NEXT = 30;
  for (let d = 0; d < long - NEXT; d += 5) for (const side of [BAY, -BAY]) {
    const p = at(d, side), by = doors(p);
    if (!by || (out.length && d - out.at(-1).d < NEXT) || ![-18, -15, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15, 18].every((e) => { const q = at(d + e, side * Math.max(0, 1 - Math.abs(e) / KERB)), y = level(top, q, 5.2); return y !== null && Math.abs(y - topAt(...q)) < 0.3 && (e || offWays(q, BAY - 1.2)); })) continue;
    out.push({ d, side, by });
  }
  return out;
}
/** What of `state` a cart at [x, z], clear of it, stands at the door of, by id, or null: a building, a gun, houses, or with `town` the town's own terraces. */
const doorsOf = ({ lots, spots, ...state }, town) => {
  const owned = grownBy({ lots, spots, ...state }), up = THINGS.filter(({ id }) => (/^fill/.test(id) ? owned >= FILL[id.slice(4)].from : (lots[id] ?? spots[id]) && !(lots[id] ?? spots[id]).broken));
  return ([x, z]) => (up.some((o) => o.off(x, z) < 8) ? null : up.find((o) => o.off(x, z) < DOOR)?.id ?? (town && Math.hypot(x, z) < TOWN_FOOT + 10 ? 'town' : null));
};
const DOOR = 16;
/** The carts over `state`, each with the ways it drives, in turn; null now and then between two; in steps. */
export function* cartsOf(state, top) {
  const high = (x, z) => topAt(x, z) + 0.3;
  for (const [w, begins] of CARTS.entries()) {
    const { long, at } = road(CARTWAYS[w]), all = bays({ long, at }, doorsOf(state, w === 0), top), many = Math.min(begins.length, Math.floor(all.length / 2));
    for (const [n, from] of begins.slice(0, many).entries()) { // each its own doors, all the way round
      const mine = all.filter((_, i) => i % many === n).slice(0, 5), aside = (d, { d: at_, side }) => side * Math.max(0, 1 - Math.abs(d - at_) / KERB), end = (o) => { const [x, z] = at(o.d, o.side); return { at: [x, high(x, z), z], by: o.by }; };
      const trips = mine.map((a, i) => {
        const b = mine[i + 1] ?? { ...mine[0], d: mine[0].d + long }, via = [];
        for (let d = a.d + 3; d < b.d - 2; d += 3) via.push(at(d, aside(d, a) + aside(d, b)));
        return { keys: wayFrom(end(a), end(b), { fast: 8.5 + (n % 4) * 0.8, via, ground: high, soft: 2 }), wait: 2 + ((n * 3 + i * 5) % 4) };
      });
      yield { what: `cart ${(w * 4 + n) % 6}`, errand: 'deliveries from door to door', drives: true, from, size: 1.15, room: 0, round: mine.map(end), rounds: [trips], times: 3 };
    }
    yield null;
  }
}

/** All of it over `state`, laid into one timetable: each { what, size, keys, … }; in steps. */
export function* timetable(state, top) {
  const sky = [];
  for (const crowd of [flown(state, top), cartsOf(state, top)]) for (const craft of crowd) {
    // It goes its round as often as its `times`, the waits of no two alike; once less where that leaves it no room among the others.
    for (let n = craft?.times ?? 0; n > 0; n--) if (yield* lay(sky, { ...craft, trips: Array.from({ length: n }, (_, k) => craft.rounds[k % craft.rounds.length].map((t, i) => ({ ...t, wait: t.wait * (0.7 + 0.2 * ((k * 2 + i) % 4)) }))).flat() })) break;
    yield;
  }
  return sky;
}
const DRAWN = { trader, bulker: () => bulker, freighter: () => freighter, hauler: () => hauler, cutter: () => cutter, plane: () => plane, skiff, shuttle, cart }, LOADS = { freight, ammunition, parts };
/** How the craft or cart `what` ('skiff 2') is drawn. */
export const craftOf = (what) => { const [kind, k] = what.split(' '); return DRAWN[kind](Number(k)); };
const STOWED = 7; // how far down what is set down goes, under the plate
/** When `craft` is next at a stop or out of sight, as a key at or after `k` of the round: it, and what it carries, comes back into view there. */
const stopsOf = ({ keys }) => (k) => {
  for (let n = 0; n < ROUND; n++) { const a = keys[(k + n) % ROUND], b = keys[(k + n + 1) % ROUND]; if (!a.size || (a.at[0] === b.at[0] && a.at[1] === b.at[1] && a.at[2] === b.at[2])) return k + n; }
  return k;
};
/** Puts what `sky` has into the crowd `m` (movers.js), with what it carries and the plates it lands on; in steps. */
export function* traffic(m, sky) {
  const add = (what, draw, craft, by = craft) => { m.shape(what, draw); m.add(what, placed(craft), { period: ROUND * BEAT, rows: ROWS, size: craft.size, stops: stopsOf(by) }); }, laid = new Set();
  for (const craft of sky) {
    yield;
    add(craft.what, craftOf(craft.what), craft);
    if (craft.load === 'people') { m.shape('people', party); m.add('people', placed({ ...craft, keys: people(craft) }), { period: ROUND * BEAT, rows: ROWS, step: 8, size: 1.2, stops: stopsOf(craft) }); }
    else if (craft.load) { const [x, y, z] = craft.side ? stackBy(craft.side) : []; add(craft.load, LOADS[craft.load], { ...craft, keys: load(craft, () => (craft.side ? [x, y - BED * craft.size, z] : null), STOWED) }, craft); }
    for (const { plate, at } of craft.round) if (plate && !laid.has(String(at))) { laid.add(String(at)); m.shape(`plate ${plate}`, pad(plate)); m.add(`plate ${plate}`, () => ({ at: [at[0], at[1] - 0.1, at[2]] })); }
  }
}
