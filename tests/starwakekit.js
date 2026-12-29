// The last duel flown (sim/starwakefight.js), for tests/starwakefight.test.js and tests/tools/starwakefight.mjs: a scripted pilot
// in any ship with any gun against the Starwake, in its own dark sector. Not a test file itself.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { forwardOf, upOf } from '../src/sim/flight.js';
import { CHASE, BASE_FOV } from '../src/render/camera.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { SHIPS, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { STARWAKE_MIX } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { DUEL_HANDS } from './duelkit.js';
import { leadTarget } from '../src/sim/ai.js';
import { FADE, createStaying, hardness } from '../src/sim/staying.js';
import { inTrail } from '../src/sim/trail.js';
import { LAST } from '../src/sim/starwakegreat.js';
import { HEART } from '../src/sim/starwakecommunion.js';
import { ROUNDS } from '../src/sim/starwakerounds.js';
import { BURSTS, PLAIN } from '../src/sim/starwakestars.js';
import { hullAvoidance } from '../src/sim/capital.js';
import { JUMP } from '../src/sim/starwakejump.js';
import { GAPS, NEEDLE } from '../src/sim/starwakewreck.js';
import { LINES } from '../src/sim/starwakewindow.js';
import { WARM } from '../src/sim/starwakewarm.js';
import { shooter } from './handskit.js';
import { JUMP_WAYS } from './jumpways.js';
import { DT, controls } from './simkit.js';

const SPARE = ['penetrator', 'seeker']; // what a second rack holds: no two hold the same (loadout.js)
/** Its sector for `ship` with every track and item at `level`: `primary`, `secondary` in the first of its first racks and another in the next, a `module`, an `ability` of its side's and what it carries. `answers`: the only ones it may give; `communed`: you have been through its Communion before. */
export function starwakeSim({ seed = 7, side = 'compact', ship = 'wayfarer', primary = 'pulse', secondary = 'seeker', level = 3, module = 'flares', ability = null, consumables = [], answers = null, communed = false, dark = true, gate = false, jump = false } = {}) {
  const run = { ...createRun(seed, [], ship, side, {}, 0, [], []), sector: 9, planet: false, twist: null, boss: null, capital: null, battle: null, territory: fillTerritory('open', side), mix: { ...STARWAKE_MIX, dark, gate, jump } };
  const start = startingProgress(seed), racks = SHIPS[ship].slots.secondary[0], own = { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, level])), secondarySlots: racks, moduleSlots: 1 };
  const options = sectorOptions(run);
  return createSim({
    ...options, sector: { ...options.sector, starwakeAnswers: answers, communed, consumables: consumables.map((id) => ({ id, count: 2 })) }, ship: shipStats({ ...start, side, ship, fleet: { ...start.fleet, [ship]: own } }),
    loadout: mergeLoadout({ primary: { id: primary, level }, shield: { id: 'standard', level }, secondarySlots: racks, secondaries: [secondary, ...SPARE.filter((id) => id !== secondary)].slice(0, racks).map((id) => ({ id, level })), modules: [{ id: module, level }], abilities: { [side]: ability && { id: ability, level } } }),
  });
}

/** What a pilot makes of its signs: the share they break from (and of its wake's burning that they turn out of), how long they take to (s), whether they throw flares at its missiles, how long it sits on their tail before they break (s), and how long they have to look at the one with a wake, among the many, before they know it (s). */
export const STAR_HANDS = Object.freeze({
  weak: Object.freeze({ ...DUEL_HANDS.weak, breaks: 0.15, late: 0.5, flares: 0, tail: 3, finds: 4 }),
  average: Object.freeze({ ...DUEL_HANDS.average, breaks: 0.4, late: 0.35, flares: 0.5, tail: 1.8, finds: 2 }),
  good: Object.freeze({ ...DUEL_HANDS.good, breaks: 0.75, late: 0.2, flares: 1, tail: 0.9, finds: 1.2 }),
  sits: Object.freeze({ ...DUEL_HANDS.good, breaks: 0.75, late: 0.2, flares: 1, tail: 0.9, finds: Infinity }), // a good one who lets Communion run out
});
const SIGNS = new Set(['glint', 'starwakeWinds', 'flakMark', 'empWind', 'starwakeDash', 'starwakeTurns', 'starwakeLoose', 'starwakeAims']);
const AGAIN = 0.45; // a second sign of the road's is answered so long after the last break began: whoever has just turned turns again (s)
const OFF_LINE = 16, OFF_STAR = 12, SEES = 0.9, RINGED = 1.6; // the road's constellation: how far off a line, and beyond a burst's edge, they think themselves safe; how long before its work they look at it, and at a star that bursts, whose ring is drawn from the first (s)
const SEES_HULL = 0.9; // so far ahead they see that they will hit a piece of the wreck (s)
const PLATE = 0.4; // a dash is broken from as its last plates lift, so long before it goes: it takes aim then (s)
const VIEW = 0.6; // so far off their nose the one with a wake is on their screen (radians)

