// The band (band.js): what waits for the bar and what for the beat, and that nothing is cut, doubled or late.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBand } from '../src/audio/band.js';
import { createKit } from '../src/audio/kit.js';
import { KEYS, planMusic } from '../src/audio/music.js';
import { ENDING, LAST, SECTOR, partOf, scoreAt } from '../src/audio/score.js';
import { fakeContext } from './audiokit.js';

const MIDDLE = { scene: 'sector', stage: SECTOR.middle }, CALM = { scene: 'sector', stage: SECTOR.calm };
const boss = (stage, theirs = 'hegemony') => ({ scene: 'iron', stage, theirs });
const bar = (state) => (4 * 60) / partOf(state).bpm;

/** A band playing `state` from the clock's 0.05 s on: `go(seconds)` runs it as the game does; `steps` are the moments it entered each change. */
function playing(state) {
  const fake = fakeContext(), ctx = new fake.Ctx(), kit = createKit(ctx, () => 0.5), out = ctx.createGain(), band = createBand(kit, out);
  band.start(7, 'belt', 0);
  band.set(state);
  const go = (seconds) => { for (const end = ctx.currentTime + seconds; ctx.currentTime < end - 1e-9;) { band.run(ctx.currentTime + 0.12, ctx.currentTime); ctx.currentTime += 0.025; } };
  /** When the gain of any layer named was last told to change, and to what. */
  const moves = (name, i) => band.layers[name][i].gain.events.filter((e) => e.kind === 'target');
  return { fake, ctx, band, go, moves, out };
}
/** The first note's clock time after `t`. */
const starts = (fake, t = -1) => fake.starts.map((s) => s.t).filter((s) => s > t).sort((a, b) => a - b);
const onGrid = (t, dur, from = 0.05) => Math.abs((t - from) / dur - Math.round((t - from) / dur)) < 1e-6;

test('a change of stage lands on the bar line, on the same desk, its layers fading', () => {
  const { band, go, moves } = playing(MIDDLE);
  go(1);
  const before = moves('kick', 1).length + moves('kick', 0).length;
  band.set(CALM);
  go(0.5);
  assert.equal(moves('kick', 1).length + moves('kick', 0).length, before, 'before the bar line');
  go(2);
  const [fade] = [...moves('kick', 0), ...moves('kick', 1)].filter((e) => e.v === 0 && e.over > 0.3);
  assert.ok(fade && onGrid(fade.at, bar(MIDDLE)), `at ${fade?.at}`);
});

test('asked for and taken back before the bar line, nothing changes', () => {
  const { fake, band, go } = playing(MIDDLE);
  go(1);
  const targets = fake.targets.length;
  band.set(CALM);
  band.set({ ...MIDDLE });
  go(3);
  assert.equal(fake.targets.length, targets);
});

test('a last stand comes in on the next beat, from the top of its tune', () => {
  const { band, go, moves } = playing(boss(2));
  go(1);
  band.set(boss(3));
  go(0.75);
  const now = [...moves('heart', 0), ...moves('heart', 1)].filter((e) => e.v > 0);
  assert.equal(now.length, 1);
  assert.ok(onGrid(now[0].at, bar(boss(2)) / 4) && now[0].at < 1.75, `at ${now[0].at}`);
});

test("a raid's finisher climbs from its own first bar, though it comes in on the line of the raid's seventh", () => {
  const raid = (stage) => ({ scene: 'raid', stage, theirs: 'compact' }), { fake, band, go } = playing(raid(2)), root = 440 * 2 ** ((KEYS.belt.root - 69) / 12);
  go(0.05 + 6 * bar(raid(2)) - 0.4); // past the last beat before the line
  fake.nodes.length = 0;
  band.set(raid(LAST));
  go(2);
  const near = (hz) => fake.nodes.some((n) => n.frequency?.events[0] && Math.abs(n.frequency.events[0].v / hz - 1) < 0.004);
  assert.ok(near(root) || near(root / 2) || near(root * 2), 'its first bars are on the root');
  assert.ok(!near(root * 2 ** (1 / 12)), 'and not a semitone up');
});

