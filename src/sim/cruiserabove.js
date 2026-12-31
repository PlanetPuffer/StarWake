// Their cruiser over your base, seen from the ground (the home-planet design's §14.1 and §14.2). It stands far off over the horizon, out of every
// gun's reach. Before each shot it lets a marker down through the clouds over one thing of the base, since it cannot see through them itself: the
// marker shot down, by whoever it is, that shot is lost. A shot that lands breaks what is marked and takes an eighth of the tower, unless a dome
// that is up takes it all. Its shots run out, and then it turns away. What it aims at is a place (`mark`), whatever stands there. Its clock and
// what it does are here, too; while your satellite stands (satellite.js) its shots are for that, with no marker, and nobody below can stop them; how it is drawn: render/cruiserabove.js. The world makes the marker and does the harm.
import { Vector3 } from 'three';
import { CRUISER_OF } from '../gen/cruiserplan.js';
import { SPOTS } from '../gen/baseplan.js';
import { levelLeft, thingAt } from './base.js';
import { likely } from './baseattack.js';

/**
 * It stands `far` units from the tower, `high` radians over level, `round` radians round from the side they land on. It comes at `at` s of the attack. Its shots land at `first` s and `every` s from then on, so many of them, both by the attack's size: a siege, with more dropships beside it, has fewer, over the same time; its light gathers from `gathers` s before one lands till `full` s before it.
 * Its marker comes `marks` s before, from `from` over where it hangs, in `down` s, and hangs `hangs` over what it marks, `over` at least over a dome. The last `aims` s before a shot leaves are heard. A shot takes one of `fells` parts of the tower, and whoever is within `reach` of it takes `harm`.
 * Your satellite broken, it makes up for those that struck that: at most `again` more, so that in an assault as many are for Cairn as without one, only later; `sooner` s sooner each from then on, so that an attack left alone takes no longer than its last squad does, or, with you above, some 20 s more. Shots at it that you spoiled first put that off, by a minute at the most.
 */
export const ABOVE = Object.freeze({
  far: 2250, high: 0.52, round: 0.5, at: 60, first: 92, every: Object.freeze({ assault: 36, siege: 54 }), shots: Object.freeze({ assault: 8, siege: 5 }), again: Object.freeze({ assault: 4, siege: 3 }), sooner: Object.freeze({ assault: 16, siege: 27 }), gathers: 12, full: 2, marks: 14, down: 3, from: 320, hangs: 95, over: 26, fells: 8, reach: 30, harm: 60, aims: 4,
});
/** s its shot takes from its gun to the ground, by design: the Bombard's shell, the Vigil's light. */
export const FLIES = Object.freeze({ bombard: 1.7, vigil: 0.25 });
/** How many more shots it has in an attack of `size` with your satellite broken, `struck` by so many of them: none with its gun gone, not `armed`. */
export const makesUp = (size, struck, armed) => (armed ? Math.min(ABOVE.again[size], struck) : 0);
/** With nothing left to mark it aims at the town, here. */
const TOWN = Object.freeze([0, 150]);
const KINDS = Object.freeze(['gun', 'generator', 'building']); // what it marks, in turn
const SWAYS = 1.5; // units its marker rises and sinks as it hangs

/** The dome of the base's that is up over `pos`, or null: a shot for what is there ends on it. */
export const domeOver = (sim, pos) => sim.domes.find((d) => d.yours && d.up && pos.distanceTo(d.center) < d.radius) ?? null;
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/**
 * The cruiser of navy `by` over `base` in an attack of `size`; `broken` what has broken in it, `guns` its guns (baseguns.js), `rng` its own stream, `side()` where they land, `{ x, z }`. `world`: `{ sim, emit, marker(at) (their marker made there), gone(ship) (it goes, unhurt), down(ship) (a thing of the
 * base's destroyed), quake(share) (so much of the tower's hull), ring(at, reach, harm) (whoever is there hurt), burst(dome, at) (a dome broken by what it took) }`. `step(dt, over)` each step, `over` once the fight is.
 * `sat`: your satellite as the ground has it, or null.
 * `from`: how it stood as you left the ground or the space over it (baseboth.js `cruiser`, with the clock `t`), to go on from there; `state` gives that.
 */
