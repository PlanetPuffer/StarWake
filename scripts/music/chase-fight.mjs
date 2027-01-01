// "The chase", an ordinary fight: seven quick beats a bar, two, two and three. Short hard bows, big drums, a driven low string and a growling bass, the
// tune shouted by horns and trombones: the approved sample of that name, in layers that come and go on the one clock (orchestra-fight.mjs says how).
// Two bars of seven fill one bar of the clock, so the beat is its fourteenth, 2.5% quicker than the sample's; and it stands in D minor, the calm
// pieces' key, a tone under the sample's. Written here in the sample's own E minor, and set down at the end.
const SEVEN = 7, KEY = -2;
/** Beats in a bar of the clock. */
export const BEATS = 14;
const ROUND = 8 * BEATS, WRITTEN = ROUND * 3 + BEATS; // the bar before the first beat is for what starts ahead of it
/** Seconds into a stem at beat `b`. */
export const time = (b) => (b + BEATS) * (30 / 13) / BEATS;
export const LENGTH = 62; // s

// A bar of seven each: the low note and the chord.
const N = [28, [4, 7, 11]], A = [33, [9, 0, 4]], D = [26, [2, 6, 9]], G = [31, [7, 11, 2]], C = [24, [0, 4, 7]], F = [30, [6, 9, 2]];
const CHORDS = [N, A, D, G, N, C, F, N, N, A, D, G, C, D, G, N], PHRASE = 8 * SEVEN;
// A fifth up, half way back, a step on; then all of it a step lower. The second time it does not come down.
const CHASE = [[0, 64, 2], [2, 71, 2], [4, 67, 3], [7, 69, 7], [14, 62, 2], [16, 69, 2], [18, 66, 3], [21, 67, 7], [28, 64, 2], [30, 71, 2], [32, 74, 3], [35, 72, 4], [39, 71, 3], [42, 67, 2], [44, 69, 2], [46, 66, 3], [49, 64, 7]];
const HOME = [...CHASE.slice(0, 10), [32, 76, 3], [35, 74, 4], [39, 72, 3], [42, 71, 2], [44, 72, 2], [46, 74, 3], [49, 76, 7]];
const SINKS = [59, 57, 57, 55, 55, 52, 50, 47, 59, 57, 57, 55, 55, 54, 50, 52]; // the low voices, a note a bar

const up = (root, low) => { let m = root; while (m < low) m += 12; return m; };
const near = (tones, midi) => { for (let d = 0; d < 7; d++) for (const m of [midi - d, midi + d]) if (tones.includes(((m % 12) + 12) % 12)) return m; return midi; };
const chordAt = (b) => CHORDS[Math.floor(b / SEVEN) % CHORDS.length];
/** What `write(beat of its start, low note, chord, its place in the phrase of eight)` gives for every bar of seven. */
const bars = (write, from = 0, to = WRITTEN) => Array.from({ length: (to - from) / SEVEN }, (_, n) => from + n * SEVEN).flatMap((b) => write(b, ...chordAt(b), (b / SEVEN) % 8));
const rises = (from, to, a, z) => (b) => a + (z - a) * (b - from) / (to - from);

