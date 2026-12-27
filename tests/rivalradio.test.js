// The other side on the radio (docs/superpowers/specs/2026-12-21-radio-voices-design.md §3, voices/rivals.js and
// onair.js): hails, exchanges, the ward, the fight's lines, the ace, the Reaver, the echo and the word the run-over screen
// quotes, flown in the sim with the real radio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { castFor, newWar, toggleMate } from '../src/sim/campaign.js';
import { pastFor, rivalPast } from '../src/sim/warpast.js';
import { NAMES } from '../src/sim/pilots.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRng } from '../src/core/rng.js';
import { BANK, CALLS, LINE_MAX, QUIET_AFTER, RIVAL_BANK, createRadio, nameOf, speaks } from '../src/sim/radio.js';
import { rankPerks } from '../src/sim/ranks.js';
import { createRun, endRun, sectorOptions } from '../src/sim/run.js';
import { squadronFor } from '../src/sim/squadron.js';
import { createSim } from '../src/sim/world.js';
import { BACKGROUNDS } from '../src/sim/voices/background.js';
import { lineKey } from '../src/sim/voices/heard.js';
import { broken, inWords } from '../src/sim/voices/onair.js';
import { TITLES } from '../src/sim/story.js';
import { EXCHANGES, RANK_HAILS, RANK_LINES, RIVAL_CALLS, RIVAL_FACTS, RIVAL_LINES } from '../src/sim/voices/rivals.js';
import { DT, controls, landed, run } from './simkit.js';

const HEGEMONY_SPACE = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const WAR = newWar(8);
const CAST = castFor(WAR.campaign, 'compact');
const ALL = Object.entries(RIVAL_BANK).flatMap(([what, lines]) => lines.map((l) => ({ what, ...l })));
const TURNS = EXCHANGES.flatMap((x) => x.turns.map((t) => ({ what: x.call, ...t })));
const callouts = (events) => events.filter((e) => e.type === 'callout');
const theirs = (events) => callouts(events).filter((e) => e.foe);

function matesOf(n, change = (m) => m) {
  let c = WAR.campaign;
  c = { ...c, squadron: { ...c.squadron, compact: [] } };
  for (const p of c.rosters.compact.slice(0, n)) c = toggleMate(c, 'compact', p.id, 4);
  return squadronFor(c, 'compact', rankPerks(9)).map(change);
}

/** A past with `foe` (a cast pilot) as `record` and `deeds` say, the front's name known and the clock at 9. */
const past = (foe, more = {}, rest = {}) => ({
  fallen: null, knew: [], changedSides: false,
  rivals: { foes: { [foe.id]: { downed: 0, kills: 0, wing: 0, falls: 0, deeds: [], ...more } }, mine: WAR.campaign.rosters.compact.map((p) => p.id), dead: [], ward: [], fronts: ['Varga Gulf'], at: 9, ...rest },
});

/** A squadron sector in their space, the mates landed, the arrival said and every raider gone. */
function sector({ mates = matesOf(2), memory, seed = 7, heard = '', said = '', quiet = 6, done = 0 } = {}) {
  const launched = createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], mates, heard, memory);
  const held = { territory: HEGEMONY_SPACE, mix: Object.freeze({ kind: 'squadron', role: 'attack', wing: mates.length }), sector: 5, planet: false, twist: null };
  const run0 = { ...launched, ...held, radio: { said }, ...(done && { voyage: { heard: 4 * done, done, rank: 2 * done, opened: 0, openedIn: 0, waiting: [] } }) };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(seed), side: 'compact' }) });
  sim.invincible = true;
  landed(sim.wing);
  const events = [...sim.drainEvents()];
  if (quiet) events.push(...hold(sim, quiet));
  return Object.assign(sim, { run0, early: events });
}
/** Step `sim` for `seconds` with no raider left alive; the events. */
function hold(sim, seconds) {
  const out = [];
  for (let t = 0; t < seconds; t += DT) {
    for (const e of sim.enemies) if (e.role !== 'rival' && !e.ace && e.role !== 'reaver') e.alive = false;
    out.push(...run(sim, DT, () => controls(sim)));
  }
  return out;
}
/** `pilot` jumps in 900 ahead and holds still. */
function bring(sim, pilot, z = -900) {
  const e = sim.spawnRival(pilot, sim.player.flight.position.clone().add(new Vector3(0, 0, z)));
  e.stun = 1e3;
  return e;
}
/** A bolt of `damage` from `owner` (fired by `source`) that lands on `ship` in a step. */
function shoot(sim, ship, damage, owner, source = -1, side = undefined) {
  ship.dmg.shield = 0;
  ship.arrival = 0;
  sim.projectiles.spawn({ pos: ship.flight.position.clone().setY(ship.flight.position.y + ship.radius + 3), vel: new Vector3(0, -420, 0), damage, owner, life: 1, radius: 0.6, source, ...(side ? { side } : {}) });
}
const pattern = (text) => new RegExp(`^${text.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.+')}$`, 'i');
const lineOf = (e) => ALL.find((l) => l.what === e.what && pattern(l.text).test(e.text));

