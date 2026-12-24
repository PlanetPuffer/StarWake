// What the listening page plays: every row, and what it plays for "now" (today's calls, as main.js route makes them) and
// for the proposal. `cues` are `[seconds, fn(t)]`; a row with music also runs its band.
import { createRng } from '../../../../src/core/rng.js';
import { createKit } from '../../../../src/audio/kit.js';
import { createMix } from '../../../../src/audio/mix.js';
import { createBand } from '../../../../src/audio/band.js';
import { BOSS_SCENES } from '../../../../src/audio/score.js';
import * as SCORE from './score.js';
import { POWERS, PULSE_TAKES, WEAPONS } from './weapons.js';
import { FOES, HITS, WARNINGS, blast, killed } from './fight.js';
import { createJumpEar } from '../../../../src/audio/arrivals.js';
import { JUMP, LIGHT } from '../../../../src/render/jumpbeats.js';
import { KINDS, arrive, arriveTime, dropOut, jumpIn, jumpOut, leave, tunnel } from './arrivals.js';
import { DOCK } from './dock.js';
import { SILENT } from './silent.js';
import { levelOf } from './sheet.js';
import { createNow } from './now.js';

export const SEED = 7;
const NEAR = { near: 1, far: 0.16 }, SIDE = { left: -0.9, middle: 0, right: 0.9 };

/** Both sounds on `ctx`, out to `destination`; `rnd` for the shot to shot differences. */
export function createHost(ctx, destination, { rnd = Math.random } = {}) {
  let now = null, fresh = null;
  return {
    get now() { return (now ??= createNow(ctx, destination)); },
    get fresh() {
      if (!fresh) {
        const kit = createKit(ctx, rnd), mix = createMix(ctx, destination);
        fresh = { kit, mix, band: createBand(kit, mix.bus('music'), SCORE) };
      }
      return fresh;
    },
    stop() { now?.stop(); },
  };
}

/** Play the sound `id` of the sheet (its loudness; `x` its level, 0 to 1) by `play` on bus `bus` at `t`, if there is room. */
const put = (h, bus, id, t, dur, play, place, x = 0) => { const out = h.fresh.mix.open(bus, t, dur, { level: levelOf(id, x), ...place }); if (out) play(h.fresh.kit, t, out); };
/** Where one of today's sounds comes from, as the game says it (src/audio/hearing.js). */
const place = (near, side = 0, level = 1) => ({ near, side, level, theirs: true });
const every = (n, gap, fn) => Array.from({ length: n }, (_, i) => [i * gap, (t) => fn(t, i)]);

// ---- music
/** A row of music: its `stages` by name, `at(stage, take)` its scene and stage, and `today(stage, side)` the game's own: a wave's middle where it has none of its own yet. */
const musicRow = (id, name, stages, at, { today = () => ({ scene: 'sector', stage: 2 }), ...more } = {}) => ({
  id, name, group: 'music', music: true, stages, ...more,
  build(h, which, o) {
    const theirs = () => o.side ?? (id === 'incursion' ? 'bloom' : 'hegemony'), fight = () => ({ mood: o.mood ?? 'even', mine: 'compact', theirs: theirs() });
    const state = () => ({ ...at(o.stage ?? 0, o.take ?? more.takes?.[0]), ...fight() });
    if (which === 'now') {
      return { length: Infinity, run: (until) => h.now.music(until), cues: [[0, (t) => { h.now.call(t, 'setMusic', SEED, o.place ?? 'belt'); h.now.call(t, 'setScene', { ...today(o.stage ?? 0, theirs()), ...fight() }); }]] };
    }
    const { band } = h.fresh, tell = () => { band.set(state()); band.hurt(Boolean(o.hurt)); };
    return {
      length: Infinity,
      cues: [[0, (t) => { tell(); band.start(SEED, o.place ?? 'belt', t); }]],
      run: band.run,
      change: tell, // the page's own switches, while it plays
      end(won) { band.end(won, theirs()); band.set(null); },
    };
  },
});

