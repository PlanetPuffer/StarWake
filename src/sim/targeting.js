// What your weapons may go for (see docs/superpowers/specs/2026-12-22-honest-targeting-design.md): one question for the
// pick (and so your locks), the swarm's paint, your wing and bombers, whether a thing can be hurt and whether a shot
// can reach it, and your pick itself. Pure: no stream is drawn from, and time is the sim's.
import { Vector3 } from 'three';
import { markable, targetable, ROLE_STATS } from './ai.js';
import { riding, shipHit } from './boss.js';
import { behindDoor, shielded } from './capitalraid.js';
import { work } from './work.js';

const DEG = Math.PI / 180;
/** Your target is the thing nearest the aim inside this cone, within this range… */
export const TARGET_CONE = 20 * DEG;
export const TARGET_RANGE = 800;
/** …kept until it leaves this many times the cone, or another sits at less than this share of its angle from the aim. */
const TARGET_KEEP = 1.5;
const TARGET_SWITCH = 0.5;
/** A target out of sight is held this long before it is let go… */
export const SIGHT_HOLD = 0.8;
/** …what was seen is looked at again this often, what was not this often, at most this many things a step. */
const SEEN_FOR = 0.15, HIDDEN_FOR = 0.3;
export const LOOKS_A_STEP = 2;
/** A look goes to a thing's middle, then to its outer face this share of its radius out. */
const FACE = 0.7;
/** Your wing counts a part facing away from it as this many times as far. */
export const FACING_AWAY = 3;

/** Whether `e` lies under a standing dome, which stops your side's fire. */
function domed(sim, e) {
  for (const d of sim.domes) if (d.up && e.flight.position.distanceTo(d.center) < d.radius) return true;
  return false;
}

/** The rule that keeps `e` from being hurt now, or null: 'shield', 'door', 'jammed' or 'domed'. */
export function closedBy(sim, e) {
  if (e.mount?.host.capital) {
    if (shielded(e)) return 'shield';
    if (behindDoor(e)) return 'door';
  }
  if (e.jam > 0) return 'jammed';
  return domed(sim, e) ? 'domed' : null;
}

/** Whether your side's weapons may take `e`: targetable (see ai.js; a capital's closed part is not) and no rule keeps it from harm. */
export const hurtable = (sim, e) => targetable(e) && closedBy(sim, e) === null;

/** Whether part `e` faces `from` (a world point); anything not riding a host does. */
export const facing = (e, from) => !riding(e)
  || e.mount.up.dot(_face.copy(from).sub(e.flight.position)) > 0;
const _face = new Vector3();

/**
 * The player's targeting in `sim`: `pick` chooses `player.target`, `sees` answers whether a shot of the player's can
 * reach a thing. The world hands in its own tests of what stops a bolt: `capitalEntry` (hulls), `groundHit` (null in
 * space) and `obstaclesAt(middle, radius, out)`.
 */