test('every rival line: 72 characters at most with short names, no "he" or "she", its facts known, no two alike', () => {
  const short = Object.values(NAMES).flatMap((s) => s.callsigns).reduce((a, b) => (b.length < a.length ? b : a));
  const filled = (text) => text.replace(/\{(who|foe|me)\}/g, short).replace(/\{(place|there)\}/g, 'the Quillon Crossing')
    .replace(/\{(ago|since)\}/g, 'a long while back').replace(/\{n\}/g, inWords(12)).replace(/\{title\}/g, TITLES.buried);
  for (const { what, text } of [...ALL, ...TURNS]) {
    assert.ok(filled(text).length <= LINE_MAX, `${what}: ${filled(text).length} "${filled(text)}"`);
    assert.doesNotMatch(text, /\b(he|she|him|his|her|hers|he's|she's)\b/i, text);
    assert.doesNotMatch(filled(text), /[{}*]/, text);
  }
  assert.equal(new Set(ALL.map((l) => l.text)).size, ALL.length, 'no two alike');
  const everything = [...ALL, ...TURNS, ...Object.values(BANK).flat()];
  assert.equal(new Set(everything.map((l) => lineKey(l.text))).size, new Set(everything.map((l) => l.text)).size, 'no two of one hash');
  const voices = new Set(['any', 'compact', 'hegemony', 'rookie', 'bold', 'shaky', ...Object.values(BACKGROUNDS).flat()]);
  for (const l of ALL) {
    assert.ok(l.voice === null || voices.has(l.voice), `${l.what}: ${l.voice}`);
    for (const f of l.needs) assert.ok(RIVAL_FACTS.includes(f), `${l.what}: ${f}`);
    if (/\{n\}/.test(l.text)) assert.ok(l.count, `${l.what}: which count? ${l.text}`);
  }
  for (const x of EXCHANGES) for (const f of x.needs) assert.ok(RIVAL_FACTS.includes(f), f);
  assert.deepEqual(Object.keys(RIVAL_CALLS).sort(), Object.keys(RIVAL_LINES).sort(), 'every call has its lines');
  assert.ok(Object.keys(RIVAL_CALLS).every((w) => !Object.hasOwn(CALLS, w)), 'and a name of its own');
});

test('either navy has something to say of each moment in the fight', () => {
  for (const what of ['hail', 'taunt', 'hitHard', 'breakOff', 'mateLost', 'gloat', 'downsYou', 'lastWords']) {
    for (const side of ['compact', 'hegemony']) {
      const facts = what === 'hail' ? ['own'] : [];
      const by = { side, tier: 'regular', background: null, traits: { nerve: 0.5, aggression: 0.5 } };
      assert.ok(RIVAL_BANK[what].some((l) => speaks(by, l) && l.needs.every((f) => facts.includes(f))), `${what}: ${side}`);
    }
  }
});

test("a flight's one hail is its leader's", () => {
  const sim = sector();
  const ships = sim.spawnFlight(CAST.slice(0, 3).map((p) => ({ ...p, tier: 'regular', rival: false })), sim.player.flight.position.clone().add(new Vector3(0, 0, -900)));
  for (const e of ships) e.stun = 1e3;
  const hails = theirs(hold(sim, 4)).filter((c) => c.what === 'hail');
  assert.deepEqual(hails.map((c) => c.name.toUpperCase()), [ships[0].pilot.callsign.toUpperCase()]);
});

test('a rival with nothing between you hails in the log; one with a history takes the centre, once a sector', () => {
  const sim = sector();
  bring(sim, { ...CAST[0], tier: 'regular', rival: false });
  const [first] = theirs(hold(sim, 2));
  assert.equal(first.what, 'hail');
  assert.deepEqual([first.side, first.foe, first.rival, first.hail], ['hegemony', true, false, undefined]);
  assert.ok(lineOf(first).needs.includes('own'), first.text);

  const scored = sector({ memory: past(CAST[0], { downed: 1 }, {}) });
  scored.run0.war.past.rivals.foes[CAST[1].id] = { downed: 0, kills: 1, wing: 0, falls: 0, deeds: [] };
  bring(scored, { ...CAST[0], rival: true });
  const [one] = theirs(hold(scored, 2));
  assert.deepEqual([one.what, one.hail, one.rival], ['hail', true, true], one.text);
  hold(scored, 30);
  bring(scored, { ...CAST[1], rival: true });
  const two = theirs(hold(scored, 4)).find((c) => c.what === 'hail');
  assert.ok(two && two.hail === undefined, 'the second history of the sector is said in the log');
});

test('a hail speaks of the strongest thing between you, and names the place and the time', () => {
  const deeds = [{ what: 'fell', who: 'you', at: 8, front: 'Varga Gulf', sector: 8, kind: 'kinetic' }];
  const texts = [];
  for (let seed = 1; seed <= 20; seed++) {
    const sim = sector({ seed, memory: past(CAST[0], { downed: 1, wing: 3, falls: 1, deeds }) });
    bring(sim, CAST[0]);
    const [line] = theirs(hold(sim, 2));
    assert.ok(lineOf(line).needs.includes('score'), `a score before changing sides: ${line.text}`);
    assert.doesNotMatch(line.text, /[{}]|undefined|null|ships off me|times, now/, 'once: not "two ships"');
    texts.push(line.text);
  }
  assert.ok(texts.some((t) => /Varga Gulf|last time out/.test(t)), texts.join('\n'));
  const turned = sector({ memory: past(CAST[0], { wing: 3 }), mates: [] });
  bring(turned, CAST[0]);
  assert.match(theirs(hold(turned, 2))[0].text, /wing|wrong paint|flew with us/i);
});

test('an exchange: the turns about 1.8 s apart, then quiet; one a sector; one shot down does not finish', () => {
  const mates = matesOf(2);
  const deeds = [{ what: 'fell', who: mates[0].id, name: mates[0].callsign, at: 7, front: 'Varga Gulf', sector: 6 }];
  const memory = past(CAST[0], { deeds });
  const flown = (kill) => {
    const sim = sector({ mates, memory, seed: 3 });
    const e = bring(sim, CAST[0]);
    const events = [], at = [];
    for (let t = 0; t < 20; t += DT) {
      for (const c of callouts(hold(sim, DT))) events.push(c), at.push(sim.time);
      if (kill && events.some((c) => c.talk)) e.alive = false;
    }
    return { sim, events, at };
  };
  // Find a sector whose hail is the exchange (else a line of the same kind).
  const { sim, events, at } = flown(false);
  const talk = events.filter((c) => c.talk);
  assert.equal(talk.length, 3, events.map((c) => c.text).join('\n'));
  assert.deepEqual(talk.map((c) => c.talk.last), [false, false, true]);
  assert.equal(new Set(talk.map((c) => c.talk.id)).size, 1);
  assert.equal(talk[1].id, mates[0].id, 'the mate it concerns answers');
  assert.deepEqual([talk[0].hail, talk[1].foe], [true, undefined]);
  assert.match(talk[2].text, /at the Varga Gulf/);
  const when = talk.map((c) => at[events.indexOf(c)]);
  assert.ok(when[1] - when[0] >= 1.7 && when[2] - when[1] >= 1.7 && when[2] - when[1] < 2.2, when.join());
  assert.ok(events.every((c, i) => c.talk || at[i] < when[0] || at[i] >= when[2] + QUIET_AFTER - 0.1), 'nothing inside it, and quiet after');
  assert.equal(sim.radio.carried.exchangedIn, 5);
  const cut = flown(true).events.filter((c) => c.talk);
  assert.ok(cut.length < 3, `its speaker shot down: ${cut.length}`);
});

