// The places round the fights (src/audio/places.js) as the game plays them: every join of tests/placescene.js, heard by how loud the real pieces are (placeheard.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, SECTOR, calmly, ordinary } from '../src/audio/score.js';
import { PLACES } from '../src/audio/turns.js';
import { mergeVolume } from '../src/audio/volume.js';
import { halves, largestFall } from './fightscene.js';
import { COMES, IS, JOINS, PAGES, alone, away, endsOf, hide, home, launch, open } from './placescene.js';
import { bar, heard, packs, play } from './placeheard.js';

const BEFORE = [-0.065, -0.11]; // just before a bar: 0.15 s, too late for it, and a quarter
/** The leads that lie over what played may be cut to begin on a beat. */
const CUTS = /^over:note$|^jump:(gather|go)$|^launch:out$|^hangar:lead$|-fight:fill$/;
const moments = (n) => [...Array.from({ length: n }, (_, i) => i / n), ...BEFORE];
const MOMENTS = moments(4);
/** The moments a join is heard at: all 16 of a bar out of a fight, into one and into a run that is over. */
const momentsOf = (name) => moments(/fight|boss|to run over/.test(name) ? 16 : 6);
const PIANO = ['run over', 'the dock']; // the places a piano plays in: between its notes it falls by more than a join may
const PIANO_CALM = 'piano-calm'; // and the calm piece it plays: there only what falls in the piece itself may
const SILENCE = -70, HEARD = -50, CUT = 0.0032; // dB nobody hears; what still sounds; and that as a gain
const SECTORS = { calm: { scene: 'sector', stage: SECTOR.calm }, 'a fight': { scene: 'sector', stage: SECTOR.first } };
const fly = (scene, seed = 1) => [0, (audio) => { audio.setMusic(seed, 'belt'); audio.setScene(scene); audio.resume(); }];
/** The quietest and the loudest half second of each place by itself, and the most that one falls to the next, heard over `seconds` once it has come. */
const OWN = {};
const ALONE = { // the scripts, or each with its page's seed
  calm: Object.values(PAGES).map((page) => [[fly(SECTORS.calm)], page]), 'a fight': [[fly(SECTORS['a fight'])]], ...Object.fromEntries([['launch', 'launch'], ['jump', 'jump'], ['run over', 'over'], ['run won', 'won']].map(([name, place]) => [name, [[fly(SECTORS.calm), [3, (audio) => audio.setPlace(place)]]]])),
  'a pause': [[fly(SECTORS.calm), [3, (audio) => audio.pause()]]], 'the title': [open(1)], 'the dock': [[fly(SECTORS.calm), [1, (audio) => { audio.setPlace('hangar'); audio.suspend(); }]]] };
for (const [name, scripts] of Object.entries(ALONE)) {
  const seconds = { 'run won': 36, 'the title': 46, 'the dock': 108 }[name] ?? 84, all = [];
  for (const one of scripts) {
    const [script, page] = typeof one[1] === 'number' ? one : [one, 1];
    all.push(halves(await play(script, seconds, { deaf: 11, page })).slice(120));
  }
  OWN[name] = { low: Math.min(...all.flat()), high: Math.max(...all.flat()), fall: Math.max(...all.map((x) => largestFall(x).dB)) };
}