// ---- weapons
const NOW_FIRE = {
  pulse: 'blaster', scatter: 'scatter', rail: 'rail', needlegun: 'needle', arccaster: 'arc', ricochet: 'ricochetFire', massdriver: 'massdriver', acidsprayer: 'spray',
  flak: 'flak', emp: 'emp', siegemortar: 'mortar', sporepod: 'pod', turret: 'turretShot', seeker: 'seeker', penetrator: 'penetrator', swarm: 'swarm',
};
/** Weapons the game plays in more than one call, or holds: the page plays them through the game in every column. */
const GAMES_OWN = ['beamcarbine', 'lance', 'mines'];
const weaponRow = (id, w) => ({
  id: `gun-${id}`, name: w.name, group: 'weapons', kind: w.kind, levels: id !== 'turret', takes: id === 'pulse' ? ['bolt', 'crack', 'thrum'] : null,
  build(h, which, o) {
    const x = which === 'l5' ? 1 : 0, rate = w.rate?.[x], shots = w.hold ? 1 : rate ? Math.max(3, Math.round(rate * 1.7)) : 2, gap = rate ? 1 / rate : w.gap ?? 2;
    const length = (shots - 1) * gap + w.dur + 0.3;
    if (which === 'now' || GAMES_OWN.includes(id)) {
      if (id === 'beamcarbine') return { length: 2, cues: [...every(32, 0.05, (t, i) => h.now.call(t, 'setCarbine', Math.min(1, i * 0.05 / 0.6), x)), [1.6, (t) => h.now.call(t, 'setCarbine', null)]] };
      if (id === 'lance') return { length: 3, cues: [...every(24, 0.05, (t, i) => h.now.call(t, 'setCharge', Math.min(1, i / 24), x)), [1.2, (t) => { h.now.call(t, 'setCharge', 0); h.now.call(t, 'beam', x); }]] };
      if (id === 'mines') return { length, cues: every(shots, gap, (t) => h.now.call(t, 'mineDrop', x)).concat(every(shots, gap, (t) => h.now.call(t, 'mineArm')).map(([a, f]) => [a + 0.5, f])).sort((a, b) => a[0] - b[0]) };
      return { length: Math.max(length, 1.2), cues: every(shots, gap, (t) => h.now.call(t, NOW_FIRE[id], ...(id === 'turret' ? [] : [x]))) };
    }
    const play = id === 'pulse' ? PULSE_TAKES[o.take ?? 'bolt'] : w.play;
    return { length, cues: every(shots, gap, (t) => put(h, 'yours', id === 'pulse' ? `pulse-${o.take ?? 'bolt'}` : id, t, w.dur, (k, at, out) => play(k, at, out, x), {}, x)) };
  },
});
/** What the game is asked for, a row: most abilities by their own name. */
const NOW_POWER = { cloak: ['cloak'], uncloak: ['uncloak'], drone: ['droneLaunch'], ...Object.fromEntries(['repair', 'overdrive', 'flares', 'nova', 'refract',
  'arcburst', 'phaseblink', 'beamsurge', 'aegisbubble', 'needles', 'barrier', 'tractorclamp', 'armoursurge', 'mortarstrike', 'ramprow', 'talons', 'siegelock',
  'launchrider', 'wakewreck', 'callshoal', 'regrow', 'acidspit', 'shed'].map((id) => [id, [id]])) };
const nowLasts = ([name], dur) => (name === 'repair' ? 3.4 : Math.max(dur, 1.6) + 0.4); // seconds, so today's is heard out
const simple = (id, name, group, bus, dur, play, call, extra = {}) => ({
  id, name, group, silent: !call, ...extra,
  build: (h, which, o) => (which === 'now'
    ? { length: nowLasts(call, dur), cues: [[0, (t) => h.now.call(t, ...call)]] }
    : { length: dur + 0.4, cues: [[0, (t) => put(h, bus, id, t, dur, extra.sided ? (k, at, out) => play(k, at, out, o.side ?? 'hegemony') : (k, at, out) => play(k, at, out))]] }),
});