test('in the fight: a hard hit half the time, breaking off half the time, a taunt from one in three, once each', () => {
  const count = { hitHard: 0, breakOff: 0, taunt: 0 };
  for (let seed = 1; seed <= 30; seed++) {
    const sim = sector({ seed, quiet: 4 });
    for (const w of sim.wing) w.stun = 1e3; // so nobody finishes it
    const e = bring(sim, CAST[0]);
    const events = [...hold(sim, 24)];
    for (let i = 0; i < 2; i++) {
      e.dmg.hull = e.dmg.hullMax;
      shoot(sim, e, e.dmg.hullMax * 0.3, 'player', sim.player.id);
      events.push(...hold(sim, 8));
    }
    e.pilot.breakT = 5;
    events.push(...hold(sim, 6));
    for (const what of Object.keys(count)) {
      const n = events.filter((c) => c.what === what).length;
      assert.ok(n <= 1, `${what} ${n} times`);
      count[what] += n;
    }
  }
  assert.ok(count.hitHard > 7 && count.hitHard < 23, `hard hits ${count.hitHard}`);
  assert.ok(count.breakOff > 7 && count.breakOff < 23, `breaking off ${count.breakOff}`);
  assert.ok(count.taunt > 2 && count.taunt < 18, `taunts ${count.taunt}`);
});

test('always: their last words, their word as a mate of yours goes down, and as you do', () => {
  const sim = sector();
  const e = bring(sim, CAST[0]);
  hold(sim, 12);
  const [w] = sim.wing;
  shoot(sim, w, 1e6, 'enemy', e.id);
  const after = callouts(hold(sim, 6));
  assert.deepEqual(after.map((c) => c.what).slice(0, 2), ['down', 'gloat'], after.map((c) => c.text).join());
  hold(sim, 12);
  shoot(sim, e, 1e6, 'player', sim.player.id);
  const end = theirs(hold(sim, 10));
  assert.ok(end.some((c) => c.what === 'lastWords'), end.map((c) => c.what).join());

  const s = sector();
  const killer = bring(s, CAST[1]);
  hold(s, 12);
  s.invincible = false;
  s.player.dmg.hull = 1;
  shoot(s, s.player, 1e6, 'enemy', killer.id);
  const said = theirs(hold(s, 1));
  assert.deepEqual(said.map((c) => c.what), ['downsYou']);
  const word = { callsign: CAST[1].callsign, side: 'hegemony', text: said[0].text };
  assert.deepEqual(endRun(s.run0, s, startingProgress(3)).summary.word, word);
});

test('the run-over screen quotes a mate who came home when no rival shot you down, and nobody shot down since', () => {
  const sim = sector();
  const [a, b] = sim.wing;
  sim.radio.notes.quotes = [{ id: a.mate.id, callsign: a.callsign, text: 'Sky\'s clear.' }, { id: b.mate.id, callsign: b.callsign, text: 'That all they had?' }];
  assert.deepEqual(endRun(sim.run0, sim, startingProgress(3)).summary.word, { callsign: b.callsign, side: 'compact', text: 'That all they had?' });
  shoot(sim, b, 1e6, 'enemy');
  hold(sim, 1);
  assert.equal(endRun(sim.run0, sim, startingProgress(3)).summary.word.callsign, a.callsign);
});

test('from the ward: entering their space, a rival you know who is recovering calls, once a run', () => {
  const p = { ...CAST[2], out: 3 };
  const memory = past(CAST[2], { downed: 1 }, { ward: [p] });
  const sim = sector({ memory, quiet: 0 });
  const said = theirs(hold(sim, 20));
  assert.deepEqual(said.map((c) => [c.what, c.rival, c.hail]), [['ward', true, undefined]]);
  assert.equal(sim.radio.carried.warded, true);
  const again = sector({ memory, quiet: 0 });
  again.radio.notes.warded = true;
  assert.deepEqual(theirs(hold(again, 20)), []);
  const war = structuredClone(WAR);
  const foe = war.campaign.rosters.hegemony[0];
  foe.out = 2;
  foe.record.you.downed = 1;
  assert.deepEqual(rivalPast(war, 'compact').ward.map((x) => [x.id, x.out]), [[foe.id, 2]]);
  assert.ok(!castFor(war.campaign, 'compact').some((c) => c.id === foe.id), 'never drawn to fly');
  assert.equal(rivalPast(WAR, 'compact'), null, 'nothing between you: nothing carried');
  assert.equal('rivals' in pastFor(WAR, 'compact', 4), false);
});

test('the Reaver says a line about the metal as it arrives, and another as you first turn on it', () => {
  const OPEN = { kind: 'open', sides: ['rogue'] };
  let sim, reaver = null, events = [];
  for (let seed = 1; !reaver; seed++) {
    assert.ok(seed < 300, 'a sector whose raid is a Reaver');
    const s = createSim(sectorOptions({ ...createRun(seed), sector: 9, twist: null, territory: OPEN, sectorSeed: seed }));
    if (!s.waves.flat().some((g) => g.role === 'reaver')) continue;
    s.invincible = true;
    events = run(s, 400, () => {
      if (s.phase === 'wave' && !s.enemies.some((e) => e.role === 'reaver')) s.killAllEnemies();
      return controls(s);
    });
    reaver = s.enemies.find((e) => e.role === 'reaver');
    sim = s;
  }
  const [arrive] = theirs(events).filter((c) => c.what === 'reaverArrive');
  assert.deepEqual([arrive.name, arrive.side, arrive.hail], ['Reaver', 'rogue', undefined], arrive.text);
  const said = [];
  for (let i = 0; i < 2; i++) {
    reaver.arrival = 0;
    shoot(sim, reaver, 1, 'player', sim.player.id);
    said.push(...theirs(run(sim, 12, () => controls(sim))).filter((c) => c.what === 'reaverTurn'));
  }
  assert.equal(said.length, 1);
  assert.ok(RIVAL_BANK.reaverTurn.some((l) => l.text === said[0].text), said[0].text);
});