const toward = (way, nose, much = 1) => ({ aimDir: way.clone().normalize().multiplyScalar(much).add(nose).normalize(), throttle: 1 });
/** The way out of each boss in the window `w` (starwakewindow.js) without the boost, as controls; `mind` what they keep in it. */
export const WINDOW_WAYS = {
  organ: (sim, w) => { // square to where it looks
    const off = sim.player.flight.position.clone().sub(w.at), out = new Vector3(0, 0, 1).applyQuaternion(w.facing);
    off.addScaledVector(out, -off.dot(out));
    if (off.length() < 1) off.set(1, 0, 0).applyQuaternion(w.facing);
    return { aimDir: off.normalize(), throttle: 1 };
  },
  maelstrom: (sim, w, mind) => { // on at it, slowly; as each lot is laid, off the line nearest your way, the one way, till there is room
    const f = sim.player.flight, nose = w.at.clone().sub(f.position).normalize(), p = new Vector3();
    if (w.lot < 0 || w.burning > LINES.burns) return { aimDir: nose, throttle: -0.5 };
    if (mind.lot !== w.lot) {
      let near = Infinity;
      for (const dir of w.lines) {
        p.copy(f.position).addScaledVector(f.velocity, -w.burning).sub(w.ball);
        p.addScaledVector(dir, -p.dot(dir));
        if (p.length() < near) { near = p.length(); Object.assign(mind, { lot: w.lot, line: dir.clone(), off: p.clone() }); }
      }
      if (near < 1) mind.off.set(1, 0, 0).applyQuaternion(w.facing);
      mind.off.normalize();
    }
    p.copy(f.position).addScaledVector(f.velocity, 0.25).sub(w.ball);
    p.addScaledVector(mind.line, -p.dot(mind.line));
    return p.dot(mind.off) < 11 ? toward(mind.off, nose, 1.4) : { aimDir: mind.line.clone().negate(), throttle: -0.5 };
  },
  dreadnought: (sim, w) => ({ aimDir: new Vector3(w.side, 0, 0).applyQuaternion(w.facing), throttle: 1 }),
};

const BREAK_FOR = 0.9, BREAK_BY = 1.25, FAR = 560, LEAVES = 0.35;

/** The way out of the band of `trail` that `at` is in, across the way `fwd` it flies: off its nearest place, and from its very middle out, away from the other band. */
export function outOfWake(trail, at, fwd, out) {
  let near = Infinity, i = 0;
  for (let k = 0; k < trail.at.length; k += 3) {
    if (trail.born[Math.floor(k / 6)] === -Infinity) continue;
    const d = (trail.at[k] - at.x) ** 2 + (trail.at[k + 1] - at.y) ** 2 + (trail.at[k + 2] - at.z) ** 2;
    if (d < near) { near = d; i = k; }
  }
  const other = i % 6 ? i - 3 : i + 3;
  out.set(at.x - trail.at[i], at.y - trail.at[i + 1], at.z - trail.at[i + 2]).addScaledVector(fwd, -out.dot(fwd));
  if (out.length() < 1) { out.set(trail.at[i] - trail.at[other], trail.at[i + 1] - trail.at[other + 1], trail.at[i + 2] - trail.at[other + 2]); out.addScaledVector(fwd, -out.dot(fwd)); }
  return out.normalize();
}

