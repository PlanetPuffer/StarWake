import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { KINDS, comingIn } from '../src/audio/arrivals.js';
import { createAudio } from '../src/audio/audio.js';
import { createRng } from '../src/core/rng.js';
import { createHearing } from '../src/audio/hearing.js';
import { BUSES, DUCKS, createMix } from '../src/audio/mix.js';
import { levelOf } from '../src/audio/sheet.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { FOES } from '../src/audio/fight.js';
import { SOUND_OF, WEAPON_SOUNDS } from '../src/audio/weapons.js';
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
  mix.open('hits', 9, 1); // on whatever bus the next one is
  assert.equal(long.to.length, 0);
});

test('what plays of one that is gone ends with it, and nothing else does', () => {
  const { mix } = mixed(), theirs = mix.open('warn', 0, 5, { of: 7 }), other = mix.open('warn', 0, 5, { of: 8 }), nobody = mix.open('ships', 0, 5);
  mix.cut(7, 1);
  assert.equal(mix.playing(1, 'warn'), 1);
  mix.open('hits', 2, 1);
  assert.deepEqual([theirs, other, nobody].map((s) => s.to.length), [0, 1, 1]);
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

/** Where bus `name` is being turned to at `t`: the last event begun by then. */
const turnedTo = (mix, name, t) => turned(mix, name).events.filter((e) => e.at <= t).at(-1)?.v ?? 1;

test('of two at once the deeper wins while it lasts, then the other for the rest of its own time', () => {
  const { mix } = mixed();
  mix.duck('alarm', 0, 1);
  mix.duck('warn', 0.5, 2);
  assert.deepEqual([0.6, 1.1, 2.4, 2.6].map((t) => turnedTo(mix, 'music', t)), [DUCKS.alarm.music, DUCKS.warn.music, DUCKS.warn.music, 1]);
});

test('an alarm is not held down by the warnings that come after it, however many', () => {
  const { mix, ctx } = mixed();
  mix.duck('alarm', 0, 1.2);
  for (let t = 0; t < 20; t += 0.22) {
    ctx.currentTime = t;
    mix.duck('warn', t, 0.3);
  }
  assert.deepEqual([1, 1.5, 19, 21].map((t) => turnedTo(mix, 'guns', t)), [DUCKS.alarm.guns, DUCKS.warn.guns, DUCKS.warn.guns, 1]);
  assert.deepEqual(turned(mix, 'guns').events.map(({ v, over }) => [v, over]), [[DUCKS.alarm.guns, 0.02], [DUCKS.warn.guns, DUCKS.alarm.after], [1, DUCKS.warn.after]], 'a run of them pumps');
});

test('what is to be turned down later is, whatever is before it', () => {
  const { mix } = mixed();
  mix.duck('big', 1.5, 1.4); // a capital on its way: its landing
  mix.duck('warn', 0.1, 0.3);
  assert.deepEqual([0.2, 1, 1.6, 3].map((t) => turnedTo(mix, 'guns', t)), [DUCKS.warn.guns, 1, DUCKS.big.guns, 1]);
});

test('on a full bus what others give way to takes the place of the quietest, never of its own kind', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  const far = { near: 0.3, side: 0.5, level: 1, theirs: true }, asked = (play) => { const n = fake.log.length; play(); return fake.log.length > n; };
  for (let i = 0; i < 12; i++) audio.explosion(3 + i / 10, far);
  assert.ok(!asked(() => audio.explosion(3, far)), 'the bus is not full');
  assert.ok(asked(() => audio.explosion(66, { ...far, near: 0.4 })), 'a boss broke up in silence');
  assert.equal(audio.playing('blasts'), BUSES.blasts.cap);
  for (let i = 0; i < 12; i++) { fake.clock().currentTime += 0.02; audio.shellWarn({ near: 1, side: 0.5, level: 1, theirs: true }); }
  for (const name of ['inbound', 'shieldDown', 'siren']) assert.ok(asked(() => audio[name]()), `${name} was not heard`);
  assert.ok(audio.playing('warn') <= BUSES.warn.cap + 2);
});

test('a hit on you and your kill are heard though the hits are full', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  for (let i = 0; i < 12; i++) { fake.clock().currentTime += 0.001; audio.hit('light', null, { near: 1, side: 0.5, level: 1, theirs: true }); }
  for (const [name, arg] of [['hitYou', false], ['killed', false]]) {
    const n = fake.log.length;
    audio[name](arg);
    assert.ok(fake.log.length > n, `${name} was not heard`);
  }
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

test('the fight is not heard for a moment as a menu wakes the sound: what it wakes to is set at once', () => {
  const { mix } = mixed();
  mix.hear({ music: 1, effects: 1 }, 'play');
  mix.hear({ music: 1, effects: 1 }, null); // paused, and asleep before its fade is out
  mix.hear({ music: 1, effects: 1 }, 'dock', true);
  for (const name of Object.keys(BUSES)) assert.deepEqual(mix.bus(name).gain.events.map(({ kind, v }) => [kind, v]), [['set', name === 'dock' ? 1 : 0]], name);
});

test("the room's echo dies away: every pass round the ring is quieter, at every pitch", () => {
  const { nodes } = mixed(), delays = nodes.filter((n) => n.kind === 'delay');
  assert.ok(delays.length > 1);
  for (const d of delays) {
    const [dull] = d.to, [fade] = dull.to;
    assert.ok(dull.Q.value <= -3 && fade.gain.value < 1, 'it would sing');
    assert.ok(fade.to.some((n) => delays.includes(n)) && d.delayTime.value > 128 / 44100);
  }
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
  assert.deepEqual({ ...heard(new Vector3(0, 0, 500), { level: 0.4 }) }, { near: 1, side: 0, level: 0.4, theirs: true, of: null });
});

test("the same gun is on your bus when it is yours, and on everyone's when it is not", () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  audio.blaster();
  assert.deepEqual([audio.playing('yours'), audio.playing('guns')], [1, 0]);
  audio.blaster(0, { near: 0.5, side: 0.3, level: 1, theirs: true });
  assert.deepEqual([audio.playing('yours'), audio.playing('guns')], [1, 1]);
  audio.hit('light', null, { level: 0.6 });
  assert.equal(audio.playing('hits'), 1);
});

test("a penetration missile's breach is heard on every ship it chains to, all sent in one step, as plainly as on the first", () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  const pings = [undefined, 1, 2, 3, 4, 5].map((link) => {
    fake.nodes.length = 0;
    audio.breach(link, { near: 0.4, side: 0, level: 1, theirs: true });
    const ping = fake.nodes.find((n) => n.type === 'square');
    return { at: ping.began, hz: ping.frequency.events[0].v, level: levelOf('breach', link) * Math.max(...ping.to[0].gain.events.map((e) => e.v)) };
  });
  assert.equal(audio.playing('hits'), 6);
  fake.clock().currentTime = 5;
  for (let i = 0; i < 12; i++) audio.hit('light', null, { near: 0.5, side: 0, level: 1, theirs: true });
  const full = fake.nodes.length;
  for (const link of [undefined, 1, 2, 3, 4, 5]) audio.breach(link, { near: 0.4, side: 0, level: 1, theirs: true });
  assert.equal(fake.nodes.slice(full).filter((n) => n.type === 'square').length, 5, 'a link lost in a busy fight, or the hit it starts from in place of another');
  assert.ok(audio.playing('hits') <= BUSES.hits.cap + 2);
  for (let i = 1; i < pings.length; i++) {
    assert.ok(pings[i].at > pings[i - 1].at, `link ${i} is heard with the one before it`);
    if (i > 1) assert.ok(pings[i].hz > pings[i - 1].hz, `link ${i} is no higher`);
    assert.ok(pings[i].level > pings[0].level, `link ${i} is lost under the hit it starts from`);
  }
});

