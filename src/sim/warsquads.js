// How a squad moves in a battle on the ground (the ground war design, §3c: knots, not rows; groundwar.js has the battle): the shape it keeps, the
// way each of it finds over the torn ground (gen/battleways.js), and what it is about: it drives up, holds behind what cover there is while another goes on,
// then rushes on and stops again, or gives ground. Some go round by a flank, the hurt back off, and one whose way is barred looks for another.
import { STRIP } from '../gen/battlefield.js';
import { WAY, through } from '../gen/battleways.js';
import { VEHICLES, leftOf } from './vehicles.js';

/** Where a squad's tanks and its third stand: so far `back` from its foremost, so far to one `side`. */
export const SHAPES = Object.freeze({
  wedge: [[0, 0], [27, 31], [32, -29]],
  pair: [[0, 0], [11, 36], [62, 14]],
  line: [[0, -36], [7, 2], [-4, 39]],
  steps: [[0, 0], [25, 29], [48, 57]],
});
const PAIRS = Object.freeze({ aside: [10, 13], back: 8, wide: 4 / 3 }); // two that share one of those places go abreast, each so far to its own side of it and up to so much before or behind it, the shape so much wider for it: in file the second would stand behind the first as that stops, out of reach
/** …and a shield vehicle's: its tanks close behind its wall, abreast too. */
const BEHIND_WALL = [[0, 0], [37, 13], [43, -13]], ALONE = 40;  // (with no tank left to shelter it stays this far behind the foremost of anyone's)
const LOOSE = [0.9, 1.3], OFF = 6;                 // a shape is drawn so much wider or closer, and each of it stands this far off its place
export const TRAILS = Object.freeze({ flaktank: 35, rack: 65, greatrockets: 85, siegegun: 105 }); // these stand so much further back than their shape has them
const FLANK = Object.freeze({ odds: 0.3, from: 280, till: 130, wide: 70 }); // so many go round: out at the edge from so far before the front till so far past it, on the strip's wide side so much further out
const BENDS = 190, SWAY = 62;                      // a way bends every so often, by so much at the most
const FACES = [0.75, 35];                          // so many are sent to face a squad of theirs, so far aside of it at the most: the fight is in knots too
const SPREAD = 45;                                 // squads keep this far from the strip's edge
export const ROOM = 22, CLEAR = [7, 1];                  // nobody is set down nearer than this to another, nor, where one is long, than so much more than the room they leave (vehicles.js `roomOf`): of another squad, and of its own
const UP_TO = 2, BEHIND = 150;                     // they come up at this many times their speed till they are this near to their own foremost, and with nobody to come on either side wherever nobody is before them
const RUSH = Object.freeze({ speed: 2, takes: [3, 6.5], late: 1.1, joins: 0.35 }); // a push: at so many times its speed, for so long (s), each up to so much late; and how often the squad beside it goes too
const YIELDS = Object.freeze({ odds: 0.4, near: 105, takes: [5, 9] }); // a squad that has them so near gives ground now and then instead, its guns on them, for so long (s)
const HOLDS = [5, 13], STOPS = 2.2;                // s between two pushes, and in which each stops for it
const FIGHTS = 190, SITS = [5, 12];                // …and one that comes to a scrape with any of theirs this near fights from it for so long (s)
const CLOSES = 125;                                // an arc gun goes on alone while the others hold, till one of theirs is this near: it reaches no further than 160
const COVER = 75;                                  // one that is to stop goes on to a scrape on its way this near
const SEES = 230;                                  // a squad is in the fight with one of theirs this far ahead
const BEARS = 0.6, ABREAST = 260;                  // it fires across the line, not along it: at what is further ahead of it than this share of how far aside; and it minds none of theirs further aside than that
const STAND_OFF = Object.freeze({ vehicle: 75, stand: 95, edge: 15, reach: 0.95 }); // it goes no nearer than this, along the strip, to a stand it shoots at, or to any of theirs it can hit from there: one within so much of its reach, and, far aside, from so much before it would lose it (`BEARS`)
const STATION = Object.freeze({ off: 8, slow: 0.45, quick: 1.35 }); // one so far ahead of its place in the squad slows down, one so far behind it hurries
const BACKS = Object.freeze({ odds: 0.5, under: 0.5, by: 55, speed: 0.7, waits: 12 }); // one in two, hurt under so much of its hull, backs off so far, at this share of its speed, and holds there for so long (s)
const BARRED = Object.freeze({ after: 2.5, by: 14, most: 3, room: 12, near: 44, keeps: 4, waits: [6, 12], shut: 36 }); // one that has waited so long (s) for another goes back so far, and round whoever stands there with as much room as it must leave them (groundwar.js BESIDE); twice and thrice (`most`) as far when it is barred again this near (further than it ever goes back, or that would count as elsewhere), and after that it waits a while where it is (s); and it knows so many points of the way it came; one that keeps behind its tanks drives on where it has one shut in so near behind it (`shut`)
const PASSED = Object.freeze({ short: 120, by: 5, after: 12, most: 75, aside: 2, further: 0.5, room: 40 }); // a squad so near where it may go, that has got on by less than so much in so long (s) with nobody to fire at while a gun or bunker there still stands, has gone by that on the other side, or others are in its way: it gives ground (s at the most) till it may cross to it, so many units for each it is off to the side (`further`: so much of that more each time in a row, for what lies there may keep it from crossing sooner) and some more
const SKEW = 0.6, GLANCE = 1.1, GLANCES = [2, 6];  // how far one that stops swings its hull aside, and its idle turret looks round (radians), and how often (s)
const CLOSE = 20;                                  // …but with nobody of its own this near
const TRIES = 14, STEPS = [0, 10, -10, 20, -20]; // places looked for a squad at once; and how far aside of its own one of it is set down instead, where that is taken or no ground: of six one nearly always is
const FALLEN = 48;                                 // the last so many that fell here are driven round
const LIES = 5.5;

