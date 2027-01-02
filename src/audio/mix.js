// The mix: a bus for each kind of sound, what gives way to what, how many sounds of a kind play at once, the player's volume
// for each, a room they all sit in, and a ceiling nothing passes. Nothing here knows the game: hearing.js says how near a
// sound is and on which side.
import { KINDS } from './volume.js';

/**
 * The buses. `level`; `cap`: sounds at once (a louder one may take one of `LOUD_SPARE` more); `room`: the share of it
 * sent to the room's echo.
 */
export const BUSES = Object.freeze({
  music: { level: 0.64, cap: Infinity, room: 0.22 },
  recorded: { level: 0.7, cap: Infinity, room: 0 }, // the music that was played in a hall of its own (calm.js)
  yours: { level: 1, cap: 10, room: 0.05 },   // your guns, missiles, modules and abilities
  guns: { level: 1, cap: 9, room: 0.08 },     // everyone else's
  hits: { level: 1, cap: 8, room: 0.04 },
  blasts: { level: 1, cap: 6, room: 0.25 },
  ships: { level: 1, cap: 4, room: 0.3 },     // arrivals, departures, your own jump
  warn: { level: 1, cap: 5, room: 0 },        // locks, missiles, a boss's tell, alarms, a hail
  dock: { level: 1, cap: 5, room: 0.12 },     // what you gain, buy and fit: a menu's sounds
});
export const LOUD_SPARE = 2, LOUD = 0.6;
/**
 * The warnings' own range (baked/bake.js leaves it free in the heavy sounds): while one sounds, these buses give up a duck's `dip` dB of it more, so that the
 * warning is heard through a fight that stays as loud as it was everywhere else. Round `f` Hz and `q` wide, or where the warning says it is strong.
 */
export const DIP = Object.freeze({ f: 1770, q: 0.8, buses: ['yours', 'guns', 'hits', 'blasts'] });
/**
 * What the music gives up to any warning that cuts: a narrow piece `dip` dB deep and `q` wide, taken out three times in a row, a little under the warning's own range, on it and a
 * little over it (`beside`), so that the whole warning is clear of a melody that plays right there and the music goes on as full as it was. Down in a tenth of a second and
 * slowly back (`down` and `after`, time constants), as is its share, so that a tune is not heard to jump, nor to pump under a warning that is said again.
 */
export const MUSIC_DIP = Object.freeze({ dip: 24, q: 3.6, beside: [0.9, 1, 1.11], down: 0.035, after: 0.25, buses: ['music', 'recorded'] });
/** `dip` dB cut `q` wide, as what it is made of: the sound less `take` of itself through a bandpass of `Q`. */
export const cutOf = (dip, q = DIP.q) => ({ take: 1 - 10 ** (-dip / 20), Q: q * 10 ** (-dip / 40) });
/** How fast a bus is turned down: the time constant, seconds. */
export const TURNS = 0.01;

/** The recorded music gives way as the band does, but where it has a share of its own. */
const bothMusics = (kinds) => Object.freeze(Object.fromEntries(Object.entries(kinds).map(([kind, turns]) => [kind, 'music' in turns ? { recorded: turns.music, ...turns } : turns])));
/** Time constants till a cut given back is under a thousandth, and out of the way. */
const GONE = 7;

/**
 * What each kind of moment turns down, to what share, how quickly it is back after (`after`, a time constant), and, a warning on you, how many dB of `DIP`
 * with it, as wide as that or `q` (the music has `MUSIC_DIP` for it instead). The deeper share wins when two overlap, and the wider cut. One that lasts over a second cuts 9 dB at the most, or a narrow piece: the
 * fight is not to sound hollow for that long.
 */
