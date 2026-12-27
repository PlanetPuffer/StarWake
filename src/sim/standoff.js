// The third chapter's sector, "The split" (docs/superpowers/specs/2026-12-27-standoff-design.md): two great warships, one
// of each navy, lie nose to nose with every gun on the other, about to make peace. Rogues strike at both, so that each
// blames the other: every hit makes the ship that takes it angrier (`cap.anger`, 0 to 1, which its guns show by their
// heat: render/gunheat.js). At 1 both open fire, with you between them, and it is lost; hold for HOLD_TIME and both lower
// their guns and turn away. Flown by a pilot of any side or none, with whoever is in your squadron. Pure but for the sim
// it is handed: the world makes its ships and flies them. Its card on the route is storycard.js's, its words standofflines.js's.
import { Quaternion, Vector3 } from 'three';
import { hullPoint } from './boss.js';
import { CAPITAL_KEEP, bodyClearance } from './bodyclear.js';
import { LANE_TIME, layBroadside } from './broadside.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { STAR_HEAT_RANGE } from '../gen/scene.js';
import { capitalHull } from './capital.js';
import { armHull } from './capitalfight.js';
import { forwardOf } from './flight.js';
import { mainGuns } from './mainguns.js';
import { objectiveSizing } from './objectives.js';
import { createScatter } from './scatter.js';
import { waveScale, wingOf } from './sectormix.js';
import { SIDE_IDS } from './sides.js';
import { createHunt } from './storystrikes.js';
import { LINES, WHO } from './standofflines.js';

/** Hold this long (s) and it is won. */
export const HOLD_TIME = 150;
/** Between the two noses, which every weapon reaches across; half a ship's length; and how far off the gap you start, side on. */
export const GAP = 420, HALF = 450, START_OFF = 500;
/** No rock or wreck of the field is nearer the line the two ships lie along. */
export const ROOM = 260;
/** The two of them: the one to your left as you arrive, then the one to your right. `down`: how far off the line its middle lies. */
export const SHIPS = Object.freeze([
  Object.freeze({ design: 'meridian', side: 'compact', sign: -1, up: 10 }),
  Object.freeze({ design: 'bastion', side: 'hegemony', sign: 1, up: -20 }),
]);

/** How a hit angers, by who fired it, as a share of its damage: darts scratch, a gunboat's rain hurts, and a frigate's missile is worth ten darts' shots. */
const STINGS = Object.freeze({ dart: 1, gunboat: 0.6, frigate: 3 });
/**
 * A rogue's hit angers the ship it lands on by its damage (as in the first sector), in its kind's share, over `temper`; that cools by `cools` a
 * second once it has gone `after` (s) unhit, so a bad start can be mended. An object so that tests/tools/storyfight.mjs can try others.
 */
export const ANGER = { temper: 2150, cools: 0.003, after: 6 };
/** Its officer speaks as its anger passes each of these, once each. */
export const WARNS = Object.freeze([0.5, 0.75]);

/**
 * The strikes: when each comes (s into the sector), and at whom: `near`, the ship nearer the way they come from, and
 * `far` the other; `hot` the angrier of the two, and `cool` the other. Of each group so many `hunt`: they come for you
 * and your squad, and the rest for the ship. Another strike never waits for the last to be killed.
 */
export const STRIKES = Object.freeze([
  { at: 12, groups: [{ to: 'near', role: 'dart', count: 4, hunt: 1 }, { to: 'near', role: 'strafer', count: 1, hunt: 1 }] },
  { at: 45, groups: [{ to: 'far', role: 'gunboat', count: 1 }, { to: 'far', role: 'dart', count: 3, hunt: 1 }, { to: 'near', role: 'rammer', count: 2, hunt: 2 }] },
  { at: 80, groups: [{ to: 'near', role: 'gunboat', count: 1 }, { to: 'near', role: 'dart', count: 2 }, { to: 'far', role: 'gunboat', count: 1 }, { to: 'far', role: 'dart', count: 2 }, { to: 'near', role: 'strafer', count: 1, hunt: 1 }] },
  { at: 98, groups: [{ to: 'near', role: 'gunboat', count: 2, hunt: 2 }, { to: 'far', role: 'strafer', count: 1, hunt: 1 }, { to: 'near', role: 'rammer', count: 2, hunt: 2 }] },
  { at: 115, groups: [{ to: 'hot', role: 'frigate', count: 1 }, { to: 'cool', role: 'frigate', count: 1, hunt: 1 }, { to: 'cool', role: 'gunboat', count: 1 }, { to: 'hot', role: 'dart', count: 3 }, { to: 'near', role: 'rammer', count: 2, hunt: 2 }] },
]);
/** So many hunt you at once: fewer than in the first two (storystrikes.js), or they fill the field round a pilot who does nothing and spare the ships. */
const HUNTED = 2;
/** They jump in this far out from the ship they come for. */
export const STRIKE_RANGE = Object.freeze([650, 780]);
/**
 * How the strikes grow: each has `darts` more for every sector past `from`, the first it is dealt in, up to `most`; and
 * each of your squadron flying brings `mate` of them all again, but for the frigate, which comes alone. (That is over
 * waveScale's, which is for waves fought to the end: here a mate who shoots one down spares the ships its fire, as you
 * do.) An object, as ANGER.
 */
