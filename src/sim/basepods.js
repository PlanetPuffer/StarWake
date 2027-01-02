// What the Bloom lands in its attack on your base (the design of its attack on Cairn, sections 3 and 4): shell pods that fall
// from far over it on every side at once, drill themselves in, stand a moment and open, and a pack of soldiers climbs out of
// each (packs.js). It can be shot as it falls, as it drills, and as it opens. In an assault and a siege eight of them come off the
// Bloom's great ship, far up in the sky (crescentabove.js). It answers the fight (basefight.js) as basedrops.js does.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { LANDINGS, OUTPOSTS, SPOTS, WAYS, offWall } from '../gen/baseplan.js';
import { POD_REACH } from '../gen/shipplan.js';
import { ROLE_STATS } from './ai.js';
import { ABOVE_WORTH, POD_SIDES, SQUAD, bothDrops, shuffled } from './baseattack.js';
import { LANDED_HULL } from './basedrops.js';
import { BASE_FIRE, SPOTTED_FIRE } from './baseguns.js';
import { SHIP_ON_FORCE } from './baseships.js';
import { openAt } from './basevehicles.js';
import { BULWARK_COMES, bearerOf } from './bulwark.js';
import { DIGGER_COMES, diggerOf } from './digger.js';
import { SKYGUARD_COMES, skyguardOf } from './skyguard.js';
import { OVERHEAD, createCrescentAbove } from './crescentabove.js';
import { hypot2 } from './hypot.js';
import { createPacks } from './packs.js';
import { strengthOf } from './crescentbeam.js';
import { bearerDraw, diggerDraw, hornsOf, skyguardDraw, podDue, podEarly, podsFit, roomBelow, setsOut, shipAlone, sideOf, stillOff, tellsOf, wayOf } from './podsboth.js';
import { BELLS_MOST, POD_TIME } from './podtime.js';
import { LET_GO } from './spacepods.js';
import { meets } from './stops.js';

/** Cairn's ground as its packs are handed it (packway.js createWays), without the Garage and with it on its lot: one of each, for the ways keep what they have looked at by it. */
export const CAIRN = Object.freeze([false, true].map((garage) => Object.freeze({ open: (x, z, half) => openAt(x, z, half, garage), offWall, spots: SPOTS })));

/** How fast it falls (units a second), how far off straight down (radians). */
export const POD_FALL = Object.freeze({ speed: 130, lean: [0.2, 0.5] });
/** In an attack the great ship comes to, the first are all on their way as you arrive, one higher up than the other: so many quarters of a second farther off than POD_TIME.far. */
const FARTHER = Object.freeze([4, 28]);
/** Where one lands: so far from the tower, so far to either side of the way it stands by, so much open ground about it, and so far off your outposts. */
export const POD_LANDS = Object.freeze({ near: 330, far: 480, aside: [10, 26], half: 11, post: 150 });
/** How much its landing takes of whoever is within `reach` of it. */
export const POD_UNDER = Object.freeze({ harm: 25, reach: 9 });
/**
 * What a hit by the base takes of a pod, of its damage (as baseguns.js BASE_FIRE and SPOTTED_FIRE are for a navy's armour): by a gun of it, by one on whom you have hit, by a ship of its own. It falls thin
 * and burning, so that what flies up at it counts, and few guns reach it in time however many there are; dug in, its shell is thick, so that a great base has to deal with what comes out of it.
 */
export const POD_ARMOUR = Object.freeze({ falls: Object.freeze({ gun: 4, spotted: 11, ship: 0.05 }), down: Object.freeze({ gun: 0.03, spotted: 0.1, ship: 0.05 }) });
/**
 * A soldier's is a navy's, by weight: a dozen of them are as much for the base to shoot down as what a dropship of a raid lands, its squad and itself (the design, section 3: its pods are gone once they are open, and nothing
 * else of theirs presses the tower), whatever gun of the base's does it.
 */