test('every join of the places, at any moment of a bar: it ends in the right place, nothing is cut, late or falls away, and there is no hole and no heap', async () => {
  const wrong = [], wholeBars = (offset) => { const at = offset + 0.01 - packs.jump.spare; return Math.abs(at - Math.round(at / bar) * bar) < 0.001; }; // (every sound of it starts a hundredth of a second early) // a calm piece opens in its bed, a bar before its tune, and rises from nothing
  const hear = async (name, ends, x, [calm, page]) => {
    const at = `${name}, ${x.toFixed(2)} of a bar in, ${calm} first`, game = await heard(name, x, 3, page), { said, ctx, go, slept, all, from } = game, [was, is] = endsOf(name);
    assert.match(said.at(-1)[1], ends, at);
    assert.deepEqual(ctx.cuts.filter(({ loud }) => loud > CUT), [], at);
    assert.deepEqual(ctx.starts.filter(({ name: of, t, offset, first }) => t + slept > go && offset > packs.jump.spare + 0.001 && !CUTS.test(of) && !(of.endsWith('-calm:bed') && first < CUT && wholeBars(offset))), [], `${at}: begun in its middle`);
    if (/boss/.test(name)) return; // the band is silent here
    // in the piano's own phrases a half second falls by more; and a run that is left sinks by 6 dB each, whatever it plays
    const loud = all.slice(from), own = Math.max(6, ...[was, is].filter((place) => PIANO.includes(place)).map((place) => OWN[place].fall + 0.5));
    const piece = alone(game, PIANO_CALM).slice(from);
    for (let i = 5; i < loud.length; i++) {
      const dB = Math.max(loud[i - 5], SILENCE) - Math.max(loud[i], SILENCE);
      assert.ok(dB <= Math.max(own, piece[i] > HEARD ? piece[i - 5] - piece[i] + 0.5 : 0), `${at}: falls by ${dB.toFixed(1)} dB, ${(i / 10 - 0.5).toFixed(1)} s after`);
    }
    const short = /boosted|two seconds/.test(name) ? OWN.calm.low : /straight off/.test(name) ? OWN['the dock'].low : name === 'calm to the dock' ? OWN['a pause'].low : 0; // what was flown before the jump is still going, and the dock's music as you take off; and a run is left from its pause, dark and quiet
    const low = Math.min(OWN[was].low, OWN[is].low, short) - 3, high = Math.max(OWN[was].high, OWN[is].high) + 1.5;
    for (const [i, dB] of loud.entries()) assert.ok(dB >= low && dB <= high, `${at}: ${dB.toFixed(1)} dB ${(i / 10 - 0.5).toFixed(1)} s after, of ${low.toFixed(1)} to ${high.toFixed(1)}`);
  };
  for (const [name, { ends }] of Object.entries(JOINS)) for (const [i, x] of momentsOf(name).entries()) await hear(name, ends, x, Object.entries(PAGES)[i % 4]).catch(({ message }) => wrong.push(message));
  assert.equal(wrong.join('\n'), '');
});

test('the run is over: its high D is there in a tenth of a second and does not rest till the piano plays', async () => {
  const { at, script } = JOINS['calm to run over'];
  for (const x of MOMENTS) {
    const go = at + x * bar;
    let piano = null;
    await play(script(go), go + 4 * bar, { each(t, { ctx }) {
      if (t < go + 0.1 || piano) return;
      const loud = (name) => ctx.playing().filter((s) => s.name === name).reduce((sum, s) => sum + s.loud, 0);
      if (loud('over:alone') > 0.1) piano = t - go;
      assert.ok(loud('over:note') > 0.3, `${(t - go).toFixed(2)} s after the blow`);
    } });
    assert.ok(piano > 1.2 * bar && piano < 2.4 * bar, `the piano after ${piano} s`);
  }
});

test('off the strip the hangar\'s music sinks, and with it what is left of the run that is over, and the first sector brings the calm music', async () => {
  for (const hidden of [[], hide(40.5, 6)]) { // hidden in the lead into the hangar, the rest of it is heard once the tab is looked at
    let scrap = 0;
    const { said } = await play([...JOINS['run over to the dock'].script(40), ...hidden, ...away(50, 2)], 76, { deaf: Infinity, each(t, { ctx }) {
      if (t > 50 + 2.5 * bar) scrap = Math.max(scrap, ...ctx.playing().filter(({ name }) => /^over/.test(name)).map(({ loud }) => loud));
    } });
    assert.match(said.at(-1)[1], JOINS['launch to calm'].ends);
    assert.equal(scrap, 0, 'of the run that is over, in the next');
  }
});

