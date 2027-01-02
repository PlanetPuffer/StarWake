// The synths' ordinary fight: the approved sample of the synth theme, cut into layers that come and go on one clock, as the orchestra's (orchestra-fight.mjs). Its notes and chords are
// the sample's, four half steps down, so that it stands in the calm pieces' D minor, and at their 104 where it had 106: every piece shares one clock of bars.
// A round is 16 bars, the sample's bars 2 to 17: the tune with its open ending, then over the top and home.
/** Beats in a bar. */
export const BEATS = 4;
const HALF = 8 * BEATS, ROUND = 2 * HALF, WRITTEN = HALF + ROUND + BEATS, DOWN = -4; // beats: half a round before the cut, a round, what rings on; the bar before the first beat
/** Seconds into a stem at beat `b`. */
export const time = (b) => (b + BEATS) * 60 / 104;
export const LENGTH = 62; // s
const SYNTHS = [[0, 73, 2], [2, 78, 1], [3, 76, 1], [4, 71, 3], [7, 69, 0.5], [7.5, 71, 0.5], [8, 73, 2], [10, 81, 1], [11, 80, 1], [12, 76, 4],
  [16, 73, 2], [18, 78, 1], [19, 76, 1], [20, 71, 2], [22, 76, 1], [23, 74, 1], [24, 73, 1.5], [25.5, 74, 0.5], [26, 76, 1], [27, 81, 1], [28, 71, 4]];
const HOME = [...SYNTHS.slice(0, -2), [27, 83, 1], [28, 81, 4]];
// A bar each, as the sample has them: the low note, the pad's notes, the arpeggio's ladder.
const D = [38, [50, 57, 61, 66], [62, 66, 69, 73, 78]], E = [40, [52, 59, 64, 68], [64, 68, 71, 76, 80]], F = [42, [54, 57, 61, 64], [61, 66, 69, 73, 76]], C = [37, [52, 56, 59, 64], [61, 64, 68, 71, 76]];
const G = [32, [52, 56, 59, 64], [64, 68, 71, 76, 80]], S = [28, [52, 57, 59, 64], [64, 69, 71, 76, 81]], A = [33, [52, 57, 61, 64], [64, 69, 73, 76, 81]], B = [35, [54, 57, 62, 66], [62, 66, 69, 73, 78]], DA = [33, [54, 57, 62, 66], [62, 66, 69, 74, 78]];
const BARS = [D, E, F, C, D, G, F, S, D, E, F, C, D, G, B, A];
/** Every bar written, `write(its chord, its first beat, which bar of the round)`: the round's second half, then from its start. */
const bars = (write) => Array.from({ length: WRITTEN / 4 }, (_, n) => { const k = (n + HALF / 4) % BARS.length; return write(BARS[k], n * 4, k); }).flat();
const note = (b, long, midi, v, more) => ({ at: time(b), to: time(b + long), midi: midi + DOWN, v, ...more });

const WALK = [0, 2, 4, 1, 3, 2, 0, 3, 4, 2, 1, 3, 2, 4, 1, 3], HARD = [1, 0.6, 0.7, 0.95, 0.6, 0.7, 0.9, 0.6, 1, 0.6, 0.7, 0.95, 0.6, 0.7, 0.85, 0.75];
/** A bar of the arpeggio; `v` and `open` by how far into the bar. */
const walk = ([, , ladder], from, v, open) => WALK.map((w, n) => note(from + n / 4, 0.2, ladder[w], HARD[n] * v(n / 16), { open: open(n / 16) }));
const chord = ([, notes], b, long, v) => notes.map((midi) => note(b, long, midi, v));
/** Drum hits written out, a letter a sixteenth: X hard, x plain, o soft. */
const beaten = (b, text, kind, v, more) => [...text.replaceAll(' ', '')].flatMap((c, n) => (c === '.' ? [] : [{ at: time(b + n / 4), v: v * { X: 1, x: 0.7, o: 0.42 }[c], kind, ...more }]));
const toms = (hits) => hits.map(([b, midi, v]) => ({ at: time(b), v, kind: 'tom', midi: midi - 2 + DOWN, side: (midi - 45) / 12 }));
/** A tune from beat `from`; every fourth note a hair late, as by hand. */
const sing = (tune, from, v, down = () => 0) => tune.map(([b, midi, long], k) => { const one = note(from + b, long, midi - down(midi, b), v(b)); return { ...one, at: one.at + (k % 4 === 1 ? 0.008 : 0), to: one.to - (long >= 3 ? 0.12 : 0) }; });
const SCALE = [1, 2, 4, 6, 8, 9, 11]; // A major, the sample's
const third = (midi) => { let m = midi, n = 0; while (n < 2) { m--; if (SCALE.includes(m % 12)) n++; } return midi - m; };
// The second voice is there only as the tune goes home.
const SUNG = [[HOME, 0], [SYNTHS, HALF], [HOME, ROUND], [SYNTHS.slice(0, 3), HALF + ROUND]], opens = (k) => 0.4 + 0.45 * Math.sin(Math.PI * k / 16) ** 2;
// Hurt: two low dark voices of the same pad, the lower one sinking through the sample's chords.
const SINKS = [57, 56, 54, 52, 50, 47, 49, 47, 57, 56, 54, 52, 50, 47, 50, 49];

