// The mix: a bus for each kind of sound, what gives way to what, how many sounds of a kind play at once, a room they
// all sit in, and a ceiling nothing passes. Nothing here knows the game: main.js says how near a sound is and which side.

/**
 * The buses. `level`; `cap`: sounds at once (a louder one may take one of `LOUD_SPARE` more); `room`: the share of it
 * sent to the room's echo.
 */
export const BUSES = Object.freeze({
  music: { level: 0.36, cap: Infinity, room: 0.22 },
  yours: { level: 1, cap: 10, room: 0.05 },   // your guns, missiles, modules and abilities
  guns: { level: 1, cap: 9, room: 0.08 },     // everyone else's
  hits: { level: 1, cap: 8, room: 0.04 },
  blasts: { level: 1, cap: 6, room: 0.25 },
  ships: { level: 1, cap: 4, room: 0.3 },     // arrivals, departures, your own jump
  warn: { level: 1, cap: 5, room: 0 },        // locks, missiles, a boss's tell, alarms, a hail
  dock: { level: 1, cap: 5, room: 0.12 },
});
const LOUD_SPARE = 2, LOUD = 0.6;

/** What each kind of moment turns down, to what share, for how long after it ends. The deeper wins when two overlap. */
export const DUCKS = Object.freeze({
  warn: { music: 0.6, guns: 0.5, hits: 0.7, blasts: 0.75, after: 0.25 },  // a lock or a missile on you, a boss's tell
  alarm: { music: 0.35, guns: 0.35, hits: 0.5, blasts: 0.6, yours: 0.8, after: 0.5 }, // a boss inbound, a last stand
  hail: { music: 0.5, guns: 0.4, blasts: 0.6, after: 0.4 },               // a rival's hail, a call for help
  big: { music: 0.5, guns: 0.3, hits: 0.4, yours: 0.7, after: 0.6 },      // a capital arriving or breaking up
  light: { music: 0, guns: 0, hits: 0, blasts: 0, yours: 0, after: 0.35 }, // the white of your own jump
});

const FAR_DULL = 1300, NEAR_BRIGHT = 16000; // Hz: how dull the farthest sound heard is, and the nearest
const SIDE = 0.8;                            // the most a sound sits to one side (1 would leave one ear empty)
// A sound plays from the nearest of these places, and all sounds there share its filter and its panner: a pair for every
// shot was nearly half of what a fleet battle cost the audio thread.
const SIDES = 5, DEPTHS = 4;
const ECHO = 1.1; // seconds; what it costs goes with its length

/** The echo of a big dark room: noise dying away over `seconds`, each ear's its own. */
function roomBuffer(ctx, seconds, rnd) {
  const n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n, dull = 0.55 - 0.45 * u; // it loses its top as it dies
      low += dull * (rnd() * 2 - 1 - low);
      d[i] = low * (1 - u) ** 3 * Math.min(1, i / (0.012 * ctx.sampleRate));
    }
  }
  return buf;
}

/** A curve straight up to `knee`, then bending to `top`: with no oversampling nothing leaves it above `top`. */
function ceiling(knee = 0.7, top = 0.89) {
  const n = 2048, c = new Float32Array(n), span = top - knee;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    c[i] = Math.sign(x) * (a < knee ? a : knee + span * Math.tanh((a - knee) / span));
  }
  return c;
}

/** The mix on `ctx`, out to `destination`; `room: false` leaves the echo out (it is the dearest node of all). */
export function createMix(ctx, destination, { rnd = Math.random, room = true } = {}) {
  const sum = ctx.createGain(), clear = ctx.createBiquadFilter(), limit = ctx.createDynamicsCompressor(), trim = ctx.createGain(), top = ctx.createWaveShaper();
  clear.type = 'highpass'; // under what any speaker plays: it only eats headroom
  clear.frequency.value = 28;
  Object.assign(limit.threshold, { value: -10 });
  Object.assign(limit.knee, { value: 8 });
  Object.assign(limit.ratio, { value: 10 });
  Object.assign(limit.attack, { value: 0.002 });
  Object.assign(limit.release, { value: 0.14 });
  trim.gain.value = 0.62; // takes back what the compressor adds of its own
  top.curve = ceiling();
  sum.connect(clear).connect(limit).connect(trim).connect(top).connect(destination);
  let echo = null;
  if (room) {
    echo = ctx.createConvolver();
    echo.buffer = roomBuffer(ctx, ECHO, rnd);
    echo.connect(sum);
  }
  const buses = {};
  for (const [name, b] of Object.entries(BUSES)) {
    const input = ctx.createGain(), duck = ctx.createGain();
    input.gain.value = b.level;
    input.connect(duck).connect(sum);
    if (echo && b.room > 0) {
      const send = ctx.createGain();
      send.gain.value = b.room;
      duck.connect(send).connect(echo);
    }
    buses[name] = { input, duck: duck.gain, cap: b.cap, places: new Map(), playing: [], down: { to: 1, until: 0 } };
  }

  /** The place of `bus` nearest to `side` and `near`, made the first time a sound comes from there. */
  const placeOf = (bus, near, side) => {
    const across = Math.round((Math.max(-1, Math.min(1, side)) + 1) / 2 * (SIDES - 1)), depth = Math.round(Math.sqrt(Math.min(1, near)) * (DEPTHS - 1)), key = across * DEPTHS + depth;
    let place = bus.places.get(key);
    if (!place) {
      place = ctx.createBiquadFilter();
      place.type = 'lowpass';
      place.frequency.value = FAR_DULL * (NEAR_BRIGHT / FAR_DULL) ** (depth / (DEPTHS - 1));
      const pan = ctx.createStereoPanner();
      pan.pan.value = (across / (SIDES - 1) * 2 - 1) * SIDE;
      place.connect(pan).connect(bus.input);
      bus.places.set(key, place);
    }
    return place;
  };
  const count = (bus, t) => {
    bus.playing = bus.playing.filter((end) => end > t);
    return bus.playing.length;
  };
  return {
    /** Where a sound of bus `name` plays, `dur` long from `t`, `level` loud (see sheet.js), or null when its bus is full. `near` 0 (out of hearing) to 1, `side` -1 (left) to 1. */
    open(name, t, dur, { near = 1, side = 0, level = 1 } = {}) {
      const bus = buses[name];
      if (near < 0.02) return null;
      if (count(bus, t) >= bus.cap + (near >= LOUD ? LOUD_SPARE : 0)) return null;
      bus.playing.push(t + dur);
      const g = ctx.createGain();
      g.gain.value = near * level;
      g.connect(near >= 0.98 && Math.abs(side) < 0.05 ? bus.input : placeOf(bus, near, side));
      return g;
    },
    /** Turn down what gives way to `kind` (see DUCKS) from `t` for `dur`. */
    duck(kind, t, dur) {
      const { after, ...turn } = DUCKS[kind];
      for (const [name, share] of Object.entries(turn)) {
        const { duck, down } = buses[name], live = down.until > t;
        down.to = live ? Math.min(down.to, share) : share;
        down.until = Math.max(live ? down.until : 0, t + dur);
        duck.cancelScheduledValues(t);
        duck.setTargetAtTime(down.to, t, 0.02);
        duck.setTargetAtTime(1, down.until, after);
      }
    },
    /** Sounds playing now, over every bus but the music's. */
    playing: (t) => Object.entries(buses).reduce((n, [name, b]) => (name === 'music' ? n : n + count(b, t)), 0),
    bus: (name) => buses[name].input,
  };
}
