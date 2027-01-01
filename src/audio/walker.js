// A planet's great walker's sounds (docs/superpowers/specs/2026-12-24-planet-fights-design.md): entries of sounds.js. When
// each is heard is walkerear.js's. Every warning climbs or ticks through the `seconds` of its tell and ends as the attack comes.

export const WALKER_SOUNDS = Object.freeze({
  /** One of its feet coming down: a low knock through the ground, and the leg taking the weight. */
  walkerStep: { bus: 'ships', takes: 0, dur: 0.9, gap: 0.12, play(k, t, out) {
    k.tone('thump', 62, 30, t, 0.5, 0.4, out, { slide: 0.2 });
    k.burst(t, 0.35, 0.16, 'lowpass', 420, 90, out);
    k.burst(t + 0.12, 0.7, 0.03, 'bandpass', 300, 190, out, { q: 5, a: 0.2 }); } },
  /** It turns on you: its whole body swinging round on its motors, and a low horn. */
  walkerWakes: { bus: 'warn', takes: 0, dur: 1.82, duck: 'warn', hold: 1, play(k, t, out) {
    k.buzz('sawtooth', 58, 58, 1.01, 0.6, t, 1.3, 0.12, out, { a: 0.12 });
    k.buzz('sawtooth', 87, 87, 1.01, 0.6, t + 0.1, 1.2, 0.07, out, { a: 0.12 });
    k.burst(t + 0.2, 1.6, 0.1, 'bandpass', 260, 620, out, { q: 3, a: 0.7 }); } },
  /** Its great gun following you: a motor's whine climbing, with a tick to every lamp along the barrel. */
  walkerLays: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.tone('sawtooth', 120, 480, t, seconds, 0.05, out, { a: seconds * 0.8 });
    k.tone('sine', 240, 960, t, seconds, 0.06, out, { a: seconds * 0.8 });
    for (let i = 0; i < 6; i++) k.tone('square', 700, 700, t + (seconds * i) / 6, 0.04, 0.03, out); } },
  /** It has stopped following: two hard pips, the time to be out of its line. */
  walkerStops: { bus: 'warn', takes: 0, dur: 0.24, play(k, t, out) {
    for (const at of [0, 0.12]) { k.tone('square', 1250, 1250, t + at, 0.08, 0.05, out); k.tone('sine', 2500, 2500, t + at, 0.08, 0.03, out); } } },
  /** The great gun: a blow in the chest, the crack over it, and the roar going away over the ground. */
  walkerShot: { bus: 'guns', takes: 0, dur: 2.4, play(k, t, out) {
    k.tone('thump', 96, 26, t, 0.9, 0.6, out, { slide: 0.3 });
    k.burst(t, 0.12, 0.42, 'bandpass', 2200, 700, out, { q: 0.6 });
    k.burst(t + 0.03, 2.3, 0.24, 'lowpass', 900, 90, out, { a: 0.02 }); } },
  /** The shutters over its great gun's mouth clattering open, and what is behind them heating. */
  walkerShutters: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.5, play(k, t, out, seconds) {
    for (let i = 0; i < 5; i++) k.clang(360 + 60 * i, t + i * 0.07, 0.12, 0.06, out);
    k.burst(t, seconds, 0.12, 'bandpass', 400, 3200, out, { q: 2, a: seconds * 0.85 }); } },
  /** Its cone of small rounds: one wide tearing blast. */
  walkerCone: { bus: 'guns', takes: 0, dur: 1, play(k, t, out) {
    k.tone('thump', 140, 44, t, 0.4, 0.4, out, { slide: 0.14 });
    for (let i = 0; i < 6; i++) k.burst(t + i * 0.018, 0.1, 0.2, 'bandpass', 2600 - 220 * i, 700, out, { q: 0.8 });
    k.burst(t + 0.08, 0.9, 0.12, 'bandpass', 1100, 260, out, { a: 0.05 }); } },
  /** Two of its turrets firing together. */
  walkerGuns: { bus: 'guns', takes: 0, dur: 0.18, gap: 0.05, play(k, t, out) {
    k.tone('thump', 190, 70, t, 0.16, 0.22, out, { slide: 0.07 });
    k.burst(t, 0.12, 0.16, 'bandpass', 1700, 600, out, { q: 0.9 }); } },
  /** The Keep turns on you: the great bell in its tower, struck twice, and its flak ring grinding round under it. */
  walkerTolls: { bus: 'warn', takes: 0, dur: 2.5, duck: 'warn', hold: 1, play(k, t, out) {
    for (const at of [0, 0.72]) {
      for (const [f, v, d] of [[98, 0.2, 1.7], [196, 0.12, 1.4], [235, 0.09, 1.1], [294, 0.06, 0.8], [523, 0.05, 0.4]]) k.tone('sine', f, f * 0.997, t + at, d, v, out);
      k.burst(t + at, 0.05, 0.16, 'bandpass', 1900, 900, out, { q: 1.2 });
    }
    k.burst(t + 0.1, 1.5, 0.08, 'bandpass', 210, 460, out, { q: 5, a: 0.4 }); } },
  /** A ring laid where you are going, closing: quick ticks, closer and closer. */
  walkerFinds: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.3, play(k, t, out, seconds) {
    for (let i = 0; i < 7; i++) k.tone('square', 880 + 70 * i, 880 + 70 * i, t + seconds * (1 - (1 - i / 7) ** 1.7), 0.035, 0.032, out); } },
  /** The Keep's flak: two fat barrels, short and hollow. */
  walkerFlak: { bus: 'guns', takes: 0, dur: 0.52, gap: 0.05, play(k, t, out) {
    for (const at of [0, 0.07]) k.tone('thump', 150, 48, t + at, 0.26, 0.3, out, { slide: 0.12 });
    k.burst(t, 0.5, 0.2, 'bandpass', 1300, 320, out, { q: 0.8 }); } },
  /** The plates of its crown parting, one after another, and what is under them lit. */
  walkerCrown: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.7, play(k, t, out, seconds) {
    for (let i = 0; i < 5; i++) k.clang(190 + 38 * i, t + i * seconds * 0.13, 0.35, 0.09, out);
    k.tone('triangle', 220, 660, t + seconds * 0.4, seconds * 0.6, 0.09, out, { a: seconds * 0.5 }); } },
  /** A missile up out of it. */
  walkerSends: { bus: 'guns', takes: 0, dur: 0.8, gap: 0.06, play(k, t, out) {
    k.tone('thump', 130, 60, t, 0.18, 0.22, out, { slide: 0.1 });
    k.burst(t, 0.8, 0.16, 'bandpass', 700, 2600, out, { q: 1.2, a: 0.06 }); } },
  /** All its guns laid level together, before they swing: five locks closing round it over a whirr that climbs. */
  walkerWinds: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.buzz('sawtooth', 70, 210, 1.012, 0.7, t, seconds, 0.09, out, { a: seconds * 0.8 });
    k.burst(t, seconds, 0.1, 'bandpass', 300, 1500, out, { q: 4, a: seconds * 0.8 });
    for (let i = 0; i < 5; i++) k.clang(420, t + seconds * (0.12 + 0.16 * i), 0.1, 0.08, out); } },
  /** One volley of them as they swing. */
  walkerWheel: { bus: 'guns', takes: 0, dur: 0.14, gap: 0.05, play(k, t, out) {
    k.tone('thump', 240, 96, t, 0.12, 0.17, out, { slide: 0.05 });
    k.burst(t, 0.1, 0.11, 'bandpass', 2300, 900, out, { q: 0.9 }); } },
  /** The gantry turns on you: its beam gun's carriage thrown over from one end of its rail to the other, and its motors' chord. */
  walkerRails: { bus: 'warn', takes: 0, dur: 2.1, duck: 'warn', hold: 1, play(k, t, out) {
    k.burst(t, 0.9, 0.12, 'bandpass', 380, 1300, out, { q: 5, a: 0.5 });
    k.clang(150, t + 0.92, 0.5, 0.16, out);
    k.tone('thump', 84, 34, t + 0.92, 0.4, 0.3, out, { slide: 0.16 });
    for (const [f, v] of [[110, 0.09], [165, 0.07], [233, 0.05]]) k.buzz('sawtooth', f, f, 1.008, 0.6, t + 0.95, 1.1, v, out, { a: 0.08 }); } },
  /** Its beam gun charging: a lamp a step along its rail, and a note under them that climbs until the beam. */
  walkerCharges: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.buzz('sawtooth', 65, 262, 1.01, 0.8, t, seconds, 0.09, out, { a: seconds * 0.85 });
    k.tone('sine', 520, 1560, t, seconds, 0.05, out, { a: seconds * 0.85 });
    for (let i = 0; i < 6; i++) k.tone('triangle', 620 + 90 * i, 620 + 90 * i, t + (seconds * i) / 6, 0.09, 0.07, out); } },
  /** The beam going across: a crack, and a tearing roar for as long as it burns. */
  walkerSweeps: { bus: 'guns', takes: 0, dur: 1.7, play(k, t, out) {
    k.tone('thump', 120, 30, t, 0.6, 0.45, out, { slide: 0.2 });
    k.burst(t, 0.1, 0.34, 'bandpass', 2600, 900, out, { q: 0.7 });
    k.buzz('sawtooth', 148, 82, 1.02, 0.9, t, 1.25, 0.2, out, { a: 0.03 });
    k.burst(t + 0.02, 1.6, 0.2, 'bandpass', 1500, 380, out, { q: 0.7, a: 0.04 }); } },
  /** The mouths of its belly lighting one after another over you, and what is behind them. */
  walkerBelly: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.6, play(k, t, out, seconds) {
    for (let i = 0; i < 9; i++) k.clang(250 + 24 * i, t + (seconds * 0.8 * i) / 9, 0.1, 0.06, out);
    k.burst(t, seconds, 0.12, 'lowpass', 160, 900, out, { a: seconds * 0.85 }); } },
  /** Its curtain: fire falling in a sheet, and beating on the ground. */
  walkerPours: { bus: 'blasts', takes: 0, dur: 1.7, play(k, t, out) {
    k.burst(t, 1.7, 0.3, 'lowpass', 1500, 260, out, { a: 0.08 });
    k.burst(t + 0.05, 1.3, 0.12, 'bandpass', 2400, 1100, out, { q: 0.8, a: 0.1 });
    for (let i = 0; i < 5; i++) k.tone('thump', 90, 42, t + 0.1 + i * 0.2, 0.24, 0.16, out, { slide: 0.1 }); } },
  /** The doors of its rack up, and ten noses lit. */
  walkerRacks: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.4, play(k, t, out, seconds) {
    for (const at of [0, 0.14]) k.clang(300, t + at, 0.2, 0.09, out);
    for (let i = 0; i < 5; i++) k.tone('square', 980, 980, t + seconds * (0.4 + 0.143 * i), 0.04, 0.03, out); } },
  /** One rocket of the ten. */
  walkerRocket: { bus: 'guns', takes: 0, dur: 0.5, gap: 0.04, play(k, t, out) {
    k.tone('thump', 170, 70, t, 0.12, 0.14, out, { slide: 0.06 });
    k.burst(t, 0.5, 0.13, 'bandpass', 1900, 700, out, { q: 0.9, a: 0.01 }); } },
  /** One of its guns shot out: its rounds going up on the pier under it. */
  walkerGunOut: { bus: 'blasts', takes: 0, dur: 0.92, play(k, t, out) {
    k.tone('thump', 120, 40, t, 0.4, 0.34, out, { slide: 0.16 });
    k.burst(t, 0.9, 0.26, 'bandpass', 1500, 260, out, { q: 0.7 });
    for (let i = 0; i < 4; i++) k.burst(t + 0.12 + 0.09 * i, 0.06, 0.13, 'bandpass', 2600 - 300 * i, 1200, out, { q: 1.4 });
    k.clang(310, t + 0.05, 0.4, 0.09, out); } },
  /** A foot drawn up to stamp: the leg's metal straining, higher and higher. */
  walkerLifts: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.6, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.24, 'bandpass', 170, 640, out, { q: 7, a: seconds * 0.7 });
    k.buzz('sawtooth', 46, 104, 1.02, 0.8, t, seconds, 0.09, out, { a: seconds * 0.7 }); } },
  /** It stamps: the ground struck, and the stones it throws out all round. */
  walkerStamps: { bus: 'blasts', takes: 0, dur: 1.9, play(k, t, out) {
    k.tone('thump', 74, 22, t, 1.1, 0.65, out, { slide: 0.3 });
    k.burst(t, 0.3, 0.4, 'lowpass', 900, 120, out);
    k.burst(t + 0.08, 1.8, 0.18, 'bandpass', 520, 1500, out, { q: 0.6, a: 0.25 }); } },
  /** Two hatches on its back thrown open. */
  walkerHatches: { bus: 'warn', takes: 0, dur: 0.48, play(k, t, out) {
    for (const at of [0, 0.16]) { k.clang(250, t + at, 0.3, 0.12, out); k.burst(t + at, 0.08, 0.18, 'bandpass', 900, 400, out, { q: 2 }); } } },
  /** Its open core about to let its fire out: a hiss climbing to a scream. */
  walkerSwells: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.2, 'bandpass', 500, 5200, out, { q: 3, a: seconds * 0.9 });
    k.tone('sine', 180, 1080, t, seconds, 0.07, out, { a: seconds * 0.9 }); } },
  /** And out it comes. */
  walkerVents: { bus: 'blasts', takes: 0, dur: 1.5, play(k, t, out) {
    k.tone('thump', 110, 36, t, 0.6, 0.4, out, { slide: 0.2 });
    k.burst(t, 1.5, 0.36, 'bandpass', 1300, 260, out, { q: 0.5, a: 0.03 }); } },
  /** A knee shot out: the joint cracks, and the leg folds under it. */
  walkerKnee: { bus: 'blasts', takes: 0, dur: 1.58, play(k, t, out) {
    k.burst(t, 0.1, 0.4, 'bandpass', 2400, 800, out, { q: 0.8 });
    k.clang(176, t, 0.7, 0.18, out);
    k.clang(262, t + 0.05, 0.5, 0.1, out);
    k.burst(t + 0.15, 1.4, 0.18, 'bandpass', 520, 120, out, { q: 5, a: 0.2 });
    k.tone('thump', 80, 32, t + 0.55, 0.5, 0.34, out, { slide: 0.2 }); } },
  /** Its house falling open: plates sliding, and the core's hum let out. */
  walkerOpens: { bus: 'blasts', takes: 0, dur: 2.12, duck: 'blow', hold: 1, play(k, t, out) {
    for (let i = 0; i < 3; i++) k.clang(210 - 24 * i, t + 0.3 * i, 0.5, 0.12, out);
    k.burst(t, 1.4, 0.14, 'bandpass', 240, 520, out, { q: 4, a: 0.5 });
    k.tone('triangle', 110, 165, t + 0.5, 1.6, 0.12, out, { a: 0.6 });
    k.tone('sine', 330, 495, t + 0.5, 1.6, 0.07, out, { a: 0.6 }); } },
  /** It falls, `seconds` from its core going to the ground: every joint groaning, then all of it coming down. */
  walkerFalls: { bus: 'blasts', takes: 1, dur: (seconds) => seconds + 2.53, duck: 'blow', hold: 1.5, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.3, 'bandpass', 640, 110, out, { q: 6, a: 0.3 });
    k.buzz('sawtooth', 92, 34, 1.02, 0.9, t, seconds, 0.13, out, { a: 0.3 });
    k.tone('thump', 84, 20, t + seconds, 1.4, 0.7, out, { slide: 0.4 });
    k.burst(t + seconds, 2.5, 0.42, 'lowpass', 1100, 70, out);
    for (let i = 0; i < 4; i++) k.clang(150 + 38 * i, t + seconds + 0.1 + 0.21 * i, 0.5, 0.1, out); } },
});