/** One of STAR_HANDS at the stick: `fly(sim)` its controls, `saw(events)` what the step showed it. */
function hand(h, seed) {
  let twin = null; // their violet self, while it flies: they go after it first, since it falls and the Starwake falters
  const fly = shooter(h, seed, { hunts: true, takes: (e) => twin === null || e === twin }), rng = createRng(seed).fork('duel hands'), up = new Vector3(), fwd = new Vector3(), to = new Vector3();
  let breakAt = -Infinity, sign = 1, behind = 0, flares = false, now = 0, burns = 0, leaves = 0, sees = false;
  const mind = {}, decided = new Map(), f_ = new Vector3(), off = new Vector3(), along = new Vector3();
  /** Whether they answer `what` (each of a kind once, by its key), and have had the time to since they could have seen it. */
  const answers = (what, share = h.breaks) => {
    if (!decided.has(what)) decided.set(what, { does: rng.chance(share), at: now });
    const d = decided.get(what);
    return d.does && now - d.at >= h.late;
  };
  /** What the road asks of them this step beside a break: off the line or the star of the constellation that does its work next, and to the warmth. The way there, or null. */
  function wayOnRoad(sim) {
    const { stars, warm } = sim.starwake.road, f = sim.player.flight, foe = sim.starwake.foe.flight.position;
    if (warm.on && warm.t < WARM.closes + WARM.stands && f.position.distanceTo(foe) > WARM.pool * 0.7 && answers(`warm ${Math.round((now - warm.t) * 4)}`, Math.sqrt(h.breaks))) return { to: off.copy(foe).sub(f.position).normalize().clone(), boost: f.position.distanceTo(foe) > WARM.pool, fire: true };
    if (!stars.busy || stars.kind === 'charges') return null;
    const id = Math.round((now - stars.t) * 4);
    if (stars.kind === 'opens') {
      const { window: w } = stars;
      if (w.t < 0 || (!w.fires && w.front === null) || !answers(`window ${id}`)) return null;
      if (mind.id !== id) Object.assign(mind, { id, lot: -1 });
      const { aimDir, throttle } = WINDOW_WAYS[w.boss](sim, w, mind);
      return { to: aimDir, throttle, boost: w.boss === 'organ' };
    }
    for (let k = 0; k < stars.stars.length; k++) {
      const star = stars.stars[k], till = stars.works(k) - stars.t;
      if (!star.cast || till > (stars.kind === 'bursts' ? RINGED : SEES) || till < (stars.kind === 'plain' ? -PLAIN.every - PLAIN.burns : 0)) continue;
      const next = stars.stars[(k + 1) % stars.stars.length], ahead = Math.max(0, till);
      if (stars.kind === 'plain') {
        if (!next.cast) continue;
        along.copy(next.at).sub(star.at);
        for (const t of till > 0 ? [ahead + PLAIN.every / 2] : [0.15, 0.4, 0.8]) { // where they will be, a line that burns ahead of them seen too
          off.copy(f.position).addScaledVector(f.velocity, t).sub(star.at);
          off.addScaledVector(along, -Math.min(1, Math.max(0, off.dot(along) / along.lengthSq())));
          if (off.length() < OFF_LINE && answers(`line ${id} ${k}`)) return { to: way(f, along), boost: false };
        }
      } else {
        off.copy(f.position).addScaledVector(f.velocity, ahead).sub(star.at);
        if (off.length() < BURSTS.wide + OFF_STAR && answers(`star ${id} ${k}`)) return { to: way(f, null), boost: true };
      }
    }
    return null;
  }
  /** Out along `off`, across their own way, or, right in the middle of it, across the line. */
  function way(f, line) {
    forwardOf(f.quaternion, f_);
    off.addScaledVector(f_, -off.dot(f_));
    if (off.length() < 2) { if (line) off.crossVectors(line, f_); else upOf(f.quaternion, off); }
    return off.normalize().multiplyScalar(1.1).add(f_).normalize().clone();
  }
  /** In the wreck: up out of the gap it sews, before the two pieces are shut; the way there, or null. */
  function outOfGap({ needle, turn, at }) {
    if ((needle.mode !== 'sews' && needle.mode !== 'tight') || !answers(`needle ${needle.count}`)) return null;
    const g = GAPS[needle.gap], over = along.set(0, 0, 0).setComponent(g.over, 1).applyQuaternion(turn), off_ = needle.over();
    if (Math.abs(off_) > NEEDLE.wide + 15) return null;
    return over.multiplyScalar(off_ < 0 ? -1 : 1).clone();
  }
  /** …and off a piece they are about to fly into, as anyone would who sees it. */
  function offPieces(sim, c) {
    along.set(0, 0, 0);
    for (const cap of sim.solidHulls) hullAvoidance(sim.player, cap, SEES_HULL, 12, 1.6, along);
    if (along.lengthSq() > 0) c.aimDir = (c.aimDir ?? forwardOf(sim.player.flight.quaternion, new Vector3())).clone().add(along).normalize();
  }
  /** Inside the jump: out of the way of what it does with the road, off the wall they are about to touch, and out of the dark behind. */
  function onRoad({ jump, ways }, f, c) {
    if (ways.busy && answers(`road ${ways.count}`, Math.sqrt(h.breaks))) {
      const out = JUMP_WAYS[ways.mode](ways, jump, f);
      if (out) Object.assign(c, { aimDir: out.aimDir, throttle: 1, boost: out.boost === true && c.boost !== undefined, fire: false });
    }
    jump.off(at_.copy(f.position).addScaledVector(f.velocity, SEES_HULL), off);
    const over = off.length() - (JUMP.radius - 45);
    if (over > 0) c.aimDir = (c.aimDir ?? forwardOf(f.quaternion, new Vector3())).clone().addScaledVector(off.normalize(), -1.5 * Math.min(1, over / 40)).normalize();
    const z = jump.along(f.position);
    if (z < -JUMP.back + 130) Object.assign(c, { throttle: 1, brake: false });
    else if (Math.abs(z) < 120 && !c.boost) c.throttle = Math.max(-1, Math.min(1, 5 * (0.5 - f.throttle))); // else it holds its place, whatever a chase in open space would ask
  }
  const many = { looked: 0, hits: 0 }, at_ = new Vector3(), sway = { one: (seed * 1.7) % 7, two: (seed * 2.9) % 7 };
  /** In Communion: they look at its heart as it opens, then about them till the one with a wake has been before them long enough, and shoot at that one, on no lock, until it is struck and has moved off. */
  function among(sim) {
    const { communion } = sim.starwake.road, f = sim.player.flight, foe = sim.starwake.foe.flight, c = controls(sim, { throttle: 0.4 });
    if (communion.mode !== 'many') { many.looked = many.hits = 0; at_.copy(forwardOf(f.quaternion, f_)); return communion.mode === 'turn' ? Object.assign(c, { aimDir: off.fromArray(HEART).clone() }) : c; }
    if (communion.hits !== many.hits) { many.hits = communion.hits; many.looked = Math.min(many.looked, 0.6 * h.finds); }
    forwardOf(f.quaternion, f_);
    off.copy(foe.position).sub(f.position);
    const d = off.length(), before = off.angleTo(f_) < VIEW;
    if (before) many.looked += DT;
    if (many.looked < h.finds) return Object.assign(c, { aimDir: before ? f_.clone() : f_.clone().setY(0.4 * f_.y).applyAxisAngle(up.set(0, 1, 0), -0.9).normalize() }); // (round one way, level, till they see it)
    const st = sim.player.primary.shot, speed = st.speed || 1e4;
    if (!leadTarget(f.position, foe.position, along.copy(foe.velocity).sub(f.velocity), speed, off)) off.copy(foe.position);
    off.sub(f.position).normalize();
    const w = (h.wander * Math.PI) / 180, exact = off.clone();
    off.addScaledVector(upOf(f.quaternion, up), w * Math.sin(1.3 * now + sway.one)).addScaledVector(up.cross(exact), w * Math.sin(1.7 * now + sway.two)).normalize();
    at_.lerp(off, 1 - Math.exp(-DT / h.lag)).normalize();
    return Object.assign(c, { aimDir: at_.clone(), throttle: d > 0.8 * st.life * speed || d > 110 ? 1 : 0.4, fire: exact.angleTo(f_) < 0.2 });
  }
  let loosed = -Infinity; // when the last star tore loose
  const turn = (late, on = false) => { const other = rng.chance(0.5) ? 1 : -1; breakAt = now + late; if (!on) sign = other; };
  return {
    fly(sim) {
      const f = sim.player.flight, e = sim.starwake.foe;
      twin = sim.starwake.road.twin;
      now = sim.time;
      if (sim.starwake.road.communion.on) return among(sim);
      const c = fly(sim);
      to.copy(f.position).sub(e.flight.position);
      const d = to.length(), on = d < 320 && to.dot(forwardOf(e.flight.quaternion, fwd)) > 0.95 * d && to.dot(forwardOf(f.quaternion, up)) > 0;
      behind = on ? behind + DT : 0;
      if (behind > h.tail && now > breakAt + BREAK_FOR) { turn(0); behind = 0; }
      const inWake = inTrail(sim.starwake.trail, f.position, sim.player.hitRadius ?? sim.player.radius, now);
      if (inWake && burns === 0) sees = rng.chance(h.breaks);
      burns = inWake ? burns + DT : 0;
      if (sees && burns > h.late) leaves = LEAVES;
      if ((leaves -= DT) > 0) Object.assign(c, { aimDir: outOfWake(sim.starwake.trail, f.position, forwardOf(f.quaternion, fwd), to).multiplyScalar(0.8).add(fwd).normalize().clone(), throttle: 1, fire: false });
      const road = wayOnRoad(sim);
      if (road) Object.assign(c, { aimDir: road.to, throttle: road.throttle ?? 1, boost: road.boost, fire: road.fire ? c.fire : false });
      if (now >= breakAt && now < breakAt + BREAK_FOR) Object.assign(c, { aimDir: forwardOf(f.quaternion, new Vector3()).applyAxisAngle(upOf(f.quaternion, up), sign * BREAK_BY), throttle: 1, boost: true, fire: false });
      const { wreck } = sim.starwake;
      if (wreck) {
        const up = outOfGap(wreck);
        if (up) Object.assign(c, { aimDir: up, throttle: 1, boost: true, fire: false });
        offPieces(sim, c);
      }
      if (sim.starwake.jump) onRoad(sim.starwake, f, c);
      const { secondaries } = sim.player, s = secondaries[sim.player.selected];
      if (s && !s.charges && s.phase === 'idle') { const loaded = secondaries.findIndex((o) => o.charges > 0); if (loaded >= 0) c.select = loaded; } // the next rack, once one is empty
      if (s?.wasHeld && s.phase === 'idle') c.secondary = false; // a lock its pulse broke is begun again
      if (flares) { c.modules = [true]; flares = false; }
      return c;
    },
    breaks: () => now >= breakAt && now < breakAt + BREAK_FOR,
    saw(events) {
      for (const ev of events) {
        const sign = ev.type === 'starwakeAgain' && ev.what === 'aims' ? 'starwakeAims' : ev.type;
        const on = sign === 'starwakeLoose' && now < loosed + BREAK_FOR; // star after star: they go on round the one way, and do not turn back into the next
        if (sign === 'starwakeLoose') loosed = now;
        if (SIGNS.has(sign) && now > breakAt + (sign === 'starwakeTurns' || sign === 'starwakeLoose' ? AGAIN : BREAK_FOR) && rng.chance(h.breaks)) turn(h.late + (ev.type === 'starwakeDash' ? Math.max(0, ev.lasts - PLATE) : 0), on);
        if (ev.type === 'missile' && ev.owner === 'enemy' && rng.chance(h.flares)) flares = true;
      }
    },
  };
}
const COVER = 40, ROUND = 0.5; // the one who hides keeps so far off the far side of a piece; the one who circles turns so (radians ahead of their nose)
/** Those who do not fight it as it asks: one who flies straight on, firing at what crosses its nose; one who circles one way, firing all the while; one who hangs far off, and fires from there; and a good one who in the wreck keeps behind its pieces, and shoots from there. */
const OTHERS = {
  circles: (seed) => {
    const up = new Vector3(), way = seed % 2 ? 1 : -1;
    return { saw() {}, fly: (sim) => { const q = sim.player.flight.quaternion; return controls(sim, { aimDir: forwardOf(q, new Vector3()).applyAxisAngle(upOf(q, up), way * ROUND), throttle: 1, fire: true }); } };
  },
  hides: (seed) => {
    const good = hand(STAR_HANDS.good, seed), spot = new Vector3(), best = new Vector3();
    return { ...good, fly(sim) {
      const c = good.fly(sim), { wreck, foe } = sim.starwake, p = sim.player.flight.position;
      if (!wreck || wreck.leaving !== null) return c;
      let near = Infinity;
      for (const { o } of wreck.pieces) {
        spot.copy(o.flight.position).sub(foe.flight.position).setLength(o.hull.reach + COVER).add(o.flight.position);
        if (spot.distanceTo(p) < near) { near = spot.distanceTo(p); best.copy(spot); }
      }
      return near > COVER ? Object.assign(c, { aimDir: best.sub(p).normalize().clone(), throttle: 1, fire: false }) : Object.assign(c, { throttle: -1, boost: false });
    } };
  },
  straight: () => ({ fly: (sim) => controls(sim, { throttle: 1, fire: true }), saw() {} }),
  far: (seed) => {
    const fly = shooter(DUEL_HANDS.good, seed, { hunts: true }), away = new Vector3();
    return { saw() {}, fly: (sim) => {
      const p = sim.player.flight.position, e = sim.starwake.foe.flight.position, d = p.distanceTo(e);
      if (d > FAR) return Object.assign(fly(sim), { throttle: -1, boost: false });
      away.copy(p).sub(e).normalize();
      if (p.length() > 1500) away.addScaledVector(p, -1.2 / p.length()).normalize();
      return controls(sim, { aimDir: away.clone(), throttle: 1, boost: true });
    } };
  },
};
/** The pilot called `hands`: `fly(sim)` its controls, `saw(events)` what it sees. */
export const flyer = (hands, seed) => (STAR_HANDS[hands] ? hand(STAR_HANDS[hands], seed) : OTHERS[hands](seed));
export const FLYERS = [...Object.keys(STAR_HANDS), ...Object.keys(OTHERS)];

