import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createAudio } from '../src/audio/audio.js';
import { createRng } from '../src/core/rng.js';
import { createHearing } from '../src/audio/hearing.js';
import { BUSES, DUCKS, createMix } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { fakeContext, fakeTimer } from './audiokit.js';
import { battleSector, fly, launched } from './battlekit.js';

const ON = { music: 1, effects: 1, off: false };

const mixed = () => {
  const fake = fakeContext(), ctx = new fake.Ctx(), mix = createMix(ctx, ctx.destination);
  return { ...fake, ctx, mix };
};
/** What a sound's node leads through on its way to its bus: how loud it is, how dull, how far to one side. */
const way = (mix, bus, out) => {
  const [next] = out.to;
  if (next === mix.bus(bus)) return { gain: out.gain.value, cut: Infinity, pan: 0 };
  return { gain: out.gain.value, cut: next.frequency.value, pan: next.to[0].pan.value };
};
/** Bus `name`'s own duck gain (what its input leads to). */
const turned = (mix, name) => mix.bus(name).to[0].gain;

test('further off is quieter and duller, and out of hearing is nothing at all', () => {
  const { mix } = mixed();
  const heard = [1, 0.6, 0.3, 0.05].map((near) => way(mix, 'guns', mix.open('guns', 0, 1, { near, side: 0.5 })));
  for (let i = 1; i < heard.length; i++) {
    assert.ok(heard[i].gain < heard[i - 1].gain, `gain ${JSON.stringify(heard)}`);
    assert.ok(heard[i].cut <= heard[i - 1].cut, `cut ${JSON.stringify(heard)}`);
  }
  assert.ok(heard.at(-1).cut < heard[0].cut / 4);
  assert.equal(mix.open('guns', 0, 1, { near: 0.01 }), null);
});

test('a sound is heard from its side, and never from one ear alone', () => {
  const { mix } = mixed();
  let t = 0;
  const pan = (side) => way(mix, 'hits', mix.open('hits', t++, 0.1, { near: 0.8, side })).pan;
  assert.ok(pan(-1) < pan(-0.5) && pan(-0.5) < pan(0) && pan(0) < pan(0.5) && pan(0.5) < pan(1));
  assert.equal(pan(0), 0);
  assert.ok(pan(5) === pan(1) && pan(1) < 1);
});

test('one of yours in the middle is as loud as one beside it that goes through a panner', () => {
  const { mix } = mixed();
  const here = way(mix, 'yours', mix.open('yours', 0, 1)), beside = way(mix, 'yours', mix.open('yours', 0, 1, { near: 0.97, side: 0 }));
  assert.ok(Math.abs(beside.gain * Math.cos(Math.PI / 4) - 0.97 * here.gain) < 1e-9);
});