test('on the summary its music is heard whenever sound and music are on: turned off and on, or up from nothing, its pack there or still to come', async () => {
  const set = (t, volume) => [t, (audio) => audio.setVolume(mergeVolume({ music: 1, effects: 0.5, off: false, ...volume }))], dying = JOINS['calm to run over'].script(30);
  const ways = { 'sound off and on': [set(40, { off: true }), set(44)], 'music to nothing and back': [set(40, { music: 0 }), set(44)], 'dead with the music at nothing': [set(20, { music: 0 }), set(44)] };
  for (const [way, turns] of Object.entries(ways)) for (const late of [{}, { over: 50 }]) {
    const { said, ctx } = await play([...dying, ...turns].sort(([a], [b]) => a - b), 80, { deaf: Infinity, late }), at = `${way}, ${late.over ? 'its pack late' : 'its pack there'}`;
    assert.equal(said.at(-1)[1], 'over', at);
    assert.ok(ctx.playing().some(({ name, loud }) => name === 'over:alone' && loud > 0.1), `${at}: no piano`);
    const { said: left } = await play([...dying, ...turns, [80, (audio) => audio.setPlace('hangar')]].sort(([a], [b]) => a - b), 90, { deaf: Infinity, late });
    assert.equal(left.at(-1)[1], 'hangar', `${at}: left`);
  }
});

test('a place whose pack is not there: what played goes on, and after a run there is silence', async () => {
  const { jump, over, won, hangar, ...rest } = packs;
  assert.ok(jump && over && won && hangar);
  const end = async (name) => { const { at, script, seconds } = JOINS[name]; return (await play(script(at), at + seconds, { packs: rest })).said.at(-1)[1]; };
  for (const name of ['calm to jump', 'jump to calm, boosted']) assert.match(await end(name), JOINS['jump to calm'].ends, name);
  for (const name of ['calm to run over', 'run over to the dock', 'calm to the dock', 'the title to the dock']) assert.equal(await end(name), '', name);
});

const into = (t) => [fly(SECTORS.calm), [t, (audio) => audio.setPlace('jump')]];
const out = (t) => [t, (audio) => { audio.setMusic(2, 'belt'); audio.setPlace(null); audio.setScene(SECTORS.calm); }];
/** How loud each layer sounds now, by its name. */
const layersNow = (ctx) => ctx.playing().reduce((all, { name, loud }) => ({ ...all, [name]: (all[name] ?? 0) + loud }), {});

test('in the tunnel: its tune is heard by 6 s, its bed after it and the tune again, and neither is more than 2 dB over the calm flight before', async () => {
  for (const x of MOMENTS) {
    const t = 30 + x * bar, seen = [];
    const game = await play(into(t), t + 70, { each(now, { ctx }) {
      const { 'jump:run': run = 0, 'jump:map': bed = 0 } = layersNow(ctx), is = run > 0.1 && bed < 0.01 ? 'tune' : bed > 0.1 && run < 0.01 ? 'bed' : null;
      if (now > t && is && is !== seen.at(-1)?.is) seen.push({ is, at: now - t });
    } });
    assert.deepEqual(seen.map(({ is }) => is).slice(0, 4), ['tune', 'bed', 'tune', 'bed'], `${x}`);
    assert.ok(seen[0].at <= 6, `the tune after ${seen[0].at.toFixed(1)} s`);
    const loud = halves(game), mean = (a, z) => 10 * Math.log10(loud.slice(a * 10, z * 10).reduce((sum, dB) => sum + 10 ** (dB / 10), 0) / ((z - a) * 10));
    for (const a of [6, 26]) assert.ok(mean(Math.round(t) + a, Math.round(t) + a + 16) <= mean(5, 29) + 2, `${a} s in: ${mean(Math.round(t) + a, Math.round(t) + a + 16).toFixed(1)} dB, and the flight ${mean(5, 29).toFixed(1)}`);
  }
});

test('the launch is louder than the hangar, and no more than 5 dB over any calm piece of the three peoples', async () => {
  const mean = (game, a, z) => { const loud = halves(game).slice(a * 10, z * 10); return 10 * Math.log10(loud.reduce((sum, dB) => sum + 10 ** (dB / 10), 0) / loud.length); };
  const game = await play([...home(40), ...launch(40)], 90), chase = mean(game, 58, 88), hangar = mean(game, 14, 38);
  assert.ok(chase > hangar + 3, `${chase.toFixed(1)} dB, and the hangar ${hangar.toFixed(1)}`);
  for (const name of ['piano-calm', 'synth-calm', 'title-calm']) {
    const flown = await play([fly(SECTORS.calm)], 104, { page: PAGES[name] }), calm = mean(flown, 20, 103); // before the next one's turn
    assert.equal(flown.said.at(-1)[1], name);
    assert.ok(chase <= calm + 5, `${chase.toFixed(1)} dB, and ${name} ${calm.toFixed(1)}`);
  }
});