// ---- the fight
const foeRow = (kind) => ({
  id: `foe-${kind}`, name: FOES[kind].name, group: 'foes',
  build(h, which) {
    const n = kind === 'explosive' ? 3 : 7, gap = kind === 'explosive' ? 0.5 : 0.24;
    return which === 'now' ? { length: n * gap + 0.6, cues: every(n, gap, (t, i) => h.now.call(t, 'foe', kind, place(0.8, i % 2 ? 0.6 : -0.5))) }
      : { length: n * gap + 0.6, cues: every(n, gap, (t, i) => put(h, 'guns', `foe-${kind}`, t, FOES[kind].dur, FOES[kind].play, { near: 0.8, side: i % 2 ? 0.6 : -0.5 })) };
  },
});
const NOW_HIT = { shield: ['hit', 'shield'], hull: ['hit', 'light'], flesh: ['hit', 'creature'], strong: ['hit', 'light', 'strong'], weak: ['hit', 'light', 'weak'], sealed: ['hit', 'light', 'sealed'], you: ['hitYou', true], yourHull: ['hitYou', false] };
const hitRow = (id) => ({
  id: `hit-${id}`, name: HITS[id].name, group: 'hits',
  build: (h, which) => (which === 'now' ? { length: 1.4, cues: every(4, 0.24, (t) => h.now.call(t, ...NOW_HIT[id])) }
    : { length: 1.4, cues: every(4, 0.24, (t) => put(h, 'hits', `hit-${id}`, t, HITS[id].dur, HITS[id].play)) }),
});
const killRow = (id, name, size, { last = false, capital = false } = {}) => ({
  id, name, group: 'hits',
  build(h, which) {
    if (which === 'now') {
      return { length: size > 20 ? 5 : 2.4, cues: [[0, (t) => { if (capital) return h.now.call(t, 'capitalBreaks'); h.now.call(t, 'explosion', size); if (size < 20) h.now.call(t, 'killed', last); }]] };
    }
    const cues = [[0, (t) => {
      if (size > 20) h.fresh.mix.duck('big', t, 1.2);
      put(h, 'blasts', 'blast', t, 1, (k, at, out) => blast(k, at, out, size));
      if (size < 20) put(h, 'hits', 'killed', t, 0.3, (k, at, out) => killed(k, at, out, last));
    }]];
    if (capital) cues.push([0.55, (t) => put(h, 'blasts', 'silent-section', t, 2.4, SILENT.section.play)]); // and the rest of her follows
    return { length: size > 20 ? 5 : 2.4, cues };
  },
});
const NOW_WARN = { lock: ['lockTone'], tell: ['tell', 1.6], inbound: ['inbound', 'hegemony'], stand: ['stand', 'hegemony'] };

const NOW_SILENT = { broadside: ['broadside'], shells: ['broadsideHit'], section: ['section'], lost: ['lost'] };

const missileRow = {
  id: 'warn-missile', name: 'A missile on you', group: 'warnings',
  build: (h, which) => (which === 'now' ? { length: 1.8, cues: every(60, 0.025, (t) => h.now.call(t, 'missileWarn', true)) }
    : { length: 1.8, cues: every(14, 0.1, (t) => put(h, 'warn', 'warn-missile', t, 0.09, WARNINGS.missile.play)) }),
};

