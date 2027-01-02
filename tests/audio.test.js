import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHail } from '../src/audio/hail.js';
import { KINDS } from '../src/audio/arrivals.js';
import { KINDS as VOLUME_KINDS } from '../src/audio/volume.js';
import { createAudio } from '../src/audio/audio.js';
import { SECTOR } from '../src/audio/score.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { SHEET, levelOf } from '../src/audio/sheet.js';
import { gainsOf, mergeVolume } from '../src/audio/volume.js';
import { fakeContext, fakeTimer, heardFrom } from './audiokit.js';

const ON = Object.freeze(mergeVolume({ music: 1, effects: 1, off: false })), OFF = Object.freeze(mergeVolume({ music: 1, effects: 1, off: true }));
/** Where a sound of someone else's comes from (hearing.js), `near` 0 to 1. */
const at = (near, side = 0) => ({ near, side, level: 1, theirs: true });

const METHODS = [
  'resume', 'suspend', 'blaster', 'foe', 'hit', 'hitYou', 'killed', 'explosion', 'boost', 'shieldDown', 'setEngine', 'setVolume', 'setHidden', 'setPage', 'sample', 'tell',
  'lockTick', 'lockTone', 'lockWarn', 'paint', 'seeker', 'penetrator', 'swarm', 'setCharge', 'beam', 'setCarbine', 'flak', 'mortar', 'pod', 'mineDrop', 'mineArm', 'emp',
  'scatter', 'rail', 'massdriver', 'cloak', 'uncloak', 'repair', 'overdrive', 'droneLaunch', 'dropship', 'shieldTears', 'jetsTell', 'jetLeap', 'inbound', 'stand', 'snared', 'gateChime', 'arrival', 'departure', 'jumpIn', 'jumpOut', 'dropOut', 'engineStart', 'liftOff', 'intoCloud', 'setTunnel', 'heatRoar', 'pickup',
  'broadside', 'broadsideHit', 'section', 'shipDies', 'lost', 'refused', 'buy', 'fit', 'levelUp', 'shipBought', 'rankUp', 'order', 'mend', 'arm',
  'setMusic', 'setScene', 'setHurt', 'drumFill', 'endMusic', 'finish', 'flares', 'breach', 'spray', 'spores', 'needle', 'arc', 'arcLeap', 'ricochetFire', 'ricochet', 'hail', 'sayWaiting',
];

function exercise(audio) {
  for (const m of METHODS) assert.equal(typeof audio[m], 'function', `${m} missing`);
  assert.doesNotThrow(() => {
    audio.resume();
    audio.suspend();
    audio.blaster();
    audio.foe('energy', at(0.5));
    audio.hit('shield');
    audio.hit('light');
    audio.hitYou(true);
    audio.explosion(3, at(0.8));
    audio.boost(true);
    audio.boost(false);
    audio.shieldDown();
    audio.setEngine(0.7, true);
    audio.lockTick(0.5);
    audio.lockTone();
    audio.hail('compact');
    audio.hail('hegemony');
    audio.lockWarn(0.5);
    audio.missileWarn(false);
    audio.missileWarn(true);
    audio.paint();
    audio.swarm(0.5);
    audio.setCharge(0.8);
    audio.setCharge(0);
    audio.setCarbine(0.4);
    audio.setCarbine(null);
    audio.beam();
    audio.flak();
    audio.mineDrop();
    audio.groan(1, at(0.6));
    audio.mineArm(at(0.5));
    audio.emp();
    audio.blaster(0, at(0.4));
    audio.scatter();
    audio.rail();
    audio.cloak();
    audio.uncloak();
    audio.repair();
    audio.overdrive();
    audio.droneLaunch();
    audio.flares();
    audio.breach(0, at(0.7));
    audio.breach(0, at(0));
    audio.breach(3, at(0.7));
    audio.dropship();
    audio.shieldTears(at(0.5));
    audio.jetsTell(3.2);
    audio.jetLeap();
    audio.gateChime();
    audio.jumpIn();
    audio.setTunnel(1);
    audio.setTunnel(0);
    audio.jumpOut();
    audio.dropOut();
    audio.arrival('small', 'rogue', at(0.5));
    audio.arrival('capital', 'hegemony');
    audio.departure('ship', at(0.5));
    audio.pickup('hull');
    audio.pickup('credits');
    audio.setMusic(3, 'nebula');
    audio.setScene({ scene: 'iron', stage: 0, theirs: 'hegemony' });
    audio.setHurt(true);
    audio.drumFill();
    audio.endMusic(false, 'rogue');
    audio.finish();
    audio.setWind(0.6);
    audio.setWind(0);
  });
}

test('without an AudioContext the audio is silent but has the full interface, muted or not', () => {
  exercise(createAudio(undefined));
  exercise(createAudio(undefined, { volume: ON }));
});

test('an AudioContext that refuses to start falls back to silence', () => {
  class Refuses { constructor() { throw new Error('blocked'); } }
  const audio = createAudio(Refuses);
  audio.setVolume(ON);
  exercise(audio);
  audio.resume(); // tried again on the next play, as harmlessly
  audio.resume();
});

test('with sound on, every sound the game calls is built', () => {
  exercise(live(fakeContext().Ctx, { every: fakeTimer().every })); // a real timer would keep the test running
});

