// The same players with recorded notes instead of modelled ones: brass, strings, metal and a bass drum beneath the drums.
// `recorded(folder)` gives instruments of the same shape as the coded ones. <folder>: catalogue.py's notes.json and .f32.
// One recording makes a section by being read in other places, by either microphone, a few cents and metres apart.
import { readFileSync, writeFileSync } from 'node:fs';
import { RATE, biquad, bodied, chance, clamp, db, fft, hz, through } from './dsp.mjs';
import { loudness } from './last.mjs';
import { drums as codedDrums, metal as codedMetal } from './struck.mjs';

const PITCH = [['SusNV_E0', 28], ['Tuba3_sus_D3', 62], ['ViolaEns_susvib_C2', 48], ['MOHorn_sus_A0', 33], ['VlnEns_susVib_B4', 82.94]]; // where an overtone was taken for the note, or its vibrato misled
const REACH = 3.2; // semitones a note may be moved
const STEP = RATE / 100;

// Reading between the samples: 16 taps, 256 places.
const TAPS = 16, PLACES = 256, SINC = new Float32Array(TAPS * (PLACES + 1));
for (let p = 0; p <= PLACES; p++) for (let t = 0; t < TAPS; t++) {
  const x = t - TAPS / 2 + 1 - p / PLACES;
  SINC[p * TAPS + t] = (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * Math.cos(Math.PI * x / (TAPS + 2)) ** 2;
}
function read(buf, at) {
  const i = Math.floor(at), k = Math.round((at - i) * PLACES) * TAPS;
  if (i < TAPS || i + TAPS >= buf.length) return 0;
  let y = 0;
  for (let t = 0; t < TAPS; t++) y += buf[i - TAPS / 2 + 1 + t] * SINC[k + t];
  return y;
}

// Tone: how loud each sixth of an octave is, smoothed so that the overtones of one note do not show.
const GRID = Array.from({ length: 50 }, (_, i) => 50 * 2 ** (i / 6));
function tone(buf, from) {
  const n = 1 << 16, re = new Float64Array(n), im = new Float64Array(n), sums = GRID.map(() => 1e-12);
  for (let i = 0; i < n && from + i < buf.length; i++) re[i] = buf[from + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  fft(re, im);
  for (let i = 40; i < n / 2; i++) {
    const p = re[i] ** 2 + im[i] ** 2, o = Math.log2(i * RATE / n / 50) * 6;
    for (let g = Math.max(0, Math.ceil(o - 7)); g <= Math.min(GRID.length - 1, o + 7); g++) sums[g] += p * Math.exp(-0.5 * ((g - o) / 2.6) ** 2);
  }
  const all = sums.reduce((a, b) => a + b);
  return sums.map((s) => 10 * Math.log10(s / all));
}
const along = (line, f) => { const x = clamp(Math.log2(f / 50) * 6, 0, GRID.length - 1.001), i = Math.floor(x); return line[i] + (line[i + 1] - line[i]) * (x - i); };
/** A short filter that is `gains(f)` dB loud. Its middle is at 512. */
function shaped(gains) {
  const n = 1024, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = db(gains(Math.max(20, Math.min(i, n - i) * RATE / n))) * (i % 2 ? -1 : 1);
  fft(re, im, true);
  const sum = re.map((v, i) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)));
  return sum;
}