const TAN = Math.tan((BASE_FOV * Math.PI) / 360), WIDE = 16 / 9, _seat = new Vector3();
/** What the pilot of `you` sees of `foe` from the seat (camera.js), in a 16:9 window: its length as a share of the picture's height, 0 off the screen or cloaked. */
function sizeOf(you, foe) {
  _seat.set(...CHASE).applyQuaternion(you.flight.quaternion).add(you.flight.position).sub(foe.flight.position).negate().applyQuaternion(_turned.copy(you.flight.quaternion).invert());
  const deep = -_seat.z;
  return foe.hidden || deep < 1 || Math.abs(_seat.y) > deep * TAN || Math.abs(_seat.x) > deep * TAN * WIDE ? 0 : foe.radius / (deep * TAN);
}
const _turned = new Quaternion();
/** The middle one of `list`, or that at `share` of it. */
export const middle = (list, share = 0.5) => (list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] : 0);

/** What of the Starwake's struck you, a step at a time: `before()`, then `after(events)` its name in LIKELY's order, by which of its shots near you are gone. */
const ROAD_NAMES = Object.freeze({ round: 'the long way round', stair: 'the stair', remembers: 'the road remembers' });
const LIKELY = [...Object.values(ROAD_NAMES), 'the breath', 'a star', 'violet main', 'violet second', 'the violet light', 'its dash', 'the last pass', 'the window', 'arc burst', 'EMP', 'missile', 'lance', 'mortar', 'flak', 'mine', 'spores', 'main', 'its light', 'fire lines', 'wake', 'the cold', 'the wall', 'the dark behind', 'needle and thread', 'a cloud'];
const NAMES = Object.freeze({ dart: 'the breath', star: 'a star', shell: 'mortar', cloud: 'spores', glob: 'spores' });
function blowsOn(sim) {
  const p = sim.player, star = sim.starwake, near = [], at = new Vector3();
  const note = (what) => (s) => { if (s.owner === 'enemy' && s.pos.distanceTo(at) < 60 + s.vel.length() * DT * 2) near.push([s, s.serial, star.road.twin?.id === s.source ? (what ? 'violet main' : 'violet second') : (s.damage > 0 ? NAMES[s.kind] ?? what ?? s.kind : 'needle and thread')]); };
  const main = note('main'), other = note();
  return {
    before() { near.length = 0; at.copy(p.flight.position); sim.projectiles.forEachActive(main); sim.ordnance.forEachActive(other); },
    after(events) {
      const seen = new Set(near.filter(([s, serial]) => !s.active || s.serial !== serial).map(([, , what]) => what));
      for (const ev of events) {
        if (ev.type === 'burst' && ev.kind === 'star') seen.add('a star');
        if (ev.type === 'starwakeRam') seen.add(star.ways?.busy ? ROAD_NAMES[star.ways.mode] : star.road.stars.kind === 'opens' ? 'the window' : star.road.again.mode === 'commits' ? 'the violet light' : star.great.pass === null ? 'its dash' : 'the last pass');
        if (ev.type === 'arcBurst') seen.add('arc burst');
        if (ev.type === 'emp' && ev.owner === 'enemy') seen.add('EMP');
        if (ev.type === 'beam' && ev.owner !== 'player') seen.add('lance');
      }
      if (inTrail(star.trail, p.flight.position, p.hitRadius ?? p.radius, sim.time)) seen.add('wake');
      if (star.road.warm.on && star.road.warm.cold > 0) seen.add('the cold');
      if (events.some((ev) => ev.type === 'starwakeJump' && ev.what === 'wall')) seen.add('the wall');
      if (star.jump?.dark) seen.add('the dark behind');
      if (events.some((ev) => ev.type === 'starwakeWreck' && (ev.what === 'sears' || ev.what === 'shut'))) seen.add('needle and thread');
      if (star.road.stars.kind === 'opens' && star.road.stars.window.since > 1) seen.add('the window');
      if (star.road.stars.kind === 'plain' && !star.road.stars.signs) seen.add('fire lines');
      const what = LIKELY.find((w) => seen.has(w)) ?? (events.some((ev) => ev.type === 'playerHit') ? 'main' : star.gun.main === 'acidsprayer' ? 'acid burning' : 'spores'); // (an arc or a beam is there in the step it is fired)
      return what === 'main' ? `main ${star.gun.main ?? ''}` : what;
    },
  };
}