test('in the tunnel a layer that is not heard has no source for longer than two bars', async () => {
  const silent = new Map();
  await play(into(30), 120, { deaf: Infinity, each(now, { ctx }) {
    if (now < 34) return;
    const loud = layersNow(ctx);
    for (const name of ['jump:run', 'jump:map']) {
      if (!(loud[name] < CUT)) silent.delete(name);
      else if (!silent.has(name)) silent.set(name, now);
      else assert.ok(now - silent.get(name) < 2 * bar, `${name}, ${(now - 30).toFixed(1)} s in`);
    }
  } });
});

test('out of the tunnel, tune or bed: what played holds till its lead is there, by the next beat', async () => {
  for (const stay of [8, 15, 30]) for (const x of MOMENTS) {
    const t = 30 + stay + x * bar, [{ ctx, ...game }, stayed] = await Promise.all([[...into(30), out(t)], into(30)].map((script) => play(script, t + 8, { deaf: t - 2 }))), go = ctx.starts.find(({ name }) => name === 'jump:go');
    assert.ok(go && go.t - t < 0.25 + bar / 4 + 0.05, `${stay} s, ${x}: the lead after ${go?.t - t} s`);
    const [{ dB, at }, own] = [game, stayed].map((of) => largestFall(halves(of, t + 8).slice(Math.round(t * 10) - 5).slice(0, 25))); // the bed's own phrases fall by more
    assert.ok(dB <= Math.max(4, own.dB + 0.5), `${stay} s, ${x}: falls by ${dB.toFixed(1)} dB ${(at - 0.5).toFixed(1)} s after`);
  }
});

test('into a fight whose pack is not there: the band comes in once, on the bar the lead out of the tunnel leads to', async () => {
  const { 'chase-fight': fight, ...rest } = packs;
  assert.ok(fight);
  for (const name of ['jump to a fight', 'jump to a fight, boosted']) for (const x of MOMENTS) {
    const { at, script } = JOINS[name], t = at + x * bar, { said, ctx } = await play(script(t), t + 12, { packs: rest, deaf: Infinity }), came = said.filter(([when]) => when >= t);
    const lead = ctx.starts.find(({ name: of }) => of === 'jump:up'), lands = lead.t - lead.offset + packs.jump.spare + bar, band = came.filter(([, is], i) => /band/.test(is) && !/band/.test(came[i - 1]?.[1]));
    assert.equal(band.length, 1, `${name}, ${x}: ${JSON.stringify(came)}`);
    assert.equal(came.at(-1)[1], 'band');
    assert.ok(band[0][0] < lands + 0.05 && band[0][0] > lands - 0.6, `${name}, ${x}: the band at ${band[0][0]}, its bar at ${lands}`);
  }
});

test('a fight that comes just after an arrival: a drum within two beats, its layers within a bar and a half, and the lead sinks under it', async () => {
  for (const after of [0.5, 2, 4]) for (const x of MOMENTS) {
    const t = 50 + x * bar, begun = t + after, at = `${after} s, ${x}`;
    const { ctx } = await play([...into(30), out(t), [begun, (audio) => audio.setScene(SECTORS['a fight'])]], begun + 9, { deaf: Infinity, each(now, { ctx }) {
      if (now > begun + 2.5 * bar) assert.ok((layersNow(ctx)['jump:go'] ?? 0) < 0.01, `${at}: the lead is still there`);
    } });
    const first = (name) => ctx.starts.find((s) => s.t > begun && s.name === `chase-fight:${name}`)?.t - begun;
    assert.ok(first('fill') < bar / 2 + 0.2, `${at}: the drum after ${first('fill')} s`);
    assert.ok(first('bed') < 1.5 * bar, `${at}: its layers after ${first('bed')} s`);
  }
});