// ---- arrivals
const arrivalRow = (kind) => ({
  id: `in-${kind}`, name: KINDS[kind].name, group: 'arrivals', placed: true,
  build(h, which, o) {
    const { big, least, time } = KINDS[kind], near = Math.max(least, NEAR[o.near ?? 'near']), side = SIDE[o.side2 ?? 'middle'], flies = o.flies ?? 'hegemony';
    const length = arriveTime(kind) + 0.4;
    if (which === 'now') return { length, cues: [[0, (t) => h.now.call(t, 'arrival', kind, flies, place(near, side))]] };
    return { length, cues: [[0, (t) => { if (big) h.fresh.mix.duck('big', t + time * 0.6, 1.4); put(h, 'ships', `in-${kind}`, t, arriveTime(kind), (k, at, out) => arrive(k, at, out, kind, flies, o.take), { near, side: side * (big ? 0.5 : 1) }); }]] };
  },
});
const leaveRow = (id, name, kind) => ({
  id, name, group: 'arrivals', placed: true,
  build(h, which, o) {
    const near = kind === 'capital' ? 1 : NEAR[o.near ?? 'near'], side = SIDE[o.side2 ?? 'middle'];
    return { length: 2.4, cues: [[0, (t) => (which === 'now' ? h.now.call(t, 'departure', kind, place(near, side)) : put(h, 'ships', id, t, 2, (k, at, out) => leave(k, at, out, kind), { near, side }))]] };
  },
});
/** Two seconds and more in the tunnel, and out: in at 0, a card chosen at 4. */
const jumpRow = {
  id: 'jump', name: 'Through the gate, and out', group: 'jump',
  build(h, which) {
    if (which === 'now') {
      const hear = createJumpEar(new Proxy({}, { get: (_, name) => (...args) => h.now.call(at, name, ...args) }));
      let at = 0;
      return { length: 7, cues: [[0, 'enter'], [JUMP.enter, 'tunnel'], [4, 'leave'], [4 + JUMP.leave, 'drop'], [4 + JUMP.leave + JUMP.drop, null]].map(([from, phase]) => [from, (t) => { at = t; hear(phase); }]) };
    }
    return { length: 7, cues: [
      [0, (t) => put(h, 'ships', 'jump', t, 1.7, jumpIn.play)],
      [JUMP.enter, (t) => put(h, 'ships', 'jump', t, 3.8, (k, at, out) => tunnel(k, at, out, 4 + JUMP.leave * LIGHT.leave - JUMP.enter))],
      [4, (t) => { const { kind, wait, hold } = jumpOut.duck('leave'); h.fresh.mix.duck(kind, t + wait, hold); put(h, 'ships', 'jump', t, 0.4, (k, at, out) => jumpOut.play(k, at, out, 'leave')); }],
      [4 + JUMP.leave, (t) => put(h, 'ships', 'jump', t, 2, dropOut.play)]] };
  },
};

// ---- the dock
/** What the game calls the rows it has another name for. */
const NOW_DOCK = { ship: 'shipBought', rank: 'rankUp' };
const dockRow = (id) => ({
  id: `dock-${id}`, name: DOCK[id].name, group: 'dock', sided: id === 'rank',
  build(h, which, o) {
    const take = o.take ?? 'fit';
    if (id === 'level') return { length: 4.6, cues: [2, 3, 4, 5].map((lv, i) => [i * 0.95, (t) => (which === 'now' ? h.now.call(t, 'levelUp', lv) : put(h, 'dock', take === 'fit' ? `level-fit-${lv}` : 'level-chord', t, 0.9, (k, at, out) => DOCK.level[take](k, at, out, lv)))]) };
    if (which === 'now') return { length: DOCK[id].dur + 0.6, cues: [[0, (t) => h.now.call(t, NOW_DOCK[id] ?? id, ...(id === 'rank' ? [o.side ?? 'compact'] : []))]] };
    return { length: DOCK[id].dur + 0.6, cues: [[0, (t) => put(h, 'dock', `${id}-${take}`, t, DOCK[id].dur, id === 'rank' ? (k, at, out) => DOCK.rank[take](k, at, out, o.side ?? 'compact') : DOCK[id][take])]] };
  },
});

