// The window, the constellation's third ending in the last duel (the boss design, "The constellation's four ends" and "Three
// bosses for the window"): the stars are laid as an even wheel that turns ahead of you and goes where you go; it closes and is
// a hole on another sky, and a boss you have beaten fires its greatest shot out of it. Each has a way out of its own:
//   the Organ      one great front of sound as wide as the window: out from before it, to any side;
//   the Maelstrom  straight lines, laid and then burning, twice, the second lot in the gaps of the first: between them, and stay;
//   the Dreadnought its broadside, gun after gun from the bow: toward its bow, for no barrel comes round past its stop that way.
// From the moment the boss warns, the window stands still. Here is where it is and what it fires; starwakestars.js opens and steps it, starwakefight.js does the harm.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { forwardOf, rightOf, upOf } from './flight.js';
import { createFront, passes } from './organfront.js';

export const BOSSES = Object.freeze(['organ', 'maelstrom', 'dreadnought']);
/** What HINTS.by says as each first opens in a duel: which it is, and what to do. */
export const SAYS = Object.freeze({ organ: 'The Organ. Get out from in front of it.', maelstrom: 'The Maelstrom. Between the lines, and stay there.', dreadnought: 'The Dreadnought. Go toward its bow.' });
/** It is `wide` each way, stands `ahead` of you, turned to you, and comes round to your nose at `follows` (1/s) till it is open; it opens over `opens` s, and shuts over `shuts` once the last shot has left it and `stays` s more. */
export const WINDOW = Object.freeze({ wide: 95, ahead: 300, follows: 2.5, opens: 0.5, stays: 0.45, shuts: 0.5, spin: 0.5 });
/** The Organ's horns light `warns` s before they sound. Its front (organfront.js) flies at `speed` till it has flown `reach`, for `harm` of a stock hull. */
export const SOUND = Object.freeze({ warns: 1.1, speed: 200, reach: 520, harm: 0.28, kind: Object.freeze({ mouth: 78, size: 88, grows: 0.04 }) });
/** The Maelstrom's lines leave a ball `behind` the window and cross your place in a net of `across` by `high`, `apart`; laid for `warns` s, burning for `burns`; `lots` of them, one every `every` s. `harm` to whoever one first touches in its lot, `sears` a second after; `wide` each way. */
export const LINES = Object.freeze({ lots: 2, warns: 1.05, burns: 0.7, every: 1.8, across: 5, high: 5, apart: 32, behind: 160, reach: 760, wide: 3.2, harm: 0.17, sears: 0.12 });
/** The Dreadnought's `guns`, the bow's first, one every `every` s, `warns` s after its lamps begin to light. Each is laid on where you will be, `locks` s before it fires, but no nearer its bow than its stop: the first `stop` that way of where you were as the lamps lit, each after it `less`. A shell flies at `speed` and bursts beside you, `blast` each way, for `harm`; all of them never more than `most`. */
export const SHELLS = Object.freeze({ guns: 8, every: 0.22, warns: 1.1, locks: 0.35, speed: 330, stop: 48, less: 22, blast: 17, harm: 0.07, most: 0.3 });
/** Where the Dreadnought's gun `k` fires out of the window, along it toward its bow and up it (shares of half its width). */
export const gunAt = (k) => 0.8 - (1.6 * k) / (SHELLS.guns - 1);
export const GUNS_LOW = -0.06;
/** How long each boss is at it, from its first warning till its last shot has left (s). */
const AT_IT = Object.freeze({ organ: SOUND.warns, maelstrom: (LINES.lots - 1) * LINES.every + LINES.warns + LINES.burns, dreadnought: SHELLS.warns + (SHELLS.guns - 1) * SHELLS.every });

const _d = new Vector3(), _m = new Matrix4(), _was = new Vector3();

/**
 * `{ boss (null: none), t (s since it opened, below 0 while it is a wheel), at, facing (a turn: its +Z to you, +X to your right), side (1 or -1: which way the Dreadnought's bow is, along +X), front, lines, shells }`.
 * `begin(boss, you, side)`; `opens()` the wheel has closed; `step(dt, you, radius, seen, tell)`: `tell` `{ warns(boss, lasts, lot), fires(boss, k), bursts(at), strikes(share), burns(share) }`; `strikes` a blow and `burns` what goes on burning, each a share of a stock hull.
 */
