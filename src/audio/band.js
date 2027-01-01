// The players: a voice for each instrument the score names (score.js), a gain for each layer of them, and the hand that
// gives them their notes a little ahead of the clock. What changes waits for the bar line, or the beat. A stage's change
// fades its layers; a new scene is played at a second desk while the first one's last notes ring out and fade, so nothing
// ever cuts and nothing old sounds against the new.
import { STEPS, planMusic } from './music.js';
import * as SCORE from './score.js';
import { BAND, HEART } from './sheet.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const CLEAR = 15000, MUFFLED = 750; // Hz: the band as it is, and with your hull nearly gone
const HEARTBEAT = 1.05, SECOND = 0.24; // s: from a beat of your heart to the next, and to its second knock
const STEPPED = 1.6, LEFT = 1.6, ENDED = 0.8; // s of a fade: a stage's change; a scene left for another; one left for its ending
const DRUMS = ['kick', 'hat', 'taiko', 'tick', 'heart']; // the layers that play no notes
const SOON = 0.05; // s from being asked for to the first note, so it is never late
const LATE = 1; // s unplayed (the music turned to nothing) after which an ending or a fill asked for is let go

const same = (a, b) => a === b || (Boolean(a && b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]));

/** The band on `kit`, out to `out`, playing from `score`: the game's (score.js), or the sound design's page's. */
export function createBand(kit, out, score = SCORE) {
  const { ctx, tone, burst, about, rnd } = kit;
  const gain = (level, to) => {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(to);
    return g;
  };
  const through = (type, f, q, to) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q) b.Q.value = q;
    b.connect(to);
    return b;
  };
  const muffle = through('lowpass', CLEAR, 0, out);
  const fills = gain(BAND.taiko, muffle), yours = gain(HEART, out); // a fill is heard whatever plays; your own heart is never muffled

  /** A great drum: its skin falls onto its note, with a second ring over it (a small speaker plays that one), and the stick. */
  function taiko(loud, t, to) {
    const f = 74 * about(0.03);
    tone('thump', f * 1.9, f, t, 0.35 + 0.35 * loud, 0.5 * loud, to, { slide: 0.07 });
    tone('triangle', f * 3.2, f * 1.6, t, 0.16 + 0.1 * loud, 0.2 * loud, to, { slide: 0.05 });
    burst(t, 0.05, 0.22 * loud, 'lowpass', 900 + 1500 * loud, 300, to);
  }
  function heart(loud, t, to) {
    tone('thump', 78, 44, t, 0.24, 0.42 * loud, to, { a: 0.012, slide: 0.12 });
    tone('triangle', 150, 90, t, 0.1, 0.06 * loud, to, { a: 0.01 });
  }
  /** Two saws a little apart, rising over `rise` of the note and falling as the next one rises, through `to`: chords that never break. */
  function swell(midi, t, len, peak, rise, to, spread) {
    for (const d of [-spread, spread]) tone('sawtooth', hz(midi), hz(midi), t, len, peak, to, { a: len * rise, rel: len * rise, detune: d });
  }
  /** Brass: the harder it is blown the brighter, so its filter opens as it swells and closes as it dies. */
  function blown(midis, t, len, vel, to, { top, peak, rise }) {
    const f = ctx.createBiquadFilter(), p = f.frequency;
    f.type = 'lowpass';
    f.Q.value = 0.9;
    p.setValueAtTime(180, t);
    p.linearRampToValueAtTime(180 + top * vel, t + rise + 0.06);
    p.exponentialRampToValueAtTime(260, t + len);
    f.connect(to);
    for (const m of midis) for (const d of [-6, 6]) tone('sawtooth', hz(m), hz(m), t, len, peak * vel, f, { a: rise, hold: len * 0.45, detune: d });
  }
  /** An open "ah": the three pitches a throat rings at, so a note is only two oscillators. */
  function throat(to) {
    const g = ctx.createGain();
    for (const [f, q, level] of [[620, 5, 1], [1080, 7, 0.55], [2650, 9, 0.16]]) g.connect(through('bandpass', f, q, gain(level, to)));
    return g;
  }

  const spent = []; // every note's own way out and when it is over
  /** A note's own way into `to`, from `t` for `len` seconds and what it rings on: unplugged when it is over, or the audio thread goes on asking it for its silence. */
  function into(to, t, len) {
    const out = gain(1, to);
    spent.push({ out, end: t + 1.5 * len + 1 });
    return out;
  }
  function unplug(clock) {
    for (let i = spent.length - 1; i >= 0; i--) {
      if (spent[i].end >= clock) continue;
      spent[i].out.disconnect();
      spent[i] = spent[spent.length - 1];
      spent.pop();
    }
  }

  /** A desk: every layer of the band, silent till `level` says, and its voices: where each plays, and how it plays note `n` from `t` for `len` seconds into it. */
  function createDesk() {
    const all = gain(0, muffle), layer = Object.fromEntries(Object.keys(BAND).map((name) => [name, gain(0, all)]));
    const choirThroat = throat(layer.choir), moanThroat = throat(layer.tune);
    return { all, layer, voices: {
      drone: [through('lowpass', 260, 0.8, layer.drone), (n, t, len, to) => { for (const [m, p] of [[n.midi, 0.05], [n.midi + 12, 0.05], [n.midi + 19, 0.03]]) swell(m, t, len, p, 0.2, to, 5); }],
      pad: [through('lowpass', 1100, 0, layer.pad), (n, t, len, to) => { for (const m of n.midi) swell(m, t, len, 0.022, 0.35, to, 7); }],
      choir: [choirThroat, (n, t, len, to) => { for (const m of n.midi) swell(m, t, len, 0.1, 0.22, to, 11); }],
      brasses: [layer.brass, (n, t, len, to) => blown(n.midi, t, len, n.vel, to, { top: 1250, peak: 0.075, rise: 0.09 })],
      brass: [layer.tune, (n, t, len, to) => blown([n.midi, n.midi + 12], t, len, n.vel, to, { top: 1100, peak: 0.062, rise: 0.05 })],
      horn: [layer.tune, (n, t, len, to) => blown([n.midi], t, len * 1.05, n.vel * 0.8, to, { top: 1000, peak: 0.13, rise: 0.08 })],
      pluck: [layer.tune, (n, t, len, to) => {
        tone('triangle', hz(n.midi), hz(n.midi), t, 0.2 + len * 0.6, 0.15 * n.vel, to);
        tone('sawtooth', hz(n.midi), hz(n.midi), t, 0.12, 0.05 * n.vel, to);
      }],
      moan: [layer.tune, (n, t, len, to) => {
        const sung = into(moanThroat, t, len);
        for (const d of [-14, 12]) tone('sawtooth', hz(n.midi), hz(n.to), t, len, 0.12 * n.vel, sung, { a: len * 0.35, hold: len * 0.2, detune: d });
        tone('sine', hz(n.midi), hz(n.to), t, len, 0.07 * n.vel, to, { a: len * 0.35, hold: len * 0.2 });
      }],
      string: [through('lowpass', 2400, 0.7, layer.strings), (n, t, len, to) => tone('sawtooth', hz(n.midi), hz(n.midi), t, 0.13, 0.33 * n.vel, to, { a: 0.006, detune: (about(1) - 1) * 6 })],
      arp: [layer.arp, (n, t, len, to) => tone('triangle', hz(n.midi), hz(n.midi), t, 0.22, 0.09, to)],
      bass: [layer.bass, (n, t, len, to) => {
        const f = through('lowpass', 900, 0, to);
        f.frequency.setValueAtTime(900, t);
        f.frequency.exponentialRampToValueAtTime(160, t + len);
        tone('sawtooth', hz(n.midi), hz(n.midi), t, len, 0.16 * n.vel, f);
      }],
      kick: [layer.kick, (n, t, len, to) => tone('sine', 130, 42, t, 0.2, 0.5, to)],
      hat: [layer.hat, (n, t, len, to) => burst(t, 0.035, 0.06, 'highpass', 8000, 6000, to)],
      taiko: [layer.taiko, (n, t, len, to) => taiko(n.vel, t, to)],
      metal: [layer.tick, (n, t, len, to) => {
        for (const [f, p] of [[2130, 0.08], [3470, 0.05]]) tone('sine', f, f, t, 0.05, p * n.vel, to);
        burst(t, 0.03, 0.13 * n.vel, 'bandpass', 5200, 4200, to, { q: 2 });
      }],
      wood: [layer.tick, (n, t, len, to) => { // a duel's block
        tone('sine', 1040 * about(0.02), 880, t, 0.045, 0.09 * n.vel, to);
        burst(t, 0.012, 0.06 * n.vel, 'bandpass', 2400, 1800, to);
      }],
      click: [layer.tick, (n, t, len, to) => { // something of the Bloom's, three quick clicks of its own pitch
        const f = 1500 + 2600 * rnd();
        for (let k = 0; k < 3; k++) burst(t + k * (0.022 + 0.01 * rnd()), 0.012, 0.05 * n.vel, 'bandpass', f * (1 + k * 0.12), f, to, { q: 6 });
      }],
      heart: [layer.heart, (n, t, len, to) => heart(n.vel, t, to)],
    } };
  }
  /** Note `n` played at the desk by its voice `v`. */
  function play(v, n, t, len) {
    const [to, sing] = desk.voices[v];
    sing(n, t, len, into(to, t, len));
  }
  const desks = [createDesk(), createDesk()];
  let desk = desks[0]; // the one playing

  /** The desk's layers go to `layers` (one not named, silent) from `t`, over `seconds`. */
  function level(layers, t, seconds) {
    for (const [name, g] of Object.entries(desk.layer)) g.gain.setTargetAtTime((layers[name] ?? 0) * BAND[name], t, seconds / 3);
  }
  /** On to the other desk at `t`, playing `layers`; this one fades over `seconds`. */
  function turnOver(layers, t, seconds) {
    desk.all.gain.setTargetAtTime(0, t, seconds / 3);
    desk = desks[desk === desks[0] ? 1 : 0];
    level(layers, t, 0.03);
    desk.all.gain.setTargetAtTime(1, t, 0.01);
    left = t + seconds;
  }

  let plan = null, state = null; // the sector's music, and what is playing of it (null: nothing)
  let next; // what comes in at the next bar (see `set`); undefined: no change
  let last = null; // the ending to play from the next beat, `{ won, side }`
  let fill = null; // a fill asked for ('due') or being played ('on')
  let hurt = false, beat = 0; // your hull nearly gone, and the clock time of your heart's next beat
  let bar = 0, step = 0, at = Infinity; // where the players are, and the clock time of their next step (never, until it starts)
  let ends = 0; // the clock time the last ending is out
  const RINGS = (score.ENDING.beats + 2) * 60 / score.ENDING.bpm; // s one lasts, its last chord rung out
  let left = 0; // and the desk last left
  let under = 0; // s the music before it takes to go out, as the band comes in
  let hasty = false; // whether nothing, asked for, comes on the next beat
  let fresh = false; // a new sector's music was asked for over another's, which has yet to fade

  /** Whether what is asked for is a stage that does not wait for the bar (score.js `now`), not a change within it. */
  const urgent = () => (next === null ? hasty : score.partOf(next).now && !(state?.scene === next.scene && state.stage === next.stage));
  /** What is asked for comes in at this step. */
  function enter() {
    const layers = next ? score.partOf(next).layers : {};
    if (next) ends = 0; // it plays over whatever is left of an ending
    if (state && next && next.scene === state.scene && !urgent()) level(layers, at, STEPPED);
    else {
      turnOver(layers, at, LEFT);
      if (under > 0) for (const [name, g] of Object.entries(desk.layer)) if (!DRUMS.includes(name)) { // in another key: what has notes comes as that one goes
        g.gain.cancelScheduledValues(at);
        g.gain.setTargetAtTime(0, at, 0.01);
        g.gain.setTargetAtTime((layers[name] ?? 0) * BAND[name], at + 0.3 * under, 0.25 * under);
      }
      bar = step = 0;
    }
    state = next;
    next = undefined;
    fresh = false;
  }
  /** The ending is played, all of it queued here; what comes after it waits till it is nearly out. */
  function end() {
    const { bpm, beats } = score.ENDING, dur = 60 / bpm, notes = score.endingFor(plan, last.won, last.side);
    turnOver(Object.fromEntries(notes.map(([, , name]) => [name, 1])), at, ENDED);
    for (const [on, length, , v, n] of notes) play(v, { vel: 0.9, ...n }, at + on * dur, length * dur);
    if (next === undefined) next = state;
    state = last = fill = null;
    step = 0;
    ends = at + RINGS;
    at += beats * dur;
  }
  /** The fill's drums on this step: from the beat after it was asked for to the bar line, and one on it. `entered`: a change came in here. */
  function filling(entered) {
    if (step === 0 && (fill === 'on' || (fill === 'due' && entered))) {
      taiko(1, at, into(fills, at, 0));
      fill = null;
      return;
    }
    if (fill === 'due' && step % 4 === 0) fill = 'on';
    const hard = fill === 'on' ? score.struck(score.FILL, step) : 0;
    if (hard) taiko(hard, at, into(fills, at, 0));
  }
  return {
    /** The sector's music (music.js planMusic), from its first bar at `t`; whatever was playing fades. */
    start(seed, environment, t) {
      plan = planMusic(seed, environment);
      if (state && next === undefined) next = state;
      fresh ||= state !== null;
      state = last = fill = null;
      step = 0;
      at = t + SOON;
    },
    /** What to play from the next bar line, or the next beat if its stage does not wait (score.js `now`). Null: nothing. `over`: the seconds another music still takes to go out; the drums come in over it at once, the rest as it goes. `soon`: nothing, from the next beat. */
    set(to, over = 0, soon = false) { [under, hasty] = [over, soon]; next = same(to, state) && !fresh ? undefined : to; },
    /** The drums fill what is left of the bar. */
    fill() { if (state) fill ??= 'due'; },
    /** The fight is over, `won` or lost to `side`: its ending from the next beat (score.js endingFor), then what is asked for. Nothing playing, there is none, unless `over` other music. */
    end(won, side, over = false) { if (state || over) last = { won, side }; },
    /** Your hull is nearly gone: the band goes under water and your heart is heard, so the warnings and the hits stand clear. */
    hurt(on) {
      if (on === hurt) return;
      hurt = on;
      muffle.frequency.setTargetAtTime(on ? MUFFLED : CLEAR, ctx.currentTime, 0.4);
    },
    /** Queue every note due before `until`. After a stall it goes on from `clock` rather than playing what it missed. */
    run(until, clock) {
      unplug(clock);
      if (at < clock) {
        if (at < clock - LATE) last = fill = null;
        at = clock + SOON;
      }
      while (at < until) {
        if (last && step % 4 === 0) {
          end();
          continue;
        }
        const entering = next !== undefined && (step === 0 || (step % 4 === 0 && urgent()));
        if (entering) enter();
        if (!state) {
          at += SOON;
          continue;
        }
        filling(entering);
        const dur = 60 / score.partOf(state).bpm / 4;
        for (const n of score.scoreAt(plan, state, bar, step)) {
          if ((n.layer === 'heart' && hurt) || (n.layer === 'taiko' && fill === 'on')) continue; // your own heart, and the fill, in their place
          play(n.v, n, at, (n.length ?? 1) * dur);
        }
        if (++step === STEPS) {
          step = 0;
          bar++;
        }
        at += dur;
      }
      if (!hurt || !state) return;
      if (beat < clock) beat = clock + SOON;
      for (; beat < until; beat += HEARTBEAT) {
        const to = into(yours, beat, SECOND);
        heart(1, beat, to);
        heart(0.6, beat + SECOND, to);
      }
    },
    /** Whether by `t` nothing of it is heard, or asked for: its last desk is 26 dB down, and falling. */
    resting: (t) => state === null && !last && next === undefined && t >= ends && t >= left,
    /** Seconds from `t` till the last ending, or one about to begin, is heard out. */
    ending: (t) => (last ? RINGS : Math.max(0, ends - t)),
    /** Each layer's gains, to hear one alone (tests/tools/soundcheck.mjs --layers). */
    layers: Object.fromEntries(Object.keys(BAND).map((name) => [name, desks.map((d) => d.layer[name])])),
  };
}