// ---- all of it at once: twenty-four seconds of a fleet battle's turning point
export function battleCues(h, which) {
  const rng = createRng(20), cues = [], fresh = which !== 'now';
  const near = () => rng.next() ** 2 * 0.7, side = () => rng.range(-1, 1), add = (at, fn) => cues.push([at, fn]);
  const KIND = ['energy', 'kinetic', 'energy', 'kinetic', 'explosive'];
  for (let t = 0.3; t < 23; t += rng.range(0.012, 0.045)) { // thirty-six ships: about 35 shots a second
    const n = near(), s = side(), kind = KIND[rng.int(0, 4)];
    add(t, (at) => (fresh ? put(h, 'guns', `foe-${kind}`, at, FOES[kind].dur, FOES[kind].play, { near: n * 0.8, side: s }) : rng.chance(0.5) ? h.now.call(at, 'foe', kind, place(n, s)) : h.now.call(at, 'blaster', 0, place(n, s, 0.4))));
  }
  for (const [from, to] of [[1, 3.2], [4.4, 6.2], [9, 11.5], [13.6, 15.4], [18.5, 21]]) for (let t = from, i = 0; t < to; t += 0.1, i++) { // your guns, at level 3
    add(t, (at) => (fresh ? put(h, 'yours', 'pulse-bolt', at, 0.13, (k, q, out) => PULSE_TAKES.bolt(k, q, out, 0.5), {}, 0.5) : h.now.call(at, 'blaster', 0.5)));
    if (i % 3 === 0) add(t + 0.15, (at) => (fresh ? put(h, 'hits', i % 2 ? 'hit-hull' : 'hit-shield', at, 0.2, HITS[i % 2 ? 'hull' : 'shield'].play, { near: 0.5, side: 0.1 }) : h.now.call(at, 'hit', i % 2 ? 'light' : 'shield', null, place(0.5, 0.1))));
  }
  for (let t = 1.7; t < 22; t += rng.range(0.7, 1.9)) { const n = 0.1 + near(), s = side(), size = rng.range(3, 7); add(t, (at) => (fresh ? put(h, 'blasts', 'blast', at, 1, (k, q, out) => blast(k, q, out, size), { near: n, side: s }) : h.now.call(at, 'explosion', size, place(n, s)))); }
  for (const t of [5, 5.3, 12, 16.2]) add(t, (at) => (fresh ? put(h, 'hits', 'hit-you', at, 0.3, HITS.you.play) : h.now.call(at, 'hitYou', true)));
  add(7, (at) => { // a capital jumps in
    if (!fresh) return h.now.call(at, 'arrival', 'capital', 'hegemony', place(1, 0.4));
    h.fresh.mix.duck('big', at + 1.4, 1.6);
    return put(h, 'ships', 'in-capital', at, 5, (k, q, out) => arrive(k, q, out, 'capital', 'hegemony'), { side: 0.4 });
  });
  for (let i = 0; i < 14; i++) add(12.3 + i * 0.13, (at) => { // a missile on you
    if (!fresh) return h.now.call(at, 'missileWarn', true);
    if (i === 0) h.fresh.mix.duck('warn', at, 1.9);
    return put(h, 'warn', 'warn-missile', at, 0.09, WARNINGS.missile.play);
  });
  add(16.6, (at) => { // a broadside about to fall across you
    if (!fresh) return h.now.call(at, 'tell', 1.6);
    h.fresh.mix.duck('warn', at, 1.6);
    return put(h, 'warn', 'warn-tell', at, 1.6, (k, q, out) => WARNINGS.tell.play(k, q, out, 1.6));
  });
  add(21, (at) => { // and one capital goes
    if (!fresh) return h.now.call(at, 'capitalBreaks');
    h.fresh.mix.duck('big', at, 1.6);
    return put(h, 'blasts', 'blast', at, 3, (k, q, out) => blast(k, q, out, 60));
  });
  return cues.sort((a, b) => a[0] - b[0]);
}
/** The music of it: a battle's turning point, and you are winning. */
export const TURNING = Object.freeze({ scene: 'march', stage: 2, mood: 'winning', mine: 'compact', theirs: 'hegemony' });
const mixedRow = {
  id: 'mixed', name: 'A fleet battle, everything at once', group: 'mixed',
  build(h, which) {
    if (which === 'now') return { length: 24.5, cues: [[0, (t) => { h.now.call(t, 'setMusic', SEED, 'belt'); h.now.call(t, 'setScene', TURNING); }], ...battleCues(h, which)], run: (until) => h.now.music(until) };
    const { band } = h.fresh;
    return { length: 24.5, run: band.run, cues: [[0, (t) => { band.set(TURNING); band.start(SEED, 'belt', t); }], ...battleCues(h, which)] };
  },
};