test('a fault while building the sound is raised, never passed off as a refused AudioContext', () => {
  const fake = fakeContext();
  class Faulty extends fake.Ctx { createDynamicsCompressor() { throw new Error('a bug'); } }
  const audio = createAudio(Faulty);
  assert.throws(() => audio.setVolume(ON), /a bug/);
});

test('the volume is what it was set to, even with nothing to hear it on; it starts off', () => {
  const audio = createAudio(undefined);
  assert.equal(audio.volume.off, true, 'sound starts off');
  audio.setVolume(ON);
  assert.deepEqual(audio.volume, ON);
});

/** Sound on and the game playing, as a player who turned it on hears it. */
function live(Ctx, opts) {
  const audio = createAudio(Ctx, { ...opts, volume: ON });
  audio.resume();
  return audio;
}

/** Run the music for `seconds` of audio clock, ticking the scheduler every 25 ms. */
function playFor(fake, timer, seconds) {
  const ctx = fake.clock();
  const end = ctx.currentTime + seconds;
  while (ctx.currentTime < end) {
    ctx.currentTime += 0.025;
    timer.fire();
  }
}

test('the music plays every voice it plans, never in the past, on one timer however often the sector changes', () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = live(fake.Ctx, { every: timer.every });
  assert.equal(timer.timers.length, 0, 'no timer before there is music');
  audio.setMusic(3, 'belt');
  audio.setMusic(4, 'corona');
  assert.equal(timer.timers.length, 1);
  audio.setScene({ scene: 'sector', stage: SECTOR.middle });
  fake.starts.length = 0;
  playFor(fake, timer, 6);
  assert.ok(fake.starts.length > 40, `only ${fake.starts.length} notes in 6 s of a fight`);
  for (const s of fake.starts) assert.ok(s.t >= s.now - 1e-9, `a note at ${s.t} scheduled at ${s.now}`);
});

/** The mix's music bus: what a band's muffle, the only filter so wide open, leads into. */
const musicBus = (fake) => fake.nodes.find((n) => n.kind === 'filter' && n.frequency.value === 15000).to[0];
/** The great drums and heartbeats queued so far. */
const drums = (fake) => fake.nodes.filter((n) => n.type === 'wave' && n.ends !== undefined).length;

test('a scene asked for with the sound off is there when it is turned on', () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = createAudio(fake.Ctx, { every: timer.every });
  audio.resume();
  audio.setMusic(3, 'belt');
  audio.setScene({ scene: 'iron', stage: 0, theirs: 'hegemony' });
  audio.setHurt(true);
  audio.setVolume(ON);
  playFor(fake, timer, 3);
  assert.ok(drums(fake) > 3, 'its great drums, and your heart');
});

test('no scene, no music', () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, { every: timer.every });
  audio.setMusic(3, 'belt');
  audio.setScene(null);
  fake.starts.length = 0; // the engine's, held from the start
  playFor(fake, timer, 3);
  assert.equal(fake.starts.length, 0);
});

test('an ending or a fill asked for with the music at nothing is not kept for when it is turned up', () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, { every: timer.every });
  audio.setMusic(3, 'belt');
  playFor(fake, timer, 2);
  audio.setVolume({ ...ON, music: 0 });
  audio.drumFill();
  audio.endMusic(true, null);
  audio.setVolume(ON);
  playFor(fake, timer, 3);
  assert.equal(drums(fake), 0);
});

test('a battle lost and the run left on it: its ending is heard out on the summary with the sounds of what was gained, and then it sleeps', async () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer), ctx = fake.clock();
  audio.setMusic(3, 'belt');
  audio.setScene({ scene: 'iron', stage: 1, theirs: 'hegemony' });
  playFor(fake, timer, 2);
  audio.endMusic(false, 'hegemony');
  audio.setScene(null);
  playFor(fake, timer, 2);
  audio.finish();
  await heardFrom();
  assert.equal(ctx.state, 'running');
  assert.ok(musicBus(fake).gain.events.at(-1).v > 0, 'the music is heard');
  assert.equal(timer.timers.length, 1, 'the music of the run over needs its timer there');
  const left = timer.due.at(-1).ms;
  assert.ok(left > 2000 && left < 6000, `${left} ms`);
  audio.setMusic(9, 'corona'); // on to the dock: the title's own sector behind it
  audio.setScene({ scene: 'sector', stage: SECTOR.calm });
  fake.starts.length = 0;
  audio.rankUp('compact');
  assert.ok(fake.starts.length > 0, 'a new rank is heard over it');
  assert.ok(musicBus(fake).gain.events.at(-1).v > 0, 'and the music still');
  assert.equal(timer.due.length, 1);
  assert.ok(Math.abs(timer.due[0].ms - left) < 1, 'as long as it was');
  timer.pass();
  timer.pass(); // and the fade it sleeps after
  await heardFrom();
  assert.equal(ctx.state, 'suspended');
});

test('a run ended with nothing left to hear sleeps after a short fade, and so does one left in the middle of an ending', async () => {
  for (const ended of [false, true]) {
    const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer);
    audio.setMusic(3, 'belt');
    audio.setScene({ scene: 'iron', stage: 1, theirs: 'hegemony' });
    playFor(fake, timer, 2);
    if (ended) audio.endMusic(false, 'hegemony');
    playFor(fake, timer, 1);
    if (ended) audio.suspend();
    else audio.finish();
    assert.deepEqual(timer.due.map((d) => d.ms), [300], 'not after its fade alone');
    timer.pass();
    await heardFrom();
    assert.equal(fake.clock().state, 'suspended');
  }
});

