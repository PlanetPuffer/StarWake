// What your weapons may go for (see docs/superpowers/specs/2026-12-22-honest-targeting-design.md): one question for the
// pick (and so your locks), the swarm's paint, your wing and bombers, whether a thing can be hurt and whether a shot
// can reach it, and your pick itself. Pure: no stream is drawn from, and time is the sim's.
import { Vector3 } from 'three';
import { markable, targetable, ROLE_STATS } from './ai.js';
import { isShut, riding, shipHit } from './boss.js';
import { segmentSphereHit } from './collision.js';
import { behindDoor, shielded } from './capitalraid.js';
import { isSmallGun } from './cruiser.js';
import { FORGE, FORGE_REACH } from './finisher.js';
import { work } from './work.js';

const DEG = Math.PI / 180;
/** Your target is the thing nearest the aim inside this cone, within this range… */
const TARGET_CONE = 20 * DEG;
export const TARGET_RANGE = 800;
/** …kept until it leaves this many times the cone, or another sits at less than this share of its angle from the aim. */
const TARGET_KEEP = 1.5;
const TARGET_SWITCH = 0.5;
/** A target out of sight is held this long before it is let go… */
const SIGHT_HOLD = 0.8;
/** …what was seen is looked at again this often, what was not this often, at most this many things a step. */
const SEEN_FOR = 0.15, HIDDEN_FOR = 0.3;
const LOOKS_A_STEP = 2;
/** A part you hold gives way to a closed thing only once your aim has rested on that this long. */
const REST = 0.25;
/** A Prism's Guard before the ship you hold (see prismfight.js) takes the bracket only once it has been the nearer your aim, by TARGET_SWITCH, this long. */
const COVERED_REST = 0.6;
/** A look goes to a thing's middle, then to its outer face this share of its radius out. */
const FACE = 0.7;
/** Your wing counts a part facing away from it as this many times as far. */
export const FACING_AWAY = 3;

/** Whether `e` lies under a standing dome that stops your side's fire: none of your base's. */
function domed(sim, e) {
  for (const d of sim.domes) if (d.up && !d.yours && e.flight.position.distanceTo(d.center) < d.radius) return true;
  return false;
}

/** Whether `e` is a mini-boss's core, still shut away: a great walker's house, a diving warship's lids, a sky fortress's plates (see walkerfight.js, diverfight.js, fortfight.js). */
const unopened = (sim, e) => (sim.walker?.core === e && !sim.walker.open) || (sim.diver?.core === e && !sim.diver.open) || (sim.fort?.core === e && !sim.fort.open);
/** Whether `e` is a part of a diving warship's that lies under the water, where nothing reaches it (see diverfight.js). */
const sunk = (sim, e) => sim.diver?.under === true && sim.diver.has(e);

/**
 * The rule that keeps `e` from being hurt now, or null: 'shield', 'door', 'shut' (a boss's part whose stage has not
 * come), 'under' (a diving warship's, under the water), 'sealed' (a mini-boss's core, shut away), 'jammed' or 'domed'.
 */
export function closedBy(sim, e) {
  if (e.mount?.host.capital) {
    if (shielded(e)) return 'shield';
    if (behindDoor(e)) return 'door';
  }
  if (isShut(e)) return 'shut';
  if (sunk(sim, e)) return 'under';
  if (unopened(sim, e)) return 'sealed';
  if (e.jam > 0) return 'jammed';
  return domed(sim, e) ? 'domed' : null;
}

/**
 * Targetable (see ai.js; a capital's closed part and a boss's shut one are not) and not a jammed gear: what may be
 * asked of a thing in the air, which no dome holds (your wing's question, see wing.js).
 */
export const sound = (e) => targetable(e) && !(e.jam > 0);

/** Whether your side's weapons may take `e`: sound, and under no dome. */
export const hurtable = (sim, e) => sound(e) && !sunk(sim, e) && !unopened(sim, e) && !domed(sim, e);

/** Whether part `e` faces `from` (a world point); what does not ride a host does, as does a part that bends with its host's body (a Devilfish's), which has no face. */
export const facing = (e, from) => !riding(e) || Boolean(e.mount.joint) || e.mount.up.dot(_face.copy(from).sub(e.flight.position)) > 0;
const _face = new Vector3();