export const GROUPS = [
  { id: 'mixed', title: 'Everything at once' },
  { id: 'music', title: 'Music', note: 'Change a step while it plays: it comes in at the next bar.' },
  { id: 'weapons', title: 'Your weapons' },
  { id: 'arrivals', title: 'Ships arriving and leaving' },
  { id: 'jump', title: 'Your jump', note: 'Two seconds and more in the tunnel, then out.' },
  { id: 'dock', title: 'Upgrades and the bay' },
  { id: 'hits', title: 'Hits and kills' },
  { id: 'foes', title: 'Who is shooting' },
  { id: 'warnings', title: 'Warnings' },
  { id: 'silent', title: 'Silent today' },
  { id: 'powers', title: 'Modules and abilities' },
];

const afterCalm = (stage) => ({ scene: 'sector', stage: stage + 1 });
export const ITEMS = [
  mixedRow,
  musicRow('wave', 'A wave', ['First', 'Middle', 'Last'], afterCalm, { today: afterCalm }),
  musicRow('boss', 'A boss', ['Phase 1', 'Phase 2', 'Phase 3', 'Last stand'], (stage, scene) => ({ scene, stage }), { today: (stage, side) => ({ scene: BOSS_SCENES[side], stage }), takes: ['iron', 'voices', 'machine'], sides: true }),
  musicRow('raid', 'A capital raid', ['1st section', '2nd section', '3rd section', 'Finisher'], (stage) => ({ scene: 'raid', stage })),
  musicRow('battle', 'A fleet battle', ['Approach', 'Clash', 'Turning point', 'The kill'], (stage, scene) => ({ scene, stage }), { today: (stage) => ({ scene: 'march', stage }), takes: ['march', 'tide'], moods: true }),
  musicRow('duel', 'A squadron duel', ['Two sides', 'Last pair'], (stage) => ({ scene: 'duel', stage })),
  musicRow('incursion', 'A Bloom incursion', ['Quiet', 'Roused'], (stage) => ({ scene: 'incursion', stage })),
  ...Object.entries(WEAPONS).map(([id, w]) => weaponRow(id, w)),
  ...Object.keys(KINDS).map(arrivalRow),
  leaveRow('out-small', 'A ship jumps away', 'ship'),
  leaveRow('out-capital', 'A capital jumps away', 'capital'),
  jumpRow,
  ...Object.keys(DOCK).map(dockRow),
  ...Object.keys(HITS).map(hitRow),
  killRow('kill-small', 'You kill a dart', 4), killRow('kill-last', 'The last of a wave', 6, { last: true }), killRow('kill-boss', 'A boss breaks up', 66), killRow('kill-capital', 'A capital breaks up', 60, { capital: true }),
  ...Object.keys(FOES).map(foeRow),
  ...Object.entries(NOW_WARN).map(([id, call]) => simple(`warn-${id}`, WARNINGS[id].name, 'warnings', 'warn', WARNINGS[id].dur, WARNINGS[id].play, call, { sided: WARNINGS[id].sided })),
  missileRow,
  ...Object.entries(SILENT).map(([id, s]) => simple(`silent-${id}`, s.name, 'silent', s.bus, s.dur, s.play, NOW_SILENT[id])),
  ...Object.entries(POWERS).map(([id, p]) => simple(`power-${id}`, p.name, 'powers', 'yours', p.dur, p.play, NOW_POWER[id], { side: p.side })),
];