test('the bounty ace says their piece as they arrive and as they fall', () => {
  const sim = createSim(sectorOptions({ ...createRun(5), sector: 8, twist: 'bounty', planet: false }));
  sim.invincible = true;
  const events = [];
  for (let i = 0; i < 80 && !sim.enemies.some((e) => e.ace); i++) {
    sim.killAllEnemies();
    events.push(...run(sim, 1, () => controls(sim)));
  }
  const ace = sim.enemies.find((e) => e.ace);
  assert.ok(ace, 'the ace came');
  ace.stun = 1e3;
  events.push(...run(sim, 6, () => controls(sim)));
  const arrive = theirs(events).find((c) => c.what === 'aceArrive');
  assert.deepEqual([arrive.side, arrive.rival, arrive.hail], ['rogue', false, undefined], arrive.text);
  ace.arrival = 0;
  sim.killAllEnemies();
  assert.ok(theirs(run(sim, 10, () => controls(sim))).some((c) => c.what === 'aceFalls'));
});

test('the echo: a mate the Bloom takes for good sends their last line back broken, and another hears it', () => {
  assert.equal(broken("Tucked in close. Don't brake."), 'tucked in... close. tucked in. close.');
  assert.equal(broken('Cave-in.'), 'cave-in... cave-in. cave-in.');
  const sim = sector({ mates: matesOf(2) });
  const [w, other] = sim.wing;
  sim.radio.notes.lastSaid = { [w.mate.id]: "Tucked in close. Don't brake." };
  other.stun = 1e3;
  w.stun = 1e3;
  const events = [];
  const rider = sim.spawnEnemy('rider', w.flight.position.clone().add(new Vector3(0, 0, -20)));
  for (let t = 0; t < 45 && !events.some((c) => c.what === 'echoed'); t += 1) {
    for (const e of sim.enemies) if (e !== rider) e.alive = false;
    w.stun = 1e3;
    (sim.radio.notes.lastSaid ??= {})[w.mate.id] = "Tucked in close. Don't brake."; // whatever they say meanwhile
    events.push(...run(sim, 1, () => controls(sim)));
  }
  assert.ok(events.some((e) => e.type === 'riderFuse'), 'the set-up: taken for good');
  const [echo, heard] = callouts(events).filter((c) => ['echo', 'echoed'].includes(c.what));
  assert.deepEqual([echo.id, echo.echo, echo.text], [w.mate.id, true, 'tucked in... close. tucked in. close.']);
  assert.equal(heard.id, other.mate.id);
  assert.ok(BANK.echoed.some((l) => l.text.replace('{who}', nameOf(w.mate.callsign)) === heard.text), heard.text);
});

/** What the fact `f` alone brings to `what`, as patterns. */
const saidOf = (what, ...facts) => (c) => c.what === what && lineOf(c).needs.some((f) => facts.includes(f));

test('one with a score to settle says so before anything else; a nemesis in words for their falls', () => {
  const fell = (who, name) => [{ what: 'fell', who, name, at: 8 }];
  const texts = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const sim = sector({ seed, memory: past(CAST[0], { downed: 2, falls: 2, deeds: fell('you', '') }) });
    bring(sim, { ...CAST[0], owes: 'you', rival: true });
    const [line] = theirs(hold(sim, 2));
    assert.ok(saidOf('hail', 'swornYou')(line), line.text);
    assert.equal(line.hail, true);
    texts.add(line.text);
  }
  assert.ok(texts.size > 3, 'not always the same');
  const mates = matesOf(2), atMate = sector({ mates, seed: 4, quiet: 20, memory: past(CAST[0], { deeds: fell(mates[1].id, mates[1].callsign) }) });
  bring(atMate, { ...CAST[0], owes: mates[1].id });
  const [first, answer] = callouts(hold(atMate, 8)).filter((c) => c.what === 'hail');
  assert.match(first.text, new RegExp(nameOf(mates[1].callsign)));
  assert.equal(answer.id, mates[1].id, 'the exchange: the one they want answers');
  for (const [falls, fact] of [[1, 'nemesisOnce'], [2, 'nemesisTwice']]) {
    const sim = sector({ memory: past(CAST[0], { downed: falls, kills: 1, falls }) });
    bring(sim, { ...CAST[0], rival: true, nemesis: { title: TITLES.closer, falls } });
    const [line] = theirs(hold(sim, 2));
    assert.ok(saidOf('hail', 'nemesis', fact)(line), line.text);
  }
  // Once flown with you, now your nemesis: the exchange about it, whole.
  const old = sector({ quiet: 20, memory: past(CAST[0], { downed: 1, kills: 1, wing: 4 }) });
  bring(old, { ...CAST[0], rival: true, nemesis: { title: TITLES.friend, falls: 0 } });
  assert.deepEqual(callouts(hold(old, 12)).filter((c) => c.talk).map((c) => c.text), EXCHANGES.find((x) => x.needs.includes('oldFriend')).turns.map((t) => t.text));
});