export const GROWS = { from: 5, darts: 0.15, most: 3, mate: 0.05 };

/** Lost, the other ship answers the first this long after it, and each fires again every VOLLEY_EVERY (s). */
export const ANSWERS = 1.4, VOLLEY_EVERY = 9;
/** Decided, the gate opens this long after (s), won or lost. */
export const GATE_AFTER = 7;
/** Won, each turns this far (radians) off the line, no faster than such a ship turns, and hardly under way until it is TURNED round. */
const AWAY = (115 * Math.PI) / 180, TURNED = Math.PI / 3, EASES = 0.25;

const UP = new Vector3(0, 1, 0), STILL = Object.freeze(new Vector3());
/** The directions tried round the worlds, the nearest to a world behind the gap first (degrees). */
const TURNS = [0, 12, -12, 25, -25, 40, -40, 55, -55, 70, -70, 90];
const LIFTS = [0, 150, -150, 320, -320];

/**
 * How it all lies in the field `plan`: `{ mid (the gap's middle), along (the ships' line, the first's side to the other's), out (from
 * the gap to where you start), start, facing, ships: [{ design, side, sign, position, quaternion }] }`. A world of the
 * field's lies behind the gap as you see it, as near as every hull and your start can be clear of all of them.
 */
export function layStandoff(plan) {
  const star = plan.star, bodies = [
    ...plan.planets.map((p) => ({ pos: new Vector3(...p.pos), harm: p.radius })), { pos: new Vector3(...star.pos), harm: star.radius * STAR_HEAT_RANGE },
  ];
  let best = null, most = -Infinity;
  for (const lift of LIFTS) for (const world of plan.planets.length ? plan.planets : [star]) for (const turn of TURNS) {
    const mid = new Vector3(0, lift, 0);
    const out = new Vector3(-world.pos[0], 0, -world.pos[2]).normalize().applyAxisAngle(UP, (turn * Math.PI) / 180);
    if (out.lengthSq() < 0.5) out.set(0, 0, 1);
    const along = new Vector3().crossVectors(UP, out).normalize(), start = mid.clone().addScaledVector(out, START_OFF).setY(lift + 40);
    const ships = SHIPS.map(({ up, ...ship }) => ({
      ...ship, position: mid.clone().addScaledVector(along, ship.sign * (GAP / 2 + HALF)).setY(lift + up),
      quaternion: new Quaternion().setFromAxisAngle(UP, Math.atan2(ship.sign * along.x, ship.sign * along.z)), // its nose (-Z) at the other
    }));
    const room = Math.min(...ships.map((s) => bodyClearance(capitalHull(CAPITAL_PLANS[s.design]), s.position, s.quaternion, bodies, 2 * CAPITAL_KEEP)),
      ...bodies.map((b) => Math.min(b.pos.distanceTo(start), b.pos.distanceTo(mid)) - b.harm - CAPITAL_KEEP));
    if (room > most) [best, most] = [{ mid, along, out, start, facing: out.clone().negate(), ships, room }, room];
    if (room >= CAPITAL_KEEP) return best;
  }
  return best;
}

/** How far `p` ([x, y, z]) is off the line the two ships of `lay` lie along. */
export function offLine({ mid, along }, [x, y, z]) {
  const rel = new Vector3(x, y, z).sub(mid), far = GAP / 2 + 2 * HALF;
  return rel.addScaledVector(along, -Math.min(far, Math.max(-far, rel.dot(along)))).length();
}
/** Field `plan` with no derelict hulk near them: two ships met to make peace here, not in a wreck. */
export const clearOfShips = (plan, lay) => ({ ...plan, wrecks: plan.wrecks.filter((w) => w.pieces.every((p) => p.centers.every((at) => offLine(lay, at) - p.radius >= ROOM))) });