test('every weapon, hit, blast and passage has a sound of its own', () => {
  const fake = fakeContext(), { Ctx, log, clock } = fake;
  const audio = live(Ctx, { every: fakeTimer().every });
  // Where its filters sit, to the half octave: what tells two sounds of one make apart.
  const pitches = (nodes) => nodes.filter((n) => n.kind === 'filter').flatMap((n) => n.frequency.events.filter((e) => e.kind === 'set').map((e) => Math.round(2 * Math.log2(e.v)))).sort().join(',');
  const sounds = {
    pulse: () => audio.blaster(), scatter: () => audio.scatter(), rail: () => audio.rail(), needle: () => audio.needle(), arc: () => audio.arc(),
    ricochetFire: () => audio.ricochetFire(), massdriver: () => audio.massdriver(), spray: () => audio.spray(), seeker: () => audio.seeker(), penetrator: () => audio.penetrator(), swarm: () => audio.swarm(),
    energyFoe: () => audio.foe('energy', at(1)), kineticFoe: () => audio.foe('kinetic', at(1)), explosiveFoe: () => audio.foe('explosive', at(1)), acidFoe: () => audio.foe('acid', at(1)),
    lance: () => audio.beam(), overcharged: () => audio.overcharged(), mortar: () => audio.mortar(), pod: () => audio.pod(), turret: () => audio.turretShot(),
    twin: () => audio.twinShot(0), twinOther: () => audio.twinShot(1), twinBlast: () => audio.twinBlast(), stolen: () => audio.stolenShot(false), stolenHeavy: () => audio.stolenShot(true), tendril: () => audio.tendril(), creak: () => audio.tendrilCreak(0.5), grown: () => audio.gunGrown(), eaten: () => audio.gunEaten(),
    flak: () => audio.flak(), shellWarn: () => audio.shellWarn(), mine: () => audio.mineDrop(), wake: () => audio.mineArm(), emp: () => audio.emp(),
    shieldHit: () => audio.hit('shield'), hullHit: () => audio.hit('light'), fleshHit: () => audio.hit('creature'), explosion: () => audio.explosion(1),
    strongShieldHit: () => audio.hit('shield', 'strong'), weakHit: () => audio.hit('light', 'weak'), strongHullHit: () => audio.hit('light', 'strong'),
    sealedHullHit: () => audio.hit('armoured', 'sealed'), youShield: () => audio.hitYou(true), youHull: () => audio.hitYou(false), youPlate: () => audio.plateHit(), plateOff: () => audio.plateOff(), kill: () => audio.killed(false), bossSeal: () => audio.bossSeal(),
    broadside: () => audio.broadside(), shells: () => audio.broadsideHit(), section: () => audio.section(), capital: () => audio.shipDies(5, 'steel'), lost: () => audio.lost(), refused: () => audio.refused(),
    buy: () => audio.buy(), fit: () => audio.fit(), level2: () => audio.levelUp(2), level5: () => audio.levelUp(5), ship: () => audio.shipBought(), rank: () => audio.rankUp('compact'), order: () => audio.order(), mend: () => audio.mend(), arm: () => audio.arm(),
    inbound: () => audio.inbound('compact'), stand: () => audio.stand('compact'), snared: () => audio.snared('compact'), tell: () => audio.tell(1),
    jumpIn: () => audio.jumpIn(), jumpOut: () => audio.jumpOut(), dropOut: () => audio.dropOut(), iron: () => audio.arrival('small', 'hegemony'), glass: () => audio.arrival('small', 'compact'),
    flesh: () => audio.arrival('small', 'bloom'), ally: () => audio.arrival('ally', 'compact'), cap: () => audio.arrival('capital', 'hegemony'), away: () => audio.departure('ship'), heatRoar: () => audio.heatRoar(),
    flares: () => audio.flares(), breach: () => audio.breach(), lockWarn: () => audio.lockWarn(0),
    spores: () => audio.spores(), arcLeap: () => audio.arcLeap(), ricochet: () => audio.ricochet(),
    closeCall: () => audio.closeCall({ near: 1, side: 1, level: 1 }),
  };
  const prints = {};
  for (const [name, play] of Object.entries(sounds)) {
    clock().currentTime += 5; // the last one over: a bus has only so much room
    log.length = 0;
    fake.nodes.length = 0;
    play();
    prints[name] = `${[...log].sort().join(' ')} ${Math.max(0, ...fake.nodes.filter((n) => n.ends !== undefined).map((n) => n.ends - clock().currentTime)).toFixed(1)} ${pitches(fake.nodes)}`;
  }
  const seen = new Map();
  for (const [name, print] of Object.entries(prints)) {
    assert.ok(print.length > 0, `${name} made no sound`);
    assert.ok(!seen.has(print), `${name} is built like ${seen.get(print)}: ${print}`);
    seen.set(print, name);
  }
});

test("every other ship's guns have a rasp, and sit under 900 Hz, where yours are above it", () => {
  const fake = fakeContext(), audio = live(fake.Ctx, fakeTimer());
  for (const kind of ['energy', 'kinetic', 'explosive', 'acid']) {
    fake.clock().currentTime += 5;
    fake.nodes.length = 0;
    audio.foe(kind, at(1));
    const first = fake.nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise');
    const rates = fake.nodes.filter((n) => n.kind === 'filter' || n.kind === 'osc').flatMap((n) => n.frequency.events.filter((e) => e.kind === 'set').map((e) => e.v));
    assert.ok(first.length > 0 && rates.every((hz) => hz < 900), `${kind}: ${rates}`);
  }
});