export function createTargeting(sim, { capitalEntry, groundHit, obstaclesAt, boltRadius, hitScale }) {
  const memory = new WeakMap(); // by ship: when it was looked at, whether it was seen, and when last seen
  let looks = 0;
  const _from = new Vector3(), _to = new Vector3(), _at = new Vector3(), _end = new Vector3(), _mid = new Vector3(), _v = new Vector3();
  const near = [];
  const cands = [], angles = [], fars = [];

  /** Whether a bolt from `from` toward the point `to` meets `e` before anything that would stop it. */
  function ray(from, to, e) {
    const length = from.distanceTo(to) + e.radius;
    _end.copy(to).sub(from).setLength(length).add(from);
    const mine = shipHit(e, from, _end, boltRadius, hitScale);
    if (mine === null) return false;
    const before = (ship, scale) => {
      const t = shipHit(ship, from, _end, boltRadius, scale);
      return t !== null && t < mine;
    };
    const hull = capitalEntry(from, _end, boltRadius);
    if (hull !== null && hull.t < mine) return false;
    const host = e.mount?.host ?? sim.boss;
    if (host && !host.capital && host.alive && !host.split) {
      if (host !== e && before(host, hitScale)) return false;
      for (const p of host.parts ?? []) { // its rings stop a shot, and its body takes what is behind it
        const relay = ROLE_STATS[p.role].relay;
        if (p !== e && p.alive && relay !== undefined && (relay === 0 || host !== e) && before(p, hitScale)) return false;
      }
    }
    _mid.copy(from).lerp(_end, mine); // where the shot would strike it
    if (groundHit) {
      if (groundHit(from, _mid) !== null) return false;
      near.length = 0;
      _v.copy(from).add(_mid).multiplyScalar(0.5);
      obstaclesAt(_v, from.distanceTo(_mid) / 2 + boltRadius, near);
      for (const s of near) {
        if (s.alive && s.hp === Infinity && segmentNear(from, _mid, s.pos, s.radius + boltRadius)) return false;
      }
    }
    return true;
  }

  /** Whether the segment a → b passes within `r` of `c`. */
  function segmentNear(a, b, c, r) {
    _at.copy(b).sub(a);
    const l = _at.lengthSq();
    const t = l > 0 ? Math.max(0, Math.min(1, _v.copy(c).sub(a).dot(_at) / l)) : 0;
    return _v.copy(a).addScaledVector(_at, t).distanceToSquared(c) < r * r;
  }

  /** A look at `e` from `from`: at its middle, then at its outer face. */
  function look(from, e) {
    work.looks++;
    if (ray(from, e.flight.position, e)) return true;
    const up = e.mount?.up ?? e.up;
    return Boolean(up) && ray(from, _to.copy(e.flight.position).addScaledVector(up, FACE * e.radius), e);
  }

  /**
   * What is known of the player's sight of `e`, looking again when it is stale and this step has a look left (or
   * `now`): `{ ok, seen }`, `seen` the sim time it was last seen.
   */
  function known(e, now = false) {
    let m = memory.get(e);
    if (!m) memory.set(e, m = { at: -Infinity, ok: false, seen: -Infinity });
    const age = sim.time - m.at;
    if (age >= (m.ok ? SEEN_FOR : HIDDEN_FOR) && (now || looks < LOOKS_A_STEP)) {
      looks++;
      m.at = sim.time;
      m.ok = look(sim.player.flight.position, e);
      if (m.ok) m.seen = sim.time;
    }
    return m;
  }

  /** Whether a shot of the player's can reach `e`, as looked at lately: an old look, not yet taken again, says nothing. */
  const sees = (e) => {
    const m = known(e);
    return m.ok && sim.time - m.at <= HIDDEN_FOR;
  };

  /**
   * Choose the player's target for an aim along `aimDir`, firing the primary's `shot`: `player.target`
   * (what the guns converge on), or `player.closed` (what you point at and cannot hurt), and `player.why`: the closed
   * one's reason ('shield', 'door', 'jammed', 'domed' or 'hidden'), the target's ('sealed' or 'far'), or null.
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
    let pointed = null, pointedAngle = Infinity, current = null, currentAngle = Infinity, currentFar = false;
    for (const e of sim.enemies) {
      if (!markable(e) || !wanted(e)) continue;
      _from.copy(e.flight.position).sub(pos);
      const d = _from.length();
      if (d > TARGET_RANGE || d < 1e-6) continue;
      const a = aimDir.angleTo(_from);
      if (a >= TARGET_CONE * (e === was ? TARGET_KEEP : 1)) continue;
      const rule = closedBy(sim, e);
      if (rule === null && !targetable(e)) continue; // a capital's gun gone dark: nothing to say of it
      if (a < pointedAngle && a <= Math.atan2(e.radius * hitScale, d)) [pointed, pointedAngle] = [e, a];
      if (rule !== null) continue;
      const far = (riding(e) || e.grounded) && d - e.radius > reach;
      if (e === was) [current, currentAngle, currentFar] = [e, a, far];
      if (a >= TARGET_CONE) continue;
      let i = count++; // in order: within reach first, then nearest the aim
      for (; i > 0 && (fars[i - 1] > far || (fars[i - 1] === far && angles[i - 1] > a)); i--) {
        cands[i] = cands[i - 1];
        angles[i] = angles[i - 1];
        fars[i] = fars[i - 1];
      }
      cands[i] = e;
      angles[i] = a;
      fars[i] = far;
    }
    if (current) { // held while it is seen, or was a moment ago
      const m = known(current);
      if (!m.ok && sim.time - m.seen >= SIGHT_HOLD) current = null;
    }
    // What you point along is open to you the moment your own line meets it.
    if (pointed && closedBy(sim, pointed) === null && !known(pointed).ok) {
      _to.copy(aimDir).multiplyScalar(pointed.flight.position.distanceTo(pos)).add(pos);
      work.looks++;
      if (ray(pos, _to, pointed)) {
        const m = memory.get(pointed);
        m.ok = true;
        m.at = m.seen = sim.time;
      }
    }
    for (let i = 0; i < count; i++) {
      const e = cands[i];
      if (e === current) break; // nothing before it in order is seen
      if (!sees(e)) continue;
      if (!current || (!fars[i] && currentFar && current !== pointed) || angles[i] < currentAngle * TARGET_SWITCH) {
        [current, currentAngle, currentFar] = [e, angles[i], fars[i]];
      }
      break;
    }
    cands.fill(null); // no dead ship is held on to
    if (pointed && pointed !== current && closedBy(sim, pointed) === null && sees(pointed) && pointedAngle < currentAngle * TARGET_SWITCH) {
      [current, currentAngle, currentFar] = [pointed, pointedAngle, (riding(pointed) || pointed.grounded) && pointed.flight.position.distanceTo(pos) - pointed.radius > reach];
    }
    if (pointed && pointed !== current) { // what you point at and cannot hurt, said
      const rule = closedBy(sim, pointed), m = known(pointed);
      const seen = m.ok || (pointed === wasClosed && sim.time - m.seen < SIGHT_HOLD);
      if (rule !== null && seen && pointedAngle < currentAngle) [player.closed, player.why, current] = [pointed, rule, null];
      else if (!current && !seen && m.at > -Infinity) [player.closed, player.why] = [pointed, 'hidden'];
    }
    player.target = current;
    if (!current) return;
    const past = currentFar && current.flight.position.distanceTo(pos) - current.radius > longest; // your weapon chosen may still reach
    player.why = sealed(current) ? 'sealed' : past ? 'far' : null;
  }

  /** A boss's hull that nothing gets through for now (see staying.js). */
  const sealed = (e) => e === sim.boss && e.dmg.shield <= 0 && e.dmg.staying?.seal > 0;

  /** How far a secondary of numbers `st` reaches: its range, or its speed over its life; 0 with none. */
  const reachOf = (st) => st?.range ?? (st?.speed && st.life ? st.speed * st.life : 0);

  return { pick, sees };
}