// The driven string, in half beats: the hand comes off on two, two and three. It pushes for a bar and runs up its hook in the next, where the
// tune mostly holds (the sample keeps the hook for where there is no tune). Over a major chord the hook is in its key: here the tune and its harmony sound with it.
const PUSH = [[0, 0, 1], [2, 0], [3, 0], [4, 0, 1], [6, 0], [7, 0], [8, 0, 1], [10, 0], [11, 0], [12, 0], [13, 0]];
const hook = (third, fifth, last) => [[0, 0, 1], [2, 0], [3, 0], [4, third, 1], [6, 0], [7, 0], [8, fifth, 1], [10, 0], [11, 0], [12, last]];
const HOOKS = new Map([[N, hook(3, 5, 1)], [A, hook(3, 5, 2)], [G, hook(4, 5, 2)], [C, hook(4, 7, 2)], [D, hook(4, 7, 2)]]);
const driven = (pattern, b, root, v) => pattern.map(([s, rise, power], k) => ({ at: time(b + s / 2), to: time(b + ((pattern[k + 1]?.[0] ?? 14) - (power ? 0.25 : 0.1)) / 2), midi: up(root, 28) + rise, v: (power ? 1 : 0.72) * v, short: power ? 0.25 : 0.85, power }));
const GUT = [[0, 1.4, 1], [2, 0.8, 0.85], [3.5, 0.45, 0.6], [4, 1.3, 1], [5.5, 0.4, 0.6], [6, 0.8, 0.8]];
const gut = (b, root, v) => GUT.map(([s, long, loud], k) => ({ at: time(b + s), to: time(b + s + long), midi: up(root, 26) + (k === 5 && up(root, 26) < 33 ? 12 : 0), v: v * loud }));
// Short bows: one a beat below, pairs and runs above.
const LOW = [[0, 0, 1], [1, 0, 0.6], [2, 7, 0.95], [3, 0, 0.6], [4, 10, 1], [5, 5, 0.65], [6, 2, 0.7]], HIGH = [[0, 0, 1], [0.5, 0, 0.5], [1, 0, 0.6], [2, 4, 0.95], [2.5, 4, 0.5], [3, 0, 0.6], [4, 8, 1], [5, 4, 0.7], [5.5, 4, 0.5], [6, 0, 0.75]];
const bowed = (home, pattern, v) => (b, root, tones) => pattern.map(([s, step, hard]) => ({ at: time(b + s), to: time(b + s + 0.55), midi: near(tones, home + step), v: hard * (typeof v === 'number' ? v : v(b + s)), w: 0.5 }));
/** The tune `down` semitones lower, or a part under it, a phrase each time. */
const shout = (down, v, harmony) => Array.from({ length: Math.floor(WRITTEN / PHRASE) + 1 }, (_, n) => (n % 2 ? HOME : CHASE).filter(([b]) => b + n * PHRASE < WRITTEN).map(([b, midi, long], k) => {
  const at = b + n * PHRASE;
  return { at: time(at), to: time(at + long) - (long >= 7 ? 0.14 : long > 3 ? 0.03 : 0.055), midi: harmony ? near(chordAt(at)[1], midi - down - 3) : midi - down, v: v * (k % 3 === 0 ? 1 : 0.94), w: v * (long >= 7 ? 1.12 : 0.95) };
}));
const long = (home, v) => bars((b, root, tones) => [{ at: time(b), to: time(b + SEVEN) - 0.02, midi: near(tones, home), v, w: v }]);
const stabs = (low) => bars((b, root, tones) => [0, 5.5].map((s) => ({ at: time(b + s), to: time(b + s + (s ? 1.2 : 0.6)), midi: near(tones, low), v: 0.85, w: 0.8 })));

const beat = (b, kind, text, v = 1) => [...text.replace(/ /g, '')].flatMap((c, n) => (c === '.' ? [] : [{ at: time(b + n / 2), kind, v: v * { X: 1, x: 0.72, o: 0.42 }[c] }]));
const inTurn = (...hits) => hits.flat().sort((a, b) => a.at - b.at);
const GREAT = bars((b, root, tones, n) => beat(b, 'great', n % 2 ? 'X... X... X..X ..' : 'X... X... X... ..', 0.95));
const SOFT = bars((b, root, tones, n) => inTurn(beat(b, 'rim', 'x.oo x.oo x.oo xo', 0.75), beat(b, 'war', n % 4 === 3 ? '..x. ..x. ..xx xx' : '..x. ..xo ..x. x.', 0.95)));
const DRUMS = inTurn(GREAT, bars((b, root, tones, n) => (n % 4 === 3 ? beat(b, 'war', '.... .... .... XX', 0.95) : [])));
const swell = (b, v, lasts) => ({ at: time(b) - lasts, v, kind: 'swell', long: lasts });
/** When the great drums are hit: the low parts make way, as the sample's glue made them. */
export const blows = GREAT.map(({ at }) => at);

