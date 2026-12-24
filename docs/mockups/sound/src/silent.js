// What the game does in silence today and should not: the capitals' great guns, a section of one breaking, one of yours
// lost, and the weather's warnings. The other silent events share a sound that is there already (see the spec's table).
import { blast } from './fight.js';

export const SILENT = Object.freeze({
  /** A capital's broadside: gun after gun down its side, felt first. */
  broadside: { name: "A capital's broadside", dur: 2, bus: 'blasts', play(k, t, out) {
    for (let i = 0; i < 6; i++) {
      const at = t + i * 0.11 * k.about(0.12);
      k.tone('thump', 92 * k.about(0.05), 34, at, 0.5, 0.36, out, { slide: 0.18 });
      k.burst(at, 0.32, 0.2, 'lowpass', 1500, 140, out);
    }
    k.burst(t + 0.2, 1.6, 0.16, 'lowpass', 380, 70, out, { deep: true, a: 0.3 }); } },
  /** Its shells landing on a hull: iron taking it. */
  shells: { name: 'It lands', dur: 1.5, bus: 'blasts', play(k, t, out) {
    for (const [d, f] of [[0, 150], [0.13, 128], [0.31, 164]]) {
      k.burst(t + d, 0.4, 0.24, 'lowpass', 1900, 150, out);
      k.tone('thump', 104, 38, t + d, 0.4, 0.34, out);
      k.clang(f, t + d, 0.6, 0.06, out);
    } } },
  /** A section of a capital goes: the blast, and the hull groaning round the hole. */
  section: { name: 'A section breaks', dur: 2.4, bus: 'blasts', play(k, t, out) {
    blast(k, t, out, 22);
    k.buzz('sawtooth', 98, 58, 1.41, 0.9, t + 0.35, 1.8, 0.08, out, { a: 0.3 });
    k.clang(131, t + 0.3, 1.2, 0.06, out); } },
  /** A squadmate, or a ship you guard: the two notes a friend arrives on, falling. */
  lost: { name: 'One of yours is lost', dur: 1.2, bus: 'warn', play(k, t, out) {
    for (const [d, f, len] of [[0, 523, 0.3], [0.2, 392, 0.3], [0.42, 311, 0.7]]) k.tone('triangle', f, f, t + d, len, 0.1, out, { a: 0.02 });
    k.tone('thump', 88, 44, t + 0.42, 0.5, 0.22, out); } },
  /** A gust coming: air climbing, `seconds` ahead of it. */
  gust: { name: 'A gust is coming', dur: 1.7, bus: 'warn', play(k, t, out, seconds = 1.5) {
    k.burst(t, seconds, 0.26, 'bandpass', 260, 1500, out, { q: 2.2, a: seconds * 0.9 });
    k.burst(t, seconds, 0.1, 'bandpass', 520, 2900, out, { q: 5, a: seconds * 0.85 }); } },
  /** The ground about to open: a rumble with stones in it. */
  ground: { name: 'The ground is about to open', dur: 1.7, bus: 'warn', play(k, t, out, seconds = 1.5) {
    k.burst(t, seconds, 0.5, 'lowpass', 180, 420, out, { deep: true, a: seconds * 0.9 });
    k.tone('thump', 41, 62, t, seconds, 0.2, out, { a: seconds * 0.9 });
    for (let i = 0; i < 7; i++) k.burst(t + seconds * (0.2 + 0.75 * (i / 7) ** 0.8), 0.03, 0.05 + 0.02 * i, 'bandpass', 700 + 900 * k.rnd(), 500, out, { q: 3 }); } },
});
