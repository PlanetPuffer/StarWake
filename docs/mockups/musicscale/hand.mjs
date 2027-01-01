// How a part is written out over chords `[beat, tones, low, name]` and a clock: what the piece and its loops share.
/** Seconds at beat `b` of a piece whose speed, beats a minute, goes through `[beat, speed]`; the first beat is at `lead` s. */
export function clock(SPEED, lead = 0) {
  const speedAt = (b) => { const i = Math.max(1, SPEED.findIndex(([x]) => x >= b)), [x0, y0] = SPEED[i - 1], [x1, y1] = SPEED[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
  const CLOCK = [lead];
  for (let n = 0; n < SPEED.at(-1)[0] * 48; n++) CLOCK.push(CLOCK[n] + 60 / speedAt((n + 0.5) / 48) / 48);
  return (b) => { const i = Math.floor(b * 48), f = b * 48 - i; return CLOCK[i] + (CLOCK[i + 1] - CLOCK[i]) * f; };
}
/** The writers over `CHORDS`, the last of which ends at beat `last`; `time` gives the seconds at a beat. */
export function hand(time, CHORDS, last) {
  const chordAt = (b) => CHORDS.findLast(([at]) => at <= b + 1e-6);
  const spans = (from, to) => CHORDS.map((c, i) => [c[0], CHORDS[i + 1]?.[0] ?? last, c]).filter(([a]) => a >= from && a < to);
  /** The chord's tone nearest to note `midi`. */
  const near = (tones, midi) => { for (let d = 0; d < 7; d++) for (const m of [midi - d, midi + d]) if (tones.includes((((m - 2) % 12) + 12) % 12)) return m; return midi; };

  /** Notes `[beat, midi, beats]` as one phrase from `lo` loud to `hi` in its middle and back, joined, in seconds; each long note swells a little too. */
  function phrase(notes, lo, hi, { up = 0, touch = 1, peak = 0.62 } = {}) {
    const a = notes[0][0], z = notes.at(-1)[0] + notes.at(-1)[2];
    const loud = (b) => { const u = (b - a) / (z - a); return lo + (hi - lo) * Math.sin(Math.PI / 2 * Math.min(1, u < peak ? u / peak : (1.25 - u) / (1.25 - peak))) ** 1.3; };
    return notes.map(([b, m, l]) => ({ at: time(b), to: time(b + l * touch), midi: m + up, v: loud(b), w: loud(b + l) * (l >= 3 ? 1.06 : 0.97) }));
  }
  /** Chords as inner parts, each keeping near its `homes` note: one phrase a part. */
  const inner = (from, to, homes, v, { touch = 0.97, climb = 0 } = {}) => homes.map((home) => spans(from, to).map(([a, b, [, tones]]) => {
    const u = (x) => (x - from) / (to - from);
    return { at: time(a), to: time(a + (b - a) * touch), midi: near(tones, Math.round(home + climb * u(a))), v: v(u(a)), w: v(u(Math.min(b, to))) };
  }));
  /** The low strings' figure, a bar of sixteenths: threes and a four against the beat. Which tone of the chord over its low note, and how hard. */
  const FIGURE = [[2, 1], [0, 0.45], [0, 0.5], [3, 0.95], [0, 0.45], [0, 0.55], [1, 0.9], [0, 0.45], [0, 0.5], [0, 0.6], [3, 1], [0, 0.45], [0, 0.55], [2, 0.9], [1, 0.6], [0, 0.65]];
  function figure(from, to, home, v) {
    const notes = [];
    for (let n = 0; n < (to - from) * 4; n++) {
      const b = from + n / 4, [pick, hard] = FIGURE[n % 16], [, tones] = chordAt(b), low = near(tones, home), ladder = [low];
      for (let m = low + 1; ladder.length < 4; m++) if (tones.includes((((m - 2) % 12) + 12) % 12)) ladder.push(m);
      notes.push([{ at: time(b), to: time(b + 0.17), midi: ladder[pick], v: v((b - from) / (to - from)) * hard, w: v((b - from) / (to - from)) * hard * 0.8 }]);
    }
    return notes;
  }
  /** Drum hits written out, a letter a sixteenth: X hard, x plain, o soft. */
  const beaten = (from, text, kind, v) => [...text.replace(/\s/g, '')].flatMap((c, n) => (c === '.' ? [] : [{ at: time(from + n / 4), v: v * { X: 1, x: 0.72, o: 0.42 }[c], kind }]));
  const lows = (from, to, home, v, more = {}) => spans(from, to).map(([a, b, [, , low]]) => ({ at: time(a), to: time(b) - 0.03, midi: home + low - (home + low > 45 && home < 30 ? 12 : 0), v, ...more }));
  return { chordAt, spans, near, phrase, inner, figure, beaten, lows };
}