const DOZEN = (12 * ROLE_STATS.bell.hull) / LANDED_HULL;
export const BELL_ARMOUR = Object.freeze({ gun: BASE_FIRE * DOZEN, spotted: SPOTTED_FIRE * DOZEN, ship: SHIP_ON_FORCE * DOZEN });
/** …and what a gun whose one shot hurts a whole clump of them, where it hurts one or two vehicles, takes of each, of that: the base's are worth against a pack what they are against a squad (tests/bloomraid.test.js). */
export const ON_CROWD = Object.freeze({ mortar: 0.34, flak: 0.48, beamtower: 0.42 });
const BELL_BY = Object.freeze(Object.fromEntries(Object.entries(ON_CROWD).map(([role, share]) => [role, Object.freeze({ gun: BELL_ARMOUR.gun * share, spotted: BELL_ARMOUR.spotted * share, ship: BELL_ARMOUR.ship })])));

/** Whether pod `k` of the fight's landings is on its way down to the ground. */
export const comesDown = (k) => k.phase === 'far' || k.phase === 'falls';

const UP = new Vector3(0, 1, 0), _was = new Vector3(), _end = new Vector3();

/**
 * A place for a pod on side `side` of the base, `{ x, z, w }`, beside its way number `w`: open ground outside the wall, off the guns, the outposts and what `shut(x, z)` says; null with none found. `taken`: the places others have.
 */
export function placeFor(rng, side, taken = [], shut = () => false) {
  const ways = WAYS.map((way, w) => ({ way, w })).filter(({ way }) => way.from === side);
  for (let tries = 0; tries < 60; tries++) {
    const { way, w } = rng.pick(ways), [[ax, az], [bx, bz]] = way.points, long = hypot2(bx - ax, bz - az), k = rng.next(), aside = rng.range(...POD_LANDS.aside) * (rng.chance(0.5) ? 1 : -1);
    const x = ax + (bx - ax) * k - ((bz - az) / long) * aside, z = az + (bz - az) * k + ((bx - ax) / long) * aside, off = hypot2(x, z);
    if (off < POD_LANDS.near || off > POD_LANDS.far || !openAt(x, z, POD_LANDS.half) || shut(x, z)) continue;
    if (OUTPOSTS.some((o) => hypot2(x - o.x, z - o.z) < POD_LANDS.post) || taken.some((o) => hypot2(x - o.x, z - o.z) < 60)) continue;
    return { x, z, w };
  }
  return null;
}

/**
 * The pods of the Bloom's attack, in the waves of `list`, `each` soldiers in one; `ship`: which of those waves are its great ship's to let go (baseattack.js podsFor); `stout`: how many times their usual hull the soldiers have; `bulwarks`: a pod of each wave bears one, in the place of so many of its soldiers (bulwark.js), and `diggers` another a digger (digger.js); `drives`: the base's ground (basevehicles.js baseGround). `world`: `{ sim, emit, pod(at, turn) (one made), soldier (packs.js), arms, open, under(at, reach, harm) (what is hit where one comes down), burst(dome, at, damage), gone(ship), gunOf(id) (the role of the base's gun of that id) }`.
 * `both`: the attack is fought above as well, this its record (podsboth.js): its pods and its ship go on from that, `cross(dt)` brings in those that were above, `kept()` gives it again. Each draws on a stream of its own there, never by when you crossed.
 */
