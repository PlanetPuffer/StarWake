// The players: one voice for each instrument the score names (score.js), and the conductor that hands them their notes a
// little ahead of the clock, as src/audio/audio.js does now. A change of scene waits for the bar line, and the layers
// fade, so nothing ever cuts.
import { STEPS, planMusic } from '../../../../src/audio/music.js';
import { bpmOf, endingFor, layersOf, scoreAt } from './score.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const LAYERS = ['drone', 'pad', 'choir', 'brass', 'tune', 'strings', 'arp', 'bass', 'kick', 'hat', 'taiko', 'tick', 'heart', 'swarm'];
/** Each layer's own loudness under its scene's (tuned by measuring: see soundcheck.mjs). */
const LEVEL = Object.freeze({ drone: 0.5, pad: 1, choir: 1, brass: 1, tune: 1, strings: 1, arp: 1, bass: 1.5, kick: 0.8, hat: 1, taiko: 0.5, tick: 1, heart: 0.6, swarm: 1 });
const CLEAR = 15000, MUFFLED = 750; // Hz: the band as it is, and with your hull nearly gone

export function createBand(kit, out) {
  const { ctx, tone, burst, shape, about } = kit;
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = CLEAR;
  muffle.connect(out);
  const layer = {};
  for (const name of LAYERS) {
    layer[name] = ctx.createGain();
    layer[name].gain.value = 0;
    layer[name].connect(name === 'heart' ? out : muffle); // your own heart is not muffled
  }
  const through = (type, f, q, to) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q) b.Q.value = q;
    b.connect(to);
    return b;
  };
  const padTone = through('lowpass', 1100, 0, layer.pad), droneTone = through('lowpass', 260, 0.8, layer.drone), stringTone = through('lowpass', 2400, 0.7, layer.strings);
  // An open "ah": the three pitches a throat rings at, so a note is only two oscillators.
  const throat = (to) => {
    const g = ctx.createGain();
    for (const [f, q, level] of [[620, 5, 1], [1080, 7, 0.55], [2650, 9, 0.16]]) {
      const l = ctx.createGain();
      l.gain.value = level;
      g.connect(through('bandpass', f, q, l));
      l.connect(to);
    }
    return g;
  };
  const choirThroat = throat(layer.choir), moanThroat = throat(layer.tune);

  /** Two saws a little apart, rising over `rise` of the note and falling as the next one rises, through `to`: chords that never break. */
  function swell(midi, t, len, peak, rise, to, spread = 8, type = 'sawtooth') {
    for (const d of [-spread, spread]) tone(type, hz(midi), hz(midi), t, len, peak, to, { a: len * rise, rel: len * rise, detune: d });
  }
  /** Brass: the harder it is blown the brighter, so its filter opens as it swells and closes as it dies. */
  function blown(midis, t, len, vel, to, { top = 1250, peak = 0.07, rise = 0.09 } = {}) {
    const f = ctx.createBiquadFilter(), p = f.frequency;
    f.type = 'lowpass';
    f.Q.value = 0.9;
    p.setValueAtTime(180, t);
    p.linearRampToValueAtTime(180 + top * vel, t + rise + 0.06);
    p.exponentialRampToValueAtTime(260, t + len);
    f.connect(to);
    for (const m of midis) for (const d of [-6, 6]) tone('sawtooth', hz(m), hz(m), t, len, peak * vel, f, { a: rise, hold: len * 0.45, detune: d });
  }
  const voices = {
    drone(n, t, len) {
      for (const [m, p] of [[n.midi, 0.05], [n.midi + 12, 0.05], [n.midi + 19, 0.03]]) swell(m, t, len, p, 0.2, droneTone, 5);
    },
    pad(n, t, len) { for (const m of n.midi) swell(m, t, len, 0.022, 0.35, padTone, 7); },
    choir(n, t, len) { for (const m of n.midi) swell(m, t, len, 0.1, 0.22, choirThroat, 11); },
    brasses(n, t, len) { blown(n.midi, t, len, n.vel, layer.brass, { peak: 0.075 }); },
    brass(n, t, len) { blown([n.midi, n.midi + 12], t, len, n.vel, layer.tune, { top: 1100, peak: 0.062, rise: 0.05 }); },
    horn(n, t, len) { blown([n.midi], t, len * 1.05, n.vel * 0.8, layer.tune, { top: 1000, peak: 0.13, rise: 0.08 }); },
    pluck(n, t, len) {
      tone('triangle', hz(n.midi), hz(n.midi), t, 0.2 + len * 0.6, 0.15 * n.vel, layer.tune);
      tone('sawtooth', hz(n.midi), hz(n.midi), t, 0.12, 0.05 * n.vel, stringTone);
    },
    moan(n, t, len) {
      for (const d of [-14, 12]) tone('sawtooth', hz(n.midi), hz(n.to), t, len, 0.12 * n.vel, moanThroat, { a: len * 0.35, hold: len * 0.2, detune: d });
      tone('sine', hz(n.midi), hz(n.to), t, len, 0.07 * n.vel, layer.tune, { a: len * 0.35, hold: len * 0.2 });
    },
    string(n, t) { tone('sawtooth', hz(n.midi), hz(n.midi), t, 0.13, 0.33 * n.vel, stringTone, { a: 0.006, detune: (about(1) - 1) * 6 }); },
    arp(n, t) { tone('triangle', hz(n.midi), hz(n.midi), t, 0.22, 0.09, layer.arp); },
    bass(n, t, len) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(160, t + len);
      f.connect(layer.bass);
      tone('sawtooth', hz(n.midi), hz(n.midi), t, len, 0.16 * n.vel, f);
    },
    kick(n, t) { tone('sine', 130, 42, t, 0.2, 0.5, layer.kick); },
    hat(n, t) { burst(t, 0.035, 0.06, 'highpass', 8000, 6000, layer.hat); },
    /** A great drum: its skin falls onto its note, with a second ring over it (a small speaker plays that one), and the stick. */
    taiko(n, t) {
      const f = 74 * about(0.03), loud = n.vel;
      tone('thump', f * 1.9, f, t, 0.35 + 0.35 * loud, 0.5 * loud, layer.taiko, { slide: 0.07 });
      tone('triangle', f * 3.2, f * 1.6, t, 0.16 + 0.1 * loud, 0.2 * loud, layer.taiko, { slide: 0.05 });
      burst(t, 0.05, 0.22 * loud, 'lowpass', 900 + 1500 * loud, 300, layer.taiko);
    },
    metal(n, t) { for (const [f, p] of [[2130, 0.08], [3470, 0.05]]) tone('sine', f, f, t, 0.05, p * n.vel, layer.tick); burst(t, 0.03, 0.13 * n.vel, 'bandpass', 5200, 4200, layer.tick, { q: 2 }); },
    wood(n, t) { tone('sine', 1040 * about(0.02), 880, t, 0.045, 0.09 * n.vel, layer.tick); burst(t, 0.012, 0.06 * n.vel, 'bandpass', 2400, 1800, layer.tick); },
    heart(n, t) { tone('thump', 78, 44, t, 0.24, 0.42 * n.vel, layer.heart, { a: 0.012, slide: 0.12 }); tone('triangle', 150, 90, t, 0.1, 0.06 * n.vel, layer.heart, { a: 0.01 }); },
    click(n, t) { const f = 1500 + 2600 * kit.rnd(); for (let k = 0; k < 3; k++) burst(t + k * (0.022 + 0.01 * kit.rnd()), 0.012, 0.05 * n.vel, 'bandpass', f * (1 + k * 0.12), f, layer.swarm, { q: 6 }); },
  };

  /** The layers fade to `state`'s from `t`, over `seconds`. */
  function fade(state, t, seconds) {
    const want = state ? layersOf(state) : {};
    for (const name of LAYERS) layer[name].gain.setTargetAtTime((want[name] ?? 0) * LEVEL[name], t, seconds / 3);
  }
  let plan = null, state = null, next = null;
  let bar = 0, step = 0, at = Infinity; // where the conductor is, and the clock time of its next step (never, until it starts)
  return {
    /** The sector's music (see music.js planMusic). */
    setPlan(seed, environment) { plan = planMusic(seed, environment); },
    /** What to play from the next bar line (`now`: from the next beat, for a last stand or a finisher). Null: fall silent. */
    set(to, now = false) { next = { state: to, now }; },
    start(t) { at = t; bar = 0; step = 0; },
    /** Queue every step due before `until`. After a stall it skips to `clock` rather than playing what it missed. */
    run(until, clock = 0) {
      if (at < clock) at = clock + 0.05;
      while (at < until) {
        if (next && (step === 0 || (next.now && step % 4 === 0) || !state)) {
          const fresh = !state || !next.state || next.state.scene !== state.scene;
          state = next.state;
          next = null;
          if (fresh || step !== 0) { bar = 0; step = 0; }
          fade(state, at, fresh ? 0.25 : state ? 1.6 : 0.8);
        }
        const dur = state ? 60 / bpmOf(state) / 4 : 0.05;
        if (state) for (const n of scoreAt(plan, state, bar, step)) voices[n.v](n, at, (n.length ?? 1) * dur);
        if (++step === STEPS) { step = 0; bar++; }
        at += dur;
      }
    },
    /** How the fight ended, played over the band as it falls silent. */
    ending(t, won, side) {
      const dur = 60 / 92;
      state = next = null;
      fade(null, t, 0.5);
      for (const name of ['brass', 'choir', 'drone', 'taiko', 'tune']) layer[name].gain.setTargetAtTime(LEVEL[name], t, 0.02);
      for (const [beat, length, v, midi] of endingFor(plan, won, side)) voices[v]({ midi, vel: 0.9 }, t + 0.05 + beat * dur, length * dur);
    },
    /** Your hull is nearly gone: the band goes under water, so the warnings and your own hits stand clear. */
    hurt(on, t) { muffle.frequency.setTargetAtTime(on ? MUFFLED : CLEAR, t, 0.4); },
    /** Your heart, `beat` a second and a bit apart while you are hurt. */
    heart(t) { layer.heart.gain.setTargetAtTime(1, t, 0.01); voices.heart({ vel: 1 }, t); voices.heart({ vel: 0.6 }, t + 0.24); },
    /** Each layer's gain, to hear one alone (soundcheck.mjs --layers). */
    layers: layer,
  };
}