/** What main.js calls the places (its placeNow), as the joins name them; and the music of the scenes, which the same rules part into three. */
const NAMES = { over: 'run over', won: 'run won', title: 'the title', hangar: 'the dock' };
const SCENE = new Set(Object.entries(SCENES).flatMap(([scene, { stages }]) => stages.map((_, stage) => ({ scene, stage }))).map((state) => (calmly(state) ? 'calm' : ordinary(state) ? 'a fight' : 'a boss')));
const AROUND = Object.keys(PLACES).map((place) => NAMES[place] ?? place), EVERY = [...SCENE, ...AROUND];
/** The pairs the game never goes between, and what stands there instead. */
const NEVER = {
  'the summary comes first, and is a run over': ['run won to the dock'],
  'you wake in calm flight, at a gate or a strip': ['jump to run won'],
  'the tunnel is behind the last page': ['run won to calm', 'run won to a fight', 'run won to a boss'],
  'the way out of a run that is over is the dock': ['calm', 'a fight', 'a boss', 'jump', 'run won'].map((to) => `run over to ${to}`),
  'the way out of the dock is the launch, off a visit too': ['calm', 'a fight', 'a boss', 'jump', 'run over', 'run won'].flatMap((to) => [`the dock to ${to}`, `the title to ${to}`]),
  'you launch from the dock': [...SCENE, 'jump', 'run over', 'run won'].map((from) => `${from} to launch`),
  'you are in the first sector before it can end': ['launch to run over', 'launch to run won'],
  'the title is there once, as the page opens': [...SCENE, ...AROUND].filter((from) => from !== 'the title').map((from) => `${from} to the title`),
  'you dock at your own base, or turn back from a take-off, in calm flight; out of a fight or the tunnel the summary comes first': ['a fight to the dock', 'a boss to the dock'],
};

test('every pair of places the game goes between has its join here, and main.js knows no other place', () => {
  const [, body] = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').match(/\nfunction placeNow\(\) \{(.*?)\n\}/s);
  const said = [...body.replace(/mode === '\w+'/g, '').matchAll(/'(\w+)'/g)].map(([, place]) => place);
  assert.deepEqual([...new Set(said)].sort(), Object.keys(PLACES).sort());
  const pairs = EVERY.flatMap((a) => EVERY.filter((b) => a !== b && (AROUND.includes(a) || AROUND.includes(b))).map((b) => `${a} to ${b}`));
  const played = new Set(Object.keys(JOINS).map((name) => endsOf(name).join(' to '))), never = Object.values(NEVER).flat();
  assert.deepEqual(pairs.filter((pair) => !played.has(pair) && !never.includes(pair)), [], 'with no join');
  assert.deepEqual(never.filter((pair) => played.has(pair) || !pairs.includes(pair)), [], 'never, and yet it is played or is no pair');
});

test('the place follows the mode, and is told by nothing else: what sets the mode tells it, and each frame', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), told = [...main.matchAll(/audio\.setPlace\((.*)\);/g)].map(([, what]) => what);
  assert.deepEqual(told, ['placeNow()', 'placeNow()']);
  assert.match(main.match(/\nfunction setMode\(m\) \{.*?\n\}/s)[0], /mode = m;.*audio\.setPlace\(placeNow\(\)\);/s);
  const leave = main.match(/\nfunction leaveRunOver\(tab\) \{.*?\n\}/s)[0];
  assert.match(leave, /setMode\('hangar'\);\n\s*showBackdrop\(\);/, 'no frame is drawn with the summary still the mode');
  assert.match(main.match(/\nfunction enterRoute\(.*?\n\}/s)[0], /endingPage\.show\(.*setMode\('route'\);/s, 'the run won is no jump first');
});