test('one who does not lead but has a score to settle speaks after their leader, in the log', () => {
  const sim = sector();
  const at = sim.player.flight.position.clone().add(new Vector3(0, 0, -900));
  for (const e of sim.spawnFlight(CAST.slice(0, 3).map((p, i) => ({ ...p, tier: 'regular', rival: i === 0, ...(i === 2 ? { owes: 'you' } : {}) })), at)) e.stun = 1e3;
  const hails = theirs(hold(sim, 25)).filter((c) => c.what === 'hail' && !c.talk);
  assert.equal(hails.length, 2, hails.map((c) => c.text).join());
  assert.deepEqual([hails[1].name, hails[1].hail], [nameOf(CAST[2].callsign), undefined]);
  assert.ok(saidOf('hail', 'swornYou')(hails[1]), hails[1].text);
});

test('a squadmate swears back in their own words, in place of a word on who has come', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const mates = matesOf(2);
    mates[1].deeds = [{ what: 'fell', who: CAST[0].id, name: CAST[0].callsign, at: 1 }];
    const sim = sector({ mates, seed });
    bring(sim, CAST[0]);
    const said = callouts(hold(sim, 25));
    const swear = said.filter((c) => c.what === 'swear');
    assert.deepEqual(swear.map((c) => c.id), [mates[1].id], said.map((c) => c.text).join());
    assert.ok(!said.some((c) => c.what === 'rivalIn'));
  }
});

test("a nemesis's end: their own last words, a while of nothing, then one of yours", () => {
  const sim = sector({ memory: past(CAST[0], { downed: 2, falls: 2 }) });
  const e = bring(sim, { ...CAST[0], rival: true, nemesis: { title: TITLES.closer, falls: 2 } });
  hold(sim, 14);
  shoot(sim, e, 1e6, 'player', sim.player.id);
  const at = [];
  for (let t = 0; t < 20; t += DT) for (const c of callouts(hold(sim, DT))) at.push([c.what, t]);
  assert.deepEqual(at.slice(0, 2).map(([what]) => what), ['nemesisEnd', 'finished'], at.join());
  assert.ok(at[0][1] < 1 && at[1][1] - at[0][1] >= QUIET_AFTER, at.join());
  assert.ok(!at.some(([what]) => what === 'rival' || what === 'lastWords'));
});

test('talk changes nothing: a sector with rivals, the radio on and silenced, ends the same', () => {
  const mates = matesOf(3);
  const memory = past(CAST[0], { downed: 2, kills: 1, falls: 2, deeds: [] });
  const fly = (change = () => {}) => {
    const sim = sector({ mates, memory, seed: 11, quiet: 0 });
    sim.invincible = false;
    change(sim);
    sim.spawnRival(CAST[0], sim.player.flight.position.clone().add(new Vector3(0, 0, -700)));
    const events = run(sim, 40, (i) => controls(sim, { fire: i % 3 === 0 }));
    return {
      said: callouts(events).map((c) => c.text), score: sim.score, hull: sim.player.dmg.hull, rng: sim.rng.next(),
      ships: [...sim.enemies, ...sim.wing].map((s) => [s.id, s.alive, s.flight.position.toArray().map((n) => n.toFixed(6))]),
    };
  };
  const heard = fly(), silent = fly((sim) => { sim.radio = { say: () => null, third: () => false }; });
  assert.ok(heard.said.length > 1, `the set-up: they talk (${heard.said})`);
  assert.deepEqual({ ...silent, said: 0 }, { ...heard, said: 0 });
  assert.deepEqual(fly(), heard, 'and the same seed and save say the same');
});

test('rivals are held to the limits and never say a line twice in a run', () => {
  const radio = createRadio(createRng(1).fork('radio'));
  const who = { pilot: { id: 'x', callsign: 'SLAG', side: 'hegemony', tier: 'regular', traits: { nerve: 0.5, aggression: 0.5 } } };
  const said = new Set();
  for (let t = 0; t < 8000; t += 20) {
    const line = radio.say({ what: 'taunt', from: [who], is: () => false }, t);
    if (!line) continue;
    assert.ok(!said.has(line.text), line.text);
    said.add(line.text);
  }
  assert.equal(said.size, RIVAL_BANK.taunt.filter((l) => l.voice === 'hegemony').length, "all of the Hegemony's taunts, once each");
});

test('a line its names would carry past 72 characters is not offered to that speaker', () => {
  const by = (callsign) => ({ pilot: { id: callsign, callsign, side: 'compact', tier: 'regular', traits: { nerve: 0.5, aggression: 0.5 } } });
  const offered = (callsign) => {
    const out = new Set();
    for (let seed = 0; seed < 300; seed++) out.add(createRadio(createRng(seed).fork('radio')).say({ what: 'hail', from: [by(callsign)], is: (f) => f === 'own' }, 0).text);
    return [...out];
  };
  assert.ok(offered('LARK').some((t) => t.startsWith('This is Lark.')));
  const long = offered('LODESTAR');
  assert.ok(long.every((t) => t.length <= LINE_MAX) && !long.some((t) => t.startsWith("This is Lodestar. I'd")), long.join('\n'));
});

test('a rival already shot down says nothing as their last bolt takes you', () => {
  const sim = sector();
  const e = bring(sim, CAST[0]);
  hold(sim, 12);
  e.alive = false;
  sim.invincible = false;
  sim.player.dmg.hull = 1;
  shoot(sim, sim.player, 1e6, 'enemy', e.id);
  assert.deepEqual(theirs(hold(sim, 1)).filter((c) => c.what === 'downsYou'), []);
  assert.equal(sim.radio.carried?.word ?? null, null);
});

/** The lines said from the moment `e` goes down, each with the seconds it took. */
function after(sim, seconds) {
  const out = [], from = sim.time;
  for (let t = 0; t < seconds; t += DT) for (const c of theirs(hold(sim, DT))) out.push({ ...c, at: sim.time - from });
  return out;
}

test('last words come at once, however lately their speaker or your wing has had the air', () => {
  for (const before of [0.5, 1.5, 3, 8]) {
    const sim = sector();
    for (const w of sim.wing) w.stun = 1e3;
    const e = bring(sim, CAST[0]);
    hold(sim, before);
    shoot(sim, e, 1e6, 'player', sim.player.id);
    const last = after(sim, 6).find((c) => c.what === 'lastWords');
    assert.ok(last && last.at < 2.5, `down ${before} s after arriving: ${last ? last.at.toFixed(1) : 'never'}`);
  }
});

