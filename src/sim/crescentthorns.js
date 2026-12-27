// The Crescent's thorns (see crescent.js): what its horns throw at whoever works on its winches or sits by it. The inner
// edge of one horn lights from root to tip, holds a moment, its aim laid as the light reaches the tip, and throws its
// thorns in one flat row that closes on whom it went for: a small turn leaves them out of the row's plane, along the row it takes
// several times as much. A horn throws while a winch of its own stands. Pure of drawing.
import { Vector3 } from 'three';
import { THORNS } from '../gen/warships/crescent.js';
import { hullPoint, shipHit } from './boss.js';
import { leadTarget } from './ai.js';
import { markFor, restAfter, spend } from './bossquarry.js';
import { fireKind } from './sides.js';

/**
 * A throw every `every` s at the least, at whoever is within `reach` of the horn: its edge lights over `light` s and holds `hold` s more; then its
 * thorns, `speed` fast and `life` s in flight, each for `damage` (times the sector's), `radius` big, come together at `wide` across where their mark will be. `from`: seconds
 * after it has come before the first.
 */
export const THORN = Object.freeze({ every: 7, light: 0.9, hold: 0.35, reach: 500, speed: 210, life: 3.5, damage: 8, radius: 1, wide: 44, from: 4 });
/** How long its warning is, seconds. */
export const THORN_TELL = THORN.light + THORN.hold;
const LOOKS = 0.25;  // it looks for a mark this often once it is ready (seconds)
const BEARS = 0.6;   // a horn bears on a place with this share of its thorns clear of the ship itself
const ATTACK = 'thorns';

const _from = new Vector3(), _chord = new Vector3(), _way = new Vector3(), _to = new Vector3(), _rel = new Vector3(), _mid = new Vector3();
/** Each horn's own way, root to tip, and its middle thorn. */
const CHORDS = THORNS.map((l) => new Vector3(...l.at(-1)).sub(new Vector3(...l[0])).normalize()), MIDDLES = THORNS.map((l) => new Vector3(...l[l.length >> 1]));

/** What a Crescent keeps of its thorns: the horn lit (0 the upper, 1 the lower, -1 neither) and for how long, whom for, where it is laid once it is; seconds to its next, the horn that threw last, and when each threw. */
export const createThorns = () => ({ horn: -1, t: 0, at: null, aim: null, next: THORN.from, last: 1, thrown: [-Infinity, -Infinity] });

/** Whether horn `n` of `c` throws at all: a winch of its own stands (its winches are in order from the top, two to a horn). */
export const armed = (c, n) => c.vital[2 * n].alive || c.vital[2 * n + 1].alive;

/** Where thorn `i` of horn `n` goes for a mark at `at`: across the row's plane, `wide` from its first to its last. */
function toward(c, n, i, at, out) {
  _chord.copy(CHORDS[n]).applyQuaternion(c.flight.quaternion);
  _way.copy(at).sub(hullPoint(c, MIDDLES[n], _mid)).normalize();
  _chord.addScaledVector(_way, -_chord.dot(_way));
  if (_chord.lengthSq() < 1e-4) _chord.set(1, 0, 0).applyQuaternion(c.flight.quaternion); // straight off its tip: flat across the ship
  return out.copy(at).addScaledVector(_chord.normalize(), (i / (THORNS[n].length - 1) - 0.5) * THORN.wide);
}

/** Which of horn `n`'s thorns the ship's own hull leaves a way to a mark at `at`: how many, and in `which` (if given) one by one. */
function clear(c, n, at, which = null) {
  let some = 0;
  THORNS[n].forEach((p, i) => {
    const ok = shipHit(c, hullPoint(c, _from.fromArray(p), _from), toward(c, n, i, at, _to), THORN.radius, 1) === null;
    some += ok;
    if (which) which[i] = ok;
  });
  return some;
}

/** Whether horn `n` can throw at `at`. */
export const bears = (c, n, at) => armed(c, n) && hullPoint(c, MIDDLES[n], _mid).distanceTo(at) <= THORN.reach && clear(c, n, at) >= BEARS * THORNS[n].length;
/** The horn that goes for `at`: the one that did not throw last, if both bear; -1 for neither. */
const hornFor = (c, at) => { const n = 1 - c.thorns.last; return bears(c, n, at) ? n : bears(c, 1 - n, at) ? 1 - n : -1; };

/** `c`'s thorns a step on. `seen()`: whether it sees you. */
export function stepThorns(c, { sim, emit, seen }, dt) {
  const s = c.thorns;
  if (s.horn < 0) {
    s.next -= dt;
    if (s.next > 1e-9) return;
    s.next = LOOKS;
    const mark = markFor(c, sim, ATTACK, { seen: seen(), may: (f) => hornFor(c, f.position) >= 0, squad: true });
    if (!mark) return;
    Object.assign(s, { horn: hornFor(c, mark.flight.position), t: 0, at: mark, aim: null });
    markFor(c, sim, ATTACK, { seen: true, may: () => true, held: true, squad: true });
    emit({ type: 'thornsLit', id: c.id, horn: s.horn, pos: hullPoint(c, MIDDLES[s.horn], new Vector3()), ...(mark !== sim.player && { mate: mark.id }) });
    return;
  }
  const f = s.at.flight;
  if (!armed(c, s.horn) || (!s.aim && (!s.at.alive || (s.at === sim.player && !seen())))) return void rest(c, sim, LOOKS * 4); // its winches gone, or its mark
  s.t += dt;
  if (!s.aim && s.t >= THORN.light - 1e-9) {
    s.aim = new Vector3();
    hullPoint(c, MIDDLES[s.horn], _mid).addScaledVector(c.flight.velocity, THORN.hold);
    _rel.copy(f.position).addScaledVector(f.velocity, THORN.hold);
    if (!leadTarget(_mid, _rel, f.velocity, THORN.speed, s.aim)) s.aim.copy(_rel);
  }
  if (s.t < THORN_TELL - 1e-9) return;
  const which = [];
  clear(c, s.horn, s.aim, which);
  let thrown = 0;
  THORNS[s.horn].forEach((p, i) => {
    if (!which[i]) return;
    const from = hullPoint(c, _from.fromArray(p), _from).clone(), vel = toward(c, s.horn, i, s.aim, _to).clone().sub(from).setLength(THORN.speed);
    if (sim.projectiles.spawn({ pos: from, vel, damage: THORN.damage * sim.difficulty.damage, owner: 'enemy', life: THORN.life, radius: THORN.radius, kind: 'thorn', damageKind: fireKind(c.side, c.role), source: c.id, side: c.side })) thrown++;
  });
  if (thrown === 0) return void rest(c, sim, LOOKS * 4); // they got behind the ship itself: its light goes out
  s.last = s.horn;
  s.thrown[s.horn] = sim.time;
  emit({ type: 'thornsThrown', id: c.id, horn: s.horn, thrown, pos: hullPoint(c, MIDDLES[s.horn], new Vector3()), ...(s.at !== sim.player && { mate: s.at.id }) });
  rest(c, sim, restAfter(c, ATTACK, THORN.every, sim.time));
}

/** Its light is out, `seconds` to its next. */
function rest(c, sim, seconds) {
  spend(c, ATTACK);
  Object.assign(c.thorns, { horn: -1, t: 0, at: null, aim: null, next: seconds });
}