test("the same sector's music asked for again plays on instead of starting over (a planet sector's legs)", () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = live(fake.Ctx, { every: timer.every });
  audio.setMusic(3, 'belt');
  playFor(fake, timer, 2);
  const queued = Math.max(...fake.starts.map((s) => s.t));
  fake.starts.length = 0;
  audio.setMusic(3, 'belt');
  playFor(fake, timer, 0.5);
  assert.ok(fake.starts.length > 0);
  assert.ok(Math.min(...fake.starts.map((s) => s.t)) > queued - 1e-9, 'notes queued again over the ones already playing: it started over');
});

test("an enemy lock's warning beeps come faster as the lock lands, never closer than its gap", () => {
  const fake = fakeContext();
  const audio = live(fake.Ctx);
  const ctx = fake.clock();
  const beeps = (progress, seconds) => {
    const at = [];
    const end = ctx.currentTime + seconds;
    for (; ctx.currentTime < end; ctx.currentTime += 0.01) {
      const before = fake.starts.length;
      audio.lockWarn(progress);
      if (fake.starts.length > before) at.push(ctx.currentTime);
    }
    return at;
  };
  const starting = beeps(0, 3);
  ctx.currentTime += 1;
  const landing = beeps(1, 3);
  const gaps = (at) => at.slice(1).map((t, i) => t - at[i]);
  for (const g of gaps(starting)) assert.ok(g >= 0.3 - 1e-9 && g < 0.32, `starting: ${g}`);
  for (const g of gaps(landing)) assert.ok(g >= 0.08 - 1e-9 && g < 0.1, `landing: ${g}`);
  assert.ok(landing.length > 3 * starting.length, `${landing.length} beeps landing, ${starting.length} starting`);
});

test('with the sound off the game builds no AudioContext at all, even while it plays', () => {
  const fake = fakeContext();
  const audio = createAudio(fake.Ctx, { every: fakeTimer().every });
  audio.resume();
  audio.setMusic(3, 'belt');
  audio.blaster();
  audio.setEngine(0.5, false);
  audio.suspend();
  assert.equal(fake.contexts.length, 0);
  assert.equal(fake.log.length, 0);
});

test('turning sound on builds the AudioContext then, held asleep while paused, and the game plays as before', async () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = createAudio(fake.Ctx, timer);
  audio.setMusic(3, 'belt'); // a sector already under way, paused
  audio.suspend();
  audio.setVolume(ON);
  assert.equal(fake.contexts.length, 1, 'built on the click that turned it on');
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'suspended', 'and asleep while the game stays paused, though it was not running yet when it was asked');
  assert.equal(timer.timers.length, 0, 'the music ticks on in a paused game');
  audio.resume();
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'running');
  audio.blaster();
  assert.ok(fake.log.length > 0, 'the blaster made no sound');
  fake.starts.length = 0;
  playFor(fake, timer, 2);
  assert.ok(fake.starts.length > 0, "this sector's music was not playing");
});

test('a saved "on" builds the AudioContext when the game first plays, not at load', () => {
  const fake = fakeContext();
  const audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  assert.equal(fake.contexts.length, 0, 'nothing at load, on the title screen');
  audio.resume();
  assert.equal(fake.contexts.length, 1);
  audio.blaster();
  assert.ok(fake.log.length > 0);
  audio.suspend();
  audio.resume();
  assert.equal(fake.contexts.length, 1, 'one context across a pause');
});

test('turning sound off closes the AudioContext and its music timer; on again builds a fresh one', async () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = live(fake.Ctx, timer);
  audio.setMusic(3, 'belt');
  assert.equal(timer.timers.length, 1);
  audio.setVolume(OFF);
  assert.equal(timer.timers.length, 0, 'the music timer outlived its context');
  timer.pass(); // its fade
  assert.equal(fake.contexts[0].state, 'closed');
  fake.log.length = 0;
  audio.blaster();
  audio.setMusic(4, 'corona');
  assert.equal(fake.log.length, 0, 'a sound played while off');
  audio.suspend();
  audio.resume();
  assert.equal(fake.contexts.length, 1, 'playing on, off, built a context');
  audio.setVolume(ON);
  await heardFrom();
  assert.equal(fake.contexts.length, 2);
  assert.equal(fake.contexts[1].state, 'running', 'still playing: it plays on');
  assert.equal(timer.timers.length, 1, "the sector's music picked up again");
  fake.starts.length = 0;
  playFor(fake, timer, 2);
  assert.ok(fake.starts.length > 0);
});

test('both sliders at nothing is off: no context, no timer', () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = live(fake.Ctx, timer);
  audio.setMusic(3, 'belt');
  audio.setVolume(mergeVolume({ music: 0, effects: 0, off: false }));
  timer.pass(); // its fade
  assert.equal(fake.contexts[0].state, 'closed');
  assert.equal(timer.timers.length, 0);
});