test('the Bloom does not speak: a rival it has taken says nothing as themselves', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const sim = sector({ seed });
    const e = bring(sim, CAST[0]);
    hold(sim, 1.5);
    e.side = 'bloom';
    e.fusion = 'hegemony';
    const said = theirs(hold(sim, 30));
    shoot(sim, e, 1e6, 'player', sim.player.id);
    assert.deepEqual([...said, ...theirs(hold(sim, 8))].map((c) => c.text), [], `seed ${seed}`);
  }
});

test('"good shot" is for you and your wing: another ship\'s hit draws none of it', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sim = sector({ seed });
    for (const w of sim.wing) w.stun = 1e3;
    const e = bring(sim, CAST[0]);
    hold(sim, 4);
    shoot(sim, e, e.dmg.hullMax * 0.4, 'enemy', 99999, 'bloom'); // the Bloom's
    const hurt = theirs(hold(sim, 8));
    assert.ok(e.dmg.hull < e.dmg.hullMax * 0.75, 'the set-up: it landed');
    shoot(sim, e, 1e6, 'enemy', 99999, 'bloom');
    for (const c of [...hurt, ...theirs(hold(sim, 6))]) {
      assert.notEqual(c.what, 'hitHard', c.text);
      if (c.what === 'lastWords') assert.ok(!lineOf(c).needs.includes('shot'), c.text);
    }
  }
});

test('what a hail claims is so: a mate "not flying today" is in no run of it, a place "looks empty" only unpicked', () => {
  const mates = matesOf(2);
  const [gone] = WAR.campaign.rosters.compact.slice(2);
  const fell = { what: 'fell', who: gone.id, name: gone.callsign, at: 7 };
  const hails = (memory, change = () => {}) => {
    const out = [];
    for (let seed = 1; seed <= 25; seed++) {
      const sim = sector({ seed, mates, memory: structuredClone(memory), quiet: 0 });
      change(sim);
      hold(sim, 6);
      bring(sim, CAST[0]);
      out.push(...callouts(hold(sim, 2)).map((c) => c.text));
    }
    return out.join('\n');
  };
  const memory = past(CAST[0], { deeds: [fell] });
  assert.match(hails(memory), /not flying today/);
  const flying = hails(memory, (sim) => { sim.run0.war.squadron = [...sim.run0.war.squadron, { id: gone.id }]; });
  assert.match(flying, /\S/);
  const lost = [{ what: 'lost', who: 'pdead', by: CAST[0].id, name: 'LARK', at: 7 }];
  const friend = mates.map((m, i) => (i ? m : { ...m, deeds: lost }));
  const place = (fallen) => {
    const out = [];
    for (let seed = 1; seed <= 25; seed++) {
      const sim = sector({ seed, mates: friend, memory: { ...past(CAST[0]), fallen } });
      bring(sim, CAST[0]);
      out.push(...callouts(hold(sim, 2)).map((c) => c.text));
    }
    return out.join('\n');
  };
  assert.doesNotMatch(place(null), /looks empty/);
  assert.match(place('LARK'), /looks empty/);
});

test('"a long way from home" is said only where neither navy is at home', () => {
  const said = (kind) => {
    const out = [];
    for (let seed = 1; seed <= 40; seed++) {
      const sim = sector({ seed, quiet: 0 });
      Object.assign(sim, { territory: { kind, sides: kind === 'rival' ? ['hegemony'] : ['hegemony', 'compact'] } });
      hold(sim, 6);
      bring(sim, CAST[0]);
      out.push(...theirs(hold(sim, 2)).map((c) => c.text));
    }
    return out.join('\n');
  };
  assert.doesNotMatch(said('rival'), /long way from home/);
  assert.doesNotMatch(said('yours'), /long way from home/);
  assert.match(said('border'), /long way from home/);
});

test('an exchange keeps 8 s of quiet after its last turn, though the first answer waited for the card', () => {
  const radio = createRadio(createRng(1).fork('radio'));
  const by = { pilot: { id: 'x', callsign: 'SLAG', side: 'hegemony', tier: 'regular', traits: { nerve: 0.5, aggression: 0.5 } } };
  const mate = { mate: { id: 'm' }, pilot: { id: 'm', callsign: 'KITE', habit: null, traits: { nerve: 0.5, aggression: 0.5 } } };
  const first = radio.say({ what: 'hail', from: [by], talks: [{ turns: [{ by, text: 'One.', after: 0 }, { by: mate, text: 'Two.', after: 1.8 }] }] }, 0);
  radio.turn(first.turns[0], 3.6);
  const ask = (t) => radio.say({ what: 'gloat', from: [by], who: 'LARK' }, t);
  assert.equal(ask(3.6 + QUIET_AFTER - 0.1), null);
  assert.ok(ask(3.6 + QUIET_AFTER));
  assert.equal(radio.notes.lastSaid.m, 'Two.', 'and a turn of a mate\'s is their last line, for the echo');
});

test("a returning rival with nothing left unsaid between you hails in their own voice", () => {
  const sim = sector({ memory: past(CAST[0], {}, {}), mates: [] });
  const deeds = [{ what: 'fell', who: 'gone', name: 'WREN', at: 7 }];
  sim.run0.war.past.rivals.foes[CAST[0].id].deeds = deeds;
  const gone = sector({ mates: [], memory: past(CAST[0], { deeds }, { mine: ['gone'] }) });
  const texts = [];
  for (let i = 0; i < 3; i++) {
    const e = bring(gone, CAST[0]);
    texts.push(theirs(hold(gone, 2)).filter((c) => c.what === 'hail').map((c) => c.text).join());
    e.alive = false;
    hold(gone, 12);
  }
  assert.match(texts[0], /not flying today/);
  assert.ok(texts[1] && texts[2], JSON.stringify(texts));
});

