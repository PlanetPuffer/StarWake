// The way out of each of the Gate's attacks (not a test file itself): read by tests/gateways.js, whose pilots take it, and by the film of
// them (scripts/film/scenes/gate-attacks.mjs), so it asks for nothing the game's own page has not.
import { Vector3 } from 'three';
import { CUT, FIRE, barrelMid, pillarAt, slotAt, wallAt } from '../src/sim/gateshapes.js';
import { forwardOf } from '../src/sim/flight.js';

const _a = new Vector3();
/** `p` in fire `f`'s frame. */
export const inFire = (f, p) => p.clone().sub(f.at).applyQuaternion(f.turn.clone().conjugate());
const outOf = (f, v) => v.applyQuaternion(f.turn);
/** How you go across fire `f`, in its frame. */
const across = (sim, f) => sim.player.flight.velocity.clone().applyQuaternion(f.turn.clone().conjugate()).setZ(0);
/** Seconds of their own way they allow for, to come to rest where it is safe and not fly on across it. */
const STAYS = 0.35;
/** The way out of each: `(sim, boss, act)` the way to fly, as long as its throttle. */
export const WAYS_OUT = {
  /** To where its slice will be as it comes by. */
  wall(sim, boss, { fire: f }) {
    const p = inFire(f, sim.player.flight.position), when = FIRE.wall.warns + (-p.z - FIRE.wall.from) / FIRE.wall.speed;
    if (f.t > when + 0.1) return null;
    const { open } = wallAt(when, {}), u = new Vector3(Math.cos(open), Math.sin(open), 0), out = Math.max(65, p.x * u.x + p.y * u.y), to = u.multiplyScalar(out).sub(p.setZ(0)).addScaledVector(across(sim, f), -STAYS);
    return outOf(f, to.divideScalar(Math.max(35, to.length())));
  },
  /** Out of its plane, whichever side is nearer as they fly. */
  pinwheel(sim, boss, act) {
    const p = inFire(act.fire, sim.player.flight.position), v = sim.player.flight.velocity.dot(forwardOf(act.fire.turn, _a));
    act.side ??= Math.sign(-p.z + v || 1);
    if (-p.z * act.side > FIRE.arms.high * FIRE.arms.wide + 90) return null; // well out of it
    return forwardOf(act.fire.turn, new Vector3()).multiplyScalar(act.side);
  },
  /** Straight down, out from under it. */
  lid(sim, boss, { fire }) { return -inFire(fire, sim.player.flight.position).z > fire.deep + 90 ? null : forwardOf(fire.turn, new Vector3()); },
  /** Hollow: into it, or right out, whichever is nearer. Filled: straight out. */
  barrel(sim, boss, { fire: f }) {
    const p = inFire(f, sim.player.flight.position), mid = barrelMid(-p.z, f.t + 0.6 + FIRE[f.kind].sways, [0, 0]), v = across(sim, f).multiplyScalar(STAYS), x = p.x + v.x - mid[0], y = p.y + v.y - mid[1], r = Math.hypot(x, y) || 1, to = f.kind === 'filled' ? 420 - r : r < FIRE.hollow.r + 12 ? Math.min(0, 200 - r) : 380 - r;
    return outOf(f, new Vector3(x / r, y / r, 0).multiplyScalar(to / Math.max(30, Math.abs(to))));
  },
  /** Into the hole, before it comes. */
  door(sim, boss, { goes, way, fire }) {
    const to = goes.clone().sub(sim.player.flight.position);
    to.addScaledVector(way, -to.dot(way));
    return fire.t > 1.6 && boss.flight.position.clone().sub(sim.player.flight.position).dot(way) > 60 ? null : to.divideScalar(Math.max(40, to.length()));
  },
  /** In from the river that comes round, and round with the triangle's middle. */
  oldwar(sim, boss, { fire: f, goes }) {
    const p = inFire(f, sim.player.flight.position), r = Math.hypot(p.x, p.y), in_ = outOf(f, new Vector3(-p.x / r, -p.y / r, 0));
    return in_.multiplyScalar(Math.max(0, r - 330) / Math.max(0.6, 2.4 - f.t) / 60).addScaledVector(goes, 1 / 60);
  },
  /** To the middle of the slot, whichever way it leans. */
  slot(sim, boss, { fire: f }) {
    const p = inFire(f, sim.player.flight.position), { roll } = slotAt(f.t + 0.4, {}), v = across(sim, f), off = (p.y + STAYS * v.y) * Math.cos(roll) - (p.x + STAYS * v.x) * Math.sin(roll);
    return outOf(f, new Vector3(Math.sin(roll), -Math.cos(roll), 0).multiplyScalar(off / Math.max(30, Math.abs(off))));
  },  /** Round with the back of the fan they are in, till the way through is where they are as it comes by. */
  cartwheel(sim, boss, { at, exit, way }) {
    const f = sim.player.flight;
    if (boss.flight.position.clone().sub(f.position).dot(way) > 60) return null;
    const left = 155 - f.position.clone().addScaledVector(f.velocity, STAYS).sub(at).dot(exit);
    return exit.clone().multiplyScalar(left / Math.max(30, Math.abs(left)));
  },
  /** To the middle of its waist; from well outside, away. */
  rope(sim, boss, { fire: f }) {
    const p = inFire(f, sim.player.flight.position), v = across(sim, f), x = p.x + STAYS * v.x, y = p.y + STAYS * v.y, r = Math.hypot(x, y) || 1, to = r < FIRE.rope.waist + 90 ? Math.min(0, 250 - r) : 700 - r;
    return outOf(f, new Vector3(x / r, y / r, 0).multiplyScalar(to / Math.max(30, Math.abs(to))));
  },
  /** Out of the way the horn will go, to whichever side is nearer. */
  cuts(sim, boss, { fire: f }) {
    if (f.t > FIRE.cut.warns + FIRE.cut.swing) return null;
    const p = inFire(f, sim.player.flight.position.clone().addScaledVector(sim.player.flight.velocity, STAYS)), off = p.length() * Math.sin(Math.asin(p.y / p.length()) - CUT.dish);
    return outOf(f, new Vector3(0, Math.cos(CUT.dish), Math.sin(CUT.dish)).multiplyScalar(Math.sign(off) * (Math.abs(off) > 90 ? 0.4 : 1)));
  },
  /** Up over her deck, till she has gone by. */
  letgo(sim, boss, { goes, deck, fire: f }) {
    const o = f.body, p = sim.player.flight.position, way = outOf(f, new Vector3(0, 0, -1));
    if (f.ends !== undefined || (o && p.clone().sub(o.flight.position).dot(way) < -200)) return null;
    const off = p.clone().addScaledVector(sim.player.flight.velocity, STAYS).sub(goes), up = off.addScaledVector(way, -off.dot(way)).dot(deck);
    return deck.clone().multiplyScalar((290 - up) / Math.max(30, Math.abs(290 - up)));
  },
  /** Into the hole they leave as they clap; from well outside, away. */
  millstones(sim, boss, { fire: f }) {
    const p = inFire(f, sim.player.flight.position), v = across(sim, f), x = p.x + STAYS * v.x, y = p.y + STAYS * v.y, r = Math.hypot(x, y) || 1, to = r < 640 ? Math.min(0, 180 - r) : 900 - r;
    return f.t > FIRE.mill.warns + FIRE.mill.shuts + 0.3 && to > 0 ? null : outOf(f, new Vector3(x / r, y / r, 0).multiplyScalar(to / Math.max(30, Math.abs(to))));
  },
  /** Between its pillars: of the ways along its ground, the one that keeps farthest from those that glow. */
  geysers(sim, boss, { goes, fire: f }) {
    const p = inFire(f, sim.player.flight.position), turn = f.turn.clone().conjugate(), v = sim.player.flight.velocity.clone().sub(goes).applyQuaternion(turn), own = goes.clone().applyQuaternion(turn), fast = sim.player.params.maxSpeed, { every, shows, stands, many } = FIRE.geysers;
    let best = null, most = -Infinity, pick = null, stay = 0;
    for (let n = 0; n <= 12; n++) {
      const a = (n / 12) * 2 * Math.PI, to = n === 12 ? new Vector3() : new Vector3(Math.cos(a) * fast, Math.sin(a) * fast, 0).sub(own); // (as it is seen from its ground, which goes along)
      let clear = Infinity;
      for (let t = 0; t < 1.9; t += 0.1) {
        const late = Math.max(0, t - 0.7), x = p.x + v.x * Math.min(t, 0.7) + to.x * late, y = p.y + v.y * Math.min(t, 0.7) + to.y * late;
        for (let k = Math.max(0, Math.floor((f.t + t - shows - stands) / every)); k < Math.min(many, f.laid); k++) { const s = pillarAt(k, f.t + t, {}); if (s.age > -0.1 && s.lit > 0) clear = Math.min(clear, Math.hypot(x - f.pillars[2 * k], y - f.pillars[2 * k + 1])); }
      }
      if (n === 12) stay = clear;
      const score = Math.min(clear, 110) + (n === f.pick ? (clear > 72 ? 200 : 25) : 0); // (they hold to a way they have taken)
      if (score > most) [best, most, pick] = [n === 12 ? new Vector3() : new Vector3(Math.cos(a), Math.sin(a), 0), score, n];
    }
    if (stay > 130) return null; // (nothing is about to stand where they are: they fight on)
    f.pick = pick;
    return f.laid >= many && f.t > FIRE.geysers.ends - 0.4 ? null : best.length() > 0 ? outOf(f, best) : goes.clone().divideScalar(fast);
  },
  /** Out of the lane, to whichever side is nearer. */
  spring(sim, boss, { fire: f }) {
    const p = inFire(f, sim.player.flight.position), v = across(sim, f), x = p.x + 2 * STAYS * v.x, y = p.y + 2 * STAYS * v.y, r = Math.hypot(x, y) || 1;
    return f.ends !== undefined || r > FIRE.lane.half + 120 || f.far > -p.z + 150 ? null : outOf(f, new Vector3(x / r, y / r, 0));
  },
  /** In, close to it, under the petals; from beyond them, away. */
  flower(sim, boss, { fire: f }) {
    const p = inFire(f, sim.player.flight.position).addScaledVector(sim.player.flight.velocity.clone().applyQuaternion(f.turn.clone().conjugate()), STAYS), r = p.length();
    const to = r < 1450 ? Math.min(0, 780 - r) : 200;
    return outOf(f, p.normalize().multiplyScalar(to / Math.max(30, Math.abs(to))));
  },
  /** Out of its plane, whichever side is nearer as they fly, and on. */
  whole(sim, boss, act) {
    const p = inFire(act.fire, sim.player.flight.position), v = sim.player.flight.velocity.dot(forwardOf(act.fire.turn, _a));
    act.fire.side ??= Math.sign(-p.z + v || 1);
    return -p.z * act.fire.side > 420 ? null : forwardOf(act.fire.turn, new Vector3()).multiplyScalar(act.fire.side);
  },
};