export const DUCKS = bothMusics({
  warn: { music: 0.6, recorded: 0.95, guns: 0.5, hits: 0.35, blasts: 0.35, yours: 0.55, dip: 6, after: 0.15 },  // a missile on you, your hull low, a boss's tell
  lock: { music: 0.7, recorded: 0.95, guns: 0.7, hits: 0.7, blasts: 0.7, yours: 0.7, dip: 24, q: 3, after: 0.15 }, // an enemy's lock on you: it lasts, so the fight is 3 dB down, up to 5 beside the one narrow piece it gives up, where the lock is (users.js LOCKS)
  blow: { music: 0.6, guns: 0.5, hits: 0.7, blasts: 0.75, yours: 0.55, after: 0.25 },  // a boss's great blow, itself a hit or a blast: it does not turn itself far down
  bared: { music: 0.6, recorded: 0.95, guns: 0.5, hits: 0.15, blasts: 0.15, yours: 0.5, dip: 12, after: 0.15 }, // your shield down: once, in the thick of the hits that broke it
  alarm: { music: 0.35, guns: 0.35, hits: 0.5, blasts: 0.6, yours: 0.8, after: 0.5 }, // a boss inbound, a last stand, a jump trap's hold
  hail: { music: 0.5, guns: 0.4, blasts: 0.6, after: 0.4 },               // a rival's hail, a call for help
  hush: { music: 0.45, after: 0.8 },                                      // a Ghost in the dark, its hum to be heard
  big: { music: 0.5, guns: 0.3, hits: 0.4, yours: 0.7, after: 0.6 },      // a capital arriving or breaking up
  held: { music: 0.25, guns: 0.7, hits: 0.7, after: 2.5 },                // Communion's sky opening: what is left is far off
  stilled: { music: 0, guns: 0, hits: 0, blasts: 0, yours: 0, after: 1.2 }, // its light: nothing but the one chord
  silence: { music: 0.03, guns: 0.03, hits: 0.03, blasts: 0.03, ships: 0.03, yours: 0.03, after: 0.02 }, // a seismic charge's fuse is out: nothing till its ring
  light: { music: 0, guns: 0, hits: 0, blasts: 0, yours: 0, after: 0.35 }, // the white of your own jump
});

const FAR_DULL = 1300, NEAR_BRIGHT = 16000; // Hz: how dull the farthest sound heard is, and the nearest
const SIDE = 0.8;                            // the most a sound sits to one side (1 would leave one ear empty)
// A sound plays from the nearest of these places, and all sounds there share its filter and its panner: a pair for every
// shot was nearly half of what a fleet battle cost the audio thread.
const SIDES = 5, DEPTHS = 4;
const BEHIND = 520, OPEN = 20000; // Hz: what comes through a wall (muffle), and all of it
const DIM = Object.freeze({ shut: 900, level: 0.355, down: 0.1, up: 0.33 }); // the music while the game is paused: 9 dB down and dark in 0.4 s, back in one
const TRIM = 0.62; // takes back what the compressor adds of its own
const EVEN = Math.SQRT2; // a panner's middle is 3 dB under the same sound unpanned, when it is given one ear, as a place always is (`placeOf`): this takes it back
const TURN = 0.015; // seconds a volume takes to turn, so it does not click
// The tails of the baked sounds (baked/voice.js): so many at once, the oldest drawn back over `back` seconds, as a rapid gun's is at its next shot; under a warning at `hushed`.
const TAILS = Object.freeze({ most: 8, back: 0.05, hushed: 0.5, by: ['warn', 'lock', 'blow', 'bared', 'alarm'] });
// A sound holds its place for its body; what rings on after (`rings`) does not, but is still a source and a gain in the browser:
// so many a bus, at a launch every tenth of a second as many as are still ringing past their bodies, the rest let go over `back` s.
export const RINGING = 6;
const LET_RING = Object.freeze({ back: 0.06 });
const SPENT = 0.1; // seconds after a sound's end that its last fade is surely out
// The room's echo: its delays (seconds, none a multiple of another), what each pass round keeps, how dull it gets (Hz), and its level.
const ROOM = { delays: [0.0313, 0.0437, 0.0531, 0.0671], fade: 0.8, dull: 7000, level: 0.29 };