test('"Only you turned up" is the ace\'s only when nobody flies beside you', () => {
  const said = (mates) => {
    const out = new Set();
    for (let seed = 1; seed <= 60; seed++) {
      const sim = createSim(sectorOptions({ ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: 8, twist: 'bounty', planet: false, mix: { kind: 'squadron', role: 'attack', wing: mates.length } }));
      sim.invincible = true;
      for (let i = 0; i < 80 && !sim.enemies.some((e) => e.ace); i++) {
        sim.killAllEnemies();
        for (const c of theirs(run(sim, 1, () => controls(sim)))) if (c.what === 'aceArrive') out.add(c.text);
      }
      for (const c of theirs(run(sim, 3, () => controls(sim)))) if (c.what === 'aceArrive') out.add(c.text);
      if (out.has('Both your navies want me dead. Only you turned up.')) break;
    }
    return [...out].join('\n');
  };
  const beside = said(matesOf(2));
  assert.match(beside, /\S/, 'the set-up: the ace still has something to say');
  assert.doesNotMatch(beside, /Only you turned up/);
  assert.match(said([]), /Only you turned up/);
});

test('a mate of theirs is answered for to you only when you or your wing shot them down', () => {
  const answered = (owner, source, side) => {
    let n = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const sim = sector({ seed });
      for (const w of sim.wing) w.stun = 1e3;
      const a = bring(sim, CAST[0]), b = bring(sim, CAST[1], -1100);
      sim.pilotLog[CAST[1].id] = { ...sim.pilotLog[CAST[1].id], flight: [CAST[0].id, CAST[1].id] };
      hold(sim, 4);
      shoot(sim, a, 1e6, owner, source ?? sim.player.id, side);
      n += theirs(hold(sim, 10)).filter((c) => c.what === 'mateLost').length;
      assert.ok(b.alive);
    }
    return n;
  };
  assert.ok(answered('player') > 0, 'yours');
  assert.equal(answered('enemy', 99999, 'bloom'), 0, "the Bloom's");
});

test('the echo in the running sim: what the taken mate really said comes back, and another answers', () => {
  const sim = sector({ mates: matesOf(2), quiet: 6 });
  const spoke = sim.early.find((e) => e.type === 'callout');
  const w = sim.wing.find((x) => x.mate.id === spoke.id), other = sim.wing.find((x) => x !== w);
  other.stun = 1e3;
  const rider = sim.spawnEnemy('rider', w.flight.position.clone().add(new Vector3(0, 0, -20)));
  const events = [];
  for (let t = 0; t < 45; t++) {
    for (const e of sim.enemies) if (e !== rider) e.alive = false;
    w.stun = 1e3;
    events.push(...run(sim, 1, () => controls(sim)));
  }
  const last = [spoke, ...callouts(events)].filter((c) => c.id === w.mate.id && c.what !== 'echo').at(-1);
  assert.deepEqual(callouts(events).filter((c) => c.what === 'echo').map((c) => [c.id, c.text]), [[w.mate.id, broken(last.text)]]);
  assert.equal(callouts(events).find((c) => c.what === 'echoed')?.id, other.mate.id);
});

test('a flight mate pulling out never claims they are staying, nor an unhurt one that they are too damaged', () => {
  const heard = { mateLost: new Set(), breakOff: new Set() };
  for (let seed = 1; seed <= 40; seed++) {
    const sim = sector({ seed });
    for (const w of sim.wing) w.stun = 1e3;
    const a = bring(sim, CAST[0]), b = bring(sim, CAST[1], -1100);
    sim.pilotLog[CAST[1].id] = { ...sim.pilotLog[CAST[1].id], flight: [CAST[0].id, CAST[1].id] };
    hold(sim, 4);
    Object.assign(b.pilot, { broke: true, breakT: 100 }); // as a flight that breaks leaves the rest (rivalsquad.js)
    if (seed % 2) shoot(sim, a, 1e6, 'player', sim.player.id); // every other one alone, so the air is free for their going
    for (const c of theirs(hold(sim, 10))) heard[c.what]?.add(c.text);
    assert.equal(b.dmg.hull, b.dmg.hullMax);
  }
  assert.ok(heard.mateLost.size > 2 && heard.breakOff.size > 2, 'the set-up: they have things to say as they go');
  for (const text of [...heard.mateLost, ...heard.breakOff]) assert.doesNotMatch(text, /not leaving|Too much damage/);
});

test("an oath over before the hail has the air is not in its words", () => {
  const mates = matesOf(2);
  const sim = sector({ mates, quiet: 20, memory: past(CAST[0], { downed: 1, falls: 1 }) }), k = sim.wing.find((w) => w.mate);
  sim.radio.hush(sim.time);
  const e = bring(sim, { ...CAST[0], rival: true, owes: k.mate.id });
  assert.ok(e.pilot.sworn);
  hold(sim, 1);
  shoot(sim, k, 1e6, 'enemy', -1);
  const said = theirs(hold(sim, 20)).find((c) => c.what === 'hail');
  assert.ok(!k.alive && said, 'the set-up: the mate is gone and the hail is said');
  assert.ok(!lineOf(said).needs.includes('swornMate'), said.text);
});

test('a leader counts who is still flying as they say it', () => {
  const counted = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const sim = sector({ mates: [], seed, quiet: 8 });
    sim.radio.hush(sim.time - 6);
    const ships = sim.spawnFlight(CAST.slice(0, 4).map((p) => ({ ...p, rival: false })), sim.player.flight.position.clone().add(new Vector3(0, 0, -900)));
    for (const e of ships) e.stun = 1e3;
    for (const e of ships.slice(2)) shoot(sim, e, 1e6, 'player', sim.player.id);
    for (let t = 0; t < 8; t += DT) for (const c of theirs(hold(sim, DT))) if (/of us/.test(c.text)) counted.add(`${c.text.split(' ')[0]} ${ships.filter((e) => e.alive).length}`);
  }
  assert.ok(counted.size > 0, 'the set-up: one of them says it');
  for (const c of counted) assert.equal(c.split(' ')[0].toLowerCase(), inWords(Number(c.split(' ')[1])).toLowerCase(), c);
});

