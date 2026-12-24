// The jump between sectors (docs/superpowers/plans/2026-12-23-smooth-jump.md): the stars stretch and pull the ship into
// the warp tunnel; on leaving it the tunnel quickens, its far end opens into light, and behind the light the next sector
// takes the last one's place; the ship drops out of the jump into it, the streaks shortening to stars. The next sector is
// made while the tunnel runs, a few milliseconds a frame, so nothing stops. All of it is what is seen: the sim of the
// sector left stands still, and the next one's starts as it takes the screen.
import { createWarpTunnel } from './warptunnel.js';
import { createStarStreaks } from './starstreaks.js';
import { WAIT } from './warmup.js';

/** The jump's timings, in seconds: a sound that goes with it is fitted to these. */
export const JUMP = Object.freeze({
  enter: 0.5,  // from the gate until the tunnel has closed round the ship
  leave: 0.45, // from the choice of a card until the light is whole and the next sector takes the screen
  launch: 0.45, // the same from the dock, with no tunnel between
  drop: 0.8,   // from then until the ship has settled at its spot, the light gone in the first LIGHT_GONE of it
  torn: 2,     // a jump trap (see sim/snare.js): from the card until you are dragged out of the tunnel (see TORN)
  through: 1.2, // after one, the tunnel on to the sector you picked, long enough to be seen, before it leaves
});
/** When in 'torn' (seconds) the tunnel leans, then cracks; near silence; and you are pulled through the rent. */
export const TORN = Object.freeze({ crack: 1.1, rip: 1.6 });
/** When the light starts to take the screen, in shares of the phase it comes in: the jump's sound is gone by then. */
export const LIGHT = Object.freeze({ leave: 0.65, launch: 0.5 });
const LIGHT_GONE = 0.45;
const PULL = 500;  // units the ship is drawn ahead of its spot as the tunnel closes
const SLIDE = 280; // units short of its spot it is drawn as it drops out
const WORK = 8;    // ms a frame given to making the next sector
const LONGEST = 1 / 30; // seconds a frame moves the picture on at most: one held up (the first in a sector) skips nothing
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
 * Writes into `out` how the jump looks `t` seconds into `phase`: 'enter', 'tunnel' (or 'through', the same held for a while),
 * 'leave', 'torn' (out of the tunnel into a jump trap), 'launch', 'drop' or 'fade' (a drop with nothing but the light), or null
 * for none. `calm`, for someone who asked for less motion: only fades, and a slow dim tunnel.
 */
export function jumpLook(phase, t, calm, out = {}) {
  Object.assign(out, STILL);
  const p = phase in JUMP ? clamp(t / JUMP[phase]) : 0;
  if (phase === 'enter') {
    out.cover = calm ? smooth(p, 0, 1) : smooth(p, 0.45, 0.95);
    out.tunnel = out.cover;
    out.pace = 3 - 2 * p;
    out.stars = Math.min(1, p * 6) * (1 - smooth(p, 0.75, 1));
    out.stretch = p * p;
    out.speed = 300 + 1500 * p * p;
    out.rush = 1.2 * p * p;
    out.pull = PULL * p ** 3;
  } else if (phase === 'tunnel' || phase === 'through') {
    out.cover = out.tunnel = out.pace = 1;
    out.rush = 1.2 * Math.exp(-5 * t);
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
  } else if (phase === 'launch') {
    out.stars = Math.min(1, p * 6);
    out.stretch = p * p;
    out.speed = 300 + 1500 * p * p;
    out.rush = 1.2 * p * p;
    out.pull = PULL * p ** 3;
    out.light = calm ? smooth(p, 0, 0.92) : smooth(p, LIGHT.launch, 0.92);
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
 * 'torn' into a jump trap), leave the dock ('launch'), or go straight from a gate through the tunnel to the sector
 * already picked ('through', as out of a jump trap): `work` is a generator that makes the next sector in steps, and `arrive(made)`, called once
 * under the whole light with what it returned, puts that on screen and says how it is seen: 'drop', 'fade' or null (at
 * once). `update(dt)` each frame, before the view draws with `look`; `finish()` puts the next sector on screen now, with no
 * more of the jump; `drop(scrap)` gives it up at once; what was being made is made whole and handed to `scrap` after what is under way now, if the page is still there then; `stop()` leaves nothing of it on
 * screen.
 * `calm()` says whether the player asked for less motion; `now()` is the clock the work is held to; `later(fn)` runs `fn` afterwards.
 */
export function createJump(gfx, { calm = () => false, now = () => performance.now(), later = (fn) => setTimeout(fn) } = {}) {
  const tunnel = createWarpTunnel(), stars = createStarStreaks();
  const look = { ...jumpLook(null, 0, false), calm: false, travel: 0, run: 0 };
  let phase = null, t = 0, still = false; // `still`: a jump begun by someone who asked for less motion
  let work = null, arrive = null, made = null;
  let ahead = []; // the phases still to come before the next sector takes the screen
  gfx.camera.add(tunnel.object, stars.object); // on the camera for good, so every view compiles them with its own

  function begin(next) {
    phase = next;
    t = 0;
    still = calm();
  }

  /** Go on making the next sector for up to `ms`; `hurry`: to the end, waiting for nothing. */
  function make(ms, hurry = false) {
    const until = now() + ms;
    while (!made) {
      const step = work.next(hurry);
      if (step.done) made = step;
      else if (!hurry && (step.value === WAIT || now() >= until)) return;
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
    jumpLook(phase, t, still, look);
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
    enter() {
      ahead = [];
      begin('enter');
    },
    leave(from, steps, onArrive) {
      const [first, ...rest] = from === 'through' ? ['enter', 'through', 'leave'] : [from];
      ahead = rest;
      begin(first);
      work = steps;
      arrive = onArrive;
      made = null;
    },
    update(dt) {
      if (phase === null) return;
      dt = Math.min(dt, LONGEST);
      t += dt;
      if (work && !made) make(WORK);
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
      draw(0);
    },
  };
}
