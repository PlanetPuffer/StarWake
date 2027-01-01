// STYLE B, "SYNTHS": no orchestra. An arpeggio that never stops, a wide pad, a deep bass, a singing lead, big soft drums. 20 bars of four.
import { arp, bass, lead, pad, softDrums } from './synths.mjs';
import { SYNTHS, SYNTHS_HOME } from './tunes.mjs';

const BEAT = 60 / 106, time = (b) => b * BEAT;
export const LENGTH = 47.4, TARGET = -16, TILT = -0.5;

// a bar each: the low note, the pad's notes, the arpeggio's ladder
const D = [38, [50, 57, 61, 66], [62, 66, 69, 73, 78]], E = [40, [52, 59, 64, 68], [64, 68, 71, 76, 80]], F = [42, [54, 57, 61, 64], [61, 66, 69, 73, 76]], C = [37, [52, 56, 59, 64], [61, 64, 68, 71, 76]];
const G = [32, [52, 56, 59, 64], [64, 68, 71, 76, 80]], S = [28, [52, 57, 59, 64], [64, 69, 71, 76, 81]], A = [33, [52, 57, 61, 64], [64, 69, 73, 76, 81]], B = [35, [54, 57, 62, 66], [62, 66, 69, 73, 78]], DA = [33, [54, 57, 62, 66], [62, 66, 69, 74, 78]];
const BARS = [D, D, D, E, F, C, D, G, F, S, D, E, F, C, D, G, B, A, DA, A];
const WALK = [0, 2, 4, 1, 3, 2, 0, 3, 4, 2, 1, 3, 2, 4, 1, 3], HARD = [1, 0.6, 0.7, 0.95, 0.6, 0.7, 0.9, 0.6, 1, 0.6, 0.7, 0.95, 0.6, 0.7, 0.85, 0.75];
const open = (bar) => (bar < 2 ? 0.1 + 0.15 * bar : bar < 10 ? 0.28 + 0.02 * (bar - 2) : bar < 18 ? 0.5 + 0.05 * (bar - 10) : 0.4 - 0.16 * (bar - 18));
const spin = BARS.flatMap(([, , ladder], bar) => WALK.map((w, n) => ({ at: time(bar * 4 + n / 4), to: time(bar * 4 + n / 4 + 0.2), midi: ladder[w], v: HARD[n] * (bar >= 18 ? 0.8 - (bar - 18 + n / 16) * 0.3 : bar < 1 ? 0.5 + n / 32 : 0.9), open: open(bar + n / 16) })));
const wide = BARS.flatMap(([, notes], bar) => notes.map((midi) => ({ at: time(bar * 4), to: time(bar * 4 + 4), midi, v: bar < 2 ? 0.4 : bar < 10 ? 0.45 : bar < 18 ? 0.9 : 0.55 })));
const above = BARS.flatMap(([, notes], bar) => (bar >= 10 && bar < 18 ? notes.slice(1, 3).map((midi) => ({ at: time(bar * 4), to: time(bar * 4 + 4), midi: midi + 12, v: 0.4 })) : []));
const low = BARS.flatMap(([root], bar) => {
  if (bar < 2) return [];
  if (bar < 6 || bar >= 18) return [{ at: time(bar * 4), to: time(bar * 4 + 3.9), midi: root, v: 0.7 }];
  return Array.from({ length: 8 }, (_, n) => ({ at: time(bar * 4 + n / 2), to: time(bar * 4 + n / 2 + 0.42), midi: root + (bar >= 10 && (n === 3 || n === 6) && root < 40 ? 12 : 0), v: (n % 2 ? 0.66 : 0.85) * (bar < 10 ? 0.7 : 1) }));
});
const hits = [];
const hit = (bar, text, kind, v, more) => [...text.replace(/ /g, '')].forEach((c, n) => { if (c !== '.') hits.push({ at: time(bar * 4 + n / 4), v: v * { X: 1, x: 0.7, o: 0.42 }[c], kind, ...more }); });
for (let bar = 6; bar < 18; bar++) {
  const big = bar >= 10;
  hit(bar, big ? 'X... ..x. ..X. ....' : 'X... .... ..x. ....', 'kick', big ? 1 : 0.62);
  if (big) hit(bar, '.... .... X... ....', 'snare', 0.9);
  hit(bar, big ? 'x.o. x.o. x.o. x.oo' : '..o. ..o. ..o. ..o.', 'hat', big ? 1.9 : 1.2, { side: 0.4 });
}
hit(18, 'X... .... .... ....', 'kick', 1);
for (const [b, midi, v] of [[38, 50, 0.6], [38.5, 47, 0.7], [39, 45, 0.85], [39.5, 40, 1], [39.75, 40, 0.8], [55, 47, 0.7], [55.25, 47, 0.6], [55.5, 43, 0.9], [69, 45, 0.9], [71, 40, 0.6]]) hits.push({ at: time(b), v, kind: 'tom', midi: midi - 2, side: (midi - 45) / 12 });
hits.sort((a, b) => a.at - b.at);

const sing = (tune, from, v, down = () => 0) => tune.map(([b, midi, long], k) => ({ at: time(from + b) + (k % 4 === 1 ? 0.008 : 0), to: time(from + b + long) - (long >= 3 ? 0.12 : 0), midi: midi - down(midi, b), v: v(b) }));
const SCALE = [1, 2, 4, 6, 8, 9, 11]; // A major
const under = (steps) => (midi) => { let m = midi, n = 0; while (n < steps) { m--; if (SCALE.includes(m % 12)) n++; } return midi - m; };
export const PARTS = {
  lead: { player: { code: lead, echo: BEAT * 0.75 }, tune: true, loud: -1, far: -10, low: 180, play: [...sing(SYNTHS, 8, () => 0.58), ...sing(SYNTHS_HOME, 40, (b) => (b < 24 ? 0.9 : 1))] },
  second: { player: { code: lead, echo: BEAT * 0.75 }, loud: -11, far: -8, low: 180, play: sing(SYNTHS_HOME, 40, (b) => (b < 24 ? 0.6 : 0.75), (m, b) => (b >= 27 ? 5 : under(2)(m))) },
  arp: { player: { code: arp, echo: BEAT * 0.75 }, loud: -9, far: -12, low: 170, play: spin },
  pad: { player: { code: pad }, loud: -9, far: -7, low: 130, play: [...wide, ...above] },
  bass: { player: { code: bass }, loud: -7, low: 30, play: low },
  drums: { player: { code: softDrums }, loud: -4, far: -9, play: hits },
};