/**
 * The strikes on sector `s` of `mix` in `territory` (from `rng`), `veterans` of your squadron flying it: `[{ at,
 * groups: [{ to (0 or 1: the ship; 'hot' or 'cool'), role, count, hunt, way (the way they come from, seen from it) }] }]`.
 */
export function planStrikes(rng, s, { territory, mix, veterans = 0 }) {
  const near = rng.int(0, 1), more = Math.min(GROWS.most, GROWS.darts * Math.max(0, s - GROWS.from));
  const scale = (objectiveSizing(mix, territory)?.weight ?? 1) * (waveScale(mix, veterans) + GROWS.mate * wingOf(mix));
  const owed = {}; // the part of a ship the groups before have left over
  return STRIKES.map(({ at, groups }, i) => {
    const flank = i === 0 ? -1 : (rng.chance(0.5) ? 1 : -1); // the first from beyond the gap, so that you see it come
    owed.dart = (owed.dart ?? 0) + more; // with the strike's last darts
    return { at, groups: groups.toReversed().map(({ to, role, count, hunt = 0 }) => {
      const due = count * (role === 'frigate' ? 1 : scale) + (owed[role] ?? 0), n = Math.max(1, Math.round(due));
      owed[role] = due - n;
      return { to: to === 'near' ? near : to === 'far' ? 1 - near : to, role, count: n, hunt: Math.round((hunt * n) / count), flank, back: rng.range(0.1, 0.7), rise: rng.range(-0.35, 0.45), range: rng.range(...STRIKE_RANGE) };
    }).reverse() };
  });
}

/** The sector's mission: `left` of HOLD_TIME, and once decided `over`, the seconds since. */
export const standoffMission = (strikes) => ({
  kind: 'standoff', total: 1, saved: 0, done: false, won: null, left: HOLD_TIME, elapsed: 0, over: 0, strikes, next: 0, first: null,
});

/**
 * The sector's own part of `sim`, its mission made (standoffMission) and its two ships there (`caps`, in SHIPS' order):
 * `io.emit` an event, `io.flee(ship)` a rogue away for good, `io.spawn(role, count, position, at)` a group of them jumped in facing `at`.
 */
