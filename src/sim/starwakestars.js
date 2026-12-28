// The constellation, one of the Starwake's great attacks at the end of the road (the boss design, "The constellation's four
// ends"): it casts bright stars about the way you fly, lines join them, white and broken, and the figure does its work. Which it
// will be, the stars say from the first by their shape and movement: crosses that stand still (fire will run along the
// lines), round ones that swell and sink (each will burst), three-pointed ones that spin (each will tear loose and fly at you), an
// even wheel of them that turns (it closes, and is a window: starwakewindow.js).
// Each star is laid by where you will be when it does its work, as you fly then. Here is where they stand and when; the
// fight (starwakefight.js) steps it, and the world does the harm. The stars that charge are ordnance, which any shot brings down.
import { Vector3 } from 'three';
import { rightOf, upOf } from './flight.js';
import { WINDOW, createWindow } from './starwakewindow.js';

export const KINDS = Object.freeze(['plain', 'bursts', 'charges', 'opens']);
/** `count` stars, one cast every `each` s, `flies` s on its way from the ship; joined for `joins` s, white; then the first does its work and the others after it, `every` s apart. */
export const STARS = Object.freeze({ count: 8, each: 0.21, flies: 0.3, joins: 0.65 });
/** Fire runs along a line in `every` s, `harm` of a stock hull to whoever it finds there, and burns on for `burns` s, `sears` a second, as `wide` as that (each way). */
export const PLAIN = Object.freeze({ every: 0.26, burns: 2.4, harm: 0.25, sears: 0.12, wide: 3.5, far: 105, least: 26 });
/** A star swells for `swells` s and bursts, `wide` each way, for `harm` (of 100) at its heart. */
export const BURSTS = Object.freeze({ every: 0.34, swells: 0.6, harm: 26, wide: 46, far: 112, least: 20 });
/** A star tears loose and is where you will be `flies` s on, where it bursts, `wide` each way, for `harm` (of 100). One good hit brings it down: `size` how large it is to a shot. */
export const CHARGES = Object.freeze({ every: 0.36, flies: 0.8, harm: 14, wide: 15, far: 100, size: 3.5 });
const OF = Object.freeze({ plain: PLAIN, bursts: BURSTS, charges: CHARGES, opens: { every: 0 } });
/** When the first star does its work, from the attack's beginning (s). */
export const WORKS = STARS.count * STARS.each + STARS.joins;
/** Which stars of a figure that bursts stand on your way itself; the others round it. */
const ON_WAY = new Set([0, 5]);

const _at = new Vector3(), _d = new Vector3(), _p = new Vector3();

/**
 * `{ kind, t, stars, ... }`: a star's `at`, `on` how far it is on its way there (0 to 1), and `done` once it has burst or torn loose. `window`: starwakewindow.js's. `begin(kind, turn, you, boss)`: `turn` how the figure lies (radians), `you` your flight, `boss` whose window it is, if it opens.
 * `step(dt, ship, you, radius, seen, tell)`: `tell` `{ casts(k), joins(), runs(k), bursts(at), stands(at) -> its ordnance, looses(star, vel, life), burns(share), opens(boss) }`, and the window's own.
 */
