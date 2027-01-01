// What the calm pieces made of four films share: bars of 30/13 s (104 in four, 78 in three, as the run's other places), lines that lean along a
// loudness, and how organ and strings take a row of chords.
/** Seconds at bar `b`. */
export const time = (b) => b * 30 / 13;
/** Loudness at bar `b` along `[bar, loud]`. */
export const along = (line) => (b) => { const i = line.findIndex(([x]) => x > b); if (!i) return line[0][1]; if (i < 0) return line.at(-1)[1]; const [x0, y0] = line[i - 1], [x1, y1] = line[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
/** Notes `[bar, midi, bars]`, each leaning from its start to its end along `line`. */
export const under = (notes, line, more) => notes.map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: along(line)(b), w: along(line)(b + long), ...more }));
/** One note held from the first to the last of `line`. */
export const held = (midi, line, more) => under(line.slice(1).map(([b], n) => [line[n][0], midi, b - line[n][0]]), line, more);
/** A line whose first note comes out of nothing over `rise` seconds. */
export const creep = (rise, [first, ...rest]) => [{ ...first, rise }, ...rest];
/** `table[instrument][midi]`: what is out of tune as recorded or played, in half steps, by what the stems measured (tuned.py). */
export const trimmer = (table) => (name, line) => line.map((x) => ({ ...x, midi: x.midi + (table[name]?.[x.midi] ?? 0) }));

/** Hands for `chords`, each `[bar, low note, four voices]`, the last one only the end. A line of the organ's sounds by its number (its tuning,
 * its overtones): with `first`, the chord that the sample's organ began at, a line has the number it had there, and so the sample's very sound. */
export function hands(chords) {
  const round = chords.length - 1, as = (n, first) => (n - first + round) % round;
  const spans = (from, to) => chords.slice(0, -1).map((c, n) => [c[0], chords[n + 1][0], c[1], c[2], n]).filter(([a]) => a >= from && a < to);
  return {
    /** An organ that breathes once a chord; `line(a, b)` is its loudness through the chord from bar a to b. */
    breaths: (from, to, line, more, first) => [0, 1, 2, 3].flatMap((k) => spans(from, to).map(([a, b, , voices, n]) => under([[a - 0.25, voices[k], (b - a) * 0.5], [a - 0.25 + (b - a) * 0.5, voices[k], (b - a) * 0.5 + 0.35]], line(a, b), first === undefined ? more : { ...more, as: k * round + as(n, first) }))),
    /** The low note of each, and its octave. */
    deep: (from, to, line, first) => spans(from, to).flatMap(([a, b, low, , c]) => [low, low + 12].map((m, n) => under([[a - 0.1, m, (b - a) / 2], [(a + b) / 2 - 0.1, m, (b - a) / 2 + 0.2]], line.map(([x, v]) => [x, v * (n ? 0.75 : 1)]), { rise: 0.9, fall: 0.6, sung: 0, as: first === undefined ? first : as(c, first) * 2 + n }))),
    /** Voice `k` in strings from bar `from`, in the middle of a chord if need be, creeping in. */
    voice: (k, from, to, line) => creep(2.4, under(spans(0, to).filter(([, b]) => b > from).map(([a, b, , v]) => [Math.max(a, from), v[k], b - Math.max(a, from)]), line)),
  };
}