test('with one slider at nothing, nothing of its own is made: no notes queued, no sounds built', () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = live(fake.Ctx, timer);
  audio.setMusic(3, 'belt');
  audio.setVolume(mergeVolume({ music: 0, effects: 1, off: false }));
  assert.equal(timer.timers.length, 0, 'the music ticks unheard');
  audio.setVolume(mergeVolume({ music: 1, effects: 0, off: false }));
  assert.equal(timer.timers.length, 1);
  fake.log.length = 0;
  audio.blaster();
  audio.explosion(4, at(0.5));
  audio.pickup('credits');
  assert.deepEqual(fake.log, []);
});

test('on a hidden tab nothing runs, whatever the screen; in sight again it plays on', async () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = live(fake.Ctx, timer); // the route screen: a sector's music, and no pause
  audio.setMusic(3, 'belt');
  audio.setHidden(true);
  assert.equal(timer.timers.length, 0);
  timer.pass(); // its fade
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'suspended');
  fake.log.length = 0;
  audio.blaster();
  audio.resume();
  await heardFrom();
  assert.deepEqual(fake.log, []);
  assert.equal(fake.contexts[0].state, 'suspended', 'playing on in a hidden tab woke it');
  audio.setHidden(false);
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'running');
  assert.equal(timer.timers.length, 1);
});

test("a menu's own sound wakes it, with no music, and it is asleep again 2 s after the last", async () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = createAudio(fake.Ctx, { volume: ON, ...timer });
  audio.setMusic(3, 'belt');
  audio.blaster();
  assert.equal(fake.contexts.length, 0, "the fight's sounds are not heard in a menu");
  audio.pickup('credits'); // bought, on the click that did it
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'running');
  assert.ok(fake.log.includes('osc:triangle'));
  assert.equal(timer.timers.length, 0, 'the music plays in the menu');
  assert.deepEqual(timer.due.map((d) => d.ms), [(SOUNDS.pickup.dur + 2) * 1000]);
  fake.clock().currentTime += 1;
  audio.pickup('hull');
  assert.equal(timer.due.length, 1, 'the last sound alone is waited for');
  timer.pass();
  timer.pass(); // its fade
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'suspended');
  audio.pickup('hull');
  audio.resume();
  assert.equal(timer.due.length, 0, 'a run flown on is put to sleep by what a menu had asked');
});

test('on the settings page an example is heard: some of the music, or one sound, on a context of its own', async () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = live(fake.Ctx, timer);
  audio.setMusic(3, 'belt');
  audio.suspend();
  audio.setPage(true);
  audio.sample('music');
  await heardFrom();
  assert.equal(fake.contexts[1].state, 'running');
  assert.equal(timer.timers.length, 1);
  audio.sample('menus');
  assert.equal(timer.timers.length, 0, "the music's example gives way to the next");
  audio.setVolume(mergeVolume({ music: 0, effects: 1, off: false }));
  timer.due.at(-1).fn();
  audio.sample('music');
  await heardFrom();
  assert.equal(fake.contexts[1].state, 'suspended', 'woken to play nothing');
});

test('a slider dragged is not a sound a step', () => {
  const fake = fakeContext();
  const audio = live(fake.Ctx, fakeTimer());
  audio.suspend();
  audio.setPage(true);
  fake.log.length = 0;
  for (let i = 0; i < 5; i++) audio.sample('menus');
  assert.equal(fake.log.filter((l) => l === 'osc:triangle').length - heldTriangles(), 2, 'one pickup is two notes');
});

test('paused, the music alone goes on, 9 dB down and dark in 0.4 s, and comes back as it was', async () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer);
  audio.setMusic(3, 'belt');
  audio.resume();
  playFor(fake, timer, 2);
  const walls = () => fake.nodes.filter((n) => n.kind === 'filter' && n.frequency.value === 20000), loud = (wall) => wall.to[0].gain.events.at(-1);
  audio.pause();
  await heardFrom();
  assert.equal(fake.clock().state, 'running');
  assert.equal(timer.timers.length, 1);
  assert.equal(walls().length, 2, "the band's and the recorded");
  for (const wall of walls()) {
    const { v, over } = loud(wall);
    assert.ok(Math.abs(20 * Math.log10(v) + 9) < 0.1 && 4 * over <= 0.4);
    assert.ok(wall.frequency.events.at(-1).v < 1500);
  }
  const began = fake.starts.length;
  audio.blaster();
  audio.destroyerStatic(); // the jammed radar's, which the game's frame asks for as long as the jamming lasts
  assert.equal(fake.starts.length, began, 'the fight is heard');
  audio.pickup('hull'); // a button of the pause screen
  timer.pass();
  timer.pass();
  await heardFrom();
  assert.equal(fake.clock().state, 'running', 'the music ends with it');
  audio.resume();
  for (const wall of walls()) assert.equal(loud(wall).v, 1);

  audio.pause();
  audio.setVolume(mergeVolume({ music: 0, effects: 1, off: false }));
  timer.pass();
  await heardFrom();
  assert.equal(fake.clock().state, 'suspended', 'paused with no music, nothing runs');
});

test('what wakes it in the middle of its fade goes on, and nothing puts it to sleep after', async () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer);
  audio.resume();
  audio.setHidden(true);
  audio.setHidden(false);
  timer.pass();
  await heardFrom();
  assert.equal(fake.clock().state, 'running');
  const trim = fake.nodes.find((n) => n.kind === 'comp').to[0];
  assert.deepEqual(trim.gain.events.map((e) => e.v), [0, trim.gain.value]);
});