test('from one scene to the next the old one is left to ring and fade at its own desk', () => {
  const { fake, ctx, band, go } = playing(MIDDLE);
  go(1);
  band.set(boss(0));
  go(2);
  const desks = [0, 1].map((i) => band.layers.drone[i].to[0].gain.events), t = ctx.currentTime;
  const [down] = desks.map((d) => d.at(-1)).filter((e) => e.v === 0), [up] = desks.map((d) => d.at(-1)).filter((e) => e.v === 1);
  assert.equal(down.at, up.at, 'the two pass at one moment');
  assert.ok(down.over > 0.2 && up.over < 0.05 && down.at < t, 'the old falls away, the new is there');
  assert.ok(starts(fake, up.at - 1e-6)[0] <= up.at + 1e-6, 'and plays on that very beat');
});

test('called in over other music, the drums are there at once and the notes come as that goes out; alone, all of it is there at once', () => {
  for (const over of [0, 4]) {
    const { ctx, band, moves } = playing(null), { layers } = partOf(boss(2)), up = (name) => [0, 1].flatMap((i) => moves(name, i)).filter((e) => e.v > 0).map((e) => e.at)[0] ?? 0;
    band.set(boss(2), over);
    for (; ctx.currentTime < 1; ctx.currentTime += 0.025) band.run(ctx.currentTime + 0.12, ctx.currentTime);
    const drums = ['kick', 'taiko', 'tick'].filter((name) => layers[name]), notes = ['strings', 'bass', 'brass', 'tune'].filter((name) => layers[name]);
    assert.ok(drums.length && notes.length);
    for (const name of drums) assert.ok(up(name) < 0.3, `${name} at ${up(name)}`);
    for (const name of notes) assert.ok(over ? up(name) > 1 : up(name) < 0.3, `${name} at ${up(name)}, over ${over}`);
  }
});

test('the drums fill from the next beat to the bar line and strike on it', () => {
  const { fake, band, go } = playing(CALM); // no drums of its own
  go(0.7);
  const drums = () => fake.nodes.filter((n) => n.type === 'wave').map((n) => n.began);
  band.fill();
  go(3);
  const at = drums(), dur = bar(CALM) / 16;
  assert.ok(at.length > 3 && at.every((t) => onGrid(t, dur)), at.join());
  assert.ok(onGrid(at[0], 4 * dur) && Math.abs(at.at(-1) - (0.05 + 16 * dur)) < 1e-6, at.join());
});

test("under a fill the scene's own drums wait, and none is struck twice", () => {
  const { fake, band, go } = playing(boss(2));
  go(0.7);
  band.fill();
  go(3);
  const at = fake.nodes.filter((n) => n.type === 'wave').map((n) => Math.round(n.began * 1000)).sort((a, b) => a - b);
  assert.ok(at.length > 12);
  assert.deepEqual(at.filter((t, i) => t === at[i - 1] && t !== Math.round(1000 * (0.05 + bar(boss(2))))), []);
});

test('an ending is played whole from the next beat, and what comes after waits for it', () => {
  const { fake, band, go, ctx } = playing(boss(3));
  go(2);
  band.end(true, null);
  band.set(CALM);
  const t = ctx.currentTime;
  go(0.7);
  const from = Math.max(...starts(fake)) , left = band.ending(ctx.currentTime);
  assert.ok(left > 5 && left < 7, `${left} s left`);
  assert.ok(from > t + 2, 'its last chord is queued with its first');
  fake.starts.length = 0;
  go(ENDING.beats * 60 / ENDING.bpm - 1.5);
  assert.equal(fake.starts.length, 0, 'nothing plays over it');
  go(2);
  assert.ok(fake.starts.length > 0, 'and then the calm comes in');
});

test('with nothing to follow it, the band is silent after an ending', () => {
  const { fake, band, go } = playing(boss(1));
  go(1);
  band.end(false, 'hegemony');
  band.set(null);
  go(8);
  fake.starts.length = 0;
  go(3);
  assert.equal(fake.starts.length, 0);
  assert.equal(band.ending(100), 0);
});