/** What your hits of the last step were worth on a hull that hardens as `s` (staying.js), and what of that it refused: its `heat` and `spare` before it. */
function refusal(s, heat, spare) {
  const k = FADE * s.knee * s.full, cooled = heat * Math.exp(-DT / FADE), past = s.heat - cooled;
  if (past < 1e-6) return { landed: Math.max(0, Math.min(s.keeps * s.free * s.full, spare + s.free * s.full * DT) - s.spare), refused: 0 };
  return { landed: past + spare, refused: past - k * Math.log((k + s.heat) / (k + cooled)) };
}

/**
 * The duel by `hands` of FLYERS: `{ won, died, seconds, left (its hull's share), took (your harm by the gun of its pair it is likest), wake, met (main guns, seconds),
 * by (your harm by what of its struck you), last (what struck you last), firing, inReach (it in your gun's reach meanwhile), hurting (s), hard (how hardened its hull is then, summed), boosts (by reason), boosted (s), spent (s), answers (by name), close (share within 150), changes (s),
 * seen (share of the time it is on your screen, its cloak's few seconds not counted), sizes (its length on it, of the picture's height, every tenth of a second it is there), offs (how far it is then),
 * gone (each time it was off your screen, s), found (after each boost, how long till it is on it, s) }`.
 * communion (when each hit on the one with a wake came, s from when the many stood; none if it never came to that),
 * landed, refused (what your hits were worth, and what of that its hull did not take).
 * `boosts`: false for one who never does. `invincible`: you cannot die, so every flight runs its `seconds`. `hull`: another hull for it, `[points, knee, free, keeps]`.
 */