export function createStandoff(sim, { lay, caps, emit, flee, spawn }) {
  const m = sim.mission, scatter = createScatter(sim, flee), hunt = createHunt(null, HUNTED), said = new Set(), away = [];
  const queue = []; // the groups due and not yet in
  const roles = new Map(); // what each rogue is, by its id: a shot outlives who fired it
  /** `what` is said, once a fight: `about` the ship whose officer a line may be, `first` the side that speaks before the other, `after` (s) from now, each `apart` from the last. */
  const say = (what, { about = null, first = null, after = 0, apart = 3.2 } = {}) => {
    if (said.has(what)) return;
    said.add(what);
    LINES[what].toSorted((a, b) => (b.who === first) - (a.who === first)).forEach(({ who, says }, i) => {
      const side = who === 'ship' ? about.side : who;
      away.push({ at: sim.time + after + apart * i, ev: { type: 'callout', what: 'standoff', name: WHO[side], text: says, side, officer: side !== 'rogue', foe: side === 'rogue' } });
    });
  };
  caps.forEach((cap, i) => {
    armHull(cap);
    Object.assign(cap, { holding: true, closed: true, anger: 0, unhit: Infinity, warned: 0 });
    cap.struck = (shot) => { if (shot.owner === 'enemy' && shot.side === 'rogue') hit(cap, shot.damage * (STINGS[roles.get(shot.source)] ?? 1)); };
    // Its great guns: what the rogues go for, those that bear on the other ship (`fore`). Their missiles follow one by its ship's id.
    cap.marks = mainGuns(cap.plan).map((g) => ({
      alive: true, id: cap.id, ship: cap, side: cap.side, fore: g.section < 2,
      flight: { position: hullPoint(cap, g.pivot.clone().addScaledVector(g.up, 8), new Vector3()), quaternion: cap.flight.quaternion, velocity: STILL, off: g.up.clone().setLength(0.7).applyQuaternion(cap.flight.quaternion).add(lay.out) },
    }));
    const way = forwardOf(lay.ships[i].quaternion, new Vector3());
    cap.leaves = way.applyAxisAngle(UP, -SHIPS[i].sign * AWAY);
  });
  const other = (cap) => caps[cap === caps[0] ? 1 : 0], angrier = () => (caps[1].anger > caps[0].anger ? caps[1] : caps[0]);

  function hit(cap, damage) {
    if (m.done) return;
    cap.unhit = 0;
    cap.anger = Math.min(1, cap.anger + damage / (ANGER.temper * sim.difficulty.damage));
    say('hit', { about: cap });
    WARNS.forEach((share, i) => {
      if (cap.anger < share || cap.warned > i) return;
      cap.warned = i + 1;
      emit({ type: 'standoffWarn', id: cap.id, side: cap.side, share });
      say(i ? 'most' : 'half', { about: cap });
    });
    if (cap.anger >= 1) lose(cap);
  }
  function lose(cap) {
    Object.assign(m, { done: true, won: false, first: cap.id });
    queue.length = 0;
    for (const c of caps) c.anger = 1;
    fire(cap);
    emit({ type: 'standoffLost', id: cap.id, side: cap.side, design: cap.design });
    say('lost', { first: other(cap).side, after: LANE_TIME }); // as the first shells leave, whoever they are fired at first
  }
  function win() {
    Object.assign(m, { done: true, won: true, saved: 1, left: 0 });
    queue.length = 0;
    for (const c of caps) Object.assign(c, { holding: false, hullBar: null, struck: null, peace: true }); // at war with nobody, its guns go home
    emit({ type: 'standoffWon' });
    say('won');
  }
  const fire = (cap) => {
    cap.volley = layBroadside(cap, other(cap));
    cap.next = m.over + VOLLEY_EVERY;
  };

  /** Group `g`, as it is due: each of it but its `hunt` sent at one of its ship's guns. */
  function send(g) {
    const cap = g.to === 'hot' ? angrier() : g.to === 'cool' ? other(angrier()) : caps[g.to], { sign } = SHIPS[caps.indexOf(cap)];
    const from = new Vector3().addScaledVector(lay.along, sign * g.back).addScaledVector(lay.out, g.flank).addScaledVector(UP, g.rise).normalize();
    const fore = cap.marks.filter((g) => g.fore), mark = fore[0].flight.position, came = spawn(g.role, g.count, mark.clone().addScaledVector(from, g.range), mark);
    came.forEach((e) => {
      e.attacker = true;
      roles.set(e.id, e.role);
    });
    hunt.sent(g, came, (e) => fore.toSorted((a, b) => a.flight.position.distanceTo(e.flight.position) - b.flight.position.distanceTo(e.flight.position))[came.indexOf(e) % Math.min(3, fore.length)]);
    g.count -= came.length;
    return came.length > 0;
  }

  return {
    step(dt) {
      while (away.length && away[0].at <= sim.time) emit(away.shift().ev);
      if (m.done) {
        m.over += dt;
        scatter(dt);
        for (const c of caps) {
          if (m.won) c.anger = Math.max(0, c.anger - dt / 4);
          else if (c.id === m.first || m.over >= ANSWERS) if (!c.volley && m.over >= (c.next ?? 0)) fire(c);
        }
        return;
      }
      if (m.elapsed === 0) {
        const { side } = sim.ship;
        say('arrive', { first: side, apart: SIDE_IDS.includes(side) ? 3.2 : 0 }); // your own navy's officer first; both at once to anyone else
        if (side === 'bloom') say('bloom', { after: 3.2 });
      }
      hunt.step();
      m.elapsed += dt;
      m.left = Math.max(0, HOLD_TIME - m.elapsed);
      for (const c of caps) if ((c.unhit += dt) > ANGER.after) c.anger = Math.max(0, c.anger - ANGER.cools * dt);
      if (m.left === 0) return void win();
      while (m.strikes[m.next]?.at <= m.elapsed) {
        const { groups } = m.strikes[m.next++];
        for (const g of groups) queue[g.role === 'frigate' ? 'unshift' : 'push']({ ...g }); // with the field full, the frigate is the next one in
        const at = new Set(groups.map((g) => (typeof g.to === 'number' ? caps[g.to] : null)));
        emit({ type: 'standoffStrike', index: m.next - 1, total: m.strikes.length, side: at.size === 1 ? [...at][0]?.side ?? null : null });
        say('strike');
      }
      if (sim.kills > 0) say('kill');
      if (queue.length && send(queue[0]) && queue[0].count <= 0) queue.shift();
    },
    /** The way `cap` steams once it is over and won, and its share of its speed (null: it lies where it is). */
    course(cap) {
      if (!m.won) return null;
      return { way: cap.leaves, pace: forwardOf(cap.flight.quaternion, _way).angleTo(cap.leaves) > AWAY - TURNED ? EASES : 1 };
    },
    settles: () => m.done && m.over >= GATE_AFTER,
    /** Debug: won now. */
    finish: () => { if (!m.done) win(); },
  };
}
const _way = new Vector3();