/**
 * The echo of a big dark room, on `ctx`, out to `out`: `ROOM`'s delays in a ring, each handing on a duller, quieter copy to
 * the next, two heard in each ear. A convolver's echo sounded the same size and cost four times as much.
 */
function createRoom(ctx, out) {
  const input = ctx.createGain(), ears = ctx.createChannelMerger(2), wet = ctx.createGain();
  Object.assign(input, { channelCount: 1, channelCountMode: 'explicit' });
  wet.gain.value = ROOM.level;
  ears.connect(wet).connect(out);
  const ring = ROOM.delays.map((seconds, i) => {
    const delay = ctx.createDelay(0.1), dull = ctx.createBiquadFilter(), fade = ctx.createGain();
    delay.delayTime.value = seconds;
    dull.type = 'lowpass';
    dull.frequency.value = ROOM.dull;
    dull.Q.value = -3; // dB: no peak of its own, or the ring would sing
    fade.gain.value = ROOM.fade;
    input.connect(delay).connect(dull).connect(fade);
    fade.connect(ears, 0, i % 2);
    return { delay, fade };
  });
  ring.forEach(({ fade }, i) => fade.connect(ring[(i + 1) % ring.length].delay));
  return input;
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

/** The mix on `ctx`, out to `destination`. */
export function createMix(ctx, destination) {
  const sum = ctx.createGain(), clear = ctx.createBiquadFilter(), limit = ctx.createDynamicsCompressor(), trim = ctx.createGain(), top = ctx.createWaveShaper();
  clear.type = 'highpass'; // under what any speaker plays: it only eats headroom
  clear.frequency.value = 28;
  Object.assign(limit.threshold, { value: -10 });
  Object.assign(limit.knee, { value: 8 });
  Object.assign(limit.ratio, { value: 10 });
  Object.assign(limit.attack, { value: 0.002 });
  Object.assign(limit.release, { value: 0.14 });
  trim.gain.value = TRIM;
  top.curve = ceiling();
  sum.connect(clear).connect(limit).connect(trim).connect(top).connect(destination);
  const room = createRoom(ctx, sum);
  let gains = {}; // the player's, a bus each (volume.js)
  const over = []; // sounds that have ended, still plugged in
  const buses = {};
  let tails = [], quietTill = 0; // those sounding, the oldest first, and till when a warning hushes them
  for (const [name, b] of Object.entries(BUSES)) {
    const input = ctx.createGain(), duck = ctx.createGain();
    input.gain.value = b.level;
    input.connect(duck);
    const heard = [sum];
    if (b.room > 0) {
      const send = ctx.createGain();
      send.gain.value = b.room;
      send.connect(room);
      heard.push(send);
    }
    for (const to of heard) duck.connect(to);
    let cut = null; // the warnings' own range of it, taken from it again: in its place only while a warning sounds, and, as nothing of it is let by then, put in and out without a click
    const beside = DIP.buses.includes(name) ? [1] : MUSIC_DIP.buses.includes(name) ? MUSIC_DIP.beside : null;
    if (beside) {
      cut = { takes: [], in: false, till: 0 };
      for (const by of beside) {
        const band = ctx.createBiquadFilter(), less = ctx.createGain();
        band.type = 'bandpass';
        band.frequency.value = DIP.f * by;
        band.Q.value = DIP.q;
        less.gain.value = 0;
        band.connect(less);
        for (const to of heard) less.connect(to);
        for (const before of cut.takes) before.less.connect(band); // each of what the one before it left
        cut.takes.push({ by, band, less });
      }
    }
    buses[name] = { input, inputs: new Map([[name, input]]), out: duck, wall: null, dull: false, duck: duck.gain, cut, set: new Map(), cap: b.cap, places: new Map(), playing: [], ringing: [], downs: [], back: 0 };
  }

  /** The place of `bus` nearest to `side` and `near`, made the first time a sound comes from there: one point, so one ear of what is wide (a panner is 3 to 6 dB louder with two, for all in it). */
  const placeOf = (bus, near, side) => {
    const across = Math.round((Math.max(-1, Math.min(1, side)) + 1) / 2 * (SIDES - 1)), depth = Math.round(Math.sqrt(Math.min(1, near)) * (DEPTHS - 1)), key = across * DEPTHS + depth;
    let place = bus.places.get(key);
    if (!place) {
      place = ctx.createBiquadFilter();
      place.type = 'lowpass';
      Object.assign(place, { channelCount: 1, channelCountMode: 'explicit' });
      place.frequency.value = FAR_DULL * (NEAR_BRIGHT / FAR_DULL) ** (depth / (DEPTHS - 1));
      const pan = ctx.createStereoPanner();
      pan.pan.value = (across / (SIDES - 1) * 2 - 1) * SIDE;
      place.connect(pan).connect(bus.input);
      bus.places.set(key, place);
    }
    return place;
  };
  /** Those of `sounds` still at their `till` by `t` kept, the others handed to `on`. */
  const keep = (sounds, t, till, on) => {
    let n = 0;
    for (const sound of sounds) {
      if (sound[till] > t) sounds[n++] = sound;
      else on(sound);
    }
    return (sounds.length = n);
  };
  const spent = (sound) => over.push({ end: sound.rings, out: sound.out });
  /** What of `bus` rings on beyond `RINGING` let go: the quietest, by what is left of its ring, and of those alike the oldest. */
  const hush = (bus, t) => {
    const loudness = (s) => (s.loud * (s.rings - t)) / (s.rings - s.end);
    while (bus.ringing.length > RINGING) {
      let least = null;
      for (const sound of bus.ringing) if (!sound.sure && (!least || loudness(sound) < loudness(least))) least = sound;
      if (!least) return;
      bus.ringing.splice(bus.ringing.indexOf(least), 1);
      least.out.gain.setTargetAtTime(0, t, LET_RING.back / 3);
      over.push({ end: t + LET_RING.back, out: least.out });
    }
  };
  /** Sounds holding a place on `bus` at `t`; one past its body rings on without, and what is over is to be unplugged. */
  const count = (bus, t) => {
    keep(bus.ringing, t, 'rings', spent);
    const n = keep(bus.playing, t, 'end', (sound) => (sound.rings > t ? bus.ringing.push(sound) : spent(sound)));
    hush(bus, t);
    return n;
  };
  /** Every sound that is over by `t` unplugged, or the audio thread goes on asking it for its silence till it is collected. */
  const sweep = (t) => {
    for (const bus of Object.values(buses)) count(bus, t);
    while (over.length > 0 && over[0].end + SPENT < t) over.shift().out.disconnect();
    for (const { out, cut } of Object.values(buses)) if (cut?.in && cut.till < t) {
      for (const { band } of cut.takes) out.disconnect(band);
      cut.in = false;
    }
  };
  /** The quietest sound of `bus` that gives way, faded out; whether there was one. */
  const makeRoom = (bus, t) => {
    let least = null;
    for (const sound of bus.playing) if (!sound.sure && !(sound.loud >= least?.loud)) least = sound;
    if (!least) return false;
    end(bus.playing, least, t);
    return true;
  };
  /** `sound`, one of `sounds` (a bus's `playing` or `ringing`), faded out from `t`. */
  const end = (sounds, sound, t, fade = TURN * 5) => { // over `fade` seconds
    sounds.splice(sounds.indexOf(sound), 1);
    sound.out.gain.setTargetAtTime(0, t, fade / 5);
    over.push({ end: t + Math.max(0, fade - TURN * 5), out: sound.out });
  };
  /** What the `downs` of a bus bring it to between them: to the lowest share there is, as fast as the quickest that asks for it (`down`), and `by` the one whose cut it has: whose `asked` is the widest, then the deepest, then the last begun, so that every bus makes room for the same warning. */
  const deepest = (downs) => {
    const to = Math.min(1, ...downs.map((d) => d.to)), down = Math.min(...downs.filter((d) => d.to === to).map((d) => d.down));
    return { to, down, by: downs.filter((d) => d.dip > 0).sort((a, b) => a.asked.q - b.asked.q || b.asked.dip - a.asked.dip || b.from - a.from)[0] ?? null };
  };
  const sameCut = (a, b) => a === b || Boolean(a && b) && a.dip === b.dip && a.q === b.q && a.f === b.f;
  /** Turn `bus` down, and up again, as its `downs` ask from `t` on, `at` being where it is held now (`deepest`): at each of their beginnings and ends, to the deepest there is then. */
  const turn = (bus, t, at) => {
    bus.duck.cancelScheduledValues(t);
    const { cut } = bus, dips = bus.downs.filter((d) => d.dip > 0);
    for (const { band, less } of cut?.takes ?? []) for (const param of [less.gain, band.frequency, band.Q]) param.cancelScheduledValues(t);
    if (cut && dips.length > 0) {
      cut.till = Math.max(...dips.map((d) => d.until + GONE * d.after));
      if (!cut.in) for (const { band } of cut.takes) bus.out.connect(band);
      cut.in = true;
    }
    const times = new Set([t]);
    for (const { from, until } of bus.downs) times.add(Math.max(t, from)).add(until);
    for (const time of [...times].sort((a, b) => a - b)) {
      const now = deepest(bus.downs.filter(({ from, until }) => from <= time && time < until));
      const ended = bus.downs.find(({ until }) => until === time);
      if (ended) bus.back = ended.after;
      if (now.to !== at.to) bus.duck.setTargetAtTime(now.to, time, now.to < at.to ? now.down : bus.back);
      if (cut && !sameCut(now.by, at.by)) for (const { by, band, less } of cut.takes) {
        if (now.by) {
          const { take, Q } = cutOf(now.by.dip, now.by.q);
          band.frequency.setTargetAtTime(now.by.f * by, time, now.by.down);
          band.Q.setTargetAtTime(Q, time, now.by.down);
          less.gain.setTargetAtTime(-take, time, now.by.down);
        } else less.gain.setTargetAtTime(0, time, at.by.after);
      }
      at = now;
    }
  };
  /** `tail` gone within `TAILS.back` from `t`. */
  const drawBack = (tail, t) => {
    tails = tails.filter((other) => other !== tail);
    tail.out.gain.setTargetAtTime(0, t, TAILS.back / 3);
    over.push({ end: t + TAILS.back, out: tail.out });
  };
  /** Whether a sound on bus `name` this near is heard at all. */
  const hears = (name, near = 1) => near >= 0.02 && gains[name] !== 0;
  /** `bus` put behind a wall, or, not `on`, out from behind it: `shut`, what comes through it in Hz, at `level`, and how soon, `down` and `up`. The wall stands from the first time it is asked for. */
  function behind(bus, on, t, { shut, level, down, up }) {
    if (bus.dull === on) return;
    bus.dull = on;
    if (!bus.wall) {
      bus.wall = ctx.createBiquadFilter();
      bus.wall.type = 'lowpass';
      bus.wall.Q.value = -3;
      bus.wall.frequency.value = OPEN;
      for (const input of bus.inputs.values()) {
        input.disconnect();
        input.connect(bus.wall);
      }
      bus.through = ctx.createGain();
      bus.wall.connect(bus.through).connect(bus.out);
    }
    bus.wall.frequency.setTargetAtTime(on ? shut : OPEN, t, on ? down : up);
    if (level !== 1) bus.through.gain.setTargetAtTime(on ? level : 1, t, on ? down : up);
  }
  return {
    hears,
    /** Everything out to the speaker down to nothing from `t`, for a mix about to be closed or to sleep; `over`, the fade's time constant. */
    fade(t, over = TURN) { trim.gain.setTargetAtTime(0, t, over); },
    /** And up again. */
    rise(t) { trim.gain.setTargetAtTime(TRIM, t, TURN); },
    /** Where the tail of a sound on bus `name` plays, or null out of hearing. It takes no place on its bus. A `gun`'s has one for its whole burst. */
    tail(name, t, dur, { near = 1, side = 0, level = 1, gun = null, of = null }) {
      if (!hears(name, near)) return null;
      for (const tail of tails.filter((other) => other.end <= t)) over.push(tail);
      tails = tails.filter((other) => other.end > t);
      const before = gun && tails.find((other) => other.gun === gun);
      if (before) drawBack(before, t);
      if (tails.length >= TAILS.most) drawBack(tails.find((other) => !other.of) ?? tails[0], t); // what is somebody's own goes last
      const g = ctx.createGain(), here = near >= 0.98 && Math.abs(side) < 0.05, full = level * (here ? 1 : EVEN), hushed = t < quietTill;
      g.gain.value = full * (hushed ? TAILS.hushed : 1);
      g.connect(here ? buses[name].input : placeOf(buses[name], near, side));
      tails.push({ end: t + dur, out: g, gun, of, level: full, hushed });
      return g;
    },
    /** Where a sound of bus `name` plays, `dur` long from `t`, `level` loud (see sheet.js), heard for `rings` in all, or null when its bus is full or turned off; one that is `sure` takes the place of the quietest instead. `near` 0 (out of hearing) to 1, `side` -1 (left) to 1. */
    open(name, t, dur, { near = 1, side = 0, level = 1, sure = false, of = null, rings = dur } = {}) {
      const bus = buses[name];
      if (name === 'music' ? near < 0.02 : !hears(name, near)) return null;
      sweep(t);
      if (bus.playing.length >= bus.cap + (near >= LOUD ? LOUD_SPARE : 0) && !(sure && makeRoom(bus, t))) return null;
      const g = ctx.createGain();
      bus.playing.push({ end: t + dur, rings: t + Math.max(dur, rings), out: g, loud: near * level, sure, of });
      const here = near >= 0.98 && Math.abs(side) < 0.05;
      g.gain.value = near * level * (here ? 1 : EVEN);
      g.connect(here ? bus.input : placeOf(bus, near, side));
      return g;
    },
    /** What is on bus `name` is heard as from behind a wall, or, not `on`, plainly again. Asked every frame. */
    muffle(name, on, t) { behind(buses[name], on, t, { shut: BEHIND, level: 1, down: 0.8, up: 0.05 }); },
    /** All the music goes on dark and quiet, the game paused, or, not `on`, as it was. */
    dim(on, t) { for (const name of KINDS.music.buses) behind(buses[name], on, t, DIM); },
    /** Whether anything `of` that id still plays at `t`. */
    sounding: (of, t) => Object.values(buses).some(({ playing, ringing }) => [...playing, ...ringing].some((s) => s.of === of && s.rings > t)),
    /** What plays `of` one that is gone, by its id, ends at `t`, its tail too; over `fade` seconds, or at once. */
    cut(of, t, fade) {
      for (const tail of tails.filter((other) => other.of !== null && other.of === of)) end(tails, tail, t, fade);
      for (const bus of Object.values(buses)) {
        for (const sounds of [bus.playing, bus.ringing]) for (const sound of sounds.filter((s) => s.of === of)) end(sounds, sound, t, fade);
        if (!bus.downs.some((d) => d.of === of)) continue; // and what gave way to it comes back
        const at = deepest(bus.downs.filter((d) => d.from < t && t <= d.until));
        bus.downs = bus.downs.filter((d) => d.of !== of);
        turn(bus, t, at);
      }
      quietTill = Math.max(0, ...Object.values(buses).flatMap((bus) => bus.downs).filter((d) => TAILS.by.includes(d.kind)).map((d) => d.until));
      if (t < quietTill) return;
      for (const tail of tails.filter((other) => other.hushed)) {
        tail.out.gain.setTargetAtTime(tail.level, t, TURN);
        tail.hushed = false;
      }
    },
    /** Turn down what gives way to `kind` (see DUCKS) from `t` for `dur`, or till what is `of` that is cut; what it cuts, round `f` Hz. */
    duck(kind, t, dur, of = null, f = DIP.f) {
      const { after, dip = 0, q = DIP.q, ...shares } = DUCKS[kind], usual = { dip, q, down: TURNS, after }, now = ctx.currentTime;
      if (TAILS.by.includes(kind)) {
        quietTill = Math.max(quietTill, t + dur);
        for (const tail of tails) {
          if (!tail.hushed) tail.out.gain.setTargetAtTime(tail.level * TAILS.hushed, t, TURN);
          tail.hushed = true;
        }
      }
      for (const [name, to] of Object.entries(shares)) {
        const bus = buses[name];
        bus.downs = bus.downs.filter((d) => d.until >= now);
        const at = deepest(bus.downs.filter((d) => d.from < now));
        const same = bus.downs.find((d) => d.kind === kind && d.of === of && d.f === f && d.from <= t && t <= d.until);
        if (same) same.until = Math.max(same.until, t + dur);
        else {
          const way = dip > 0 && MUSIC_DIP.buses.includes(name) ? MUSIC_DIP : usual;
          bus.downs.push({ kind, of, to, f, from: t, until: t + dur, asked: usual, dip: way.dip, q: way.q, down: way.down, after: way.after });
        }
        turn(bus, now, at);
      }
    },
    /**
     * The player's volumes (gains, 0 to 1), and what is heard of the buses: all of them in `play`; in a menu the `dock`'s
     * alone, or in an `ending` or a `pause` the music's and the dock's; for an example on the settings page the `music`'s alone, or a
     * list of buses; or, with null, none. `atOnce`, waking: with no fade, or what was playing as it fell asleep is heard. `over`: the time constant of the turn.
     */
    hear(volume, what, atOnce = false, over = TURN) {
      gains = volume;
      const whole = ['play', 'ending', 'pause'].includes(what), music = whole || what === 'music', open = { music, recorded: music, dock: whole || what === 'dock' };
      for (const [name, bus] of Object.entries(buses)) {
        const heard = Array.isArray(what) ? what.includes(name) : open[name] ?? what === 'play'; // a list: an example's buses
        for (const [follows, input] of bus.inputs) {
          const to = heard ? BUSES[name].level * (volume[follows] ?? 1) : 0;
          if (atOnce) {
            input.gain.cancelScheduledValues(0);
            input.gain.setValueAtTime(to, ctx.currentTime);
          } else if (to !== (bus.set.get(input) ?? BUSES[name].level)) input.gain.setTargetAtTime(to, ctx.currentTime, over);
          bus.set.set(input, to);
        }
      }
    },
    /** Every bus down to nothing, `over` its time constant; what is heard after it (`hear`) comes up again, and the rest sinks on. */
    sink(over) { this.hear(gains, null, false, over); },
    /** Sounds playing at `t` on bus `name`, or over every bus but the music's two. */
    playing: (t, name) => (name ? count(buses[name], t) : Object.entries(buses).reduce((n, [bus, b]) => (KINDS.music.buses.includes(bus) ? n : n + count(b, t)), 0)),
    /**
     * Where what is held on bus `name` leads in: it is ducked, muffled and heard with its bus, and is as loud as the
     * player has level `follows`, another bus's name.
     */
    bus(name, follows = name) {
      const bus = buses[name];
      let input = bus.inputs.get(follows);
      if (!input) {
        input = ctx.createGain();
        input.gain.value = BUSES[name].level;
        input.connect(bus.wall ?? bus.out);
        bus.inputs.set(follows, input);
      }
      return input;
    },
  };
}