export function starwakeFight({ hands = 'average', seconds = 480, seed = 1, invincible = false, watch = null, hull = null, dark = false, boosts = true, ...of } = {}) {
  const sim = starwakeSim({ ...of, dark, seed }), p = sim.player, d = p.dmg, star = sim.starwake, foe = star.foe;
  const who = flyer(hands, seed);
  sim.invincible = invincible;
  if (hull) Object.assign(foe.dmg, { hull: hull[0], hullMax: hull[0], staying: createStaying(hull[0], hull[1], [LAST.at], hull[2], hull[3]) });
  const blows = blowsOn(sim), out = { by: {}, last: null, firing: 0, inReach: 0, hurting: 0, hard: 0, landed: 0, refused: 0, boosts: {}, boosted: 0, spent: 0, answers: star.answers.used, met: { main: [], second: [] }, changes: [], took: {}, communion: [], wake: 0, close: 0, seen: 0, hid: 0, sizes: [], offs: [], gone: [], found: [], twins: [] };
  let half = null, manyAt = null, i = 0, searing = false, away = 0, since = null;
  for (; i * DT < seconds && !sim.mission.done && p.alive; i++) {
    const was = d.hull + d.shield, c = boosts ? who.fly(sim) : { ...who.fly(sim), boost: false }, its = foe.dmg.hull, { heat, spare } = foe.dmg.staying;
    blows.before();
    sim.step(DT, c);
    const events = sim.drainEvents(), lost = was - d.hull - d.shield;
    who.saw(events);
    for (const ev of events) {
      if (ev.type === 'starwakeBoost' && ev.on) out.boosts[ev.why] = (out.boosts[ev.why] ?? 0) + 1;
      if (ev.type === 'starwakeArm') { out.met.main.push(ev.main); out.met.second.push(ev.second); out.changes.push(i * DT); }
      if (ev.type === 'starwakeSears') searing = true;
    }
    const { communion } = star.road;
    if (communion.mode === 'many' || communion.mode === 'light') while (out.communion.length < communion.hits) out.communion.push(i * DT - (manyAt ??= i * DT));
    if (communion.mode === 'many') manyAt ??= i * DT;
    if (lost > 0) { const by = searing ? 'wake' : star.gun.main; out.took[by] = (out.took[by] ?? 0) + lost; }
    if (lost > 0) { out.last = blows.after(events); out.by[out.last] = (out.by[out.last] ?? 0) + lost; }
    if (star.road.twin !== null) { if (events.some((ev) => ev.what === 'stands')) out.twins.push(0); out.twins[out.twins.length - 1] += DT; }
    if (half === null && star.road.on) half = i * DT;
    if (c.fire) { out.firing += DT; if (foe.flight.position.distanceTo(p.flight.position) < p.primary.shot.life * p.primary.shot.speed) out.inReach += DT; }
    const refuses = refusal(foe.dmg.staying, heat, spare);
    out.landed += refuses.landed;
    out.refused += refuses.refused;
    if (foe.dmg.hull < its) { out.hurting += DT; out.hard += DT * hardness(foe.dmg.staying); }
    searing = false;
    if (foe.cloaked) out.hid += DT;
    if (foe.flight.boosting) out.boosted += DT;
    if (star.drive.spent) out.spent += DT;
    if (foe.flight.position.distanceTo(p.flight.position) < 150) out.close += DT;
    const size = sizeOf(p, foe);
    if (watch?.(sim, size, who.breaks?.(), events) === 'enough') break;
    if (size > 0) {
      out.seen += DT;
      if (i % 6 === 0) { out.sizes.push(size); out.offs.push(foe.flight.position.distanceTo(p.flight.position)); }
      if (away > 0) out.gone.push(away);
      if (since !== null) out.found.push(since);
      away = 0;
      since = null;
    } else away += DT;
    if (since !== null) since += DT;
    if (events.some((ev) => ev.type === 'starwakeBoost' && !ev.on)) since = 0;
  }
  const time = i * DT;
  return { ...out, won: sim.mission.done, died: !p.alive, seconds: time, close: out.close / time, seen: out.seen / Math.max(time - out.hid, DT), left: sim.mission.done ? 0 : foe.dmg.hull / foe.dmg.hullMax, done: foe.dmg.hullMax * (1 - foe.dmg.hull / foe.dmg.hullMax), yours: d.hullMax + d.shieldMax, round: star.road.round, half };
}