const INTO = [0.5, 1.6]; // bars into a join that it is cut into at
/** Seconds from coming to a place till it alone is heard: the won run's theme is played out, and a fight rests and ends on its chord. */
const settled = (is) => ({ 'run won': 40, calm: 24, 'the dock': 20, launch: 20 })[is] ?? 16;
/** A join cut into at `t` by what `cut(t)` says, in place of all that it was to say from there: how it stands `seconds` after. */
const cutInto = ({ at, script }, t, cut, seconds) => play([...script(at).filter(([when]) => when < t), ...cut(t)], t + seconds, { deaf: Infinity });
/** What is wrong with a game that is to be in place `is`: what is heard, its layers and no other source. */
function faults({ said, ctx, slept }, is, { ends = IS[is].ends, away = 0 } = {}) {
  const { layers } = IS[is], sounds = ctx.playing(), left = sounds.filter(({ name }) => !layers?.test(name)), all = [];
  if (!ends.test(said.at(-1)[1])) all.push(`heard is '${said.at(-1)[1]}'`);
  if (left.length) all.push(`left over: ${left.map(({ name, loud }) => `${name} at ${loud.toFixed(3)}`).join(', ')}`);
  if (layers && !sounds.some(({ loud }) => loud > 0.05)) all.push('nothing sounds');
  if (slept < away) all.push(`slept ${slept.toFixed(1)} s`);
  return all.join('; ');
}
/** Every cut is heard, and all that is wrong is told together. */
async function none(cuts) {
  const wrong = [];
  for (const [at, game, is, more] of cuts) {
    const fault = faults(await game(), is, more);
    if (fault) wrong.push(`${at}: ${fault}`);
  }
  assert.ok(cuts.length);
  assert.equal(wrong.join('\n'), '');
}

test('dying or quitting in the middle of any join ends in the run over, or in the hangar', async () => {
  const cuts = [];
  for (const [name, join] of Object.entries(JOINS)) for (const x of INTO) for (const is of ['run over', 'the dock']) {
    const [, to] = endsOf(name);
    if (/^the title/.test(name) || to === 'the dock' || (to === 'run over' && is === 'run over')) continue; // there is no run to lose
    cuts.push([`${name}, ${x} bars in: ${is}`, () => cutInto(join, join.at + x * bar, COMES[is], 16), is]);
  }
  await none(cuts);
});

test('a tab hidden in the middle of any join sleeps, and it ends where it was to once the tab is looked at', async () => {
  const cuts = [], away = 6;
  for (const [name, { at, script, ends }] of Object.entries(JOINS)) for (const x of INTO) {
    const t = at + x * bar, [, is] = endsOf(name), held = script(at).map(([when, what]) => [when < t ? when : when + away, what]); // the game stands still meanwhile
    cuts.push([`${name}, hidden ${x} bars in`, () => play([...held, ...hide(t, away)].sort(([a], [b]) => a - b), t + away + settled(is), { deaf: Infinity }), is, { ends, away: away - 1 }]);
  }
  await none(cuts);
});

test('a second change in the middle of any join ends in the last place asked for', async () => {
  const cuts = [], pairs = new Set(Object.keys(JOINS).map((name) => endsOf(name).join(' to ')));
  for (const [name, join] of Object.entries(JOINS)) for (const next of EVERY) {
    const [, is] = endsOf(name), come = Math.max(...join.script(join.at).map(([t]) => t)); // a jump ends before you go on
    if (/run over|the dock/.test(next) || !pairs.has(`${is} to ${next}`)) continue; // dying and quitting are above
    for (const x of INTO) cuts.push([`${name}, ${x} bars in: ${next}`, () => cutInto(join, come + x * bar, (t) => COMES[next](t), settled(next)), next]);
  }
  await none(cuts);
});

test('turned back to the hangar from a take-off, what played is out before the sound sleeps: no scrap of it starts the next run', async () => {
  const scraps = [], back = 30, off = back + 6;
  for (const x of MOMENTS) {
    const t = back + x * bar;
    await play([...JOINS['calm flight by itself'].script(), [t - 1, (audio) => audio.pause()], [t, (audio) => audio.finish()], ...launch(off)], off + 2 * bar, { each: (now, { ctx, audio }) => {
      if (now <= off) return;
      const old = ctx.playing().filter(({ name }) => name.startsWith('piano-calm:')); // the first run's; the next one's is another
      if (old.length || /piano/.test(audio.music())) scraps.push(`${x.toFixed(2)} bars in, ${(now - off).toFixed(2)} s into the run: ${old.map(({ name, loud }) => `${name} ${loud.toFixed(3)}`)}`);
    } });
  }
  assert.deepEqual(scraps.slice(0, 4), []);
});