/** The squads of a battle's `armies` over `field` (battlefield.js): `rng` their own stream, `on(a, u)` how far along its way what stands at `u` is for army `a`; `a.bar` the gun or bunker that keeps the place it is to take from falling, or null, `a.lasts` whether nobody is to come on either side, and `a.presses` whether that place is open to it, by you: it goes on without a halt; `passed(a, u)` with nobody to come on either side, the nearest of the other army's that has got by whoever is `u` along its way, or null; `walked`: a great walker has the strip's wide side to itself. */
export function createSquads({ field, armies, rng, on, passed = () => null, walked = false }) {
  const { at, ways } = field, fallen = [], stands = [];
  const uAt = (a, along) => (a.way > 0 ? along : on(a, along)); // (it is its own way back)
  const place = (v) => { const { x, z } = v.ship.flight.position; v.war.v = at.v(x, z); v.war.u = on(v.war.squad.a, at.u(x, z)); v.war.near = null; };
  const edge = (s) => s * (STRIP.half - SPREAD + (s === field.side && !walked ? FLANK.wide + SPREAD : 0));

  /** Whether nobody stands near (along, v) of army `a`'s for one who leaves `room`, and the ground is good. */
  function free(a, along, v, room) {
    if (!ways.open(uAt(a, along), v)) return false;
    for (const { a: o, driven: { list } } of armies.map((o) => ({ a: o, driven: o.driven }))) for (const e of list) if (e.ship.alive && e.war && Math.hypot(uAt(o, e.war.u) - uAt(a, along), e.war.v - v) < Math.max(ROOM, room + e.room + CLEAR[0])) return false;
    return true;
  }
  /** Where across a squad of `a` is to fight: before one of theirs that nobody of its own is at, or, of a few places, the one furthest from its army's other squads. */
  function apart(a) {
    const foes = a.foe.squads.filter((f) => a.squads.every((s) => Math.abs(s.across - f.across) > FACES[1] + 30));
    if (foes.length && rng.chance(FACES[0])) return rng.pick(foes).across + rng.range(-FACES[1], FACES[1]);
    let best = 0, most = -1;
    for (let i = 0; i < 6; i++) {
      const v = rng.range(-STRIP.half + SPREAD, STRIP.half - SPREAD);
      let near = Infinity;
      for (const s of a.squads) near = Math.min(near, Math.abs(s.across - v));
      if (near > most) [best, most] = [v, near];
    }
    return best;
  }
  /** Where a squad that starts at (along, v0) and is to fight about `across` wishes to be at each u; one in some goes round by a flank. */
  function wishOf(a, along, v0, across) {
    const flank = rng.chance(FLANK.odds) ? edge(rng.chance(0.65) ? field.side : -field.side) : null, knots = [[along, v0]];
    for (let u = along + BENDS * rng.range(0.5, 1); u < STRIP.to + BENDS; u += BENDS * rng.range(0.7, 1.2)) {
      const d = u - a.fore, out = flank !== null && d > -FLANK.from && d < FLANK.till;
      knots.push([u, out ? flank + rng.range(-12, 12) : Math.max(-STRIP.half + 25, Math.min(STRIP.half - 25, across + rng.range(-SWAY, SWAY)))]);
    }
    const go = through(knots);
    return { flank, wish: (u) => go(on(a, u)) };
  }

  /** The way of `war`'s vehicle from (along, v) on, as a lane of vehicles.js, or null, with the points it `came` by before that, aside of the lanes of its `mates`; and the scrapes on it. */
  function wayOn(a, war, along, v, others, mates, came = []) {
    const { squad, side } = war, points = ways.path(a.way, uAt(a, along), v, (u) => squad.wish(u) + side, others, mates.map((lane) => lane.points));
    if (!points) return null;
    war.scrapes = field.scrapes.filter((s) => points.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 14)).map((s) => ({ x: s.x, z: s.z, along: on(a, s.u) })).sort((p, q) => p.along - q.along);
    points.unshift(...came); // (behind it: what scrapes lie there it has left)
    const left = leftOf(points), n = points.length - 1, end = a.way > 0 ? STRIP.to : STRIP.from; // (not its own last point: that is a place short for every other way, and of two abreast the one behind would count as ahead)
    return { way: a.ways[0], points, breach: n, hold: n, left, rank: points.map((p) => Math.abs(p.u - end)) };
  }

  const matesOf = (v) => v.war.squad.all.filter((o) => o !== v && o.ship.alive).map((o) => o.lane);

  /** The shape a squad of `kinds` keeps: how far `back` from its foremost each stands, and how far to one `side`. */
  function shaped(kinds, rooms = []) {
    const shape = kinds[0] === 'shield' ? BEHIND_WALL : SHAPES[rng.pick(Object.keys(SHAPES))], turned = rng.chance(0.5) ? 1 : -1, loose = rng.range(...LOOSE);
    const pairs = kinds.length > 3, wide = turned * loose * (pairs ? PAIRS.wide : 1);
    const spots = (pairs ? kinds.filter((_, i) => i % 2 === 0) : kinds).map((kind, i) => ({ back: shape[i][0] * loose + (TRAILS[kind] ?? 0) + rng.range(-OFF, OFF), side: shape[i][1] * wide + rng.range(-OFF, OFF) }));
    return pairs ? kinds.map((kind, i) => { const { back, side } = spots[i >> 1]; return { back: back + rng.range(-PAIRS.back, PAIRS.back), side: side + (i % 2 ? -1 : 1) * Math.max(rng.range(...PAIRS.aside), (rooms[i] ?? 0) + CLEAR[1]) }; }) : spots;
  }
  /** A squad of `a` that starts at `starts`, `[[along, v]]`, its foremost `lead` along, for its place `v0` across, to fight about `across` (`goes`: wishOf's), round what `lies` about, each aside of the last ones' ways (null: with neither minded): `{ squad, wars }`, the ways of each in `a.paths`; null where one has none. */
  function formed(a, { lead, v0, across, spots, starts, goes = null }, lies = fallen) {
    const squad = { a, all: null, across, shelter: null, order: 'drive', left: 0, stuck: 0, came: -Infinity, turns: null, tries: 0, lead, exchange: null, rests: rng.range(0, 3), ...(goes ?? wishOf(a, lead, v0, across)) };
    const wars = spots.map((spot, i) => ({ squad, ...spot, u: starts[i][0], v: starts[i][1], backs: 0, asked: false, hurt: false, bars: 0, barU: 0, barV: 0, holds: 0, dug: false, next: 0, scrapes: [], late: 0, still: false, looks: 0, near: null, stops: false }));
    a.paths = [];
    for (let i = 0; i < wars.length; i++) { const lane = wayOn(a, wars[i], ...starts[i], lies, lies ? a.paths : []); if (!lane) return null; a.paths.push(lane); }
    return { squad, wars };
  }
  /** `all`, just made, are the vehicles of the squad `formed`. */
  function joins(a, { squad, wars }, all) {
    squad.all = all;
    squad.shelter = all.find((v) => v.wall) ?? null;
    all.forEach((v, i) => { v.war = v.ship.ai.war = wars[i]; });
    a.squads.push(squad);
    return squad;
  }

  /**
   * The next squad of `a`, its foremost `lead` along its way, set down there: null if there is no room. `kinds`: who they are (squadOf), `rooms` the room each leaves.
   */
  function muster(a, lead, kinds, rooms) {
    for (let tries = 0; tries < TRIES; tries++) {
      const across = apart(a), v0 = Math.max(-STRIP.half + SPREAD, Math.min(STRIP.half - SPREAD, across * 0.8 + rng.range(-70, 70))), spots = shaped(kinds, rooms);
      const starts = [];
      for (const [i, { back, side }] of spots.entries()) {
        const u = Math.max(STRIP.from, lead - back), stands = (v) => free(a, u, v, rooms[i]) && starts.every(([p, q], k) => Math.hypot(p - u, q - v) > Math.max(ROOM - 6, rooms[i] + rooms[k] + CLEAR[1]));
        const step = STEPS.find((by) => stands(v0 + side + by));
        if (step === undefined) break;
        starts.push([u, v0 + side + step]);
      }
      if (starts.length < spots.length) continue;
      const its = formed(a, { lead, v0, across, spots, starts });
      if (its) return joins(a, its, a.driven.place(0, () => 0));
    }
    return null;
  }

  const inward = (v) => Math.max(-STRIP.half + SPREAD, Math.min(STRIP.half - SPREAD, v));
  /** Whether one of `a` that comes to (`u` along, `v`) from off the strip has a way on from there. */
  const finds = (a, { u, v }) => ways.path(a.way, uAt(a, u), v, () => inward(v)) !== null;
  /** The `spots` of a squad of `kinds`, those of one kind dealt to who starts on that side (`starts`), or their ways cross where they come out. */
  function sided(kinds, spots, starts) {
    const dealt = spots.slice();
    for (const kind of new Set(kinds)) {
      const its = kinds.flatMap((k, i) => (k === kind ? [i] : [])), by = its.slice().sort((i, k) => starts[i][1] - starts[k][1]);
      its.sort((i, k) => spots[i].side - spots[k].side).forEach((i, n) => { dealt[by[n]] = spots[i]; });
    }
    return dealt;
  }
  /** A squad of `kinds` of `a` to be let out where `ends` has it, `[{ u, v }]`, each where it `finds` a way: `formed`'s. */
  function letOut(a, ends, kinds) {
    const lead = Math.max(...ends.map(({ u }) => u)), starts = ends.map(({ u, v }) => [u, v]), [{ v: v0 }] = ends;
    for (let tries = 0; tries < TRIES; tries++) {
      const its = formed(a, { lead, v0, across: apart(a), spots: sided(kinds, shaped(kinds), starts), starts });
      if (its) return its;
    }
    return formed(a, { lead, v0, across: inward(v0), spots: ends.map(({ v }) => ({ back: 0, side: inward(v) - inward(v0) })), starts, goes: { flank: null, wish: () => inward(v0) } }, null); // (what fell about it shuts it in: over that, each the way it `finds`)
  }

  /** One whose way is barred finds another from where it stands, round whoever is near it; if there is none it goes on as it was, and is barred once more if they are still there. */
  function wayRound(a, v) {
    stands.length = 0;
    stands.push(...fallen);
    for (const o of armies) for (const e of o.driven.list) if (e !== v && e.ship.alive && Math.hypot(e.war.v - v.war.v, uAt(o, e.war.u) - uAt(a, v.war.u)) < 140) stands.push({ u: uAt(o, e.war.u), v: e.war.v, r: BARRED.room });
    const came = v.lane.points.slice(Math.max(v.exits, v.next - BARRED.keeps), v.next), lane = wayOn(a, v.war, v.war.u, v.war.v, stands, matesOf(v), came);
    if (lane) sets(v, lane, came);
  }

  /** …and a way back for `far` units from where it stands, whichever it came by. */
  function wayBack(a, v, far) {
    const back = ways.path(-a.way, uAt(a, v.war.u), v.war.v, () => inward(v.war.v), fallen)?.slice(1, 2 + Math.ceil(far / (2 * WAY))).reverse(), lane = back && wayOn(a, v.war, v.war.u, v.war.v, fallen, matesOf(v), back);
    if (lane) sets(v, lane, back);
  }
  /** `v` is on `lane` from now on, where it stands, with `came` behind it. */
  const sets = (v, lane, came) => { v.lane = lane; v.next = came.length + 1; v.exits = v.war.next = 0; };

  /** How far ahead of `v` the nearest of the other army is, of those before it and not far aside: Infinity with none. Into `stops` whether it is as near to any of them as it goes. Looked up once a step: nobody is anywhere else till the next (`place`). */
  let stops = false;
  function foeAhead(a, { war, st }) {
    if (war.near !== null) { stops = war.stops; return war.near; }
    const { list } = a.foe.driven, reach = STAND_OFF.reach * (st.reach ?? VEHICLES.tank.reach); // (a shield vehicle stops for the tanks behind it)
    let least = Infinity;
    stops = false;
    for (let i = 0; i < list.length; i++) {
      const { ship, war: w } = list[i], aside = Math.abs(w.v - war.v);
      if (!ship.alive || aside > ABREAST) continue;
      const d = on(a, uAt(a.foe, w.u)) - war.u;
      if (d <= aside * BEARS) continue;
      least = Math.min(least, d);
      if (d < Math.max(STAND_OFF.vehicle, aside * BEARS + STAND_OFF.edge) && Math.hypot(d, aside) < reach) stops = true;
    }
    war.stops = stops;
    return (war.near = least);
  }
  /** Whether `v` is as near as it goes to one of theirs it can fire at from there. */
  const stopsFor = (a, v) => { foeAhead(a, v); return stops || (a.lasts && v.aim?.kind === 'vehicle' && v.aim.e.alive); };

  // ---------- what a squad is about ----------

  function begin(squad, order, left) {
    squad.order = order;
    squad.left = left;
    for (const v of squad.all) v.war.late = rng.range(0, order === 'rush' ? RUSH.late : STOPS);
  }
  /** `squad` is `over` so far past where it is to go: it gives ground, and then crosses to `mark` (`turned`): the gun or bunker that still holds the place, too far aside to fire at, or one of theirs that got by; with none, to the open place, where it stood across. */
  function turns(a, squad, mark, over) {
    squad.turns = mark ? inward(at.v(mark.flight.position.x, mark.flight.position.z)) : squad.across;
    squad.stuck = 0;
    squad.came = -Infinity;
    let off = 0; // (by whoever of it is furthest aside: its middle may lie right before the gun, with none of it there)
    for (const v of squad.all) if (v.ship.alive) off = Math.max(off, Math.abs(squad.turns - v.war.v));
    const far = Math.max(0, over) + PASSED.aside * (1 + PASSED.further * squad.tries++) * off + PASSED.room;
    for (const v of squad.all) if (v.ship.alive) wayBack(a, v, far);
    begin(squad, 'yield', Math.min(PASSED.most, far / (givesAt(squad) * squad.all[0].st.speed)));
  }
  /** How many times its speed `squad` gives ground at: the last of a battle that turn go back as fast as they come on. */
  const givesAt = ({ a, turns: to }) => BACKS.speed * (to !== null && a.lasts ? UP_TO : 1);
  function turned(a, squad) {
    const to = squad.turns;
    Object.assign(squad, { turns: null, flank: null, wish: () => to });
    for (const v of squad.all) if (v.ship.alive) wayRound(a, v);
    begin(squad, 'drive', 0);
  }
  function command(a, squad, dt) {
    const { all } = squad;
    let gone = -Infinity, lead = 0, across = 0, n = 0, tanks = 0, led = 0, fights = false, aims = false, near = Infinity;
    for (let i = 0; i < all.length; i++) {
      const v = all[i];
      if (!v.ship.alive) continue;
      n++;
      across += v.war.v;
      if (TRAILS[v.kind]) continue;
      if (v.kind !== 'shield') tanks++;
      gone = Math.max(gone, v.war.u);
      lead += v.war.u + v.war.back;
      led++;
      near = Math.min(near, foeAhead(a, v));
      if (v.aim?.e.alive) aims = true;
      if (aims || near < SEES) fights = true;
    }
    if (n === 0) return false;
    squad.across = across / n;
    squad.lead = tanks ? lead / led : Infinity;
    squad.left -= dt;
    if (aims) squad.tries = 0;
    let mark = null, over = gone - a.limit, past = false;
    if (led > 0 && !aims && squad.turns === null) { // (one of theirs may be near, and too far aside to fire at)
      mark = a.bar;
      past = over > (mark ? -PASSED.short : PASSED.room);
      const by = mark ? null : passed(a, gone);
      if (by) { mark = by; past = true; over = gone - on(a, at.u(by.flight.position.x, by.flight.position.z)); }
    }
    squad.stuck = past && gone < squad.came + PASSED.by ? squad.stuck + dt : 0;
    if (squad.stuck === 0) squad.came = gone;
    if (squad.stuck > PASSED.after) turns(a, squad, mark, over);
    else if (a.presses && squad.turns === null && fights && squad.order !== 'yield' && (squad.order !== 'rush' || squad.left <= 0)) begin(squad, 'rush', rng.range(...RUSH.takes));
    else if (squad.order === 'drive') { if (fights) begin(squad, 'hold', rng.range(...HOLDS)); }
    else if (squad.left > 0) return true;
    else if (squad.turns !== null) turned(a, squad);
    else if (squad.order === 'rush' || squad.order === 'yield') begin(squad, 'hold', rng.range(...HOLDS));
    else if (!fights) begin(squad, 'drive', 0);
    else if (near < YIELDS.near && rng.chance(YIELDS.odds)) begin(squad, 'yield', rng.range(...YIELDS.takes));
    else if (a.squads.some((s) => s.order === 'rush')) squad.left = rng.range(1, 3); // (one push at a time: the others hold)
    else {
      const takes = rng.range(...RUSH.takes);
      begin(squad, 'rush', takes);
      if (rng.chance(RUSH.joins)) {
        let beside = null;
        for (const s of a.squads) if (s !== squad && s.order === 'hold' && Math.abs(s.across - squad.across) < 170 && (!beside || Math.abs(s.across - squad.across) < Math.abs(beside.across - squad.across))) beside = s;
        if (beside) begin(beside, 'rush', takes);
      }
    }
    return true;
  }

  /** Whether one of its squad backs off from a barred way, close by, or any squad's gives ground to turn (`turns`): then whoever trails goes back too, or they could not. */
  function comeBack(v) {
    const { squad } = v.war, { list } = squad.a.driven;
    for (let i = 0; i < list.length; i++) {
      const o = list[i], turning = o.war.squad.order === 'yield' && o.war.squad.turns !== null;
      if (o !== v && o.ship.alive && !TRAILS[o.kind] && (turning || (o.war.squad === squad && o.war.backs > 0)) && Math.hypot(o.war.u - v.war.u, o.war.v - v.war.v) < CLOSE + BARRED.by) return true;
    }
    return false;
  }

  /** Whether `v`, one that keeps behind its tanks, stands before a tank of its army, or is whom it last had to wait for, that has found no way round it: or each would wait for the other for good. */
  function shutsIn(v) {
    const { war } = v, { list } = war.squad.a.driven;
    for (let i = 0; i < list.length; i++) {
      const o = list[i], on = war.u - o.war.u;
      if (o !== v && o.ship.alive && !TRAILS[o.kind] && o.war.bars >= BARRED.most && (o.waits || o.war.holds > 0) && (o.by === v || (on > 0 && on < BARRED.shut && Math.abs(o.war.v - war.v) < BARRED.shut))) return true;
    }
    return false;
  }

  /** Whether `v` is held up by one of its squad that keeps behind the tanks as it does and has stopped there: then it is as far as it was to come. */
  const upTo = (v, { by } = v) => Boolean(by && TRAILS[v.kind] && TRAILS[by.kind] && by.war.squad === v.war.squad && by.war.still);

  /** `v` stands: its hull swings aside, as nobody stops dead straight, where there is room to. */
  function halts(v) {
    const { war } = v;
    if (war.still) return 0;
    war.still = true;
    v.skew = rng.range(-SKEW, SKEW);
    const { list } = war.squad.a.driven;
    for (let i = 0; i < list.length; i++) if (list[i] !== v && list[i].ship.alive && Math.hypot(list[i].war.u - war.u, list[i].war.v - war.v) < CLOSE) v.skew = 0;
    return 0;
  }
  /** How many times its speed `v` of army `a` drives at now (see createVehicles' `pace`). */
  function pace(a, v, dt) {
    const { war, ship } = v, { squad } = war, p = ship.flight.position;
    if (v.next < v.exits) return moves(v, 1); // (out of its dropship first)
    if (!war.asked && ship.dmg.hull < ship.dmg.hullMax * BACKS.under) { war.asked = true; if (rng.chance(BACKS.odds)) { war.backs = BACKS.by; war.hurt = true; } }
    if (war.backs > 0) {
      war.backs -= BACKS.speed * v.st.speed * dt;
      war.dug = war.still = false;
      if (war.backs > 0) return -BACKS.speed;
      if (war.hurt) { war.hurt = false; war.holds = BACKS.waits; } else if (squad.turns === null) wayRound(a, v); // (one that turns has its way back already, and with another would stand at the head of that, before whoever is to go back past it)
    }
    if (war.holds > 0) { war.holds -= dt; return halts(v); }
    if (v.barred > BARRED.after && upTo(v)) v.barred = 0;
    if (v.barred > BARRED.after) {
      war.bars = Math.hypot(war.u - war.barU, war.v - war.barV) < BARRED.near ? war.bars + 1 : 1;
      war.barU = war.u;
      war.barV = war.v;
      v.barred = 0;
      if (war.bars > BARRED.most) { war.bars = BARRED.most; war.holds = rng.range(...BARRED.waits); return halts(v); } // (no way round them: it is in reserve till they go on)
      war.backs = BARRED.by * war.bars;
      return -BACKS.speed;
    }
    if (squad.order === 'yield' && (war.late -= dt) <= 0) { war.dug = war.still = false; return -givesAt(squad); }
    // The next scrape on its way: cover, if it is to stop.
    let s = war.scrapes[war.next];
    while (s && s.along < war.u - 0.5) {
      s = war.scrapes[++war.next];
      if (foeAhead(a, v) < FIGHTS && squad.order !== 'yield' && !a.presses) { war.holds = rng.range(...SITS); return halts(v); }
    }
    const before = war.scrapes[war.next - 1];
    war.dug = Boolean((s && Math.hypot(s.x - p.x, s.z - p.z) < 14) || (before && Math.hypot(before.x - p.x, before.z - p.z) < 14));
    const trails = TRAILS[v.kind] ?? (v.kind === 'shield' && squad.lead === Infinity ? ALONE : undefined);
    if (trails && comeBack(v)) return -BACKS.speed;
    if (war.u >= a.limit || stopsFor(a, v)) return halts(v);
    if (!trails && v.aim?.e.alive && v.aim.kind === 'stand') { const q = v.aim.e.flight.position; if (on(a, at.u(q.x, q.z)) - war.u < STAND_OFF.stand) return halts(v); }
    war.late -= dt;
    let times = a.fore - war.u > BEHIND || (a.lasts && foeAhead(a, v) > SEES) ? UP_TO : 1; // (nor do the last of a battle take their time to whoever is left)
    if (trails && shutsIn(v)) return moves(v, times);
    if (trails && squad.lead === Infinity) return a.alone || war.u < a.fore - trails ? moves(v, times) : halts(v); // (its tanks are gone: behind anyone's, or on by itself where the army has no more)
    const off = war.u + war.back - squad.lead;
    if (trails) return off > STATION.off || war.u > a.fore - trails * 0.5 ? halts(v) : moves(v, off < -STATION.off ? times * STATION.quick : times);
    if (squad.shelter?.ship.alive && squad.shelter !== v && off > 0) return halts(v); // (it keeps behind the wall)
    if (squad.order === 'hold') {
      if (v.kind === 'arcgun' && foeAhead(a, v) > CLOSES) return moves(v, Math.max(times, STATION.quick));
      if (war.late <= 0 && !(s && s.along - war.u < COVER && s.along - war.u > 1)) return halts(v);
    } else if (squad.order === 'rush') {
      if (war.late > 0) return halts(v);
      times = Math.max(times, RUSH.speed);
    }
    return moves(v, off > STATION.off ? times * STATION.slow : off < -STATION.off ? times * STATION.quick : times);
  }
  const moves = (v, times) => { v.war.still = false; return times; };

  return {
    muster, letOut, finds, joins, pace,
    /** All of army `a` gives ground for `takes` seconds. */
    yields(a, takes) { for (const squad of a.squads) begin(squad, 'yield', takes); },
    /** Whether `v` may turn its gun to `e`: it lies across the line from it, not along it. What keeps the place it is to take, and the last of theirs, it fires at wherever they are: they may stand beside it. */
    bears(a, v, e) {
      if (a.lasts || e === a.bar) return true;
      const q = e.flight.position, { war } = v;
      return on(a, at.u(q.x, q.z)) - war.u > Math.abs(at.v(q.x, q.z) - war.v) * BEARS;
    },
    /** Where each stands, and what each squad is about, before they are driven. */
    step(dt) {
      for (const a of armies) for (const v of a.driven.list) {
        if (!v.ship.alive) continue;
        place(v);
        if ((v.war.looks -= dt) <= 0) { v.war.looks = rng.range(...GLANCES); v.glance = rng.range(-GLANCE, GLANCE); }
      }
      for (const a of armies) for (let i = a.squads.length - 1; i >= 0; i--) {
        const squad = a.squads[i];
        for (let k = squad.all.length - 1; k >= 0; k--) if (!squad.all[k].ship.alive) {
          const { war } = squad.all[k];
          fallen.push({ u: uAt(a, war.u), v: war.v, r: LIES });
          if (fallen.length > FALLEN) fallen.shift();
          squad.all.splice(k, 1);
        }
        if (!command(a, squad, dt)) a.squads.splice(i, 1);
      }
    },
  };
}