/** A big enemy's part or a ground target: what reach and crossing your aim are judged by, as a ship in flight is not. */
const fixed = (e) => riding(e) || Boolean(e.grounded);

const NOTHING = Object.freeze([]);

/** Whether `e` is a hull that nothing gets through for now: a boss's, or one of its bodies' (see staying.js). */
export const sealed = (e) => e.dmg?.shield <= 0 && e.dmg.staying?.seal > 0;

/**
 * The player's targeting in `sim`: `pick` chooses `player.target`, `paintable` what the swarm may paint next, `reaches`
 * answers for what else fires by itself. The world hands in its own tests of what stops a bolt: `capitalEntry` (hulls), `groundHit` (null in
 * space) and `obstaclesAt(middle, radius, out)`.
 */
export function createTargeting(sim, { capitalEntry, groundHit, obstaclesAt, boltRadius, hitScale }) {
  const memory = new WeakMap(); // by ship: when it was looked at, whether it was seen, what hid it, and when last seen
  let looks = 0, blocker = null, rest = null, restSince = 0, coverSince = null, fell = null; // `fell`: the frame of launch doors that shut as you held it
  const _from = new Vector3(), _to = new Vector3(), _at = new Vector3(), _end = new Vector3(), _mid = new Vector3(), _v = new Vector3();
  const near = [], cands = [], angles = [];

  /** Whether `ship` (its spheres scaled by `scale`) meets the shot now being tried before `mine` along it. */
  function before(ship, scale, from, mine) {
    const t = shipHit(ship, from, _end, boltRadius, scale);
    return t !== null && t < mine;
  }

  /**
   * What would stop a bolt from `from` toward the point `to` before it met `e`, or null: 'own' (the capital `e` rides),
   * 'hull' (another capital, a boss or its body) or 'cover' (ground, a body, what never breaks).
   */
  function stopper(from, to, e) {
    const length = from.distanceTo(to) + e.radius;
    _end.copy(to).sub(from).setLength(length).add(from);
    const mine = shipHit(e, from, _end, boltRadius, hitScale);
    if (mine === null) return 'hull';
    const hull = capitalEntry(from, _end, boltRadius);
    if (hull !== null && hull.t < mine) return hull.cap === e.mount?.host ? 'own' : 'hull';
    const host = e.mount?.host ?? sim.boss;
    if (host && host !== e && !host.capital && host.alive && !host.split) {
      if (before(host, hitScale, from, mine)) return 'hull';
      for (const p of host.parts ?? []) { // its body takes what is behind it
        if (p !== e && p.alive && ROLE_STATS[p.role].relay !== undefined && before(p, hitScale, from, mine)) return 'hull';
      }
    }
    for (const b of sim.bodies) {
      const t = segmentSphereHit(from, _end, b.pos, b.radius);
      if (t !== null && t < mine) return 'cover';
    }
    if (!groundHit) return null;
    _mid.copy(from).lerp(_end, mine); // where the shot would strike it
    if (groundHit(from, _mid) !== null) return 'cover';
    near.length = 0;
    _v.copy(from).add(_mid).multiplyScalar(0.5);
    obstaclesAt(_v, from.distanceTo(_mid) / 2 + boltRadius, near);
    for (const s of near) {
      if (s.alive && s.hp === Infinity && segmentNear(from, _mid, s.pos, s.radius + boltRadius)) return 'cover';
    }
    return null;
  }

  /** Whether the segment a → b passes within `r` of `c`. */
  function segmentNear(a, b, c, r) {
    _at.copy(b).sub(a);
    const l = _at.lengthSq();
    const t = l > 0 ? Math.max(0, Math.min(1, _v.copy(c).sub(a).dot(_at) / l)) : 0;
    return _v.copy(a).addScaledVector(_at, t).distanceToSquared(c) < r * r;
  }

  /** A look at `e` from `from`: at its middle, then at its outer face. What hides it is left in `blocker`. */
  function look(from, e) {
    work.looks++;
    blocker = stopper(from, e.flight.position, e);
    if (blocker === null) return true;
    const up = e.mount?.up ?? e.up;
    return Boolean(up) && stopper(from, _to.copy(e.flight.position).addScaledVector(up, FACE * e.radius), e) === null;
  }

  /**
   * What is known of the player's sight of `e`, looking again when it is stale and this step has a look left:
   * `{ ok, by, seen }`, `by` what hid it and `seen` the sim time it was last seen.
   */
  function known(e) {
    let m = memory.get(e);
    if (!m) memory.set(e, m = { at: -Infinity, ok: false, by: null, seen: -Infinity });
    if (sim.time - m.at >= (m.ok ? SEEN_FOR : HIDDEN_FOR) && looks < LOOKS_A_STEP) {
      looks++;
      m.at = sim.time;
      m.ok = look(sim.player.flight.position, e);
      m.by = blocker;
      if (m.ok) m.seen = sim.time;
    }
    return m;
  }

  /** Whether a shot of the player's can reach `e`, as looked at lately: an old look, not yet taken again, says nothing. */
  const sees = (e) => {
    const m = known(e);
    return m.ok && sim.time - m.at <= HIDDEN_FOR;
  };

  /** What your swarm may paint next of `candidates` (nearest the aim first): the first not yet `painted` that a shot can reach. */
  const paintable = (candidates, painted) => {
    const next = candidates.find((e) => !painted.includes(e) && sees(e));
    return next ? [next] : NOTHING;
  };

  /**
   * Choose the player's target for an aim along `aimDir`, firing the primary's `shot`: `player.target`
   * (what the guns converge on), or `player.closed` (what you point at and cannot hurt), and `player.why`: the closed
   * one's reason ('shield', 'door', 'shut', 'under', 'jammed', 'domed', or what hides it: 'own', 'hull' or 'cover'), the target's
   * ('sealed' or 'far'), or null.
   * `wanted(e)` is whether `e` is a thing of the other side's to be seen at all.
   */
  function pick(aimDir, shot, wanted) {
    const player = sim.player, pos = player.flight.position;
    const reach = shot.speed * shot.life; // the gun's: what fires at what you pick
    const longest = Math.max(reach, reachOf(player.secondaries[player.selected]?.stats));
    const was = player.target, wasClosed = player.closed;
    looks = 0;
    player.closed = player.why = null;
    let count = 0;
    cands.length = angles.length = 0;
    let pointed = null, pointedAngle = Infinity, current = null, currentAngle = Infinity;
    for (const e of sim.enemies) {
      if (!markable(e) || !wanted(e)) continue;
      _from.copy(e.flight.position).sub(pos);
      const d = _from.length();
      if (d > TARGET_RANGE || d < 1e-6) continue;
      const a = aimDir.angleTo(_from);
      if (a >= TARGET_CONE * (e === was ? TARGET_KEEP : 1)) continue;
      if (was && e.ai.covering && e.ai.cover === was) {
        if (a >= aimDir.angleTo(_to.copy(was.flight.position).sub(pos)) * TARGET_SWITCH) coverSince = null;
        else coverSince ??= sim.time;
        if (coverSince === null || sim.time - coverSince < COVERED_REST) continue;
      }
      const rule = closedBy(sim, e);
      if (rule === 'shut' && (ROLE_STATS[e.role].weak || e.role === 'veilmast')) continue; // the bow over a beam's core is only hull till it falls, and a folded mast
      if (rule === null && !targetable(e)) continue; // a capital's gun gone dark: nothing to say of it
      if (a < pointedAngle && a <= Math.atan2(e.radius * hitScale, d)) [pointed, pointedAngle] = [e, a];
      if (rule !== null) continue;
      if (e === was) [current, currentAngle] = [e, a];
      if (a >= TARGET_CONE) continue;
      let i = count++; // nearest the aim first
      for (; i > 0 && angles[i - 1] > a; i--) {
        cands[i] = cands[i - 1];
        angles[i] = angles[i - 1];
      }
      cands[i] = e;
      angles[i] = a;
    }
    const past = (e) => fixed(e) && e.flight.position.distanceTo(pos) - e.radius > reach; // past the gun
    // A frame of launch doors you held has shut: the bracket falls to its own hull, and stays there though you still point at it.
    if (was?.mount?.kind === 'frame' && was.alive && isShut(was) && hurtable(sim, was.mount.host)) {
      [current, currentAngle, fell] = [was.mount.host, aimDir.angleTo(_from.copy(was.mount.host.flight.position).sub(pos)), was];
    } else if (pointed !== fell) fell = null;
    if (current) { // held while it is seen, or was a moment ago
      const m = known(current);
      if (!m.ok && sim.time - m.seen >= SIGHT_HOLD) [current, currentAngle] = [null, Infinity];
    }
    // What you point along is open to you the moment your own line meets it.
    if (pointed && closedBy(sim, pointed) === null && !known(pointed).ok) {
      _to.copy(aimDir).multiplyScalar(pointed.flight.position.distanceTo(pos)).add(pos);
      work.looks++;
      if (stopper(pos, _to, pointed) === null) {
        const m = memory.get(pointed);
        m.ok = true;
        m.at = m.seen = sim.time;
      }
    }
    // The first ship in flight seen, and the first part or ground target: one within the gun's reach before one past it,
    // and a cruiser's small gun after any part that keeps the cruiser alive.
    let flying = -1, within = -1, beyond = -1, small = -1;
    for (let i = 0; i < count && within < 0; i++) {
      const e = cands[i];
      if (flying >= 0 && beyond < 0 && small < 0) break; // nothing after a ship in flight is nearer your aim
      if (e !== current && !sees(e)) continue;
      if (!fixed(e)) flying = flying < 0 ? i : flying;
      else if (isSmallGun(e)) small = small < 0 ? i : small;
      else if (past(e)) beyond = beyond < 0 ? i : beyond;
      else within = i;
    }
    let best = within >= 0 ? within : beyond;
    if (small >= 0 && cands[best]?.mount?.host !== cands[small].mount.host) { // against another ship's part, by the rule for any two
      const far = past(cands[small]);
      if (best < 0 || (far === past(cands[best]) ? small < best : !far)) best = small;
    }
    if (flying >= 0 && (best < 0 || angles[flying] < angles[best])) best = flying;
    if (best >= 0 && cands[best] !== current) {
      const e = cands[best];
      const nearer = current !== null && current !== pointed && past(current) && fixed(e) && !past(e); // one the gun reaches, for one it does not
      const counts = current !== null && current !== pointed && isSmallGun(current) && !isSmallGun(e) && e.mount?.host === current.mount.host;
      if (!current || nearer || counts || angles[best] < currentAngle * TARGET_SWITCH) [current, currentAngle] = [e, angles[best]];
    }
    cands.fill(null); // no dead ship is held on to
    if (pointed && pointed !== current && closedBy(sim, pointed) === null && sees(pointed) && pointedAngle < currentAngle * TARGET_SWITCH) {
      [current, currentAngle] = [pointed, pointedAngle];
    }
    if (pointed !== rest) [rest, restSince] = [pointed, sim.time];
    if (pointed && pointed !== current) { // what you point at and cannot hurt, said
      const rule = closedBy(sim, pointed), m = known(pointed);
      const seen = m.ok || (pointed === wasClosed && sim.time - m.seen < SIGHT_HOLD)
        || rule === 'under' // (its dark hull is seen through the water)
        || (rule === 'door' && facing(pointed, pos)); // its door is what stands before it, seen from its mouth's side
      // A ship in flight you hold is aimed at ahead of it, so a closed thing your aim crosses there never takes it; a
      // held part gives way once your aim has rested, and so does a boss's hull to a part shut into that hull.
      const holds = (pointed === fell && current === fell.mount.host) || (current !== null && current === was
        && (fixed(current) || (rule === 'shut' && pointed.mount.host === current) ? sim.time - restSince < REST : currentAngle < TARGET_CONE * TARGET_SWITCH));
      if (rule !== null && seen && pointedAngle < currentAngle && !holds) [player.closed, player.why, current] = [pointed, rule, null];
      else if (!current && !seen && m.by !== null) [player.closed, player.why] = [pointed, m.by];
    }
    player.target = current;
    if (!current) return;
    const tooFar = (past(current) && current.flight.position.distanceTo(pos) - current.radius > longest) // your weapon chosen may still reach
      || (current.role === FORGE && current.flight.position.distanceTo(pos) > FORGE_REACH); // its heat turns away the rest
    player.why = sealed(current) ? 'sealed' : tooFar ? 'far' : null;
  }

  /** Whether a shot from `from` could reach `e`: nothing that stops one is in the way. */
  const reaches = (from, e) => look(from, e);

  /** How far a secondary of numbers `st` reaches: its range, or its speed over its life; 0 with none. */
  const reachOf = (st) => st?.range ?? (st?.speed && st.life ? st.speed * st.life : 0);

  return { pick, paintable, reaches };
}