test('the first click wakes the title\'s piece, once a page: its intro, its loop once, its lead, and the hangar\'s from there, whichever screen is up', async () => {
  for (const place of ['title', 'hangar']) {
    const { said, ctx } = await play([...open(2, place), ...(place === 'title' ? [[9, (audio) => audio.setPlace('hangar')]] : []), [70, (audio) => audio.setPlace('title')]], 90, { deaf: Infinity, seed: null });
    const first = (name) => ctx.starts.find((s) => s.name === name), barsTo = (name) => (first(name).t - first(name).offset - first('title:intro').t) / bar;
    assert.deepEqual(said.map(([, is]) => is).filter(Boolean), ['title', 'hangar'], place);
    assert.ok(first('title:intro').t < 2.5, `${place}: after ${first('title:intro').t - 2} s`);
    for (const [name, b] of [['title:loop', 4], ['title:out', 20], ['hangar:music', 22], ['hangar:machine', 22]]) assert.ok(Math.abs(barsTo(name) - b) < 0.06, `${place}: ${name} at bar ${barsTo(name).toFixed(2)}`);
  }
});

test('a key that does not let the sound start, as Escape in a browser, is not the page\'s first: the next one is, and the title\'s piece is heard whole', async () => {
  const page = new EventTarget(), press = (kind) => [() => page.dispatchEvent(new Event(kind))];
  let locked = true, runs = 0;
  const lock = (ctx) => {
    const { resume } = ctx;
    ctx.state = 'suspended';
    ctx.resume = () => { if (locked) return new Promise(() => {}); runs++; return resume(); };
  };
  const script = [[0, (audio, ctx) => { lock(ctx); audio.setPlace('title'); audio.wakenBy(page); }], [2, ...press('keydown')], [3, ...press('keydown')], [5, () => { locked = false; }], [5, ...press('keydown')], [8, ...press('keydown')]];
  const { said, ctx } = await play(script, 12, { deaf: Infinity, seed: null });
  assert.ok(runs > 0, 'never asked again once it may run');
  assert.deepEqual(said.map(([, is]) => is).filter(Boolean), ['title']);
  const intro = ctx.starts.filter((s) => s.name === 'title:intro');
  assert.ok(intro[0].t < 0.5, `its first sound at ${intro[0].t} s of the context's time`);
  assert.equal(ctx.state, 'running');
});

test('docked at your base within a run, out of the tunnel: the hangar\'s music, never the title\'s, till you take off', async () => {
  const page = [[0, (audio) => audio.setPlace('title')]], calm = { scene: 'sector', stage: SECTOR.calm }; // no click woke the title's piece: it is still due
  const script = [...page, [1, (audio) => { audio.setPlace(null); audio.setScene(calm); audio.resume(); }], [12, (audio) => audio.setPlace('jump')], [20, (audio) => audio.setPlace(null)], [22, (audio) => audio.setPlace('hangar')], [50, (audio) => audio.setPlace(null)]];
  const { said } = await play(script, 62, { deaf: Infinity }), last = (t) => said.filter(([at]) => at <= t).at(-1)[1];
  assert.ok(!said.some(([, is]) => /title$/.test(is)), said.join(' | '));
  assert.equal(last(30), 'hangar');
  assert.equal(last(49), 'hangar');
  assert.match(last(62), /-calm$/);
});

test('you land on a visit: the calm piece lies under the piano\'s first notes, two bars of it', async () => {
  for (const x of MOMENTS) {
    let calm = [];
    const t = 30 + x * bar, { ctx } = await play([fly(SECTORS.calm), [t, (audio) => audio.setPlace('hangar')]], 44, { each: (at, game) => { if (at > t) calm.push([at, Math.max(0, ...game.ctx.playing().filter(({ name }) => /-calm:/.test(name)).map(({ loud }) => loud))]); } });
    const piano = ctx.starts.find(({ name }) => name === 'hangar:music').t, at = `landed ${x.toFixed(2)} bars in`, own = calm[0][1];
    assert.ok(piano >= t - 0.1 && piano <= t + 1.2 * bar, `${at}: the piano ${(piano - t).toFixed(2)} s after`);
    calm = calm.map(([when, loud]) => [(when - piano) / bar, loud]);
    assert.ok(calm.filter(([bars]) => bars > 0 && bars < 0.5).every(([, loud]) => loud > 0.3 * own), `${at}: nothing under its first notes`);
    assert.ok(calm.filter(([bars]) => bars > 2.1).every(([, loud]) => loud === 0), `${at}: still there after two bars`);
  }
});

