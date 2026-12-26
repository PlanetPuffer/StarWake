// The jump between sectors (docs/superpowers/plans/2026-12-23-smooth-jump.md): the stars stretch and pull the ship into
// the warp tunnel; on leaving it the tunnel quickens, its far end opens into light, and behind the light the next sector
// takes the last one's place; the ship drops out of the jump into it, the streaks shortening to stars. The next sector is
// made while the tunnel runs, a few milliseconds a frame, so nothing stops. All of it is what is seen: the sim of the
// sector left stands still, and the next one's starts as it takes the screen.
import { JUMP, LIGHT, TORN } from './jumpbeats.js';
import { createWarpTunnel } from './warptunnel.js';
import { createStarStreaks } from './starstreaks.js';
import { READY, WAIT } from './warmup.js';

const LIGHT_GONE = 0.45;
const PULL = 500;  // units the ship is drawn ahead of its spot as the tunnel closes
const SLIDE = 280; // units short of its spot it is drawn as it drops out
const WORK = 8;    // ms a frame given to making the next sector
const LONGEST = 1 / 30; // seconds a frame moves the picture on at most: one held up (the first in a sector) skips nothing
const LATEST = 5;    // seconds the tunnel may run on for a sector that is not ready, before the rest of it is made under the light
const GATHERED = 0.45; // how far to the tunnel the stars stretch as you gather a jump yourself
const QUIET = 0.12; // for someone who asked for less motion: how fast and how bright the tunnel runs

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** 0 at `from`, 1 at `to`, eased at both ends. */
const smooth = (v, from, to) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };

/** How everything stands with no jump under way. */
const STILL = Object.freeze({
  light: 0,   // the light over the whole screen
  cover: 0,   // how much of the sector the tunnel shuts out
  tunnel: 0,  // how bright the tunnel's streaks are
  pace: 0,    // how fast they run
  mouth: 0,   // how near the tunnel's far end has come
  stars: 0,   // how bright the streaking stars are
  stretch: 0, // how long
  speed: 0,   // how fast they pass, units a second
  rush: 0,    // how much wider than at full boost the camera sees, in boosts
  pull: 0,    // units the ship is drawn ahead of its spot
  back: 0,    // units it is drawn behind it
  lean: 0,    // how far the tunnel leans to the side the rent will open
  tear: 0,    // how wide that rent in its wall is
});

/**
 * Writes into `out` how the jump looks `t` seconds into `phase`: 'enter', 'tunnel' (or 'through' and 'visit', the same held for a while),
 * 'leave', 'torn' (out of the tunnel into a jump trap), 'drop' or 'fade' (a drop with nothing but the light), or null
 * for none. `calm`, for someone who asked for less motion: only fades, and a slow dim tunnel. `held`, 0 to 1: how far you have
 * gathered it yourself, holding Boost over your base: the stars stretch with it, and the jump goes on from there.
 */
export function jumpLook(phase, t, calm, out = {}, held = 0) {
  Object.assign(out, STILL);
  const p = phase in JUMP ? clamp(t / JUMP[phase]) : 0;
  if (phase === 'enter') {
    out.cover = calm ? smooth(p, 0, 1) : smooth(p, 0.45, 0.95);
    out.tunnel = out.cover;
    out.pace = 3 - 2 * p;
    const near = Math.max(p * p, GATHERED * held * held);
    out.stars = Math.min(1, Math.max(p * 6, held)) * (1 - smooth(p, 0.75, 1));
    out.stretch = near;
    out.speed = 300 + 1500 * near;
    out.rush = 1.2 * near;
    out.pull = PULL * p ** 3;
  } else if (phase === null && held > 0) {
    const near = GATHERED * held * held;
    out.stars = held;
    out.stretch = near;
    out.speed = 300 + 1500 * near;
    out.rush = 1.2 * near;
  } else if (phase === 'tunnel' || phase === 'through' || phase === 'visit') {
    out.cover = out.tunnel = out.pace = 1;
    out.rush = phase === 'visit' ? 0 : 1.2 * Math.exp(-5 * t);
    out.pull = PULL;
  } else if (phase === 'torn') {
    const s = p * JUMP.torn, crack = TORN.crack, rip = TORN.rip;
    out.cover = out.tunnel = 1;
    out.pace = 1 - 0.7 * smooth(s, crack, crack + 0.1); // the streaks all but stop with the crack
    out.lean = smooth(s, 0, crack);
    out.tear = smooth(s, crack, rip) * 0.6 + smooth(s, rip, JUMP.torn) * 1.4;
    out.pull = PULL + PULL * smooth(s, rip, JUMP.torn) ** 2; // dragged off through it
    out.rush = 1.5 * smooth(s, rip, JUMP.torn);
    out.light = calm ? smooth(p, 0.3, 0.92) : smooth(s, rip + 0.1, JUMP.torn - 0.05);
  } else if (phase === 'leave') {
    out.cover = out.tunnel = 1;
    out.pace = 1 + 5 * p * p;
    out.mouth = 1 - (1 - p) ** 2 * (1 - 0.3 * p);
    out.rush = 0.9 * p * p;
    out.pull = PULL;
    out.light = calm ? smooth(p, 0, 0.92) : smooth(p, LIGHT.leave, 0.92);
  } else if (phase === 'drop' || phase === 'fade') {
    const q = clamp(t / JUMP.drop), left = 1 - q;
    out.light = (1 - clamp(q / LIGHT_GONE)) ** 2; // quickest at first: the sector is what there is to see
    if (phase === 'drop') {
      out.stars = left * left;
      out.stretch = left ** 4;
      out.speed = 1800 * left ** 3;
      out.rush = 1.2 * left ** 3;
      out.back = SLIDE * left ** 4;
    }
  }
  if (calm) {
    out.stars = out.stretch = out.speed = out.rush = out.pull = out.back = out.mouth = out.lean = out.tear = 0;
    out.tunnel *= QUIET * 3;
    out.pace = QUIET;
  }
  return out;
}