test("with your hull nearly gone the band is dulled, your heart beats, and the score's own is left out", () => {
  const { fake, band, go, out } = playing(boss(3));
  const leadsTo = (n, to, seen = new Set()) => n === to || (!seen.has(n) && seen.add(n) && n.to.some((next) => next.kind && next.kind !== 'filter' && leadsTo(next, to, seen)));
  /** The low knocks heard past the muffle over `seconds`, looked at while they are plugged in. */
  const knocks = (seconds) => {
    const heard = new Set();
    for (let i = 0; i < seconds * 4; i++) { go(0.25); for (const n of fake.nodes) if (n.type === 'wave' && leadsTo(n, out)) heard.add(n); }
    return heard.size;
  };
  assert.equal(knocks(2), 0);
  band.hurt(true);
  const n = knocks(4);
  assert.ok(n >= 6 && n <= 10, `${n} knocks`);
  band.hurt(false);
  go(1.5);
  assert.equal(knocks(3), 0);
});

test('after a stall the band goes on from now, rather than playing a pile of late notes', () => {
  const { fake, ctx, go } = playing(MIDDLE);
  go(1);
  ctx.currentTime += 60;
  fake.starts.length = 0;
  go(0.1);
  assert.ok(fake.starts.length < 12, `${fake.starts.length} notes`);
  assert.ok(fake.starts.every((s) => s.t >= s.now));
});

test('an ending asked for while nothing is played for a while is let go; one within a short stall is not', () => {
  for (const [stall, kept] of [[0.6, true], [30, false]]) {
    const { ctx, band, go } = playing(boss(1));
    go(1);
    band.end(true, null);
    ctx.currentTime += stall;
    go(1);
    assert.equal(band.ending(ctx.currentTime) > 0, kept, `${stall} s`);
  }
});

test('the mood turning in the last stage waits for the bar, though the stage itself did not', () => {
  const kill = (mood) => ({ scene: 'march', stage: 3, mood, mine: 'compact', theirs: 'hegemony' }), { band, go, moves } = playing(kill('losing'));
  go(1);
  const before = moves('drone', 0).length + moves('drone', 1).length;
  band.set(kill('even'));
  go(1);
  assert.equal(moves('drone', 0).length + moves('drone', 1).length, before);
  go(1.5);
  assert.ok(moves('drone', 0).length + moves('drone', 1).length > before);
});

test("a new sector's music starts at once, in its own key, and plays what was asked for", () => {
  const { fake, ctx, band, go } = playing(CALM);
  go(1.1);
  const t = ctx.currentTime;
  band.start(8, 'corona', t);
  fake.starts.length = 0;
  go(0.2);
  assert.ok(Math.abs(Math.min(...fake.starts.map((s) => s.t)) - (t + 0.05)) < 1e-6);
  const pad = (seed, env) => scoreAt(planMusic(seed, env), CALM, 0, 0).find((n) => n.layer === 'pad').midi.map((m) => Math.round(440 * 2 ** ((m - 69) / 12)));
  const sung = new Set(fake.nodes.filter((n) => n.began > t && n.type === 'sawtooth').map((n) => Math.round(n.frequency.events[0].v)));
  assert.deepEqual([...sung].sort((a, b) => a - b), pad(8, 'corona'));
  assert.notDeepEqual(pad(8, 'corona'), pad(7, 'belt'));
});

test('a note over is unplugged: a long fight costs no more than a short one', () => {
  const { fake, go } = playing({ scene: 'march', stage: 2, mood: 'even', mine: 'compact', theirs: 'bloom' });
  const plugged = () => fake.nodes.filter((n) => n.kind === 'gain' && n.to.length > 0 && !n.gain.events.length).length;
  go(20);
  const early = plugged();
  go(60);
  assert.ok(plugged() < early * 1.3, `${early} after 20 s, ${plugged()} after 80`);
});

test("a new sector lets go of the last one's ending: not begun, it is not played; begun, it is over once the new music is in", () => {
  const { ctx, band, go } = playing(boss(1));
  go(1);
  band.end(true, null);
  band.start(8, 'corona', ctx.currentTime);
  go(1);
  assert.equal(band.ending(ctx.currentTime), 0);
  band.end(true, null);
  go(1);
  assert.ok(band.ending(ctx.currentTime) > 0);
  band.start(9, 'belt', ctx.currentTime);
  assert.ok(band.ending(ctx.currentTime) > 0, 'still ringing');
  go(1);
  assert.equal(band.ending(ctx.currentTime), 0);
});