export function recorded(folder) {
  const list = JSON.parse(readFileSync(`${folder}/notes.json`)), known = new Map(), used = {};
  /** A recording: two microphones, where it holds (`hold` to `done`, samples), how late it sounds, its tone. */
  const open = (key) => {
    if (known.has(key)) return known.get(key);
    const raw = readFileSync(`${folder}/${key}.f32`), all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), n = all.length / 2, entry = list.find((x) => x.key === key);
    const midi = PITCH.find(([part]) => key.includes(part))?.[1] ?? entry.midi, ears = [0, 1].map((e) => { const b = new Float32Array(n + 64); for (let i = 0; i < n; i++) b[i + 32] = all[2 * i + e]; return b; });
    if (midi) for (const b of ears) through(b, biquad('high', hz(midi) * 0.62, 0.7), biquad('high', hz(midi) * 0.5, 0.7));
    const env = Array.from({ length: Math.floor(n / STEP) }, (_, i) => { let s = 0; for (let k = 0; k < STEP; k++) s += ears[0][i * STEP + k] ** 2 + ears[1][i * STEP + k] ** 2; return Math.sqrt(s / STEP / 2); });
    const middle = env.slice(Math.floor(env.length * 0.15), Math.ceil(env.length * 0.6)).sort((a, b) => a - b), level = middle[Math.floor(middle.length * 0.6)], top = Math.max(...env);
    const hold = env.findIndex((v) => v > level * 0.75) * STEP + 0.03 * RATE, done = Math.max(hold + 0.3 * RATE, (env.findLastIndex((v) => v > level * 0.4) - 4) * STEP);
    const rec = { key, midi, ears, env, level, top, hold, done, length: n, lead: env.findIndex((v) => v > top * 0.5) * STEP };
    if (midi) rec.tone = tone(ears[0], Math.floor(hold));
    known.set(key, rec);
    return rec;
  };
  const find = (...parts) => list.filter((x) => parts.some((p) => x.key.includes(p))).map((x) => x.key);
  const note = (rec, from, to) => { const u = used[rec.key] ??= [Infinity, 0]; u[0] = Math.min(u[0], from / RATE); u[1] = Math.max(u[1], to / RATE); };

  /** Which recordings can play `midi`: the kit's own first, its guests where it has none near. */
  const near = (kit, midi) => {
    const by = (keys) => keys.map(open).sort((a, b) => Math.abs(a.midi - midi) - Math.abs(b.midi - midi)), own = by(kit.own), guests = by(kit.guests ?? []);
    for (const pool of [own, guests]) { const fit = pool.filter((r) => Math.abs(r.midi - midi) <= REACH); if (fit.length) return fit.slice(0, 2); }
    return [[...own, ...guests].sort((a, b) => Math.abs(a.midi - midi) - Math.abs(b.midi - midi))[0]];
  };
  /** The recording as the kit's own instrument would sound at `midi`: a moved note keeps its body where it was, a guest takes the host's. */
  const made = new Map();
  const voiced = (kit, rec, midi) => {
    const id = `${kit.name} ${rec.key} ${midi}`;
    if (made.has(id)) return made.get(id);
    let ears = rec.ears;
    if (kit.match) {
      const own = kit.own.map(open).sort((a, b) => a.midi - b.midi), up = own.find((r) => r.midi >= midi - 0.2) ?? own.at(-1), down = own.findLast((r) => r.midi <= midi + 0.2) ?? own[0], k = up === down ? 0 : clamp((midi - down.midi) / (up.midi - down.midi), 0, 1), ratio = 2 ** ((midi - rec.midi) / 12);
      const filter = shaped((f) => { const g = f * ratio < hz(midi) * 0.7 ? 0 : along(down.tone, f * ratio) * (1 - k) + along(up.tone, f * ratio) * k - along(rec.tone, f); return clamp(g, -12, f > 5000 ? 4 : 9); });
      ears = rec.ears.map((b) => { const y = bodied(b, filter); return y.subarray(512); });
    }
    if (kit.match) ears = ears.map((b) => { // each microphone and each body as loud to the ear, or one note of a tune stands out from the next
      const steps = loudness(b.slice(rec.hold, rec.done)).sort((a, b) => a - b), even = rec.level / Math.sqrt(steps[Math.floor(steps.length * 0.6)]);
      return b.map((x) => x * even);
    });
    made.set(id, ears);
    return ears;
  };
  /** `length` samples of a held recording, for player `n`: its start (or a place inside), then on through other places, joined where the waves meet. */
  const spin = (kit, rec, midi, length, rnd, n, inside) => {
    const buf = voiced(kit, rec, midi)[n % 2], out = new Float32Array(length), fade = Math.floor((kit.fade ?? 0.07) * RATE), period = RATE / hz(rec.midi), span = rec.done - rec.hold;
    const even = (i) => { const e = rec.env[Math.min(rec.env.length - 1, Math.floor(i / STEP))]; return i < rec.hold ? 1 / rec.level : clamp((rec.level / (e + 1e-9)) ** 0.7, 0.5, 2) / rec.level; };
    let at = inside ? Math.floor(rec.hold + rnd() * Math.max(0, span * 0.5)) : 32, o = 0, gain = even(at);
    while (o < length) {
      const room = Math.floor(rec.done - at), want = inside || o ? room : Math.floor(rec.hold - at + (0.1 + 0.25 * rnd()) * RATE), last = length - o <= room && (inside || o > 0), run = last ? length - o : Math.max(fade * 2, Math.min(want, room));
      note(rec, at, at + run);
      for (let i = 0; i < run && o + i < length; i++) {
        if (i % 64 === 0) gain += (even(at + i) - gain) * 0.03;
        out[o + i] += (buf[at + i] ?? 0) * gain * (o && i < fade ? Math.sin(Math.PI / 2 * i / fade) : 1) * (!last && i >= run - fade ? Math.cos(Math.PI / 2 * (i - run + fade) / fade) : 1);
      }
      if (last) break;
      const end = at + run - fade, go = Math.floor(rec.hold + rnd() * Math.max(0, Math.min(span * 0.6, span - 2 * fade - 64))), wide = Math.ceil(period);
      let best = -Infinity, lag = 0;
      for (let l = 0; l <= wide; l += 1) { let c = 0; for (let k = 0; k < 1200; k += 2) c += (buf[end + k] ?? 0) * (buf[go + l + k] ?? 0); if (c > best) { best = c; lag = l; } }
      o += run - fade; at = go + lag;
    }
    return out;
  };

  /** The softer, the darker: two gentle slopes that open with `loud`. */
  const opened = (kit) => { let a = 0, b = 0; return (x, loud) => { const g = 1 - Math.exp(-2 * Math.PI * Math.min(20000, kit.top[0] + (kit.top[1] - kit.top[0]) * Math.min(1.1, loud) ** 1.3) / RATE); a += (x - a) * g; b += (a - b) * g; return b; }; };

  /** One player's phrase of held notes added to `buf`. A note with a `rise` of its own (s) creeps in over it, dark first, each player at another moment. */
  const sing = (buf, kit, phrase, n, rnd) => {
    const tune = rnd.normal() * kit.cents, slur = 0.075;
    let wander = 0;
    for (const [k, x] of phrase.entries()) {
      const joined = k > 0 && x.at - phrase[k - 1].to < 0.03, joins = k + 1 < phrase.length && phrase[k + 1].at - x.to < 0.03, soft = kit.soft && Math.max(x.v, x.w) < 0.4, from = soft ? { ...kit, ...kit.soft, name: `${kit.name} soft` } : kit;
      const fit = near(from, x.midi), rec = fit[n % fit.length], inside = joined || kit.inside, ratio = 2 ** ((x.midi - rec.midi) / 12), creeps = !joined && x.rise, rise = joined ? slur : x.rise ?? kit.rise, late = joined ? rnd.normal() * 0.008 - slur / 2 : rnd.normal() * (creeps ? rise * 0.12 : kit.late) + (inside ? -rise * 0.5 : -rec.lead * 0.8 / RATE);
      const start = Math.floor(Math.max(0, x.at + late) * RATE), held = Math.floor((x.to - x.at - late + (joins ? slur / 2 : 0)) * RATE), total = held + Math.floor((joins ? 0 : kit.fall * 4) * RATE), own = (0.92 + 0.16 * rnd());
      const glide = joined && x.slide ? phrase[k - 1].midi - x.midi : 0; // a slide starts on the note before
      const src = spin(from, rec, x.midi, Math.ceil((total + (glide > 0 ? x.slide * RATE * (2 ** (glide / 12) - 1) : 0)) * ratio * 1.01) + 64, rnd, n, inside), open = opened(kit);
      let p = TAPS;
      for (let i = 0; i < total && start + i < buf.length; i++) {
        if (i % 64 === 0) wander += (rnd.noise() - wander) * 0.02;
        const t = i / RATE, still = glide && t < x.slide ? glide * (0.5 + 0.5 * Math.cos(Math.PI * t / x.slide)) : 0;
        p += ratio * 2 ** ((tune + wander * 25) / 1200 + still / 12);
        const loud = x.v + (x.w - x.v) * Math.min(1, i / held), up = t < rise ? Math.sin(Math.PI / 2 * t / rise) ** (creeps ? 2 : 1) : 1, left = held - i;
        const down = joins ? (left < slur * RATE ? Math.sin(Math.PI / 2 * Math.max(0, left) / (slur * RATE)) : 1) : left < 0 ? Math.exp(left / (kit.fall * RATE)) * Math.min(1, (total - i) / 960) : 1;
        buf[start + i] += open(read(src, p), creeps ? loud * up : loud) * loud ** kit.power * up * down * own;
      }
    }
  };
  /** A short note: the whole stroke, as loud and as bright as it is asked for. */
  const strike = (buf, kit, x, n, rnd) => {
    const fit = near(kit, x.midi), rec = fit[Math.floor(rnd() * fit.length)], ear = voiced(kit, rec, x.midi)[(n + (rnd() < 0.5)) % 2], ratio = 2 ** ((x.midi - rec.midi + rnd.normal() * 0.05) / 12), open = opened(kit), loud = x.v * (0.9 + 0.2 * rnd());
    const start = Math.floor((x.at + rnd.normal() * 0.009 - rec.lead * 0.75 / RATE / ratio) * RATE), held = Math.floor((x.to - x.at + 0.05) * RATE) + rec.lead, total = held + Math.floor(0.4 * RATE);
    note(rec, 0, total * ratio);
    for (let i = 0, p = TAPS + 16; i < total && start + i < buf.length; i++, p += ratio) if (start + i >= 0) buf[start + i] += open(read(ear, p), loud) * loud ** kit.power / rec.top * 1.5 * (i < held ? 1 : Math.exp((held - i) / (0.07 * RATE))) * Math.min(1, (total - i) / 960) * Math.min(1, i / 100);
  };
  /** Shivering bows: each stroke is another place in the held note. */
  const shiver = (buf, kit, phrase, n, rnd) => {
    for (const x of phrase) for (let at = x.at + rnd() * 0.04; at < x.to;) {
      const long = (0.078 + 0.012 * rnd.normal()), fit = near(kit, x.midi), rec = fit[n % fit.length], ear = voiced(kit, rec, x.midi)[Math.floor(rnd() * 2)], ratio = 2 ** ((x.midi - rec.midi + rnd.normal() * 0.05) / 12), begin = Math.floor(rec.hold + rnd() * (rec.done - rec.hold - 0.2 * RATE)), open = opened(kit), loud = (x.v + (x.w - x.v) * (at - x.at) / (x.to - x.at)) * (0.85 + 0.3 * rnd()), total = Math.floor((long + 0.035) * RATE), o = Math.floor(at * RATE);
      note(rec, begin, begin + total * ratio);
      const level = rec.env[Math.floor((begin + total / 2) / STEP)] ?? rec.level;
      for (let i = 0, p = begin; i < total && o + i < buf.length; i++, p += ratio) buf[o + i] += open(read(ear, p), loud) * loud ** kit.power / Math.max(level, rec.level * 0.5) * Math.min(1, i / (0.012 * RATE)) * Math.min(1, (total - i) / (0.04 * RATE));
      at += long;
    }
  };
  const keep = (name) => writeFileSync(`${folder}/used-${name}.json`, JSON.stringify(used));
  const kit = (own, rest) => ({ own, match: true, cents: 4, late: 0.016, rise: 0.004, fall: 0.07, power: 1.35, ...rest });

  const brass = (name, seats, voices) => (phrases, length) => {
    const all = seats.map(([x, z], n) => {
      const buf = new Float32Array(length), rnd = chance(name.length * 977 + n * 41);
      for (const phrase of phrases) sing(buf, { ...voices, name }, phrase, n, rnd);
      return { x, z, buf };
    });
    keep(name);
    return all;
  };
  const strings = (name, desks, kits, again = 1) => ({ held = [], short = [], trem = [] }, length) => {
    const all = desks.map(([x, z], d) => {
      const buf = new Float32Array(length), rnd = chance(name.length * 1201 + d * 67);
      for (let k = 0; k < again; k++) {
        for (const phrase of held) sing(buf, { ...kits.held, name }, phrase, d + k, rnd);
        for (const phrase of trem) shiver(buf, { ...kits.held, name }, phrase, d + k, rnd);
        for (const phrase of short) for (const x of phrase) strike(buf, { ...kits.short, name: `${name} short` }, x, d + k, rnd);
      }
      return { x, z, buf };
    });
    keep(name);
    return all;
  };
  const bow = { inside: true, rise: 0.14, fall: 0.11, power: 1.15, cents: 6, late: 0.02, fade: 0.12 }, stroke = { match: false, power: 1.25 };
  const horn = find('MOHorn_sus_C1_v3', 'Ds1_v3_1', 'MOHorn_sus_As1_v3', 'MOHorn_sus_D2_v4', 'MOHorn_sus_F2_v3', 'MOHorn_sus_C3_v4', 'MOHorn_sus_D4_v1', 'MOHorn_sus_F4_v1').filter((k) => k.includes('MOHorn')), hornSoft = find('MOHorn_sus_As1_v1', 'MOHorn_sus_D2_v1', 'MOHorn_sus_F2_v1', 'MOHorn_sus_C3_v1', 'MOHorn_sus_D4_v1');
  const violin = find('VlnEns_susVib'), viola = find('ViolaEns_susvib'), cello = find('susvib_susvib'), bass = find('SusNV');

  /** What was struck, from the moment `from` of the recording, its level over `over` s made one. */
  const struck = (buf, rec, ear, at, v, { from = 0, ratio = 1, rise = 0, seconds = 30 }) => {
    const start = Math.floor(at * RATE), total = Math.min(Math.floor(seconds * RATE), Math.floor((rec.length - from) / ratio) - 64);
    note(rec, from, from + total * ratio);
    for (let i = 0, p = from + 32; i < total && start + i < buf.length; i++, p += ratio) if (start + i >= 0) buf[start + i] += read(rec.ears[ear], p) * v / rec.top * Math.min(1, rise ? (i / rise / RATE) ** 2 : 1, (total - i) / 9600);
  };
  return {
    farHorn: brass('farHorn', [[-4.5, 18]], kit(hornSoft, { guests: find('tenortbn_sus_F3_v1'), top: [1500, 5000], cents: 2 })),
    horns: brass('horns', [[-7, 12], [-5.8, 12.4], [-4.6, 12], [-3.4, 12.6], [-6.4, 13.6], [-5, 13.8]], kit(horn, { guests: find('tenortbn_sus_F3_v3'), soft: { own: hornSoft, guests: find('tenortbn_sus_F3_v1') }, top: [1200, 16000] })),
    trombones: brass('trombones', [[2.6, 13], [3.9, 13], [5.2, 13.3], [6.4, 13.6], [3.3, 14.4]], kit(find('tenortbn_sus_As0_v2', 'tenortbn_sus_Ds1_v3', 'tenortbn_sus_As1_v3', 'tenortbn_sus_F2_v3', 'tenortbn_sus_Cs3_v3', 'tenortbn_sus_F3_v3'), { top: [1500, 20000] })),
    tubas: brass('tubas', [[4.4, 15], [5.8, 15.2]], kit(find('Tuba3_sus_As0_v3', 'Tuba3_sus_F1_v3', 'Tuba3_sus_As1_v3', 'Tuba3_sus_D2_v3'), { top: [900, 6000], cents: 3 })),
    violins: strings('violins', [[-7, 5.5], [-5.4, 6.4], [-6.4, 8], [-3.8, 7.6], [-2.4, 6.2]], { held: kit(violin, { ...bow, top: [3000, 20000] }), short: kit(find('VlnEns_Spic'), { ...stroke, top: [3000, 20000] }) }, 2),
    violas: strings('violas', [[1.4, 6.6], [3, 7.2], [2.2, 8.8]], { held: kit(viola, { ...bow, guests: find('VlnEns_susVib_Fs3', 'VlnEns_susVib_A3'), top: [2500, 16000] }), short: kit(find('VlnEns_Spic', 'spic_spic'), { ...stroke, top: [2500, 14000] }) }, 2),
    cellos: strings('cellos', [[4.6, 5.8], [6, 6.8], [5.2, 8.4]], { held: kit(cello, { ...bow, top: [1800, 16000] }), short: kit(find('spic_spic'), { ...stroke, top: [2200, 16000] }) }, 2),
    basses: strings('basses', [[3.4, 9.6], [5, 10.2]], { held: kit(bass, { ...bow, rise: 0.08, top: [900, 9000] }), short: kit(find('spic_spic'), { ...stroke, top: [700, 4000] }) }, 3),
    metal: (notes, length) => {
      const seats = codedMetal(notes.filter(({ kind }) => kind === 'bow'), length), [great, lesser] = find('gongHit_f', 'gongHit_mf').sort().map(open), [crash] = find('crash1_ff').map(open), [roll] = find('cresc-Long').map(open), [anvil] = find('Anvil').map(open), peak = roll.env.indexOf(roll.top) * STEP;
      for (const { at, v, kind, long } of notes) {
        if (kind === 'gong') { struck(seats[2].buf, great, 0, at, 0.3 * v, {}); struck(seats[1].buf, great, 1, at + 0.004, 0.25 * v, {}); struck(seats[0].buf, lesser, 0, at + 0.011, 0.2 * v, { ratio: 0.94 }); if (v >= 1) [0, 1].forEach((e) => struck(seats[e * 2].buf, crash, e, at + 0.003, 0.3 * v, {})); }
        if (kind === 'swell') [0, 1].forEach((e) => struck(seats[e * 2].buf, roll, e, at - 0.02 * e, 0.3 * v, { from: Math.max(0, Math.floor(peak - long * RATE)), rise: long * 0.8 }));
        if (kind === 'iron') struck(seats[0].buf, anvil, 0, at, 0.2 * v, { ratio: 0.84 });
      }
      keep('metal');
      return seats;
    },
    drums: (notes, length) => {
      const seats = codedDrums(notes, length), skins = find('BDrumNewhit_v5', 'BDrumNewhit_v7').sort().map(open), rnd = chance(5), pair = [[-2.5, 15], [2.5, 15.4]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) }));
      let power = 0;
      for (const { buf } of seats) for (let i = 0; i < length; i += 7) power = Math.max(power, Math.abs(buf[i]));
      for (const { at, v, kind } of notes) if (kind === 'great') pair.forEach(({ buf }, e) => struck(buf, skins[v > 0.6 ? 1 : 0], e, at + rnd.normal() * 0.004, 0.2 * power * v ** 1.3, { ratio: 0.9 + 0.03 * rnd.noise() }));
      keep('drums');
      return [...seats, ...pair];
    },
  };
}
