// The Ovarch's fight (docs/superpowers/specs/2026-12-24-four-bosses-design.md §6): it hangs off you, births its brood,
// lays eggs, bursts its ring (ovarch.js) and spits acid in arrangements (volleys.js), one every few seconds, never the
// same shape twice running: rows, strings, rings and walls of globs, each marked where it will burst, and three straight
// jets. What any ship flies and aims by is ai.js's, which hands it in (its HELM): that file imports this one. The world
// calls `stepAcid` for what it spits, which a stun holds.
import { Vector3 } from 'three';
import { phaseOf, stageOf } from './boss.js';
import { holdMark, markFor, mateOf, restAfter, showsTill, spend } from './bossquarry.js';
import { addLine } from './lineshot.js';
import { BURST } from './ovarch.js';
import { gunPoint } from './pivots.js';
import { ARRANGEMENTS, drawArrangement, drawWay, placeShot } from './volleys.js';

export const BROOD_FIRST = 5;  // it births its first shoal this long after it arrives (then its phase's `brood` apart)…
export const SAC_TELL = 2;     // …its sacs swelling over the last this many seconds before each…
export const CLUTCH_FIRST = 2; // …and in the phase that lobs eggs, its first clutch comes this long into it
export const ACID_FIRST = 2;   // its first arrangement leaves this long after it arrives (then its phase's `acid` apart)…
export const ACID_TELL = 0.5;  // …its maw lit over the last this many seconds before each
/**
 * A glob of an arrangement: it flies at `speed` to its own marked point (`reach` at most) and bursts there, or on a foe
 * within its `fuse` first: `damage` (times the damage scale) within `blast`, and one puff of acid `puff` across (a lone
 * glob leaves seven small ones: see the world's splashAcid). At most MOST_GLOBS of its own fly at once.
 */
export const GLOB = Object.freeze({ speed: 180, reach: 650, fuse: 6, blast: 18, damage: 6, puff: 18 });
export const MOST_GLOBS = 24;
/** Its jets (from its second phase): `count` line shots `apart` from its maw, one mark for the three, a wingman only within `cone` of dead ahead. */
export const JETS = Object.freeze({
  count: 3, apart: 0.4, cone: Math.cos((70 * Math.PI) / 180), from: 2,
  line: Object.freeze({ follow: 0.5, hold: 0.5, burn: 0.5, width: 5, damage: 25, reach: 450 }),
});

/** Its mind as it arrives: its clocks, its burst (see ovarch.js) and the arrangement it is spitting. */
export const createOvarch = () => ({
  brood: BROOD_FIRST, clutch: CLUTCH_FIRST, seen: null, turn: new Vector3(),
  burst: BURST.first, swelling: false, wave: null, ring: 0, // `ring`: how far its burst's warning reaches while it swells or flies
  next: ACID_FIRST, pick: null, last: null, way: null, volley: null, lit: false, called: false,
});

/** The names open in `phase`. */
export const openIn = (phase) => [...Object.keys(ARRANGEMENTS).filter((n) => ARRANGEMENTS[n].from <= phase), ...(phase >= JETS.from ? ['jets'] : [])];

/** How long `name` takes to leave it: a string's shots one after another, the jets until the last has burned. */
export function takes(name) {
  const { follow, hold, burn } = JETS.line;
  if (name === 'jets') return (JETS.count - 1) * JETS.apart + follow + hold + burn;
  return Math.max(...ARRANGEMENTS[name].ways[0].shots.map((s) => s[2]));
}

/**
 * The Ovarch hangs off the player: beyond its phase's range it closes, its maw (its nose) on them; inside it, it slows
 * to a stop and turns its maw slowly onto them. Its acts, one a step: its burst's ring every `burst` seconds, its sacs
 * swelling over the last BURST.tell while it holds still; a shoal from its sacs every `brood`, never while one of its own
 * flies; in a phase that lobs eggs, a clutch every `clutch`. Its acid is `stepAcid`'s.
 */
export function ovarch(ship, sim, dt, helm) {
  const ai = ship.ai, f = ship.flight, params = helm.ROLE_STATS.ovarch.flight, phase = phaseOf(ship);
  const clutches = Number.isFinite(phase.clutch);
  const own = sim.enemies.some((e) => e.alive && e.role === 'needlefin' && e.parent === ship.id);
  ai.brood = own || !sim.roomForShoal() ? Math.max(ai.brood - dt, SAC_TELL) : ai.brood - dt;
  if (clutches) ai.clutch -= dt;
  helm.readTurn(ai, helm.target(sim), dt);
  if (ai.burst < BURST.tell) ai.brood = Math.max(ai.brood, SAC_TELL); // a tell under way is not cut short
  ai.burst = ai.brood < SAC_TELL ? Math.max(ai.burst - dt, BURST.tell) : ai.burst - dt;
  ai.ring = ai.burst < BURST.tell || ai.wave !== null ? BURST.reach : 0;
  const c = ai.burst < BURST.tell ? { ...helm.HOLD, throttle: helm.throttleFor(f, params, 0) } : helm.hangOff(ship, sim, phase.range, params);
  if (ai.burst <= 0) {
    ai.burst = phase.burst;
    ai.swelling = false;
    return { ...c, act: 'sacBurst' };
  }
  if (ai.burst < BURST.tell && !ai.swelling) {
    ai.swelling = true;
    return { ...c, act: 'sacTell' };
  }
  if (ai.brood <= 0) {
    ai.brood = phase.brood;
    return { ...c, act: 'birth' };
  }
  if (clutches && ai.clutch <= 0) {
    ai.clutch = phase.clutch;
    return { ...c, act: 'clutch' };
  }
  return c;
}