export function createStars() {
  const stars = Array.from({ length: STARS.count }, () => ({ at: new Vector3(), from: new Vector3(), on: 0, cast: false, done: false, shell: null, serial: 0 }));
  const window = createWindow(), fwd = new Vector3(), right = new Vector3(), up = new Vector3();
  let turn = 0, struck = -1; // when its fire last ran through you
  const s = {
    kind: null, t: 0, stars, window, joined: false,
    get busy() { return s.kind !== null; },
    /** How far the wheel has turned (radians): where its first star is. */
    get wheel() { return turn + s.t * WINDOW.spin; },
    /** Its sign is not yet over: nothing of it has done its work; nor, if it opens, is its boss done with it. */
    get signs() { return s.kind !== null && (s.t < WORKS || window.fires); },
    begin(kind, lies, you, boss = null) {
      Object.assign(s, { kind, t: 0, joined: false });
      turn = lies;
      struck = -1;
      for (const star of stars) Object.assign(star, { on: 0, cast: false, done: false, shell: null });
      rightOf(you.quaternion, right);
      upOf(you.quaternion, up);
      fwd.crossVectors(up, right);
      if (kind === 'opens') window.begin(boss, you, lies > Math.PI ? 1 : -1);
    },
    end() { s.kind = null; window.end(); },
    /** When star `k` does its work, from the beginning. */
    works: (k) => WORKS + k * OF[s.kind].every,
    /** How line `k`, from star `k` to the next, stands: 0 not there, up to 1 as it is drawn, white; 1 to 2 as the fire runs along it; 2 while it burns; past 2 to 3 as it dies. */
    line(k) {
      if (s.kind === null) return 0;
      const t = s.t, drawn = (t - WORKS + STARS.joins) / 0.3 - k * 0.08;
      if (drawn <= 0) return 0;
      if (s.kind === 'plain') {
        const run = (t - s.works(k)) / PLAIN.every;
        if (run <= 0) return Math.min(1, drawn);
        const old = t - s.works(k) - PLAIN.every - PLAIN.burns;
        return old <= 0 ? 1 + Math.min(1, run) : 2 + Math.min(1, old / 0.4);
      }
      return stars[k].done || stars[(k + 1) % stars.length].done ? 0 : Math.min(1, drawn);
    },
    step(dt, ship, you, radius, seen, tell) {
      if (s.kind === null) return;
      s.t += dt;
      const { t } = s, of = OF[s.kind];
      if (s.kind === 'opens') {
        window.step(dt, you, radius, seen, tell);
        if (t < WORKS) stars.forEach(onWheel);
        else if (!window.on) { s.end(); return; }
      }
      for (let k = 0; k < stars.length; k++) {
        const star = stars[k];
        if (!star.cast) {
          if (t < k * STARS.each) break;
          star.cast = true;
          star.from.copy(ship.position);
          if (s.kind !== 'opens') place(k, you, s.works(k) - t);
          tell.casts(k);
        }
        star.on = Math.min(1, (t - k * STARS.each) / STARS.flies);
        if (s.kind === 'charges') {
          if (star.on === 1 && star.shell === null) { star.shell = tell.stands(star.at); star.serial = star.shell?.serial ?? 0; if (!star.shell) star.done = true; }
          if (star.shell && !star.done && !(star.shell.active && star.shell.serial === star.serial)) star.done = true; // shot down where it stood
        }
        if (!star.done && t >= s.works(k)) work(k, star, you, seen, tell);
      }
      if (!s.joined && t >= WORKS - STARS.joins) { s.joined = true; tell.joins(); }
      if (s.kind === 'plain' && seen) burn(you.position, radius, dt, tell);
      if (s.kind !== 'opens' && t > s.works(stars.length - 1) + (s.kind === 'plain' ? PLAIN.every + PLAIN.burns + 0.4 : s.kind === 'charges' ? CHARGES.flies : 0.4)) s.end();
    },
  };
  /** Star `k` where it stands on the wheel, as that turns and goes where you go. */
  function onWheel(star, k) {
    const a = s.wheel + (k / stars.length) * 2 * Math.PI;
    star.at.set(Math.cos(a), Math.sin(a), 0).multiplyScalar(WINDOW.wide).applyQuaternion(window.facing).add(window.at);
  }
  /** Where star `k` is to stand, `soon` seconds before its work: about where you will be then. */
  function place(k, you, soon) {
    const speed = you.velocity.length(), at = stars[k].at.copy(you.position).addScaledVector(you.velocity, soon);
    let far, angle, on;
    if (s.kind === 'plain') { // its lines cross your way one after another, every other one of them through the middle of it
      angle = turn + (k >> 1) * (2.45 + Math.PI) + (k & 1) * Math.PI;
      far = PLAIN.far * (0.9 + 0.25 * ((k * 0.618) % 1));
      on = Math.max(0, PLAIN.least - speed * PLAIN.every) * k; // (whoever hangs still has them spread before them all the same)
    } else if (s.kind === 'bursts') {
      angle = turn + k * 2.4;
      far = ON_WAY.has(k) ? 0 : BURSTS.far;
      on = Math.max(0, BURSTS.least - speed * BURSTS.every) * k;
    } else {
      angle = turn + k * 2.4;
      far = CHARGES.far * (0.8 + 0.4 * ((k * 0.618) % 1));
      on = 130 + 12 * k;
    }
    at.addScaledVector(fwd, on).addScaledVector(right, Math.cos(angle) * far).addScaledVector(up, Math.sin(angle) * far);
  }
  function work(k, star, you, seen, tell) {
    star.done = true;
    if (s.kind === 'opens') { if (k === 0) { window.opens(); tell.opens(window.boss); } return; }
    if (s.kind === 'plain') { tell.runs(k); return; }
    if (s.kind === 'bursts') { tell.bursts(star.at); return; }
    if (!seen) _p.copy(you.position);
    else _p.copy(you.position).addScaledVector(you.velocity, CHARGES.flies);
    tell.looses(star.shell, _d.copy(_p).sub(star.at).divideScalar(CHARGES.flies), CHARGES.flies);
  }
  /** What the burning lines do to you at `at`. */
  function burn(at, radius, dt, tell) {
    for (let k = 0; k < stars.length; k++) {
      const how = s.line(k);
      if (how <= 1 || how > 2) continue;
      const a = stars[k].at, d = _d.copy(stars[(k + 1) % stars.length].at).sub(a), long = d.lengthSq();
      const u = Math.min(1, Math.max(0, _at.copy(at).sub(a).dot(d) / long));
      if (u > how - 1 || _at.addScaledVector(d, -u).lengthSq() > (PLAIN.wide + radius) ** 2) continue;
      const age = s.t - s.works(k) - u * PLAIN.every; // since the fire came by here
      const runs = age <= dt * 1.5 && s.t - struck > PLAIN.every / 2; // once a run, though two lines meet at a star
      if (runs) struck = s.t;
      tell.burns(runs ? PLAIN.harm : PLAIN.sears * dt);
    }
  }
  return s;
}