/** What everybody plays: `layer.instrument`. */
export function parts() {
  return {
    'bed.pad': bars((c, b) => chord(c, b, 4, 0.45)), 'bed.bass': bars(([low], b) => note(b, 3.9, low, 0.7)),
    'pulse.bass': bars(([low], b) => [0, 1, 2, 3].map((n) => note(b + n, 0.42, low + 12, n ? 0.5 : 0.62))), 'pulse.softDrums': bars((_, b) => beaten(b, '..o. ..o. ..o. ..o.', 'hat', 0.8, { side: 0.4 })),
    'run.arp': bars((c, b, k) => walk(c, b, () => 0.9, (u) => opens(k + u))),
    'strings.bass': bars(([low], b) => Array.from({ length: 8 }, (_, n) => note(b + n / 2, 0.42, low + ((n === 3 || n === 6) && low < 40 ? 12 : 0), n % 2 ? 0.66 : 0.85))),
    'soft.softDrums': bars((_, b) => [...beaten(b, 'X... .... ..x. ....', 'kick', 0.62), ...beaten(b, '..o. ..o. ..o. ..o.', 'hat', 1.2, { side: 0.4 })]),
    'drums.softDrums': bars((_, b, k) => [...beaten(b, 'X... ..x. ..X. ....', 'kick', 1), ...beaten(b, '.... .... X... ....', 'snare', 0.9), ...beaten(b, 'x.o. x.o. x.o. x.oo', 'hat', 1.9, { side: 0.4 }), ...(k % 8 === 3 ? toms([[b + 3, 47, 0.7], [b + 3.25, 47, 0.6], [b + 3.5, 43, 0.9]]) : [])]),
    // in the brass's place the pad wide open, with two voices an octave over it
    'brass.pad': bars((c, b) => [...chord(c, b, 4, 0.9), ...c[1].slice(1, 3).map((midi) => note(b, 4, midi + 12, 0.4))]),
    'tune.lead': SUNG.flatMap(([tune, from]) => sing(tune, from, (b) => (b < 24 ? 0.9 : 1))),
    'tune.second.lead': SUNG.filter(([tune]) => tune === HOME).flatMap(([tune, from]) => sing(tune, from, (b) => (b < 24 ? 0.6 : 0.75), (m, b) => (b >= 27 ? 5 : third(m)))),
    'heart.softDrums': Array.from({ length: WRITTEN / 2 }, (_, n) => [{ at: time(n * 2), v: 0.5, kind: 'kick' }, { at: time(n * 2) + 0.3, v: 0.36, kind: 'kick' }]).flat(),
    'choir.pad': bars(([, notes], b, k) => [SINKS[k], notes[2]].map((midi) => note(b, 4, midi, 0.7, { dark: 0.45 }))),
    // Played once. The bar before the fight is the sample's first: the arpeggio comes out of nothing, shut, and begins to open; the toms call the bar.
    'lead.arp': walk(D, 0, (u) => 0.3 + 0.6 * u, (u) => 0.1 + 0.35 * u), 'lead.pad': chord(D, 0, 4, 0.4), 'lead.softDrums': toms([[3, 47, 0.5], [3.25, 47, 0.45], [3.5, 43, 0.7]]),
    // The sample's run down the toms: over a bar from beat 16; from 32 over two, and the blow they lead to.
    'fill.softDrums': [...toms([[16, 50, 0.6], [16.5, 50, 0.45], [17, 47, 0.65], [17.5, 47, 0.5], [18, 50, 0.6], [18.5, 47, 0.7], [19, 45, 0.85], [19.5, 40, 1], [19.75, 40, 0.8]]), ...beaten(16, '.... ..o. ..o. oxxX', 'snare', 0.5),
      ...toms([[32, 50, 0.6], [33, 47, 0.6], [34, 45, 0.7], [35, 47, 0.7], [35.25, 47, 0.6], [35.5, 43, 0.9], [36, 50, 0.7], [36.5, 50, 0.55], [37, 47, 0.75], [37.5, 47, 0.6], [38, 50, 0.7], [38.5, 47, 0.8], [39, 45, 0.95], [39.5, 40, 1.1], [39.75, 40, 0.9], [40, 40, 1]]),
      ...beaten(32, '.... .... ..X. ....' + 'X... ..X. X.x. X.XX', 'kick', 0.8), ...beaten(32, '.... .... .... ....' + 'o.o. o.o. oooo xxXX', 'snare', 0.6), { at: time(40), v: 1.2, kind: 'kick' }, { at: time(40), v: 1, kind: 'snare' }],
    // The end, as the sample's: one last blow, and over its two closing chords the arpeggio shuts and is gone. The calm piece's warm low synthesiser holds its D until the calm has come.
    'end.softDrums': [{ at: time(0), v: 1, kind: 'kick' }, ...toms([[0, 40, 0.6]])], 'end.pad': [...chord(DA, 0, 4, 0.9), ...chord(A, 4, 4, 0.55)], 'end.bass': [0, 4].map((b) => note(b, 3.9, A[0], b ? 0.7 : 0.9)),
    'end.arp': [0, 4].flatMap((b) => walk(b ? A : DA, b, (u) => 0.8 - (b / 4 + u) * 0.3, (u) => 0.4 - 0.16 * (b / 4 + u))),
    'hold.warm': [[0, 1, 0.45, 0.6], [1, 7, 0.6, 0.42], [8, 5, 0.42, 0.12]].map(([b, long, v, w]) => ({ at: time(b), to: time(b + long), midi: 50, v, w })),
  };
}
// Each part, as the sample had it: loudness of its loudest stretch, what goes to the hall's tail, its lows cut, how many tenths of a second are louder still. A name: as that part.
export const DESK = {
  'bed.pad': [-9, -7, 130, 23], 'bed.bass': [-9, -60, 40, 23], 'pulse.bass': [-12, -30, 45, 23], 'pulse.softDrums': [-30, -9, 0, 23], 'run.arp': [-9, -12, 170, 23], 'strings.bass': [-7, -60, 40, 23],
  'soft.softDrums': 'drums.softDrums', 'drums.softDrums': [-4, -9, 0, 23], 'brass.pad': [-9, -7, 130, 23], 'tune.lead': [-1, -10, 180, 23], 'tune.second.lead': [-11, -8, 180, 23],
  'heart.softDrums': [-12, -14, 0, 23], 'choir.pad': [-16, -5, 60, 23], 'lead.arp': 'run.arp', 'lead.pad': 'bed.pad', 'lead.softDrums': 'drums.softDrums', 'fill.softDrums': 'drums.softDrums',
  'end.softDrums': 'drums.softDrums', 'end.pad': 'brass.pad', 'end.bass': 'bed.bass', 'end.arp': 'run.arp', 'hold.warm': [-14, -6, 80, 23],
};
// What is cut for the pack: bars. All that has notes goes round in the chords' sixteen, the drums in eight. Not the bass but the arpeggio, which walks from side to side, has two ears.
const ONE = { from: 9, bars: 8, every: 8, loop: true }, TWO = { from: 9, bars: 16, every: 16, loop: true };
export const LAYERS = {
  bed: { ...TWO, kbit: 28 }, pulse: { ...TWO, mono: true, kbit: 18 }, run: { ...TWO, kbit: 36 }, strings: { ...TWO, mono: true, kbit: 24 }, soft: { ...ONE, kbit: 32 }, drums: { ...ONE, rate: 48000, kbit: 56 },
  brass: { ...TWO, kbit: 32 }, tune: { ...TWO, kbit: 40 }, heart: { ...ONE, mono: true, kbit: 16 }, choir: { ...TWO, kbit: 24 },
  lead: { from: 1, bars: 2, kbit: 40 }, fill: { from: 5, bars: 2, rate: 48000, kbit: 48 }, big: { of: 'fill', from: 9, bars: 4, rate: 48000, kbit: 48 }, end: { from: 1, bars: 3, kbit: 40 }, hold: { from: 1, bars: 4, mono: true, kbit: 24 },
};
// Who plays at each level, dB; beside them while hurt; and what is played once, with the bars it takes before the beat it leads to.
export const LEVELS = [
  { bed: 0.6, pulse: 0.6 },
  { bed: 0.5, run: 0.5 },
  { bed: -1.5, run: 2.5, strings: 4.5, soft: 5 },
  { bed: -3, run: 2, strings: 4, soft: -3, drums: 1, brass: 5 },
  { bed: -8, run: 0, strings: 0, soft: -6, drums: 0, brass: 0, tune: 1 },
];
export const HURT = { heart: 5, choir: 5 };
export const TOLD = { levels: LEVELS, hurt: HURT, before: { lead: 1, fill: 1, big: 2 } };
export const LOUD = -18;