const _maw = new Vector3(), _aim = new Vector3(), _at = new Vector3(), _dir = new Vector3();

/**
 * Its acid a step on. Over the last ACID_TELL before the next is due it draws a shape and takes its mark (bossquarry.js),
 * its maw lit; a shape starts only if it will have left before its sacs swell for the burst, with no wall of acid out,
 * and, its globs, with room among its MOST_GLOBS; else the clock waits. `io`: `sim`, `rng`, `lead(from, p, turn, speed,
 * out)` and `ahead(p, turn, t, out)` (ai.js leadCurve and curveAhead), `target()` (you, as it sees you), `seen(ship)`,
 * `spit(ship, pos, vel, life, puff)` (the glob, or null), `scale(ship)` and `emit(event)`.
 */
export function stepAcid(ship, dt, io) {
  const ai = ship.ai, { sim } = io;
  ai.next -= dt;
  if (ai.volley) return spitDue(ship, dt, io);
  if (ai.next >= ACID_TELL) return;
  gunPoint(ship, 0, _maw);
  const jetsReach = (at) => at.position.distanceTo(_maw) <= JETS.line.reach;
  const open = openIn(stageOf(ship));
  ai.pick ??= drawArrangement(jetsReach(io.target()) || sim.wing.length > 0 ? open : open.filter((n) => n !== 'jets'), io.rng, ai.last);
  const jets = ai.pick === 'jets', attack = jets ? 'jets' : 'lob';
  let flying = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'glob' && o.source === ship.id) flying++; });
  const room = ai.wave === null && ai.burst >= BURST.tell + takes(ai.pick) && (jets || flying + ARRANGEMENTS[ai.pick].ways[0].shots.length <= MOST_GLOBS);
  const nose = _dir.set(0, 0, -1).applyQuaternion(ship.flight.quaternion);
  const ahead = (at) => jetsReach(at) && _at.copy(at.position).sub(_maw).normalize().dot(nose) >= JETS.cone;
  const may = jets ? jetsReach : (at) => at.position.distanceTo(_maw) <= GLOB.reach;
  const mark = room && markFor(ship, sim, attack, { seen: io.seen(ship), may, mayMate: jets ? ahead : may, held: ai.lit });
  if (!mark) {
    ai.next = Math.max(ai.next, ACID_TELL);
    if (ai.lit) spend(ship, attack); // whom it was lit for is lost: given up, the next marked afresh
    ai.lit = false;
    if (room) ai.pick = null; // nothing it can reach with this one: draw again
    return;
  }
  ai.lit = true;
  if (ai.next > 0) return;
  holdMark(ship, attack, sim.time);
  const name = ai.pick, mate = mateOf(ship, attack), shape = ARRANGEMENTS[name];
  if (shape) ai.way = drawWay(shape, io.rng, ai.way);
  const shots = shape ? ai.way.shots : Array.from({ length: JETS.count }, (_, i) => [0, 0, i * JETS.apart]);
  ai.volley = { name, mate, t: 0, sent: 0, shots, aim: null, ends: takes(name) };
  ai.next = restAfter(ship, attack, phaseOf(ship).acid, sim.time, ACID_TELL);
  showsTill(ship, attack, sim.time + ai.volley.ends + (jets ? 0 : GLOB.reach / GLOB.speed));
  spend(ship, attack);
  ai.lit = false;
  ai.pick = null;
  ai.last = name;
  io.emit({ type: jets ? 'acidJets' : 'acidVolley', id: ship.id, pos: _maw.clone(), dir: nose.clone(), name, ...(mate && { mate: mate.id }), ...(!ai.called && { first: true }) });
  ai.called = true;
  spitDue(ship, 0, io);
}

/** Every shot of the arrangement under way that is due leaves it. */
function spitDue(ship, dt, io) {
  const ai = ship.ai, v = ai.volley, { sim } = io;
  v.t += dt;
  const who = () => v.mate?.flight ?? io.target();
  const turn = v.mate ? sim.zero : ai.turn;
  for (; v.sent < v.shots.length && v.shots[v.sent][2] <= v.t + 1e-9; v.sent++) {
    if (v.name === 'jets') {
      addLine(sim.lines, { ship, spec: JETS.line, muzzle: (out) => gunPoint(ship, 0, out), lead: (t, out) => io.ahead(who(), turn, t, out) });
      continue;
    }
    const shape = ARRANGEMENTS[v.name], p = who(), from = gunPoint(ship, 0, new Vector3());
    if (!v.aim || shape.led) v.aim = io.lead(from, p, turn, GLOB.speed, v.aim ?? new Vector3());
    const to = placeShot(v.aim, from, p.velocity, v.shots[v.sent], shape.gap, _aim).sub(from);
    const d = Math.max(to.length(), 1), flight = Math.min(d, GLOB.reach), way = to.multiplyScalar(1 / d);
    const life = flight / GLOB.speed, mark = way.clone().multiplyScalar(flight).add(from);
    const glob = io.spit(ship, from, way.clone().multiplyScalar(GLOB.speed), life, v.name === 'single' ? 0 : GLOB.puff);
    if (glob) io.emit({ type: 'acidMark', id: ship.id, pos: mark, radius: GLOB.blast, life, glob, serial: glob.serial });
  }
  if (v.sent >= v.shots.length && v.t >= v.ends) ai.volley = null;
}

/** Whether its maw is lit: a shape drawn and about to leave, or leaving. */
export const mawLit = (ship) => ship.ai.volley !== null || ship.ai.lit;