export function createCruiserAbove(world, { rng, by, size, base, broken, guns, side, sat = null, from = null }) {
  const { sim, emit } = world, design = CRUISER_OF[by], flies = FLIES[design], place = new Vector3();
  let began = from?.gone ?? 0, firstDue = from ? from.t + from.due : ABOVE.first, every = from?.every ?? ABOVE.every[size], more = from?.more ?? 0;
  const armed = from?.armed ?? true; // (its gun shot off above, with one shot still on the way down)
  let t = from?.t ?? 0, n = began, here = false, mark = null, last = null, marker = null, marked = false, aimed = false, fired = false, lost = null, told = from?.told ?? 0;
  /** s from now till shot `n` lands. */
  const due = () => firstDue + every * (n - began) - t;
  const shots = () => ABOVE.shots[size] + more, settled = () => n >= shots();

  /** All of `kind` that stands: `{ at, ship }`. */
  function standing(kind) {
    if (kind === 'building') return sim.standing.filter((s) => s.alive && s.stand.kind === 'building').map((ship) => ({ at: ship.stand.at, ship }));
    return guns.guns.filter(({ ship }) => ship.alive && (ship.role === 'generator') === (kind === 'generator'));
  }
  /** What shot `n` is for: the next kind in turn of which something stands, what stands outside the likelier (as in an attack skipped); with nothing left, the town. */
  function choose(draw) {
    if (sat?.whole) return { at: 'sat', thing: 'sat', nth: null, ship: null, sat: true, pos: sat.place.clone() };
    for (let i = 0; i < KINDS.length; i++) {
      const all = standing(KINDS[(n + i) % KINDS.length]);
      if (all.length === 0) continue;
      const { at, ship } = draw.pick(all.flatMap((o) => Array(likely(o.at)).fill(o))), { id } = thingAt(base, at), alike = SPOTS.filter((s) => base.spots[s.id]?.id === id).map((s) => s.id);
      return { at, thing: id, nth: alike.length > 1 ? alike.indexOf(at) + 1 : null, ship, pos: ship.flight.position.clone() };
    }
    return { at: null, thing: 'town', nth: null, ship: null, pos: new Vector3(TOWN[0], sim.terrain.surfaceAt(...TOWN), TOWN[1]) };
  }
  const said = ({ at, thing, nth }) => ({ design, at, thing, nth });
  /** Shot `n`'s mark is drawn as the last one lands; a Radar station at II tells of it then. */
  function next() {
    [marked, aimed, fired, lost] = [false, false, false, null];
    mark = choose(rng.fork(`mark ${n}`));
    if (!mark.sat && levelLeft(base, 'radar', broken) >= 2) emit({ type: 'cruiserAbove', what: 'next', ...said(mark) });
  }
  /** How high its marker hangs over `mark`: over its roof, and clear of a dome's shell, up or down. */
  function hangsAt({ pos, ship }) {
    let y = Math.max(pos.y, ship?.stand ? ship.roof : pos.y) + ABOVE.hangs;
    for (const d of sim.domes) {
      const off = Math.hypot(pos.x - d.center.x, pos.z - d.center.z);
      if (d.yours && off < d.radius + ABOVE.over) y = Math.max(y, d.center.y + Math.sqrt(Math.max(0, d.radius ** 2 - off ** 2)) + ABOVE.over);
    }
    return y;
  }
  /** Where it stands from now on: over the side they land on. */
  function takePlace() {
    const { x, z } = side(), a = Math.atan2(x, z) + ABOVE.round, flat = Math.cos(ABOVE.high) * ABOVE.far;
    place.set(Math.sin(a) * flat, Math.sin(ABOVE.high) * ABOVE.far, Math.cos(a) * flat);
  }
  function letDown() {
    marked = true;
    if (mark.sat) return void emit({ type: 'cruiserAbove', what: 'marks', ...said(mark), first: sat.kept.struck === 0, left: sat.left, pos: mark.pos.clone() });
    if (mark.ship && !mark.ship.alive) mark = choose(rng.fork(`mark ${n} again`)); // (gone since it was drawn)
    mark.high = hangsAt(mark);
    marker = world.marker(new Vector3(mark.pos.x, mark.high + ABOVE.from, mark.pos.z));
    emit({ type: 'cruiserAbove', what: 'marks', ...said(mark), first: told++ === 0, id: marker.id, pos: mark.pos.clone() });
  }
  function dismiss() {
    if (marker?.alive) world.gone(marker);
    marker = null;
  }
  /** The marker as it comes down and hangs. */
  function hang(dt) {
    const f = marker.flight, came = smooth((ABOVE.marks - due()) / ABOVE.down), y = mark.high + (1 - came) * ABOVE.from + SWAYS * Math.sin(2 * t);
    f.velocity.set(0, (y - f.position.y) / dt, 0);
    f.position.y = y;
  }
  function land() {
    const { pos, ship } = mark;
    if (mark.sat) {
      last = { pos, t, dome: null, sat: true };
      sat.strike(design, armed);
      if (sat.whole || !armed) return;
      [firstDue, began] = [firstDue + every * (n - began), n];
      every -= ABOVE.sooner[size];
      more = makesUp(size, sat.kept.struck, armed);
      return;
    }
    const dome = domeOver(sim, pos);
    if (dome) world.burst(dome, pos);
    else {
      if (ship?.alive) world.down(ship);
      world.ring(pos, ABOVE.reach, ABOVE.harm);
      world.quake(1 / ABOVE.fells);
    }
    last = { pos, t, dome };
    emit({ type: 'cruiserAbove', what: 'lands', ...said(mark), pos: pos.clone(), dome: dome !== null });
  }

  return {
    design, flies,
    get shots() { return shots(); },
    /** Where it stands, once it is here (render/cruiserabove.js brings it in). */
    place,
    /** Whether it has come; and s since. */
    get here() { return here; },
    get since() { return t - ABOVE.at; },
    /** Whether it has no shots left: it turns away, and counts for nothing any more. */
    get settled() { return settled(); },
    get left() { return shots() - n; },
    /** For the record: a shot whose marker is down is gone. */
    get state() { const gone = lost !== null && !settled() ? 1 : 0; return { here: here || Boolean(from?.here), gone: n + gone, due: due() + every * gone, every, more, told }; },
    /** What it aims at now, `{ at (its key in the save, or null: the town), thing, nth, ship, pos, sat (it is your satellite) }`; its marker while that hangs; s till the shot lands, and since the marker was shot down (null: it was not). */
    get mark() { return marked ? mark : null; },
    get marker() { return marker; },
    get due() { return due(); },
    get lost() { return lost === null ? null : t - lost; },
    /** Its last shot that was not lost, `{ pos, at (s since it landed), dome (the one that took it, or null), sat (it hit your satellite) }`, or null. */
    get landed() { return last && { ...last, at: t - last.t }; },
    /** How far its light has gathered, 0 to 1. */
    get gathered() { return !here || settled() || lost !== null ? 0 : Math.min(1, Math.max(0, (ABOVE.gathers - due()) / (ABOVE.gathers - ABOVE.full))); },
    step(dt, over) {
      t += dt;
      if (over) return void dismiss();
      if (!here && t >= ABOVE.at) {
        here = true;
        takePlace();
        if (!from?.here) emit({ type: 'cruiserAbove', what: 'comes', design, pos: place.clone() });
        if (!settled()) next();
      }
      if (!here || settled()) return;
      if (!marked && due() <= ABOVE.marks) letDown();
      if (marker && !marker.alive) {
        marker = null;
        lost = t;
        emit({ type: 'cruiserAbove', what: 'lost', ...said(mark), pos: mark.pos.clone(), flying: fired });
      }
      if (marker) hang(dt);
      if (!aimed && lost === null && due() <= flies + ABOVE.aims) {
        aimed = true;
        emit({ type: 'cruiserAbove', what: 'aims', design, time: ABOVE.aims, pos: place.clone() });
      }
      if (!fired && lost === null && due() <= flies) {
        fired = true;
        emit({ type: 'cruiserAbove', what: 'fires', design, pos: place.clone() });
      }
      if (due() > 0) return;
      dismiss();
      if (lost === null) land();
      n++;
      if (!settled()) return void next();
      [mark, marked] = [null, false];
      emit({ type: 'cruiserAbove', what: 'leaves', design });
    },
  };
}