export function createBasePods(world, { list, each, ship: offShip = [], stout = 1, bulwarks = 0, diggers = 0, skyguards = 0, drives, rng: draws, both = null }) {
  const { sim, emit } = world, rng = draws.fork('pods'), landings = [], total = list.flat().length, paid = both ? 1 - ABOVE_WORTH / (bothDrops(both.sector, both.size) + ABOVE_WORTH) : 1; // (of the pay for the force: fought above too, its ship has its own part of that)
  const force = createPacks({ sim, soldier(...at) { const ship = world.soldier(...at); ship.dmg.hull = ship.dmg.hullMax *= stout; return ship; }, arms: world.arms, clear: world.open, emit, darts: world.darts }, { ground: drives, place: CAIRN[Number(Boolean(drives.ways[0].garage))], rng: draws.fork('packs'), own: both && ((n) => createRng(both.seed).fork(`pack ${n}`)) }), { packs, list: soldiers } = force;
  let left = both ? [] : shuffled(rng, [...POD_SIDES]), next = null;
  /** Its great ship over the fight, or null: a raid is pods alone. */
  const overhead = offShip.length ? createCrescentAbove({ emit }, { rng: draws.fork('crescent above'), side: () => (both ? LANDINGS.find(({ id }) => id === sideOf(both, 0)) : landings[0]?.spot ?? LANDINGS[0]), from: both?.pods.ship, clock: both?.t }) : null;

  const domeOver = (x, z) => sim.domes.some((d) => d.yours && d.up && hypot2(x - d.center.x, z - d.center.z) < d.radius + POD_LANDS.half);
  /** The sides wave `w` comes down on: those the last ones left first, and no two on one while another is free; of its ship's, as many as it has pods for. */
  function sidesOf(w) {
    if (both) return tellsOf(both, w, podsFit(both, list[w], offShip.includes(w), seatsHere()), offShip.includes(w));
    const out = [];
    for (let i = 0; i < list[w].length; i++) {
      if (left.length === 0) left = [...shuffled(rng, POD_SIDES.filter((s) => !out.includes(s))), ...out];
      out.push(left.shift());
    }
    return out;
  }
  if (!both) next = sidesOf(0);

  /** Pod `k` is `t` s from where it lands, on its way down to it. */
  const fall = (k, t, out) => out.copy(k.at).addScaledVector(k.from, t * POD_FALL.speed);
  /** For how many of its soldiers pod `k`, about to open, bears a bulwark, or 0: one of each wave does, but for the most there may be at once. */
  const bearing = (k) => (bulwarks ? (bearers[k.wave] ??= bearerOf(both ? bearerDraw(both, k.wave) : draws.fork(`bulwark ${k.wave}`), list[k.wave]?.length)) : -1), bearers = [];
  const bears = (k) => (k.i === bearing(k) && leading('bulwark', 'bears') < BULWARK_COMES.most ? bulwarks : 0);
  const leading = (kind, of) => packs.reduce((n, p) => n + Number(Boolean(p[of]) && (p.bells.length ? p.bells.some((b) => b[kind] && b.ship.alive) : !p.all)), 0);
  /** …and a digger: one of each wave but that which would bear a bulwark. */
  const digs = (k) => (diggers && k.i === (diggings[k.wave] ??= diggerOf(both ? diggerDraw(both, k.wave) : draws.fork(`digger ${k.wave}`), list[k.wave]?.length, bearing(k))) && leading('digger', 'digs') < DIGGER_COMES.most ? diggers : 0), diggings = [];
  /** …and a sky guard: one of each wave but those two. */
  const guards = (k) => (skyguards && k.i === (guardings[k.wave] ??= skyguardOf(both ? skyguardDraw(both, k.wave) : draws.fork(`skyguard ${k.wave}`), list[k.wave]?.length, bearing(k), diggings[k.wave])) && leading('skyguard', 'guards') < SKYGUARD_COMES.most ? skyguards : 0), guardings = [];
  const aboard = (k) => k.phase === 'seated' || k.phase === 'lights', aboardNow = () => landings.reduce((n, k) => n + Number(aboard(k)), 0);
  const loaded = (k) => k.inside > 0 && (k.phase === 'far' || aboard(k) || k.ship.alive);
  const standing = (k) => loaded(k) || Boolean(k.pack?.bells.some((b) => b.ship.alive));
  const to = (k, phase, what = phase) => { Object.assign(k, { phase, t: 0 }); k.ship.nears = comesDown(k); emit({ type: 'pod', what, id: k.ship.id, pos: k.ship.flight.position.clone(), side: k.on.id, ...(k.seat !== undefined && { seat: k.seat }) }); };

  /** A pod of wave `w` for a place on `side`, in the landings, `far` off yet; `spot`: its place, if it has one; it is drawn on `rng`. */
  function comes(w, side, rng, spot = null) {
    const others = landings.filter((k) => k.phase !== 'gone').map((k) => k.spot);
    spot ??= [side, ...shuffled(rng, [...POD_SIDES])].reduce((got, s) => got ?? placeFor(rng, s, others, domeOver), null) ?? { x: LANDINGS[0].x, z: LANDINGS[0].z, w: 0 };
    const lean = rng.range(...POD_FALL.lean), away = Math.atan2(spot.x, spot.z) + rng.range(-1.1, 1.1), from = new Vector3(Math.sin(lean) * Math.sin(away), Math.cos(lean), Math.sin(lean) * Math.cos(away));
    const at = new Vector3(spot.x, sim.terrain.surfaceAt(spot.x, spot.z), spot.z), turn = new Quaternion().setFromUnitVectors(UP, from).multiply(new Quaternion().setFromAxisAngle(UP, rng.range(0, 2 * Math.PI)));
    const k = { n: landings.length, wave: w, i: landings.filter((o) => o.wave === w).length, on: LANDINGS.find(({ id }) => id === WAYS[spot.w].from), spot, w: spot.w, at, from, turn, ship: null, phase: 'far', t: 0, far: POD_TIME.far, begun: false, inside: each, out: false, pack: null };
    landings.push(k);
    return k;
  }
  function send(w) {
    if (both) return void calls(w);
    const k = comes(w, next.shift() ?? rng.pick(POD_SIDES), rng);
    if (offShip.includes(w)) return void Object.assign(k, { seat: overhead.takes(), phase: 'seated', far: overhead.falls }); // (till it is let go of it is the ship's, and nothing of the world's: out of every reach)
    if (overhead && w === 0) Object.assign(k, { begun: true, far: k.far + rng.int(...FARTHER) / 4 });
    sets(k, fall(k, k.far + POD_TIME.falls, new Vector3()), k.turn);
  }
  /** Pod `k` is on its way, from `at`, lying as `turn`; one that is again here is not told of. */
  function sets(k, at, turn, told = true) {
    k.ship = world.pod(at, turn);
    k.ship.hidden = true; // (no gun reaches so high, and nobody is told to try)
    k.at.y += k.ship.plan.foot;
    if (told) to(k, 'far', 'sent');
    else Object.assign(k, { phase: 'far', t: 0 }).ship.nears = true;
  }

  // ---------- off the ship ----------

  /** Pod `k` lies in its seat till the ship may light it, and is let go of. */
  function seated(k) {
    if (k.phase === 'seated') { if ((!both || room()) && overhead.lights(rushed(), k.apart)) Object.assign(k, { phase: 'lights', t: 0 }); return; }
    if (k.t < LET_GO.lit) return;
    leavesSeat(k);
    sets(k, k.start, k.sat);
    if (k.drop) k.ship.dmg.hull = k.ship.dmg.hullMax * k.drop.hull;
  }
  function leavesSeat(k) {
    k.start = overhead.seatAt(k.seat, new Vector3());
    k.sat = overhead.seatTurn(k.seat, new Quaternion());
    k.pushed = new Vector3(0, OVERHEAD.push, 0).applyQuaternion(k.sat);
  }
  /** …and goes over from there into the fall every pod has: one line, pushed off slowly and as fast as that at its end. */
  function comesOver(k) {
    const { flight: f } = k.ship, long = k.far, s = Math.min(1, k.t / long), end = fall(k, POD_TIME.falls, _end), a = 2 * s ** 3 - 3 * s ** 2 + 1, b = s ** 3 - 2 * s ** 2 + s, d = s ** 3 - s ** 2, da = 6 * s * s - 6 * s;
    f.position.copy(k.start).multiplyScalar(a).addScaledVector(k.pushed, long * b).addScaledVector(end, 1 - a).addScaledVector(k.from, -POD_FALL.speed * long * d);
    f.velocity.copy(k.start).sub(end).multiplyScalar(da / long).addScaledVector(k.pushed, 3 * s * s - 4 * s + 1).addScaledVector(k.from, -POD_FALL.speed * (3 * s * s - 2 * s));
    f.quaternion.slerpQuaternions(k.sat, k.turn, Math.min(1, k.t / LET_GO.turns));
  }

  // ---------- in an attack fought above as well ----------

  const ship = both?.pods.ship, rushed = () => Boolean(both) && ship.yours >= LET_GO.hurt;
  /** Its soldiers here, those of the pods that still lie in their seats, unlit, aside. */
  const here = () => landings.reduce((n, k) => n + ((!aboard(k) || k.phase === 'lights') && loaded(k) ? k.inside : 0), force.strong()), room = () => roomBelow(both, here());
  /** A wave calls for a pod: one from the dark sets out over the clouds, one of the ship's is lit when that may (`seated`). */
  function calls(w) {
    const d = podDue(both, w, offShip.includes(w), seatsHere());
    if (d?.at === 'seated') sits(d);
  }
  /** Pod `d` of the record is one of those here from now on. */
  function brings(d) {
    d.at = 'here';
    const of = (what) => createRng(both.seed).fork(`pod ${what} ${d.n}`), k = comes(d.w, sideOf(both, d.n), of('fall'), (d.spot ??= placeOf(d, of('spot'))));
    return Object.assign(k, { n: d.n, i: d.i, drop: d });
  }
  /** Where `d` comes down, for good: off every other's place, wherever you are. */
  function placeOf(d, draw) {
    const others = both.drops.filter((o) => o !== d && o.spot && o.at !== 'gone').map((o) => o.spot), side = sideOf(both, d.n);
    return [side, ...shuffled(draw, [...POD_SIDES])].reduce((got, s) => got ?? placeFor(draw, s, others, domeOver), null) ?? { x: LANDINGS[0].x, z: LANDINGS[0].z, w: 0 };
  }
  function sits(d) {
    const seat = d.seat !== null && overhead.full[d.seat] ? d.seat : overhead.takes(), k = brings(d);
    overhead.full[seat] = false;
    d.hull = ship.seats[seat];
    Object.assign(k, { seat, phase: d.lit === null ? 'seated' : 'lights', t: d.lit ?? 0, far: overhead.falls, apart: createRng(both.seed).fork(`pod apart ${d.n}`) }); // (`apart`: how long after it the next goes is drawn from)
  }
  /** Pod `d` comes on from above: on its long way down, or in reach, or dug in. */
  function comesOn(d, told) {
    const landing = d.at === 'lands', past = landing ? d.t : 0, k = brings(d);
    if (d.dark) sets(k, fall(k, (landing ? 0 : stillOff(d)) + POD_TIME.falls, new Vector3()), k.turn, told);
    else {
      Object.assign(k, { seat: d.seat, far: overhead.falls });
      leavesSeat(k);
      sets(k, k.start, k.sat, told);
    }
    k.begun = !told;
    k.ship.dmg.hull = k.ship.dmg.hullMax * d.hull;
    k.t = k.far - (landing ? 0 : stillOff(d));
    if (!landing) return;
    k.ship.hidden = false;
    if (past < POD_TIME.falls) return void Object.assign(k, { phase: 'falls', t: past });
    const dug = past - POD_TIME.falls;
    k.ship.nears = false;
    k.ship.flight.position.copy(k.at);
    k.ship.grounded = true;
    Object.assign(k, dug < POD_TIME.drills ? { phase: 'drills', t: dug } : { phase: 'stands', t: Math.min(POD_TIME.stands, dug - POD_TIME.drills) }, { lain: dug });
  }
  /** Pod `d` was open before you came: its shell stands there a while, and its soldiers have gone on. */
  function stillThere(d) {
    const k = brings(d), q = new Quaternion();
    k.ship = { alive: false, id: -1, radius: POD_REACH, flight: { position: k.at.clone(), quaternion: q, velocity: new Vector3() } };
    Object.assign(k, { phase: 'shell', t: d.went, inside: 0, out: true, lain: d.went + POD_TIME.drills, pack: force.again(d.n, k.w, k.spot, each, d, sim.time, SQUAD / each) });
  }
  /** What the record had here as you left it. */
  function again() {
    force.scars.again(both.pods.drilled);
    for (const d of both.drops) {
      if (d.at === 'seated') sits(d);
      else if (d.at === 'lands' || (d.at === 'crosses' && !d.dark)) comesOn(d, false);
      else if (d.at === 'down') stillThere(d);
      else if (d.at === 'crosses' && stillOff(d) < POD_TIME.far) comesOn(d, false);
    }
  }
  /** Those from the dark that are still over the clouds are nearer, and seen from where every pod's spark is. */
  function cross(dt) {
    setsOut(both, room);
    for (const d of both.drops) if (d.at === 'crosses' && (d.gone = Math.min(1, d.gone + dt / wayOf(d))) >= 1 - POD_TIME.far / wayOf(d)) comesOn(d, true);
    if (rushed() && overhead.may && aboardNow() === 0 && seatsHere() > 0) sits(podEarly(both, seatsHere()));
    const owed = aboardNow(), left = seatsHere() + owed;
    if (shipAlone(both, dt, rushed() && left > 0, owed > 0, left)) world.burnt(strengthOf(hornsOf(ship)));
  }
  const seatsHere = () => (ship.at === 'due' || ship.at === 'here' ? overhead.full.reduce((n, full) => n + Number(full), 0) : 0);
  /** The record's pods and their ship as they stand. */
  function kept() {
    const as = new Map();
    for (const k of landings) {
      const { ship: e, phase, drop: d } = k, hull = e?.alive ? e.dmg.hull / e.dmg.hullMax : 1;
      if (aboard(k)) as.set(d, { at: 'seated', seat: k.seat, lit: phase === 'lights' ? k.t : null });
      else if (!standing(k)) as.set(d, { at: 'gone' });
      else if (phase === 'far') as.set(d, { at: 'crosses', gone: 1 - (k.far - k.t) / wayOf(d), hull, seat: k.seat ?? null, lit: null });
      else if (k.pack) as.set(d, { at: 'down', t: 0, went: 0, hull: 0, ...force.kept(k.pack, each, k.inside, sim.time, SQUAD / each) });
      else as.set(d, { at: 'lands', t: k.t + (phase === 'falls' ? 0 : POD_TIME.falls + (phase === 'stands' ? POD_TIME.drills : 0)), hull, seat: k.seat ?? null, lit: null });
    }
    const full = overhead.full.slice();
    for (const k of landings) if (aboard(k)) full[k.seat] = true;
    return { drops: both.drops.map((d) => ({ ...d, ...as.get(d) })), pods: { ...both.pods, drilled: force.scars.kept(), ship: { ...ship, ...overhead.state, seats: ship.seats.map((hull, n) => (full[n] ? hull : 0)) } } };
  }

  /** It is shot apart, or bursts on a dome: all that was in it goes with it. */
  function breaks(k) {
    Object.assign(k, { lost: k.inside, inside: 0, out: true, broke: k.phase });
    if (k.pack) force.ends(k.pack);
    to(k, 'broken', 'breaks');
  }

  function falling(k) {
    if (k.phase === 'far' && k.seat !== undefined) return comesOver(k);
    const { flight: f } = k.ship, before = _was.copy(f.position), ahead = k.phase === 'far' ? k.far - k.t + POD_TIME.falls : POD_TIME.falls - k.t;
    fall(k, Math.max(0, ahead), f.position);
    f.velocity.copy(k.from).multiplyScalar(-POD_FALL.speed);
    if (k.phase === 'far') return;
    for (const d of sim.domes) if (d.yours && d.up && meets(d, before, f.position) !== null) {
      world.burst(d, f.position.clone(), (ROLE_STATS.shellpod.hull * sim.difficulty.damage * k.ship.dmg.hull) / k.ship.dmg.hullMax);
      return void world.spent(k.ship, null);
    }
  }

  function lands(k) {
    const { ship } = k;
    ship.flight.position.copy(k.at);
    ship.flight.velocity.set(0, 0, 0);
    ship.grounded = true;
    to(k, 'drills', 'lands');
    world.under(k.at, POD_UNDER.reach, POD_UNDER.harm);
  }

  function step(k, dt) {
    const { ship } = k;
    if (k.phase === 'gone') return;
    if (aboard(k)) { k.t += dt; return seated(k); }
    k.t += ship.alive && !comesDown(k) && ship.stun > 0 ? 0 : dt; // (stunned, it drills and opens no further)
    if (k.phase === 'broken' || k.phase === 'shell') { if (k.t > POD_TIME.shell) k.phase = 'gone'; return; }
    if (!ship.alive) return;
    if (comesDown(k)) {
      falling(k);
      if (!ship.alive) return;
      if (k.phase === 'far' && k.t >= k.far - 1e-9) { ship.hidden = false; to(k, 'falls'); }
      else if (k.phase === 'falls' && k.t >= POD_TIME.falls) lands(k);
    } else if (k.phase === 'drills' && k.t >= POD_TIME.drills) to(k, 'stands');
    else if (k.phase === 'stands' && k.t >= POD_TIME.stands) {
      const lead = { bears: bears(k), digs: digs(k), guards: guards(k) };
      if (k.drop) Object.assign(k.drop, lead);
      k.pack = force.begin(k.n, k.w, k.spot, k.inside, lead);
      to(k, 'opens');
    } else if (k.phase === 'opens' && k.t >= POD_TIME.out * (each - k.inside + 1)) {
      const mouth = ship.flight.position.clone().setY(sim.terrain.surfaceAt(k.spot.x, k.spot.z) + 5);
      k.inside -= k.inside === each ? k.pack.bears || k.pack.digs || k.pack.guards || 1 : 1;
      emit({ type: 'pod', what: 'out', id: ship.id, pos: mouth, side: k.on.id });
      force.climbs(k.pack, mouth, k.inside === 0);
      if (k.inside > 0) return;
      k.out = true;
      to(k, 'shell', 'empty');
      world.gone(ship); // (an empty shell is nobody's mark)
    }
  }

  return {
    landings, vehicles: soldiers, packs, overhead,
    drilled: force.scars.list,
    brings: [{ role: 'shellpod' }, { role: 'bell' }, ...(bulwarks ? [{ role: 'bulwark' }] : []), ...(diggers ? [{ role: 'digger' }] : []), ...(skyguards ? [{ role: 'skyguard' }] : [])],
    /** What the HUD counts it as: what comes down, and what is on the ground. */
    names: Object.freeze(['POD', 'SOLDIER']),
    send,
    told: (w) => (next = sidesOf(w)),
    again, cross, kept,
    /** How many lie in its ship's seats that no wave has called for (in an attack fought above too). */
    seats: () => seatsHere(),
    nextOn: () => null, // (no landing ground of a navy's: your outposts are not asked)
    /** Each pack's soldiers that are at the tower: they are told of as one. */
    each(say) { for (const pack of packs) if (pack.there) say(pack.bells.filter((b) => b.ship.alive && b.ship.atTower !== undefined).map((b) => b.ship), 'pack', pack); },
    up: () => landings.reduce((n, k) => n + (loaded(k) ? 1 : 0), 0),
    left: (waiting) => waiting + landings.reduce((n, k) => n + (loaded(k) ? k.inside : 0), force.strong()) / each,
    spent: () => !landings.some(standing) && !(both && (ship.at === 'here' || seatsHere() > 0)),
    tally() {
      const at = landings.reduce((n, k) => n + (loaded(k) ? k.inside : 0), force.strong());
      return { standing: landings.reduce((n, k) => n + (standing(k) ? 1 : 0), 0), room: (n) => at + n * each <= BELLS_MOST };
    },
    /** Of the pay for the force each pod has one share: what is still in it as it goes has its own part of that, and each soldier that is out his. */
    worth(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k) return ((k.phase === 'broken' ? k.lost : k.inside) / each / total) * paid;
      return ((packs.flatMap((p) => p.bells).find((b) => b.ship === ship)?.counts ?? 0) * paid) / each / total;
    },
    fell(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k && k.phase !== 'broken') breaks(k);
    },
    spill: () => 0,
    /** A hit of yours on soldier `ship` marks all of its pack for your guns at `now`, as a pack is what one or two vehicles are. */
    mark(ship, now) {
      for (const { bells } of packs) if (bells.some((b) => b.ship === ship)) for (const b of bells) b.ship.spottedAt = now;
    },
    /** What a hit by the base takes of `ship`, whose armour is its own (see POD_ARMOUR); `source`: the id of who fired. */
    armour(ship, source) {
      if (ship.role === 'shellpod') return ship.grounded ? POD_ARMOUR.down : POD_ARMOUR.falls;
      return (ship.role === 'bell' && BELL_BY[world.gunOf(source)]) || BELL_ARMOUR; // (a bulwark is one thing, and so is a digger or a sky guard: what bursts meets all of it at once)
    },
    drive(dt) { force.step(dt); },
    /** `over`: the fight is. */
    step(dt, over) {
      overhead?.step(dt, aboardNow(), over);
      if (both) ship.at = overhead.state.at;
      for (const k of landings) step(k, dt);
    },
  };
}