test('a nemesis finished while the Bloom has them says nothing, but one of yours does', () => {
  const sim = sector({ mates: matesOf(2), quiet: 20 });
  const e = bring(sim, { ...CAST[0], rival: true, nemesis: { title: TITLES.closer, falls: 2 } });
  hold(sim, 6);
  e.fusion = { host: 'compact' };
  shoot(sim, e, 1e6, 'player', sim.player.id);
  const said = callouts(hold(sim, 25));
  assert.ok(!e.alive, 'the set-up');
  assert.deepEqual([said.some((c) => c.what === 'nemesisEnd'), said.some((c) => c.what === 'finished')], [false, true]);
});

// ---- Rank 10: rivals speak of your rank (the story design, Part 6) ----

const GRAND_MARSHAL = 999;
/** The first hail of a rival met in `sector`, by a pilot with `points` of standing; `rival` as the war has them. */
function hailAt(points, { seed = 7, rival = {}, ...more } = {}) {
  const sim = sector({ seed, ...more });
  sim.ship = shipStats({ ...startingProgress(seed), side: 'compact', standing: { compact: { points } } });
  bring(sim, { ...CAST[0], tier: 'regular', rival: false, ...rival });
  return { sim, line: theirs(hold(sim, 2)).find((c) => c.what === 'hail') };
}

test("a Grand Marshal's rank is spoken of as rivals meet them, in many words and never below that rank", () => {
  const heard = new Set();
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) {
    assert.doesNotMatch(hailAt(399, { seed }).line.text, /Grand Marshal/, 'a Marshal');
    const { line } = hailAt(GRAND_MARSHAL, { seed });
    if (RANK_LINES.has(line.text)) n++, heard.add(line.text);
  }
  assert.ok(n > 15 && n < 40, `in place of most hails, not all: ${n} of 40`);
  assert.ok(heard.size >= 6, [...heard].join('\n'));
});

test('a rank line says only what is so between you: a score, a side once shared, an oath, your nemesis', () => {
  const needsOf = (line) => ALL.find((l) => l.what === 'hail' && l.text === line.text).needs;
  const cases = [ // what holds between you, and the one fact of it a line must be able to speak of
    ['youShot', 'score youShot', { memory: past(CAST[0], { downed: 1 }) }],
    ['theyShot', 'score theyShot', { memory: past(CAST[0], { kills: 1 }) }],
    ['turned', 'turned', { memory: past(CAST[0], { wing: 2 }), mates: [] }],
    ['nemesis', 'nemesis', { memory: past(CAST[0], { downed: 2, falls: 2 }), rival: { rival: true, nemesis: { title: TITLES.closer, falls: 2 } } }],
    ['swornYou', 'swornYou', { memory: past(CAST[0], { downed: 2 }), rival: { rival: true, owes: 'you' } }],
  ];
  for (const [own, so, more] of cases) {
    const heard = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const { line } = hailAt(GRAND_MARSHAL, { seed, ...more });
      if (!RANK_LINES.has(line.text)) continue;
      for (const f of needsOf(line)) assert.ok(f === 'ranked' || so.split(' ').includes(f), `${own}: "${line.text}" needs ${f}`);
      heard.add(needsOf(line).includes(own));
    }
    assert.ok(heard.has(true), own);
  }
});

test('one you let go tells of the head start, never your rank, even with nothing of it left unsaid', () => {
  const told = ALL.filter((l) => l.what === 'hail' && l.needs.some((f) => f.startsWith('owed'))).map((l) => lineKey(l.text)).join('');
  for (let seed = 1; seed <= 15; seed++) {
    const sim = sector({ seed, said: told });
    sim.ship = shipStats({ ...startingProgress(seed), side: 'compact', standing: { compact: { points: GRAND_MARSHAL } } });
    const e = bring(sim, { ...CAST[0], rival: true });
    e.holdUntil = sim.time + 30;
    assert.ok(!RANK_LINES.has(theirs(hold(sim, 2))[0].text), `seed ${seed}`);
  }
});

test('your rank is spoken of once a sector and twice a run at most, and the run carries the count', () => {
  assert.equal(RANK_HAILS, 2);
  const told = (rankedIn) => {
    let n = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const sim = sector({ seed });
      sim.ship = shipStats({ ...startingProgress(seed), side: 'compact', standing: { compact: { points: GRAND_MARSHAL } } });
      if (rankedIn) sim.radio.notes.rankedIn = [...rankedIn];
      bring(sim, { ...CAST[0], rival: false });
      const [line] = theirs(hold(sim, 2));
      if (RANK_LINES.has(line.text)) n++, assert.deepEqual(sim.radio.carried.rankedIn, [...(rankedIn ?? []), 5]);
    }
    return n;
  };
  assert.ok(told() > 0);
  assert.ok(told([3]) > 0, 'a second time, another sector');
  assert.equal(told([5]), 0, 'once a sector');
  assert.equal(told([2, 3]), 0, 'twice a run');
});

test('no rank line names anyone: it is known by its words as it is said', () => {
  assert.ok(RANK_LINES.size >= 30, `${RANK_LINES.size}`);
  for (const text of RANK_LINES) assert.doesNotMatch(text, /[{}]/);
});

// What of the story a rival speaks of as they first meet you: the fact it hangs on, and the chapters done that make it so.
for (const [fact, chapters] of [['roadLit', 1], ['peaceKept', 3]]) test(`a rival who meets you for the first time may speak of the story (${fact}), and never before it is so`, () => {
  const words = ALL.filter((l) => l.what === 'hail' && l.needs.includes(fact)).map((l) => l.text), heard = { true: 0, false: 0 };
  assert.equal(words.length, 1);
  for (const on of [true, false]) for (let seed = 1; seed <= 120; seed++) if (words.includes(hailAt(0, { seed, done: chapters - !on }).line?.text)) heard[on] += 1;
  assert.ok(heard.true > 0 && heard.true < 30, `${heard.true} of 120`);
  assert.equal(heard.false, 0);
});