test('what wakes it once it has slept is as loud as before: a hidden tab, or a game paused with no music', async () => {
  for (const sleeps of [(audio, on) => audio.setHidden(on), (audio, on) => (on ? audio.suspend() : audio.resume())]) {
    const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer);
    audio.resume();
    sleeps(audio, true);
    timer.pass(); // its fade
    await heardFrom();
    assert.equal(fake.clock().state, 'suspended');
    sleeps(audio, false);
    await heardFrom();
    const trim = fake.nodes.find((n) => n.kind === 'comp').to[0];
    assert.equal(trim.gain.events.at(-1).v, trim.gain.value);
  }
});

/** The triangle notes a sound is built with, before it has played anything. */
function heldTriangles() {
  const fake = fakeContext();
  live(fake.Ctx, fakeTimer()).resume();
  return fake.log.filter((l) => l === 'osc:triangle').length;
}

test('the page opened over a game in play quiets it where it stands, plays its examples, and shutting it brings it back', async () => {
  const fake = fakeContext(), timer = fakeTimer();
  const audio = live(fake.Ctx, timer);
  audio.setMusic(3, 'belt');
  audio.resume(); // aboard, in the warp, on your base after a landing: in play all the while
  audio.setEngine(1, true);
  audio.setPage(true);
  timer.pass(); // its fade
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'suspended', 'what was in flight runs on under the page');
  assert.equal(timer.timers.length, 0, 'the music plays on');
  const began = fake.starts.length;
  audio.blaster(0);
  assert.equal(fake.starts.length, began, "the game's own sound is queued under the page");
  audio.sample('yours');
  await heardFrom();
  assert.ok(audio.playing('yours') > 0, 'no example');
  assert.equal(fake.contexts[1].state, 'running');
  assert.equal(fake.contexts[0].state, 'suspended');
  audio.setPage(false);
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'running');
  assert.equal(timer.timers.length, 1);
});

// On a way from a sound to the speaker past the room: its bus's volume, the bus's duck, the sum and the trim.
const BUS_FROM_END = 4, ROOM_WET = 0.29;

test('on the run-over screen every example is heard over the ending, and the ending goes on after', async () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer);
  audio.setMusic(3, 'belt');
  audio.resume();
  audio.setScene({ scene: 'iron', stage: 1, theirs: 'hegemony' });
  playFor(fake, timer, 2);
  audio.endMusic(false, 'hegemony');
  audio.setScene(null);
  playFor(fake, timer, 2);
  audio.finish();
  audio.setPage(true);
  timer.pass(); // its fade
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'suspended');
  for (const id of ['yours', 'guns', 'hits', 'ships', 'warn', 'menus']) {
    const before = new Set(fake.nodes);
    audio.sample(id);
    const heard = fake.nodes.filter((n) => n.began !== undefined && !before.has(n)).flatMap((n) => ways(n)).filter((way) => !way.includes(ROOM_WET));
    assert.ok(heard.some((way) => way.at(-BUS_FROM_END) > 0), `${id}: silent`); // what its bus lets through
  }
  const before = fake.nodes.length;
  audio.sample('music');
  await heardFrom();
  playFor(fake, timer, 2);
  assert.ok(fake.nodes.slice(before).some((n) => n.began !== undefined), 'no music example on a run over');
  timer.pass(); // past the ending's time, the page still open
  audio.setPage(false);
  await heardFrom();
  assert.equal(fake.contexts[0].state, 'running', 'the ending is lost');
});

test('an example made before the music is told plays it once it is', async () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = createAudio(fake.Ctx, { volume: ON, ...timer });
  audio.setPage(true);
  audio.sample('music');
  const before = fake.nodes.length;
  audio.setMusic(3, 'belt');
  await heardFrom();
  playFor(fake, timer, 2);
  assert.ok(fake.nodes.slice(before).some((n) => n.began !== undefined), 'silent');
});

test('an example follows a volume change, rests on a hidden tab and ends with the sound', async () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer);
  audio.suspend();
  audio.setPage(true);
  const before = fake.nodes.length;
  audio.sample('ships');
  await heardFrom();
  const notes = fake.nodes.slice(before).filter((n) => n.began !== undefined);
  const letThrough = () => notes.flatMap((n) => ways(n)).filter((way) => !way.includes(ROOM_WET)).map((way) => way.at(-BUS_FROM_END));
  const was = Math.max(...letThrough());
  audio.setVolume(mergeVolume({ ...ON, ships: 0.5 }));
  assert.ok(was > 0 && Math.max(...letThrough()) < was / 2, 'still at the old volume');
  audio.setHidden(true);
  await heardFrom();
  assert.equal(fake.contexts[1].state, 'suspended', 'heard on a hidden tab');
  audio.setHidden(false);
  await heardFrom();
  assert.equal(fake.contexts[1].state, 'running');
  audio.setVolume(OFF);
  timer.pass();
  assert.equal(fake.contexts[1].state, 'closed', 'outlives the sound');
});

test('shutting the page fades its example out, then closes its context', async () => {
  const fake = fakeContext(), timer = fakeTimer(), audio = live(fake.Ctx, timer);
  audio.suspend();
  audio.setPage(true);
  audio.sample('ships');
  await heardFrom();
  const before = fake.targets.length;
  audio.setPage(false);
  assert.ok(fake.targets.slice(before).some((t) => (t.v ?? t) === 0), 'cut off, not faded');
  assert.equal(fake.contexts[1].state, 'running', 'closed before the fade');
  assert.ok(timer.due.at(-1).ms >= 60 && timer.due.at(-1).ms <= 200);
  timer.due.at(-1).fn();
  assert.equal(fake.contexts[1].state, 'closed');
  assert.equal(audio.playing(), 0);
});