export function createWindow() {
  const lines = Array.from({ length: LINES.across * LINES.high }, () => new Vector3()), way = new Vector3(), mark = new Vector3(), right = new Vector3(), up = new Vector3(), out = new Vector3();
  const shells = Array.from({ length: SHELLS.guns }, () => ({ from: new Vector3(), dir: new Vector3(), flown: 0, state: 'waits' }));
  let warned = 0, touched = -1, taken = 0;
  const w = {
    boss: null, t: -1, at: new Vector3(), facing: new Quaternion(), side: 1, front: null, lines, shells, lot: -1, ball: new Vector3(),
    get on() { return w.boss !== null; },
    /** How far open, 0 to 1. */
    get open() {
      if (w.boss === null || w.t < 0) return 0;
      const shut = w.t - w.shutsAt;
      return Math.min(1, w.t / WINDOW.opens) * (1 - Math.min(1, Math.max(0, shut / WINDOW.shuts)));
    },
    get shutsAt() { return WINDOW.opens + AT_IT[w.boss] + WINDOW.stays; },
    /** Seconds since its boss began to warn, below 0 before. */
    get since() { return w.t - WINDOW.opens; },
    /** Its boss has shots to fire yet. */
    get fires() { return w.boss !== null && w.t < WINDOW.opens + AT_IT[w.boss]; },
    /** How far the lot of lines now in the air is: below 0 while they are laid (s till they burn), from 0 while they burn. */
    get burning() { return w.since - w.lot * LINES.every - LINES.warns; },
    begin(boss, you, side = 1) {
      Object.assign(w, { boss, t: -1, side, front: null, lot: -1 });
      warned = taken = 0;
      touched = -1;
      forwardOf(you.quaternion, way);
      follow(you);
    },
    opens() { w.t = 0; },
    end() { w.boss = w.front = null; w.lot = -1; for (const s of shells) s.state = 'waits'; },
    step(dt, you, radius, seen, tell) {
      if (w.boss === null) return;
      if (w.t < 0) { // a wheel yet
        way.lerp(forwardOf(you.quaternion, _d), 1 - Math.exp(-WINDOW.follows * dt)).normalize();
        follow(you);
        return;
      }
      const was = w.since;
      w.t += dt;
      if (w.since < 0) follow(you);
      else if (was < 0) lays(you);
      if (w.since >= 0) fire[w.boss](dt, you, radius, seen, tell);
      if (w.t > w.shutsAt + WINDOW.shuts && w.front === null && !shells.some(flies)) w.end();
    },
  };
  const fire = { organ, maelstrom, dreadnought }, flies = (s) => s.state === 'flies';
  /** It stands ahead of you, along `way`, its face to you. */
  function follow(you) {
    w.at.copy(you.position).addScaledVector(way, WINDOW.ahead);
    if (w.t >= 0) return; // open, it no longer turns
    upOf(you.quaternion, up);
    out.copy(way).negate();
    if (Math.abs(up.dot(out)) > 0.98) rightOf(you.quaternion, up);
    right.crossVectors(up, out).normalize();
    up.crossVectors(out, right);
    w.facing.setFromRotationMatrix(_m.makeBasis(right, up, out));
  }
  /** It stands still from now on, and all it fires goes by where you are. */
  function lays(you) {
    mark.copy(you.position);
    w.ball.copy(w.at).addScaledVector(out, -LINES.behind);
  }
  function organ(dt, you, radius, seen, tell) {
    if (warned === 0) { warned = 1; tell.warns('organ', SOUND.warns, 0); }
    if (warned === 1 && w.since >= SOUND.warns) {
      warned = 2;
      w.front = createFront({ kind: SOUND.kind, from: w.at, spot: mark, speed: SOUND.speed, reach: SOUND.reach, time: 0, serial: 0 });
      tell.fires('organ', 0);
    }
    const f = w.front;
    if (!f) return;
    const flown = f.flown;
    f.flown += f.speed * dt;
    if (seen && touched < 0 && passes(f, flown, _was.copy(you.position).addScaledVector(you.velocity, -dt), you.position, radius)) { touched = 0; tell.strikes(SOUND.harm); }
    if (f.flown > f.reach) w.front = null;
  }
  function maelstrom(dt, you, radius, seen, tell) {
    const lot = Math.floor(w.since / LINES.every);
    if (lot < LINES.lots && lot > w.lot) {
      w.lot = lot;
      warned = 0;
      net(you, lot);
      tell.warns('maelstrom', LINES.warns, lot);
    }
    const burns = w.burning;
    if (burns < 0 || burns > LINES.burns) return;
    if (warned === 0) { warned = 1; tell.fires('maelstrom', w.lot); }
    if (!seen) return;
    for (const dir of lines) {
      const along = _d.copy(you.position).sub(w.ball).dot(dir);
      if (along < 0 || along > LINES.reach || _d.addScaledVector(dir, -along).lengthSq() > (LINES.wide + radius) ** 2) continue;
      if (touched < w.lot) tell.strikes(LINES.harm);
      else tell.burns(LINES.sears * dt);
      touched = w.lot;
      return;
    }
  }
  /** Lot `k` laid from its ball: about where you will be as it burns if you fly on; you between four of the first lot's, and one of the second's right on you, in the gaps of the first. */
  function net(you, k) {
    _was.copy(you.position).addScaledVector(you.velocity, LINES.warns + LINES.burns / 2);
    if (k === 0) mark.copy(_was);
    else { // the first net's places, half a step on, that nearest you
      _d.copy(_was).sub(w.ball).normalize();
      const deep = mark.clone().sub(w.ball).dot(out); // both nets are laid out on the first's plane
      mark.copy(_d).multiplyScalar(deep / Math.max(0.2, _d.dot(out))).add(w.ball);
    }
    const half = k === 0 ? 0.5 : 0, { across, high, apart } = LINES;
    for (let i = 0; i < across; i++) for (let j = 0; j < high; j++) {
      lines[i * high + j].copy(mark).addScaledVector(right, (i - (across - 1) / 2 + half) * apart).addScaledVector(up, (j - (high - 1) / 2 + half) * apart).sub(w.ball).normalize();
    }
  }
  function dreadnought(dt, you, radius, seen, tell) {
    if (warned === 0) { warned = 1; tell.warns('dreadnought', SHELLS.warns, 0); }
    for (let k = 0; k < shells.length; k++) {
      const s = shells[k], due = SHELLS.warns + k * SHELLS.every;
      if (s.state === 'waits' && w.since >= due - SHELLS.locks && w.since < due + 0.1) { s.state = 'laid'; lay(s, k, you, due - w.since); }
      if (s.state === 'laid' && w.since >= due) { s.state = 'flies'; s.flown = 0; tell.fires('dreadnought', k); }
      if (s.state !== 'flies') continue;
      s.flown += SHELLS.speed * dt;
      const at = _was.copy(s.from).addScaledVector(s.dir, s.flown);
      if (_d.copy(you.position).sub(at).dot(s.dir) > 0 && s.flown < 2 * WINDOW.ahead) continue;
      s.state = 'burst';
      tell.bursts(at.clone());
      if (seen && at.distanceTo(you.position) < SHELLS.blast + radius) {
        const harm = Math.min(SHELLS.harm, SHELLS.most - taken);
        taken += harm;
        if (harm > 0) tell.strikes(harm);
      }
    }
  }
  /** Gun `k` is laid, `wait` s before it fires. */
  function lay(s, k, you, wait) {
    s.from.copy(w.at).addScaledVector(right, w.side * gunAt(k) * WINDOW.wide).addScaledVector(up, GUNS_LOW * WINDOW.wide);
    _was.copy(you.position).addScaledVector(you.velocity, wait);
    const flies = _was.distanceTo(s.from) / (SHELLS.speed + Math.max(0, you.velocity.dot(way)));
    _was.addScaledVector(you.velocity, flies);
    const past = w.side * _d.copy(_was).sub(mark).dot(right) - (SHELLS.stop - k * SHELLS.less); // toward its bow, beyond its stop
    if (past > 0) _was.addScaledVector(right, -w.side * past);
    s.dir.copy(_was).sub(s.from).normalize();
  }
  return w;
}