/**
 * The jump. `enter()` as the gate is passed; `leave(from, work, arrive)` to come out of the tunnel (`from` 'leave', or
 * 'torn' into a jump trap), or go straight through the tunnel to a sector already picked ('through', as out of a jump
 * trap, and from your base), or on through the one you are in to your base ('visit'): `work` is a generator that makes the next sector in steps, and `arrive(made)`, called once
 * under the whole light with what it returned, puts that on screen and says how it is seen: 'drop', 'fade' or null (at
 * once). `gather(k)`: you gather one yourself, `k` of the way (see jumpLook). `update(dt)` each frame, before the view draws with `look`; `finish()` puts the next sector on screen now, with no
 * more of the jump; `drop(scrap)` gives it up at once; what was being made is made whole and handed to `scrap` after what is under way now, if the page is still there then; `stop()` leaves nothing of it on
 * screen.
 * `calm()` says whether the player asked for less motion; `now()` is the clock the work is held to; `later(fn)` runs `fn` afterwards.
 */
export function createJump(gfx, { calm = () => false, now = () => performance.now(), later = (fn) => setTimeout(fn) } = {}) {
  const tunnel = createWarpTunnel(), stars = createStarStreaks();
  const look = { ...jumpLook(null, 0, false), calm: false, travel: 0, run: 0 };
  let phase = null, t = 0, still = false; // `still`: a jump begun by someone who asked for less motion
  let work = null, arrive = null, made = null;
  let held = 0, ready = false; // how far you have gathered it yourself; whether the next sector waits only to be seen
  let ahead = []; // the phases still to come before the next sector takes the screen
  gfx.camera.add(tunnel.object, stars.object); // on the camera for good, so every view compiles them with its own

  function begin(next) {
    phase = next;
    t = 0;
    if (next !== 'enter') held = 0;
    still = calm();
  }

  /** Go on making the next sector for up to `ms`; `hurry`: to the end, waiting for nothing. */
  function make(ms, hurry = false) {
    const until = now() + ms;
    while (!made) {
      const step = work.next(hurry);
      ready = step.done || step.value === READY;
      if (step.done) made = step;
      else if (!hurry && (ready || step.value === WAIT || now() >= until)) return;
    }
  }

  function land() {
    make(0, true);
    const { value } = made, go = arrive;
    work = arrive = made = null;
    phase = null;
    begin(go(value));
  }

  function draw(dt) {
    jumpLook(phase, t, phase === null ? calm() : still, look, held);
    look.calm = still;
    look.travel += look.speed * dt;
    look.run += look.pace * dt;
    tunnel.draw(look);
    stars.draw(look, gfx.camera, gfx.quality);
  }

  return {
    /** How it looks now (see jumpLook), with `calm`, and `travel` and `run`, how far the stars and the tunnel have run. */
    look,
    get phase() { return phase; },
    /** Whether anything of it moves that has to be smooth: not the tunnel while the route is chosen. */
    get moving() { return phase !== null && phase !== 'tunnel'; },
    gather(k) { held = k; },
    enter() {
      ahead = [];
      begin('enter');
    },
    leave(from, steps, onArrive) {
      const [first, ...rest] = from === 'through' ? ['enter', 'through', 'leave'] : from === 'visit' ? ['visit', 'leave'] : [from];
      ahead = rest;
      begin(first);
      work = steps;
      arrive = onArrive;
      made = null;
      ready = false;
    },
    update(dt) {
      if (phase === null) {
        if (held > 0 || look.stars > 0) draw(dt);
        return;
      }
      dt = Math.min(dt, LONGEST);
      t += dt;
      if (work && !made) make(WORK);
      if ((phase === 'through' || phase === 'visit') && work && !ready && t < LATEST) { // the tunnel runs on
        draw(dt);
        return;
      }
      if (t >= (JUMP[phase === 'fade' ? 'drop' : phase] ?? Infinity)) {
        if (ahead.length > 0) begin(ahead.shift());
        else if (work) land();
        else begin(phase === 'enter' ? 'tunnel' : null);
      }
      draw(dt);
    },
    finish() {
      if (!work) return;
      land();
      this.stop();
    },
    drop(scrap) {
      if (!work) return;
      const steps = work;
      let step = made;
      work = arrive = made = null;
      later(() => {
        while (!step?.done) step = steps.next(true);
        scrap(step.value);
      });
    },
    stop() {
      phase = null;
      ahead = [];
      held = 0;
      draw(0);
    },
  };
}