test('sounds from one place share its filter and panner', () => {
  const { mix } = mixed();
  const [a, b, c] = [0.5, 0.51, -0.9].map((side) => mix.open('guns', 0, 1, { near: 0.5, side }).to[0]);
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('a bus has only so much room; a near sound may take a little more; a sound that has ended gives its place back', () => {
  for (const [name, { cap }] of Object.entries(BUSES).filter(([n]) => n !== 'music')) {
    const { mix } = mixed();
    const fill = (near) => { let n = 0; while (n < 99 && mix.open(name, 0, 1, { near })) n++; return n; };
    assert.equal(fill(0.2), cap, name);
    assert.equal(fill(1), 2, `${name}: what a near one may take over the rest`);
    assert.equal(mix.playing(0, name), cap + 2);
    assert.equal(mix.playing(1.01, name), 0);
    assert.ok(mix.open(name, 1.01, 1, { near: 0.2 }));
  }
});

test('a sound that is over is unplugged once its last fade is out, and one still playing is not', () => {
  const { mix } = mixed();
  const [short, long] = [mix.open('guns', 0, 0.5), mix.open('guns', 0, 5)];
  mix.open('guns', 0.55, 1); // over, its fade maybe not
  assert.equal(short.to.length, 1);
  mix.open('guns', 1, 1);
  assert.equal(short.to.length, 0, 'the audio thread still asks it for its silence');
  assert.equal(long.to.length, 1);
});

test('each kind of moment turns down what gives way to it, and that comes back', () => {
  for (const [kind, { after, ...turn }] of Object.entries(DUCKS)) {
    const { mix } = mixed();
    mix.duck(kind, 1, 0.5);
    for (const name of Object.keys(BUSES)) {
      const { events } = turned(mix, name);
      if (turn[name] === undefined) assert.equal(events.length, 0, `${kind} turned ${name} down`);
      else assert.deepEqual(events.map(({ v, at, over }) => [v, at, over]), [[turn[name], 1, 0.02], [1, 1.5, after]], `${kind}: ${name}`);
    }
  }
});

test('of two at once the deeper wins, till the later ends', () => {
  const { mix } = mixed();
  mix.duck('alarm', 0, 1);
  mix.duck('warn', 0.5, 2);
  assert.deepEqual(turned(mix, 'music').events.slice(-2).map(({ v, at }) => [v, at]), [[DUCKS.alarm.music, 0.5], [1, 2.5]]);
});

test('warnings never give way, and nothing turns up', () => {
  for (const { after, ...turn } of Object.values(DUCKS)) {
    assert.ok(!('warn' in turn) && after > 0);
    for (const share of Object.values(turn)) assert.ok(share >= 0 && share < 1);
  }
});

test("each slider turns its own; a menu hears its own sounds or the music, never the fight's", () => {
  const { mix } = mixed();
  const at = (name) => mix.bus(name).gain.events.at(-1)?.v ?? mix.bus(name).gain.value;
  mix.hear({ music: 0.25, effects: 0.5 }, 'play');
  for (const [name, { level }] of Object.entries(BUSES)) assert.equal(at(name), level * (name === 'music' ? 0.25 : 0.5), name);
  mix.hear({ music: 0.25, effects: 0.5 }, 'dock');
  for (const name of Object.keys(BUSES)) assert.equal(at(name) > 0, name === 'dock', name);
  mix.hear({ music: 0.25, effects: 0.5 }, 'music');
  for (const name of Object.keys(BUSES)) assert.equal(at(name) > 0, name === 'music', name);
  mix.hear({ music: 0.25, effects: 0.5 }, null);
  for (const name of Object.keys(BUSES)) assert.equal(at(name), 0, name);
  mix.hear({ music: 1, effects: 0 }, 'play');
  assert.equal(mix.open('yours', 0, 1), null, 'a sound was made with the effects off');
});

test("where a sound comes from follows the camera's right, and it does not leap across as it passes you", () => {
  const camera = new PerspectiveCamera(), heard = createHearing(camera);
  const side = (x, y, z) => heard(new Vector3(x, y, z)).side;
  assert.ok(side(300, 0, 0) > 0.8 && side(-300, 0, 0) < -0.8);
  assert.ok(Math.abs(side(0, 0, -300)) < 1e-9 && Math.abs(side(0, 0, 300)) < 1e-9);
  assert.ok(Math.abs(side(3, 0, 0)) < 0.1, 'three units off is not one ear');
  camera.rotateY(Math.PI); // facing the other way
  assert.ok(side(300, 0, 0) < -0.8);
  camera.position.set(0, 0, 500);
  assert.equal(heard(new Vector3(0, 0, 500)).near, 1);
  assert.equal(heard(new Vector3(0, 0, -500)).near, 0);
  assert.equal(heard(new Vector3(0, 0, -500), { least: 0.3 }).near, 0.3);
  assert.deepEqual({ ...heard(new Vector3(0, 0, 500), { level: 0.4 }) }, { near: 1, side: 0, level: 0.4, theirs: true });
});

test("the same gun is on your bus when it is yours, and on everyone's when it is not", () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  audio.blaster();
  assert.deepEqual([audio.playing('yours'), audio.playing('guns')], [1, 0]);
  audio.blaster({ near: 0.5, side: 0.3, level: 1, theirs: true });
  assert.deepEqual([audio.playing('yours'), audio.playing('guns')], [1, 1]);
  audio.hit(false, null, { level: 0.6 });
  assert.equal(audio.playing('hits'), 1);
});

test('every sound is over when it says it is, so its bus counts it right', () => {
  const ways = { hit: [[true, 'strong'], [false]], explosion: [[0.5], [12], [66]], missile: [[6]], breach: [[0], [2]], boost: [[true]], cloak: [[true]], arrival: [[], [2.5, true]], lockTick: [[1]], lockWarn: [[1]], missileWarn: [[true]], sacTell: [[1.6]], lungeTell: [[1.1]], hail: [['compact'], ['hegemony']], pickup: [['hull']] };
  for (const [name, { dur, takes }] of Object.entries(SOUNDS)) {
    assert.equal(ways[name] !== undefined, takes > 0, `${name}: a sound with arguments wants them here`);
    for (const args of ways[name] ?? [[]]) {
      const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
      audio.resume();
      fake.nodes.length = 0;
      audio[name](...args);
      const ends = Math.max(...fake.nodes.filter((n) => n.ends !== undefined).map((n) => n.ends)), says = typeof dur === 'function' ? dur(...args) : dur;
      assert.ok(Math.abs(ends - says) < 0.06, `${name} ${args}: ends at ${ends.toFixed(2)}, says ${says.toFixed(2)}`);
    }
  }
});

test('no bus is over its limit in a fleet battle flown in the sim, heard from the thick of it', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() }), sim = launched(battleSector());
  const camera = new PerspectiveCamera(), heard = createHearing(camera), most = {};
  let asked = 0, ships = 0;
  audio.resume();
  const from = sim.time, seconds = 150;
  fly(sim, seconds, (ev) => {
    fake.clock().currentTime = sim.time - from;
    const fleet = sim.enemies.filter((e) => e.alive && e.carrier !== undefined);
    if (fleet.length) camera.position.copy(fleet[0].flight.position); // heard from the thick of it
    ships = Math.max(ships, fleet.length + sim.wing.length + 1);
    // As main.js routes them.
    if (ev.type === 'shot') { asked++; if (ev.owner === 'enemy') audio.enemyBlaster(heard(ev.pos)); else audio.blaster(ev.owner === 'player' ? undefined : heard(ev.pos, { level: 0.4 })); }
    else if (ev.type === 'hit') audio.hit(ev.shield, ev.effect, heard(ev.pos));
    else if (ev.type === 'explode') audio.explosion(ev.size, heard(ev.pos));
    else if (ev.type === 'warpIn') audio.arrival(undefined, false, heard(ev.pos, { least: 0.3 }));
    else if (ev.type === 'missile') audio.missile(ev.count, heard(ev.pos));
    for (const name of Object.keys(BUSES)) most[name] = Math.max(most[name] ?? 0, audio.playing(name));
  });
  assert.ok(ships >= 25, `${ships} ships`);
  assert.ok(asked / seconds > 15, `${asked / seconds} shots a second`);
  for (const [name, { cap }] of Object.entries(BUSES)) if (name !== 'music') assert.ok(most[name] <= cap + 2, `${name}: ${most[name]} at once`);
  assert.ok(most.guns >= 5, `only ${most.guns} guns at once`);
});

test('thirty-six ships firing at once fill the guns to their limit and no further, and a near one still gets in', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() }), rng = createRng(36), { cap } = BUSES.guns;
  audio.resume();
  let most = 0, near = 0, letIn = 0;
  for (let t = 0; t < 10; t += rng.range(0.004, 0.012)) { // over a hundred shots a second: three times what a battle asks for
    fake.clock().currentTime = t;
    const close = rng.chance(0.05), before = audio.playing('guns');
    audio.enemyBlaster({ near: close ? 0.8 : rng.range(0.05, 0.5), side: rng.range(-1, 1), level: 1, theirs: true });
    if (close) { near++; if (audio.playing('guns') > before) letIn++; }
    most = Math.max(most, audio.playing('guns'));
  }
  assert.ok(most > cap && most <= cap + 2, `${most} at once`);
  assert.ok(letIn > 0.9 * near, `${letIn} of ${near} near ones heard`);
});