test('every sound is over when it says it is, so its bus counts it right', () => {
  const ways = { diverBoils: [[2.5]], diverDoors: [[1.2]], diverSwells: [[1.4]], diverLays: [[1.5]], diverShuts: [[1.6]], wardenLamps: [[0.5]], rayLights: [[0.9, 3], [0.9, -1]], rayRolls: [[1.2]], rayOpens: [[0.9]], rayEye: [[1.5, 0.8]], rayCoils: [[1.2]], rayWings: [[0.9]], rayDives: [[1.6, 1.6]], rayBurns: [[1]], rayTightens: [[2.2]], rayWhets: [[1]], rayShears: [[2.15]], rayCalls: [[2.6]], jetsTell: [[3.2]], ghostGathers: [[0.7]], walkerLays: [[2.6]], walkerShutters: [[1.1]], walkerLifts: [[1.3]], walkerSwells: [[1.3]], walkerFinds: [[1.3]], walkerCrown: [[1.5]], walkerWinds: [[1.7]], walkerCharges: [[2.5]], walkerBelly: [[1.4]], walkerRacks: [[1.5]], walkerFalls: [[2.8]], gustTell: [[1.5]], boltTell: [[1.8]], glassNote: [[1.4, false], [1.8, true]], glassShot: [[false], [true]], boostTell: [[1.5]], lockingUp: [[5]], frameBlows: [[true], [false]], groundTell: [[1.5], [2]], gasLaid: [[0.9], [1.5]], satelliteSeeks: [[0.5], [0.1]], satelliteAims: [[0.5], [0.9]], hornsSwell: [['chord'], ['horns'], ['satellites']], soundLeaves: [[true], [false]], soundNears: [[0], [5]], hullRings: [[1], [6]], boltStrikes: [[true], [false]], ringSpins: [[3]], furnaceSwells: [[1.6]], furnaceRoar: [[1.6]], ghostRises: [[1.2]], swarmHum: [[{ seconds: 1, share: 1, from: 1, to: 1 }], [{ seconds: 0.4, share: 0.2, from: 1, to: 1.5 }]], wallLights: [[1]], spearDraws: [[1.3]], spearRoars: [[true], [false]], cageCloses: [[0, false], [1, true]], burstDives: [[false], [true]], rackEmpties: [[0.91]], swarmStops: [[false], [true]], foe: Object.keys(FOES).map((kind) => [kind]), hit: [['shield', 'strong'], ['light'], ['creature'], ['light', 'weak'], ['armoured', 'sealed'], ['creature', 'strong']], hitYou: [[true], [false]], explosion: [[0.5], [4], [12], [30], [66]], killed: [[false], [true]], tell: [[0.5], [1.6], [6]], inbound: [['compact'], ['hegemony'], ['bloom'], ['rogue']], stand: [['compact'], ['bloom']], snared: [['compact'], ['hegemony'], ['rogue']], breach: [[0], [2]], boost: [[true]], arrival: Object.keys(KINDS).flatMap((kind) => ['compact', 'hegemony', 'rogue', 'bloom'].map((side) => [kind, side])), departure: [['ship'], ['capital']], lockTick: [[1]], lockWarn: [[1]], missileWarn: [[true]], sacTell: [[1.6]], orbsDrawn: [[1.5]], beamLines: [[0], [9]], acidGulp: [['single'], ['fan'], ['string'], ['ring'], ['curtain']], groan: [[1.1]], hail: [['compact'], ['hegemony']], pickup: [['hull']], levelUp: [[2], [3], [4], [5]], rankUp: [['compact'], ['hegemony'], ['bloom']], tendrilCreak: [[0], [1]] };
  for (const [name, { takes }] of Object.entries(WEAPON_SOUNDS)) if (takes) ways[name] = [[0], [1]];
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
    for (const came of comingIn([ev], sim).values()) audio.arrival(came.kind, came.side, heard(came.pos, came));
    if (ev.type === 'shot') { asked++; if (ev.owner === 'enemy') audio.foe(ev.kind, heard(ev.pos)); else audio.blaster(0, ev.owner === 'player' ? undefined : heard(ev.pos, { level: 0.4 })); }
    else if (ev.type === 'hit') audio.hit(ev.shield ? 'shield' : ev.cls, ev.effect, heard(ev.pos));
    else if (ev.type === 'explode') audio.explosion(ev.size, heard(ev.pos));
    else if (ev.type === 'missile') { if (ev.owner === 'enemy') audio.foe('explosive', heard(ev.pos)); else audio[SOUND_OF[ev.weapon]](0, heard(ev.pos)); }
    else if (ev.type === 'broadsideHit') audio.broadsideHit(heard(ev.pos));
    else if (ev.type === 'capitalBlast') audio.explosion(ev.size, heard(ev.pos));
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
    audio.foe('kinetic', { near: close ? 0.8 : rng.range(0.05, 0.5), side: rng.range(-1, 1), level: 1, theirs: true });
    if (close) { near++; if (audio.playing('guns') > before) letIn++; }
    most = Math.max(most, audio.playing('guns'));
  }
  assert.ok(most > cap && most <= cap + 2, `${most} at once`);
  assert.ok(letIn > 0.9 * near, `${letIn} of ${near} near ones heard`);
});