test('noise lasts as long as its sound, however long that is, and a big ship is not heard breaking up for ever', () => {
  const fake = fakeContext();
  const audio = live(fake.Ctx, fakeTimer());
  for (const [name, ...args] of [['explosion', 6], ['explosion', 12], ['explosion', 66], ['heatRoar'], ['section'], ['shipDies', 5, 'steel']]) {
    fake.nodes.length = 0;
    audio[name](...args);
    const { dur } = SOUNDS[name], lasts = typeof dur === 'function' ? dur(...args) : dur;
    for (const n of fake.nodes.filter((x) => x.kind === 'noise')) {
      const left = n.buffer.duration - n.offset;
      assert.ok(n.loop || left >= n.ends - n.began, `${name} ${args}: ${left.toFixed(2)} s of noise for ${(n.ends - n.began).toFixed(2)} s`);
    }
    assert.ok(Math.max(...fake.nodes.filter((x) => x.kind === 'noise').map((n) => n.ends)) >= lasts, `${name} ${args} ends early`);
  }
  assert.ok(SOUNDS.explosion.dur(66) > SOUNDS.explosion.dur(12) && SOUNDS.explosion.dur(66) < 5);
});

test('every sound has its number on the mix sheet, and the sheet has no other', () => {
  assert.deepEqual(Object.keys(SHEET).sort(), Object.keys(SOUNDS).sort());
  const asked = { foe: ['energy', 'kinetic', 'explosive', 'acid'].map((k) => [k]), hit: [['shield'], ['light'], ['creature', 'strong'], ['light', 'weak'], ['light', 'sealed']], hitYou: [[true], [false]], levelUp: [[2], [3], [4], [5]], arrival: Object.keys(KINDS).map((k) => [k]), departure: [['ship'], ['capital']] };
  for (const name of Object.keys(SOUNDS)) for (const args of asked[name] ?? [[0], [1]]) assert.ok(levelOf(name, ...args) > 0, `${name} ${args}`);
});

test('your engine idles while you are still, and is not there at all where it is shut out', () => {
  const fake = fakeContext(), audio = live(fake.Ctx, fakeTimer());
  const asked = (...engine) => { const before = fake.targets.length; audio.setEngine(...engine); return fake.targets.slice(before).map((t) => t.v ?? t); };
  asked(1, true);
  assert.ok(!asked(0, false).includes(0), 'its idling');
  assert.ok(asked(1, true, 0).includes(0), 'shut out, boosting or not');
  assert.ok(asked(1, true, 0.5).some((v) => v > 0 && v < 0.15), 'half let in');
});

test('a held sound leads to the speaker only while it is heard, its fade heard out', () => {
  const fake = fakeContext();
  const audio = live(fake.Ctx, fakeTimer());
  const leads = (n) => n.kind === 'out' || n.to.some((next) => next.kind && leads(next));
  const heard = () => fake.nodes.filter((n) => n.began !== undefined && n.ends === undefined && leads(n)).length; // the held sources that lead out
  const engine = heard();
  assert.equal(engine, 2, 'the engine alone, of what is always there');
  for (const [name, on, off] of [['setWind', 0.5, 0], ['setBurner', 1, 0], ['setFlare', true, false], ['setGuns', 1, 0], ['setCharge', 0.5, 0], ['setCarbine', 0.2, null], ['setSnare', 3, 0], ['setTunnel', 1, 0], ['setChord', 0.5, null]]) {
    audio[name](on);
    assert.ok(heard() > engine, `${name}: not heard`);
    audio[name](off);
    assert.ok(heard() > engine, `${name}: cut off`);
    fake.clock().currentTime += 3;
    audio[name](off);
    assert.equal(heard(), engine, `${name}: still running, unheard`);
    audio[name](on);
    assert.ok(heard() > engine, `${name}: not heard again`);
    fake.clock().currentTime += 3;
    audio[name](on);
    audio[name](off);
    fake.clock().currentTime += 3;
    audio[name](off);
  }
});

test("the carbine's strike is unplugged once it is over, however often the trigger is pulled", () => {
  const fake = fakeContext(), audio = live(fake.Ctx, fakeTimer());
  for (let i = 0; i < 50; i++) { fake.clock().currentTime += 1; audio.setCarbine(0.2); audio.setCarbine(null); }
  fake.clock().currentTime += 1;
  audio.blaster(); // any sound: the mix sweeps as it opens
  const leads = (n) => n.kind === 'out' || n.to.some((next) => next.kind && leads(next));
  const spent = fake.nodes.filter((n) => n.ends <= fake.clock().currentTime && leads(n)).length;
  assert.equal(spent, 0);
});

test('what is asked for every frame is moved only when it changes', () => {
  const fake = fakeContext();
  const audio = live(fake.Ctx, fakeTimer());
  const asked = () => { audio.setEngine(0.5, false); audio.setWind(0); audio.setBurner(0); audio.setFlare(false); audio.setCharge(0); audio.setCarbine(null); };
  const events = () => fake.nodes.reduce((n, x) => n + ['gain', 'frequency'].reduce((m, k) => m + (x[k]?.events.length ?? 0), 0), 0);
  asked();
  const before = events();
  for (let i = 0; i < 60; i++) asked();
  assert.equal(events(), before);
  audio.setEngine(1, true);
  assert.equal(events(), before + 3, 'and all three of the engine\'s when it does');
});