test('the hangar\'s pack late: the piano alone, or the title\'s loop, plays on till it is there, and there is no hole', async () => {
  for (const [name, more] of [['run over to the dock', 20], ['the title to the dock', 20]]) for (const x of MOMENTS) {
    const { at, script } = JOINS[name], t = at + x * bar, end = t + more + 12, game = await play(script(t), end, { late: { hangar: t + more - 8 }, deaf: t - 3 });
    assert.equal(game.said.at(-1)[1], 'hangar', `${name}, ${x}`);
    const { dB, at: when } = largestFall(halves(game, end).slice(Math.round(t * 10) - 5)), most = Math.max(6, OWN[endsOf(name)[0]].fall + 0.5);
    assert.ok(dB <= most, `${name}, ${x}: falls by ${dB.toFixed(1)} dB, ${(when - 0.5).toFixed(1)} s after`);
  }
});

test('the launch\'s pack late or lost: the hangar plays on till it is there, or till the first sector is, and there is no hole', async () => {
  const { launch: gone, ...rest } = packs, calm = JOINS['launch to calm'].ends, wrong = [];
  assert.ok(gone);
  const ways = [ // seconds over your base, which packs, what is heard from the take-off on
    ['late', 30, { late: { launch: 52 } }, ['hangar', 'launch', calm]], ['late, and straight off the strip', 2, { late: { launch: 52 } }, ['hangar', calm]],
    ['lost', 20, { packs: rest }, ['hangar', calm]], ['lost, and straight off the strip', 2, { packs: rest }, ['hangar', calm]]];
  for (const [way, long, more, heard] of ways) for (const x of MOMENTS) {
    const t = 40 + x * bar, end = t + long + 24, game = await play([...home(t), ...away(t, long)], end, { ...more, deaf: t - 3 }), at = `${way}, ${x}`;
    const came = game.said.filter(([when, is], i, all) => when > 35 || all[i + 1]?.[0] > 35).map(([, is]) => is);
    const plays = came.filter((is) => is && !is.includes(', ')); // while one goes under the next both are named, or neither
    if (plays.length !== heard.length || !heard.every((is, i) => (is === calm ? calm.test(plays[i]) : is === plays[i]))) wrong.push(`${at}: ${came.join(' | ')}`);
    const loud = halves(game, end).slice(Math.round(t * 10) - 5), { dB, at: when } = largestFall(loud), low = Math.min(...loud), most = Math.max(6, OWN['the dock'].fall + 0.5);
    if (dB > most) wrong.push(`${at}: falls by ${dB.toFixed(1)} dB, ${(when - 0.5).toFixed(1)} s after`);
    if (low < Math.min(OWN['the dock'].low, OWN.calm.low) - 3) wrong.push(`${at}: ${low.toFixed(1)} dB, ${(loud.indexOf(low) / 10 - 0.5).toFixed(1)} s after`);
  }
  assert.equal(wrong.join('\n'), '');
});

test('the hangar after sound or music was off, and its tab or the title\'s hidden: it is heard again, and the title\'s piece goes on from where it was', async () => {
  const set = (t, volume) => [t, (audio) => audio.setVolume(mergeVolume({ music: 1, effects: 0.5, off: false, ...volume }))], docked = JOINS['run over to the dock'].script(40);
  for (const [way, turns] of Object.entries({ 'sound off and on': [set(50, { off: true }), set(54)], 'music to nothing and back': [set(50, { music: 0 }), set(54)], hidden: hide(50, 6) })) {
    const { said, ctx } = await play([...docked, ...turns], 64, { deaf: Infinity });
    assert.equal(said.at(-1)[1], 'hangar', way);
    for (const name of ['hangar:music', 'hangar:machine']) assert.ok(ctx.playing().some((s) => s.name === name && s.loud > 0.05), `${way}: ${name}`);
  }
  const { said, slept } = await play([...open(2), ...hide(20, 6)], 66, { deaf: Infinity, seed: null });
  assert.ok(slept > 5);
  assert.deepEqual(said.map(([, is]) => is).filter((is, i, all) => is && is !== all[i - 1]), ['title', 'hangar']);
});
