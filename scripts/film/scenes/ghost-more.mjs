// The Ghost's false ghosts and its three jumps running (src/sim/ghostfalse.js, ghostfight.js TRIPLE): from the pilot's seat a
// wrong pick, a right one and all three jumps; from outside, the three as they come out of the dark. You fly and fire yourself, and
// it does what it does: only when it begins is the film's.
//
//   npm run film -- ghost-more <out>
import { boss, f, inShip, nose, point, say, sim, slow, steer, sw, v } from '../kit.js';

let g, t, seen, pick, fires, right;
const at = () => g.flight.position;
const falses = () => g.ai.falses.out;
/** Which of the three stands furthest to your left (-1) or right (1). */
const furthest = (way, of) => of.reduce((a, b) => (across(b) * way > across(a) * way ? b : a));
const across = (s) => s.flight.position.clone().sub(f.position).normalize().dot(v(1, 0, 0).applyQuaternion(f.quaternion));

/** A Ghost in its second phase `ahead` of you in open space, nobody else about; `ai` of its mind as given. */
function stage(ahead, seed, ai) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('ghost', { n: 8, ahead, sectorSeed: seed });
  g = sim.boss;
  alone();
  sim.waveIndex = sim.waveTotal; // nobody else comes
  for (const e of [g, ...g.parts]) e.arrival = 0;
  g.phase = 2;
  g.dmg.shield = 0;
  g.dmg.hull = 0.58 * g.dmg.hullMax;
  point(at());
  g.ai.phase = 2;
  sw.advance(1 / 60);
  Object.assign(g.ai, { lay: 0, burst: 0, flip: 0, soft: 0, veil: 60, gun: 60, brake: 0, ...ai });
  g.ai.jump.next = 60;
  t = 0; seen = null; pick = null; fires = false;
  sim.invincible = true;
}
const alone = () => { for (const e of sim.enemies) if (e !== g && e.mount?.host !== g && !e.falseOf) e.alive = false; };
/** One about to come out of the dark, `ahead` of you. */
function dark(ahead, seed) {
  stage(ahead, seed, { mode: 'dark', t: 0 });
  Object.assign(g.ai.dark, { turnsIn: true, cold: 9, phase: 2 });
}
/** It comes out now, `far` ahead of you: where it would, but for the way you look. */
const comesOut = (far) => { g.ai.t = 99; at().copy(f.position).addScaledVector(nose(), far); g.flight.velocity.set(0, 0, 0); };
/** A frame on, flying at `speed`, eased onto `on` and led; firing when `fires` and on it. */
function hunt(on, speed, ease, light = null) {
  t += 1 / 60;
  alone();
  if (light) {
    steer(light, 0.1); // to where it will come out
    sw.input.fire = false;
  } else if (on) {
    const to = on.flight.position, d = to.distanceTo(f.position), led = to.clone().addScaledVector(on.flight.velocity, d / 440).addScaledVector(f.velocity, -d / 440);
    steer(led, ease);
    sw.input.fire = fires && nose().angleTo(led.sub(f.position)) < 0.12;
  } else sw.input.fire = false;
  f.velocity.lerp(nose().multiplyScalar(speed), 0.05);
  g.dmg.hull = Math.max(g.dmg.hull, 0.45 * g.dmg.hullMax);
}
/** From the seat, a round of three: `of()` is the one you pick; what is said as it shows, as you hit it, and after. */
function round(of, [shows, hit, after]) {
  if (t > 1.2 && !seen) { seen = 'dark'; comesOut(230); }
  if (seen === 'dark' && falses().length === 2) { seen = 'three'; pick = of(); pick.was = pick.dmg.hull; say(shows); fires = false; round.at = t; }
  if (seen === 'three' && t - round.at > 0.25) slow(0.45); // long enough to look
  if (seen === 'three' && t - round.at > 0.7) fires = true;
  if (seen === 'three' && (!pick.alive || pick.dmg.hull < pick.was)) { seen = 'hit'; round.at = t; slow(0.6); say(hit); right = pick === g; fires = right; pick = g; }
  if (seen === 'hit' && t - round.at > 1.6) { seen = 'after'; slow(1); say(after); fires = true; }
  hunt(pick, 12, seen === 'three' ? 0.25 : 0.12);
}

export const SCENES = {
  comes: {
    words: 'It comes out of the dark as three', seconds: 7, rigid: true, set: () => dark(230, 77),
    fly() {
      if (t > 0.3 && !seen) { seen = true; comesOut(230); }
      if (seen && falses().length) slow(0.7);
      if (falses().length && t > 2) say('Two of them are false. All three glow, and fire, alike');
      hunt(null, 8, 0.1);
    },
    eye: () => f.position.clone().lerp(at(), 0.25).add(v(0, 46, 0)), at: () => f.position.clone().lerp(at(), 0.95),
  },
  wrong: {
    words: 'From your seat: which one is it?', seconds: 12, seat: true, set: () => dark(200, 77),
    fly() { round(() => furthest(-1, falses()), ['You pick one...', 'Wrong: the first hit tears a false one, and its shots never hurt you', 'The one that sparks is the real one']); },
  },
  right: {
    words: 'Again. A pale light runs over the false ones', seconds: 9, seat: true, set: () => dark(200, 41),
    fly() { round(() => g, ['Watch their hulls: no light runs over this one', 'Right: it sparks, and its hull falls. It is soft now', 'Its false ghosts go out']); },
  },
  three: {
    words: 'From its second phase: three jumps running', seconds: 13, seat: true, set: () => { stage(130, 77, { mode: 'hunt', t: 0 }); },
    fly() {
      const { jump, mode } = g.ai;
      if (t > 1 && !seen) { seen = 1; jump.next = 0; fires = true; }
      if (mode === 'jump' && jump.triple) say(['', 'Three: it comes out ahead of you', 'Two: on your other side, and it fires again', 'One: watch for the light. It comes out there, and fires'][jump.left + 1] ?? '');
      if (seen && jump.triple && jump.left === 0 && mode !== 'jump') { say('Slow, and soft for three seconds: this is your moment'); seen = 2; }
      hunt(g, 30, 0.12, mode === 'jump' && t > (seen === 1 ? 1.4 : 0) ? jump.at : null);
    },
  },
  above: {
    words: 'The same three jumps from above', seconds: 8, rigid: true, set: () => { stage(130, 77, { mode: 'hunt', t: 0 }); },
    fly() { if (t > 0.4 && !seen) { seen = true; g.ai.jump.next = 0; } hunt(null, 30, 0.1); },
    eye: () => f.position.clone().add(v(0, 400, 100)), at: () => f.position.clone().add(nose().multiplyScalar(50)),
  },
};