/** The duel at `share` of its hull, you flying straight on at full throttle, its guns, answers and boost still but for its great attacks. */
export function road({ share = 0.5, ship = 'wayfarer', seed = 7 } = {}) {
  const sim = starwakeSim({ seed, ship, answers: [] }), star = sim.starwake, foe = star.foe;
  star.road.communion.done = true; // (starwakecommunion.test.js has that one)
  sim.invincible = true;
  for (let i = 0; i < 5 * 60; i++) sim.step(DT, controls(sim, { throttle: 1 }));
  foe.dmg.hull = share * foe.dmg.hullMax;
  sim.drainEvents();
  return { sim, star, foe, you: sim.player };
}
/** `seconds` flown by `fly(sim, t)` (controls), `each(events, t)` told of every step; the harm you took. Its guns are silent. */
export function flown({ sim, star, foe, you }, seconds, fly = () => ({}), each = () => {}) {
  let harm = 0;
  sim.invincible = false;
  for (let i = 0; i * DT < seconds; i++) {
    foe.kit.primary = null;
    foe.kit.secondaries = [];
    star.trail.born.fill(-Infinity);
    you.dmg.hull = you.dmg.hullMax;
    you.dmg.shield = 0;
    const was = you.dmg.hull;
    sim.step(DT, controls(sim, { throttle: 1, ...fly(sim, i * DT) }));
    harm += Math.max(0, was - you.dmg.hull);
    each(sim.drainEvents(), i * DT, was - you.dmg.hull);
  }
  return harm;
}
/** Only `what` of its great attacks, in round `round`, begun now. */
export function only(at, what, round = 0) {
  const { road: r } = at.star, { projectiles, ordnance } = at.sim;
  projectiles.forEachActive((b) => projectiles.kill(b));
  ordnance.forEachActive((o) => ordnance.kill(o));
  r.round = round;
  at.foe.dmg.hull = (ROUNDS.each[round].to + 0.05) * at.foe.dmg.hullMax;
  r.begin(what, at.you.flight);
}