test("a hail's two notes: a chime for the Compact, a hammer for the Hegemony, low and soft under the warnings", () => {
  const notes = (side) => {
    const out = [], burst = [];
    playHail({ tone: (type, from, to, at, dur, gain) => out.push({ from, at, gain }), burst: (...n) => burst.push(n) }, 0, null, side);
    return { out, burst };
  };
  for (const side of ['compact', 'hegemony']) {
    const { out, burst } = notes(side);
    assert.equal(new Set(out.map((n) => n.at)).size, 2, `${side}: two notes`);
    assert.ok(out.every((n) => n.from <= 1100 && n.gain <= 0.1), `${side}: low and soft`);
    assert.equal(burst.length > 0, side === 'hegemony');
  }
});

test('the cruiser\u2019s drops of acid on you, twenty a second, are heard ten times; any other hit on you as often as it lands', () => {
  const fake = fakeContext(), audio = live(fake.Ctx, { every: fakeTimer().every });
  const heardOf = (name) => {
    const ctx = fake.clock();
    ctx.currentTime += 5;
    let n = 0;
    for (let i = 0; i < 20; i++) { ctx.currentTime += 0.05; const before = fake.starts.length; audio[name](true); if (fake.starts.length > before) n++; }
    return n;
  };
  assert.equal(heardOf('dropOnYou'), 10);
  assert.equal(heardOf('hitYou'), 20);
});

test('acid on the plates bolted to you, twenty drops a second, is heard four times at the most, and takes no other hit\u2019s place', () => {
  const fake = fakeContext(), audio = live(fake.Ctx, { every: fakeTimer().every });
  const ctx = fake.clock();
  let n = 0;
  for (let i = 0; i < 40; i++) { ctx.currentTime += 0.05; const before = fake.starts.length; audio.dropOnPlate(); if (fake.starts.length > before) n++; }
  assert.ok(n > 0 && n <= 8, `${n} in 2 s`);
  assert.ok(!SOUNDS.dropOnPlate.sure && SOUNDS.plateHit.sure);
});

/** The gains on each way from node `n` to the speaker, no node passed twice (the room feeds itself). */
const ways = (n, through = [], seen = new Set()) => (n.kind === 'out' ? [through] : n.to.filter((next) => next.kind && !seen.has(next))
  .flatMap((next) => ways(next, next.kind === 'gain' ? [...through, next.gain.events.at(-1)?.v ?? next.gain.value] : through, new Set([...seen, n]))));

test('a held sound is as loud as the level it follows, its own bus or another', () => {
  // Levels apart, so each gain (a level's square) says whose it is.
  const volume = { ...mergeVolume(null, false), yours: 0.7, guns: 0.6, ships: 0.5 }, gains = gainsOf(volume);
  const followed = (n) => ways(n).map((way) => ['yours', 'guns', 'ships'].filter((id) => way.includes(gains[id])).join());
  for (const [name, on, level] of [[null, null, 'ships'], ['setWind', 0.5, 'ships'], ['setBurner', 1, 'ships'], ['setChord', 0.5, 'ships'], ['setTunnel', 1, 'ships'], ['setGuns', 1, 'guns'], ['setFlare', true, 'yours'], ['setCharge', 0.5, 'yours'], ['setCarbine', 0.2, 'yours'], ['setSnare', 3, 'yours']]) {
    const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume, every: fakeTimer().every, later: () => () => {} });
    audio.resume();
    const playing = () => fake.nodes.filter((n) => n.began !== undefined && n.ends === undefined && ways(n).length);
    const engine = name ? playing() : [];
    if (name) audio[name](on);
    const sources = playing().filter((n) => !engine.includes(n));
    assert.ok(sources.length, `${name ?? 'the engine'}: nothing heard`);
    for (const source of sources) assert.deepEqual([...new Set(followed(source))], [level], name ?? 'the engine');
  }
});

test('an example in a menu is heard without the engine, whichever level the engine follows', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: mergeVolume(null, false), every: fakeTimer().every, later: () => () => {} });
  const loudest = () => fake.nodes.filter((n) => n.began !== undefined && n.ends === undefined)
    .filter((n) => !flown.has(n)).flatMap((n) => ways(n)).map((way) => way.reduce((a, b) => a * b, 1));
  audio.resume();
  audio.setEngine(1, true); // flown flat out before the page is opened
  const flown = new Set(fake.nodes);
  for (const id of ['yours', 'ships', 'guns']) {
    audio.setPage(true);
    audio.sample(id);
    assert.ok(loudest().every((gain) => gain === 0), `${id}: something held is heard`);
  }
});

test("each kind's play button makes its sound, and the overall one the menus'", () => {
  for (const id of ['yours', 'guns', 'hits', 'ships', 'warn', 'menus', 'overall']) {
    const audio = createAudio(fakeContext().Ctx, { volume: mergeVolume(null, false), every: fakeTimer().every, later: () => () => {} });
    const { buses } = VOLUME_KINDS[id === 'overall' ? 'menus' : id];
    const playing = () => buses.reduce((n, bus) => n + audio.playing(bus), 0);
    audio.setPage(true);
    assert.equal(playing(), 0, id);
    audio.sample(id);
    assert.ok(playing() > 0, `${id}: silent`);
  }
});