// Struck together: [beat, how far over the key, seconds]. The way in to the tune is the sample's.
const STOP = [[133, 0, 0.16], [135, 0, 0.16], [137, 3, 0.16]], LAST = [[0, 0, 0.16], [2, 0, 0.16], [4, 0, 0.16], [7, 0, 1.3]];
const struck = (hits, low, v = 1) => hits.map(([b, rise, lasts]) => ({ at: time(b), to: time(b) + (lasts > 1 ? 1.5 : 0.22), midi: near(N[1], low) + rise, v, w: v }));
const nipped = (hits, midi) => hits.map(([b, rise]) => ({ at: time(b), to: time(b) + 0.3, midi: midi + rise, v: 1, w: 0.5 }));
const both = (hits, v = 1) => hits.flatMap(([b]) => ['great', 'war'].map((kind) => ({ at: time(b), kind, v })));
/** One note that stays: the same bow to its end, ever softer. */
const stays = (midi) => [[0, 4, 0.45, 0.6], [4, 24, 0.6, 0.42], [28, 18, 0.42, 0.12]].map(([b, lasts, v, w]) => ({ at: time(b), to: time(b + lasts), midi, v, w }));

const inKey = (x) => (Array.isArray(x) ? x.map(inKey) : 'at' in x ? ('midi' in x ? { ...x, midi: x.midi + KEY } : x) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, inKey(v)])));
/** What everybody plays: `layer.instrument`. */
export function parts() {
  const nearer = rises(0, BEATS, 0.3, 0.85);
  return inKey({
    // made for this, the sample has no held chords: the growl's lowest note, cellos and far horns on the bar's chord
    'bed.growl': bars((b, root) => [{ at: time(b), to: time(b + SEVEN) - 0.06, midi: up(root, 26), v: 0.4 }]), 'bed.cellos': { held: [long(43, 0.45), long(52, 0.4)] }, 'bed.horns': [long(55, 0.39)],
    'pulse.riff': bars((b, root) => [0, 2, 4].map((s) => ({ at: time(b + s), to: time(b + s) + 0.13, midi: up(root, 28), v: s ? 0.5 : 0.62, short: 0.85 }))), 'pulse.drums': bars((b) => beat(b, 'rim', 'x... x... x... ..', 0.35)),
    'run.riff': bars((b, root, tones, n) => driven(n % 2 ? HOOKS.get(chordAt(b)) : PUSH, b, root, 0.85)), 'run.shaker': bars((b) => [...'X.o.X.o.X.ooX.'].flatMap((c, n) => (c === '.' ? [] : [{ at: time(b + n / 2), v: 0.8 * (c === 'X' ? 1 : 0.5) }]))),
    'strings.growl': bars((b, root) => gut(b, root, 0.9)), 'strings.cellos': { short: [bars(bowed(43, LOW, 0.9))] }, 'strings.violins': { short: [bars(bowed(67, HIGH, 0.9))] },
    'soft.drums': SOFT, 'drums.drums': DRUMS, 'sample.drums': inTurn(DRUMS, SOFT),
    'drums.metal': Array.from({ length: 6 }, (_, n) => n * PHRASE).flatMap((b) => [{ at: time(b), v: b % ROUND ? 0.75 : 1, kind: 'gong' }, swell(b + PHRASE, 0.7, 1.4)]),
    'brass.tubas': [bars((b, root) => [{ at: time(b), to: time(b + 3.6), midi: up(root, 33), v: 0.85, w: 0.72 }, { at: time(b + 4), to: time(b + 6.6), midi: up(root, 33), v: 0.8, w: 0.77 }])], 'brass.trombones': [stabs(52), stabs(47), stabs(59)],
    // the tune as its last time in the sample: horns, trombones under and violins over them, a part between, and the quick bows high up
    'tune.horns': shout(0, 1), 'tune.trombones': shout(12, 1), 'tune.violins': { held: shout(-12, 0.95), short: [bars(bowed(79, HIGH, 0.9))] }, 'tune.under.trombones': shout(12, 0.8, true),
    // hurt: a heart on two of the seven, and low voices that sink
    'heart.drums': bars((b) => [{ at: time(b), v: 0.5, kind: 'great' }, { at: time(b + 2), v: 0.36, kind: 'great' }]), 'choir.choir': [bars((b) => [{ at: time(b), to: time(b + SEVEN) - 0.02, midi: SINKS[(b / SEVEN) % SINKS.length], v: 0.7, w: 0.6 }])],
    // Played once. The bar before the fight: the string and the cellos come nearer, and a cymbal draws up to it.
    'lead.riff': [0, SEVEN].flatMap((b) => driven(HOOKS.get(N), b, N[0], 1)).map((n, k, all) => ({ ...n, v: n.v * (0.3 + 0.55 * k / all.length) })), 'lead.cellos': { short: [bars(bowed(43, LOW, nearer), 0, BEATS)] },
    'lead.drums': inTurn(beat(0, 'rim', 'x.o. x.o. x.oo x.', 0.35), beat(SEVEN, 'rim', 'x.oo x.oo x.oo xo', 0.5), beat(SEVEN, 'great', 'x... x... x... ..', 0.5)), 'lead.metal': [swell(BEATS, 0.5, 2.1)],
    // A hard fill of a bar from beat 56; from 112 two bars, the last half of which is three struck chords, and the blow they lead to.
    'fill.drums': inTurn(beat(56, 'great', 'X... X... X..X ..' + 'X... X... X.X. X.', 0.85), beat(56, 'war', '..x. ..x. ..xx XX' + 'o.oo o.ox x.xx XX', 0.85),
      beat(112, 'great', 'X... X... X... ..' + 'X... X... X..X ..' + 'X... X... X.X. X.', 0.9), beat(112, 'war', '..x. ..x. ..xx XX' + '..x. ..xo ..xx XX' + 'o.oo o.ox x.xx XX', 0.9), both(STOP), { at: time(140), v: 1.2, kind: 'great' }, { at: time(140) + 0.02, v: 1, kind: 'war' }),
    'fill.metal': [swell(70, 0.6, 1.4), swell(140, 1.2, 2.3), { at: time(140), v: 1.3, kind: 'gong' }], 'fill.trombones': [struck(STOP, 52), struck(STOP, 47), struck(STOP, 59)],
    // The end: struck three times and once more, let ring, and a cello that holds its D until the calm has come.
    'end.drums': both(LAST), 'end.metal': [{ at: time(SEVEN), v: 1.3, kind: 'gong' }], 'end.riff': LAST.map(([b, , lasts]) => ({ at: time(b), to: time(b) + (lasts > 1 ? 1.5 : 0.2), midi: 28, v: 1, short: lasts > 1 ? 0 : 0.3, power: 1 })),
    'end.growl': LAST.map(([b, , lasts]) => ({ at: time(b), to: time(b) + (lasts > 1 ? 1.5 : 0.25), midi: 28, v: 1 })), 'end.trombones': [struck(LAST, 52), struck(LAST, 47), struck(LAST, 59)],
    'end.cellos': { short: [nipped(LAST, 40)] }, 'end.violins': { short: [nipped(LAST, 64), nipped(LAST, 76)] }, 'hold.cellos': { held: [stays(52)] },
  });
}
// Each part: loudness of its loudest stretch, what goes to the hall's tail, its lows cut, how many tenths of a second are louder still. A name: as that part.
// The sample's own, for who plays in it; the string, the growl and the shaker are close by, nearly dry.
export const DESK = {
  'bed.growl': [-17, -24, 34, 23], 'bed.cellos': [-16, -8, 90, 23], 'bed.horns': [-15, -7, 130, 23], 'pulse.riff': [-15, -18, 75, 23], 'pulse.drums': [-21, -12, 32, 23],
  'run.riff': [-7, -22, 75, 23], 'run.shaker': [-18.5, -22, 2500, 23], 'strings.growl': [-11, -30, 34, 23], 'strings.cellos': [-8, -14, 90, 23], 'strings.violins': [-9, -12, 220, 23],
  'sample.drums': [-5, -13, 32, 23], 'soft.drums': 'sample.drums', 'drums.drums': 'sample.drums', 'drums.metal': [-14, -9, 200, 23], 'brass.tubas': [-11, -13, 45, 23], 'brass.trombones': [-10, -11, 90, 23],
  'tune.horns': [-2, -9, 130, 23], 'tune.trombones': [-2, -11, 90, 23], 'tune.violins': [-7, -9, 300, 23], 'tune.under.trombones': [-10, -11, 90, 23], 'heart.drums': [-12, -14, 0, 23], 'choir.choir': [-19, -2, 100, 23],
  'lead.riff': 'run.riff', 'lead.cellos': 'strings.cellos', 'lead.drums': 'sample.drums', 'lead.metal': 'drums.metal', 'fill.drums': [-4, -12, 32, 16], 'fill.metal': [-11, -9, 200, 16], 'fill.trombones': 'brass.trombones',
  'end.drums': 'sample.drums', 'end.metal': 'drums.metal', 'end.riff': 'run.riff', 'end.growl': 'strings.growl', 'end.trombones': 'brass.trombones', 'end.cellos': 'strings.cellos', 'end.violins': 'strings.violins', 'hold.cellos': [-7, -8, 80, 23],
};
export const DUCKS = { 'strings.growl': 0.4, 'run.riff': 0.25, 'brass.tubas': 0.4 };
// How near each sits.
const DRY = { horns: 0.9, trombones: 0.95, tubas: 0.9, drums: 1, metal: 0.6, cellos: 1, violins: 1, choir: 0.35 };
export const NEAR = Object.fromEntries(Object.keys(DESK).map((part) => [part, DRY[part.split('.').at(-1)]]).filter(([, dry]) => dry));
// What is cut for the pack: bars of the clock. What a machine or a drum plays the same each time goes round in eight, and so does all else here, for that is
// both phrases. The string is two hands, one in each ear; the soft drums and the low choir are in one place instead.
const ONE = { from: 9, bars: 8, every: 8, loop: true };
export const LAYERS = {
  bed: { ...ONE, kbit: 28 }, pulse: { ...ONE, mono: true, kbit: 18 }, run: { ...ONE, kbit: 40 }, strings: { ...ONE, kbit: 40 }, soft: { ...ONE, mono: true, kbit: 24 }, drums: { ...ONE, rate: 48000, kbit: 56 },
  brass: { ...ONE, kbit: 36 }, tune: { ...ONE, kbit: 48 }, heart: { ...ONE, mono: true, kbit: 16 }, choir: { ...ONE, mono: true, kbit: 18 },
  lead: { from: 1, bars: 2, kbit: 40 }, fill: { from: 5, bars: 2, rate: 48000, kbit: 48 }, big: { of: 'fill', from: 9, bars: 4, rate: 48000, kbit: 48 }, end: { from: 1, bars: 3, kbit: 40 }, hold: { from: 1, bars: 4, mono: true, kbit: 24 },
};
// Who plays at each level, dB; beside them while hurt; and what is played once, with the bars it takes before the beat it leads to.
export const LEVELS = [
  { bed: 2, pulse: 5 },
  { bed: -2, run: 1 },
  { bed: -4, run: 1.5, strings: 0.5, soft: 2 },
  { bed: -6, run: 3, strings: 2.5, soft: 3.5, drums: 4.5, brass: 4.5 },
  { bed: -8, run: 1, strings: 0.5, soft: 2, drums: 3, brass: 1.5, tune: -1 },
];
export const HURT = { heart: 8, choir: 5 };
export const TOLD = { levels: LEVELS, hurt: HURT, before: { lead: 1, fill: 1, big: 2 } };
export const LOUD = -18;
