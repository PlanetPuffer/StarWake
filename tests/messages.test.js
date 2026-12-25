// Messages in flight (run-over and messages spec, Part 2): every message's home, the centre's queue, the log's news and
// voices, the kit notes and the one spoken line (src/ui/messages.js). Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_NAMES, BOSS_PHASE_NOTES, CAPITAL_NAMES, DANGER_MAX, HEAD_MAX, UNDER_MAX, NEWS_TIME,
  arrivalGoal, arrivalMessage, createBoard, fitLog, latchWarning, launchWarning, messageFor, slotMessage, swapMessage,
} from '../src/ui/messages.js';
import { NAMES } from '../src/sim/pilots.js';
import { ENVIRONMENT_NAMES } from '../src/gen/scene.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { SHIPS } from '../src/sim/progress.js';

const simOf = (over = {}) => ({
  sector: 999, plan: { environment: 'ringed' }, terrain: null, stage: null, waveTotal: 4, mission: null, mix: null,
  twist: null, phase: 'battle', ship: { side: 'hegemony' }, player: { side: 'hegemony' }, territory: { sides: ['hegemony'] },
  enemies: [], opening: null, finale: false, ...over,
});

const longest = (list) => list.reduce((a, b) => (b.length > a.length ? b : a));
const CALLSIGN = longest([...NAMES.compact.callsigns, ...NAMES.hegemony.callsigns]);

/** Every event with words, and the homes it says them in. */
const HOMES = [
  [{ type: 'explode', role: 'relay' }, ['news']],
  [{ type: 'explode', role: 'tender' }, ['news']],
  [{ type: 'shieldDown' }, ['reticle']],
  [{ type: 'playerDestroyed', by: CALLSIGN }, ['centre']],
  [{ type: 'boundary', inside: false }, ['centre']],
  [{ type: 'waveStart', index: 9, total: 10 }, ['say']], // the goal line counts it: only read out
  [{ type: 'waveStart', index: 9, total: 10, elite: true }, ['say']],
  [{ type: 'waveStart', index: 9, total: 10, ambush: true }, ['news', 'say']],
  [{ type: 'waveStart', index: 9, total: 10, finale: true }, ['say']],
  [{ type: 'waveStart', index: 9, total: 10, finale: true, elite: true }, ['say']],
  ...['station', 'escort', 'rearguard', 'ahead', 'left', 'right'].map((from) => [{ type: 'waveStart', index: 9, total: 10, from }, ['news', 'say']]),
  [{ type: 'bounty', credits: 100000, name: 'VEX' }, ['news']],
  [{ type: 'bounty', credits: 120 }, ['news']],
  [{ type: 'rogueRaid' }, ['news']],
  [{ type: 'reaverArrive', credits: 900 }, ['news']],
  [{ type: 'aceArrive', name: 'VEX', role: 'dart' }, ['news']],
  [{ type: 'eliteArrive', role: 'strafer' }, ['news']],
  [{ type: 'pilotArrive', callsign: CALLSIGN, tier: 'veteran', ship: 'interceptor', rival: true, side: 'compact' }, ['centre']],
  [{ type: 'pilotArrive', callsign: 'VESPER', tier: 'veteran', ship: 'gunship', rival: false, side: 'compact' }, ['news']],
  [{ type: 'pilotDown', callsign: 'VESPER', name: 'A B', how: 'brokeUp' }, ['news']],
  [{ type: 'bayClear' }, ['news']],
  [{ type: 'launch', forced: true }, ['news']],
  [{ type: 'sectorClear', role: 'dreadnought', bonus: 900000, boss: 900000, flawless: true }, ['centre', 'news']],
  [{ type: 'sectorClear', battle: 'lost', role: 'meridian', bonus: 900000, boss: 900000 }, ['centre', 'news']],
  [{ type: 'capitalRaid', design: 'meridian' }, ['centre']],
  [{ type: 'fighterDocked', first: true }, ['news']],
  [{ type: 'fightersLost', count: 2 }, ['news']],
  [{ type: 'battleOpen', rival: 'compact' }, ['centre']],
  [{ type: 'battleOver', won: false }, ['centre', 'news']],
  ...Object.keys(BOSS_NAMES).map((role) => [{ type: 'bossWarning', role }, ['centre']]),
  ...Object.keys(BOSS_PHASE_NOTES).flatMap((role) => [2, 3].map((phase) => [{ type: 'bossPhase', role, phase }, ['boss']])),
  ...['dreadnought', 'prism', 'shard'].map((role) => [{ type: 'beamCharge', role }, ['centre']]),
  [{ type: 'railCharge' }, ['centre']],
  [{ type: 'leviathanCharge' }, ['centre']],
  [{ type: 'lastStand', role: 'carrier' }, ['centre']],
  [{ type: 'bossShatter', role: 'prism' }, ['centre']],
  [{ type: 'shardsFusing' }, ['centre']],
  [{ type: 'bossFuse', role: 'prism' }, ['news']],
  [{ type: 'riderLatch', callsign: 'TALLOW' }, ['news']],
  [{ type: 'riderFree', callsign: 'TALLOW' }, ['news']],
  [{ type: 'riderFuse', callsign: 'TALLOW', name: 'a b' }, ['news']],
  [{ type: 'wakeClaim', callsign: null }, ['news']],
  [{ type: 'wakeRise' }, ['news']],
  [{ type: 'wakeStop', by: 'wing' }, ['news']],
  [{ type: 'targetDown', left: 3 }, ['news']],
  [{ type: 'vehicleEscaped', left: 2, kind: 'brood', first: true, cost: 500 }, ['news']],
  [{ type: 'domeHit', owner: 'player', relays: 0, generator: true }, ['reticle', 'news']],
  [{ type: 'domeBreak' }, ['news']],
  [{ type: 'domeBack', guarding: true }, ['news']],
  [{ type: 'domeDown', guarding: true }, ['news']],
  [{ type: 'objectiveDone', bonus: 900000, deduction: 900000 }, ['centre']],
  [{ type: 'descent' }, ['centre']],
  [{ type: 'gateOpen', hole: false }, ['centre']],
  [{ type: 'gateOpen', hole: true }, ['news']],
  [{ type: 'pickup', kind: 'credits', credits: 30 }, ['kit']],
  [{ type: 'pickup', kind: 'hull' }, ['kit']],
  [{ type: 'pickup', kind: 'consumable', item: 'repairkit', stowed: true }, ['kit']],
  [{ type: 'supply', id: 'repairkit' }, ['kit']],
  [{ type: 'distress' }, ['news']],
  [{ type: 'freighterLost', left: null }, ['news']],
  [{ type: 'freighterLost', left: 2 }, ['news']],
  [{ type: 'freighterSafe', credits: 400 }, ['news']],
  [{ type: 'convoySafe', saved: 1, total: 3 }, ['news']],
  [{ type: 'convoyThrough', saved: 2, total: 3 }, ['news']],
  [{ type: 'convoyLost' }, ['news']],
  [{ type: 'stationWarn', share: 0.5 }, ['news']],
  [{ type: 'stationHeld' }, ['news']],
  [{ type: 'stationLost' }, ['news']],
  [{ type: 'courierCharge' }, ['centre']],
  [{ type: 'courierDown' }, ['news']],
  [{ type: 'courierJump' }, ['news']],
  [{ type: 'consumable', id: 'repairkit', amount: 40 }, ['kit']],
  [{ type: 'consumableRefused', reason: 'out', id: 'repairkit' }, ['kit']],
  [{ type: 'abilityRefused', id: 'tractorclamp', reason: 'none' }, ['reticle']],
  [{ type: 'wingLeaving' }, ['news']],
  [{ type: 'wingDown', callsign: 'TALLOW' }, ['news']],
  [{ type: 'callout', what: 'kill', name: 'Kite', text: 'splash one' }, ['voice']],
];

/** The events the table says drop: the screen says them another way. */
const SILENT = [
  { type: 'boundary', inside: true }, { type: 'landing' }, { type: 'bayRefused' }, { type: 'ability', on: true, id: 'arcburst' },
  { type: 'cloak', on: true }, { type: 'burst', kind: 'nova' }, { type: 'leechLatch', you: true }, { type: 'riderLatch', you: true },
  { type: 'battleOver', won: true }, { type: 'targetDown', left: 0 }, { type: 'vehicleEscaped', left: 0 }, { type: 'domeBack', guarding: false },
  { type: 'domeDown', guarding: false }, { type: 'fighterDocked', first: false }, { type: 'launch', forced: false }, { type: 'shot' },
  { type: 'wakeStop', by: 'rival' },
];

test('every event with words says them in its home, and the dropped ones say nothing', () => {
  for (const [ev, homes] of HOMES) {
    const msg = messageFor(ev, simOf());
    assert.deepEqual(Object.keys(msg ?? {}).sort(), [...homes].sort(), JSON.stringify(ev));
  }
  for (const ev of SILENT) assert.equal(messageFor(ev, simOf()), null, JSON.stringify(ev));
});

const within = (c, what) => {
  const max = c.style === 'danger' ? DANGER_MAX : HEAD_MAX;
  assert.ok(c.head.length <= max, `${what}: head '${c.head}' over ${max}`);
  assert.ok((c.over ?? '').length <= UNDER_MAX, `${what}: over '${c.over}'`);
  assert.ok((c.under ?? '').length <= UNDER_MAX, `${what}: under '${c.under}'`);
};

test("every boss's stages begin with its word for them on its bar, or in silence: never with an error", () => {
  for (const [role, phases] of Object.entries(BOSS_PHASES)) for (let phase = 2; phase <= phases.length; phase++) {
    const said = messageFor({ type: 'bossPhase', role, phase }, {});
    assert.equal(said?.boss.text, BOSS_PHASE_NOTES[role]?.[phase], `${role} ${phase}`);
  }
});

test('every centre head and line is within its length over the longest names', () => {
  for (const [ev] of HOMES) {
    const c = messageFor(ev, simOf())?.centre;
    if (c) within(c, JSON.stringify(ev));
  }
  for (const environment of Object.keys(ENVIRONMENT_NAMES)) {
    for (const mix of [null, { kind: 'squadron', role: 'defence' }, { kind: 'squadron', role: 'attack' }]) within(arrivalMessage(simOf({ plan: { environment }, mix })).centre, environment);
  }
  for (const biome of ['rocky', 'ice', 'desert', 'lava', 'ocean', 'alien', 'jungle', 'city']) within(arrivalMessage(simOf({ terrain: { plan: { biome } }, stage: 'surface' })).centre, biome);
  for (const kind of ['escort', 'defend', 'intercept']) within(arrivalMessage(simOf({ mission: { kind } })).centre, kind);
  within(arrivalMessage(simOf({ stage: 'space' })).centre, 'planet');
  for (const id of Object.keys(SHIPS)) within(swapMessage(id).centre, id);
});

test('an arrival says the sector in the centre, who attacks and the twist as news, and the goal line what to do', () => {
  const squad = simOf({ sector: 9, plan: { environment: 'wrecks' }, mix: { kind: 'squadron', role: 'defence' }, twist: 'elite' });
  const m = arrivalMessage(squad);
  assert.deepEqual([m.centre.over, m.centre.head], ['SECTOR 9 · WRECK FIELD', 'SQUADRON DEFENCE']);
  assert.deepEqual(m.news.map((n) => n.text), ['THE HEGEMONY ATTACKS', 'ELITE WAVE AHEAD · +35% CREDITS IF CLEARED']);
  const plain = arrivalMessage(simOf({ sector: 9 }));
  assert.deepEqual([plain.centre.head, plain.centre.under, plain.news], ['SECTOR 9', 'RINGED GIANT', undefined]);
  assert.equal(arrivalGoal(squad), 'CLEAR 4 WAVES');
  assert.equal(arrivalGoal(simOf({ waveTotal: 1 })), 'CLEAR THE WAVE');
  assert.equal(arrivalGoal(simOf({ stage: 'space', waveTotal: 2 })), 'CLEAR 2 WAVES, THEN DESCEND');
  assert.equal(arrivalGoal(simOf({ stage: 'space', waveTotal: 0 })), 'DESCEND');
  assert.equal(arrivalGoal(simOf({ mission: { kind: 'escort' } })), 'GET THE CONVOY THROUGH');
  assert.equal(arrivalGoal(simOf({ mission: { kind: 'defend' } })), 'HOLD THE STATION 2:30');
  assert.equal(arrivalGoal(simOf({ mission: { kind: 'intercept' } })), 'STOP THE COURIER · 1:15');
});

test('the words on the centre, the gate and the lost battle', () => {
  const at = (ev) => messageFor(ev, simOf()).centre;
  assert.equal(messageFor({ type: 'gateOpen', hole: true }, simOf()).news.text, 'WARP HOLE OPEN · OR STAY AND FIGHT'); // the lost card is up
  const lost = at({ type: 'sectorClear', battle: 'lost', role: 'bastion', bonus: 1000, boss: 2000 });
  assert.deepEqual([lost.head, lost.under], ['CAPITAL CRIPPLED', 'Half clear bonus · +3,000']);
  const clear = at({ type: 'sectorClear', role: 'dreadnought', bonus: 10000, boss: 2250, flawless: true });
  assert.deepEqual([clear.head, clear.under], ['SECTOR CLEAR', '+12,250 · FLAWLESS']);
  assert.equal(at({ type: 'playerDestroyed', by: 'DIREWOLF' }).under, 'by Direwolf');
  assert.equal(at({ type: 'battleOpen', rival: 'compact' }).under, 'Hegemony against Compact');
});

const card = (board) => board.centre?.head ?? null;
const centre = (head, weight, more = {}) => ({ centre: { head, weight, style: 'chapter', seconds: 2.5, ...more } });
const run = (board, seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.1) board.step(0.1); };

test('the centre shows one at a time: a heavier replaces at once, the rest wait, one at most, the heavier kept', () => {
  const b = createBoard();
  b.show(centre('WAVE', 1));
  b.show(centre('BEAM', 3, { seconds: 1.8 }));
  assert.equal(card(b), 'BEAM');
  run(b, 2);
  assert.equal(card(b), null, 'what was cut is not shown again');
  b.show(centre('CLEAR', 2));
  b.show(centre('BOSS', 2));
  b.show(centre('GATE', 1));
  assert.equal(card(b), 'CLEAR');
  run(b, 2.6);
  assert.equal(card(b), 'BOSS', 'the heavier of the two waiting');
});

test('a waiting card is dropped after 4 seconds, or once it is no longer true', () => {
  const b = createBoard();
  b.show(centre('UP', 3, { seconds: 5 }));
  b.show(centre('LATE', 1));
  run(b, 5.1);
  assert.equal(card(b), null);
  let holds = true;
  b.show(centre('UP', 2));
  b.show(centre('HOLE', 1, { still: () => holds }));
  holds = false;
  run(b, 2.6);
  assert.equal(card(b), null);
});

test('your death clears the centre and stays', () => {
  const b = createBoard();
  b.show(centre('CLEAR', 2));
  b.show(centre('GATE', 1));
  b.show(messageFor({ type: 'playerDestroyed', by: null }, simOf()));
  b.show(centre('BEAM', 3));
  run(b, 30);
  assert.equal(card(b), 'SHIP DESTROYED');
});

const news = (b) => b.news.map((n) => n.text);
const say = (b, ev) => b.show(messageFor(ev, simOf()));

test('news joins the same news within its time, moving it last; two lines at most, each 4 seconds', () => {
  const b = createBoard();
  say(b, { type: 'targetDown', left: 3 });
  say(b, { type: 'rogueRaid' });
  say(b, { type: 'targetDown', left: 2 });
  assert.deepEqual(news(b), ['ROGUE RAID · A BOUNTY ON EVERY ROGUE', 'TARGET DESTROYED · 2 LEFT']);
  say(b, { type: 'bounty', credits: 120 });
  say(b, { type: 'bounty', credits: 120 });
  assert.deepEqual(news(b), ['TARGET DESTROYED · 2 LEFT', 'ROGUE BOUNTY · +120 CREDITS ×2']);
  for (const callsign of ['TALLOW', 'BRINE', 'KITE']) say(b, { type: 'wingDown', callsign });
  assert.equal(news(b).at(-1), '3 WINGMEN DOWN');
  run(b, NEWS_TIME + 0.1);
  assert.deepEqual(news(b), []);
  say(b, { type: 'wingDown', callsign: 'TALLOW' });
  assert.deepEqual(news(b), ['TALLOW IS DOWN'], 'a new line once the last is gone');
});

test('the same kit note grows while it is up', () => {
  const b = createBoard();
  say(b, { type: 'pickup', kind: 'credits', credits: 30 });
  say(b, { type: 'pickup', kind: 'credits', credits: 30 });
  assert.deepEqual(b.kit.map((k) => k.text), ['+60 CREDITS']);
  run(b, 2);
  assert.deepEqual(b.kit, []);
});

const line = (name, more = {}) => messageFor({ type: 'callout', what: 'kill', name, text: `${name} says`, ...more }, simOf());
const voices = (b) => b.voices.flatMap((v) => v.lines.map((l) => l.name));

test('an exchange is one block: nothing goes inside it, the next waits 2.5 s, and it leaves 5 s after its last line', () => {
  const b = createBoard(), talk = { id: 't' };
  b.show(line('A', { talk }));
  run(b, 1.2);
  b.show(line('X'));
  b.show(line('B', { talk }));
  run(b, 1.2);
  b.show(line('C', { talk: { id: 't', last: true } }));
  assert.deepEqual(voices(b), ['A', 'B', 'C']);
  assert.equal(b.voices.length, 1);
  run(b, 2.4);
  assert.deepEqual(voices(b), ['A', 'B', 'C'], 'still waiting');
  run(b, 0.2);
  assert.deepEqual(voices(b), ['X'], 'the whole block made room, never split');
});

test('the waiting line is the weightier one, and three voice lines show at most', () => {
  const b = createBoard();
  b.show(line('A', { talk: { id: 't' } }));
  b.show(line('DOWN', { what: 'down' }));
  b.show(line('K'));
  run(b, 2.6);
  assert.deepEqual(voices(b), ['A', 'DOWN']);
  for (const n of ['1', '2', '3', '4']) b.show(line(n));
  assert.deepEqual(voices(b), ['2', '3', '4']);
  run(b, 5.1);
  assert.deepEqual(voices(b), []);
});

const recording = (index = 2) => messageFor({ type: 'recording', index }, simOf());

test("a recording is a voice of its own: its year and speaker, its words, 7 s, and the pilots' lines go on under it", () => {
  const b = createBoard();
  b.show(recording());
  const [said] = b.voices[0].lines;
  assert.deepEqual([said.name, said.recording], ['RECORDING · YEAR 31 · A GIRL, SIX YEARS OLD', true]);
  assert.equal(said.text, 'Gran says she once walked so far she could not see a wall.\nI asked what was holding the air in. She went quiet.');
  assert.equal(b.centre, null, 'never the centre');
  for (const n of ['1', '2', '3', '4']) b.show(line(n));
  assert.deepEqual(voices(b), [said.name, '2', '3', '4'], 'they make room for each other, never by it');
  b.show(line('A', { talk: { id: 't' } }));
  b.show(line('B', { talk: { id: 't' } }));
  assert.deepEqual(voices(b), [said.name, '4', 'A', 'B']);
  run(b, 5.1);
  assert.deepEqual(voices(b), [said.name]);
  run(b, 2);
  assert.deepEqual(voices(b), []);
});

test("short of room the log gives up news, then the older voices, a recording for the pilots' newest line, never the last", () => {
  const b = createBoard();
  b.show(line('1'));
  b.show(recording());
  b.show(line('2'));
  say(b, { type: 'rogueRaid' });
  const left = [];
  while (b.trim()) left.push([news(b).length, ...b.voices.map((v) => (v.recording ? 'recording' : v.lines[0].name))]);
  assert.deepEqual(left, [[0, '1', 'recording', '2'], [0, 'recording', '2'], [0, '2']], 'what a mate says now is never lost to one');
  const older = createBoard();
  older.show(line('1'));
  older.show(recording());
  while (older.trim()) { /* until it will not */ }
  assert.deepEqual(older.voices.map((v) => Boolean(v.recording)), [true], 'the newest of the two');
});

test("a space event's one line is not lost behind an exchange: it waits, and nothing lighter takes its place", () => {
  const b = createBoard();
  b.show(line('A', { talk: { id: 't' } }));
  b.show(line('SPACE', { what: 'space' }));
  b.show(line('K'));
  run(b, 2.6);
  assert.deepEqual(voices(b), ['A', 'SPACE']);
  b.show(line('B', { talk: { id: 'u' } }));
  b.show(line('SPACE', { what: 'space' }));
  b.show(line('DOWN', { what: 'down' }));
  run(b, 2.6);
  assert.deepEqual(voices(b).slice(-3), ['B', 'SPACE', 'DOWN'], 'a mate down waits beside it');
});

test('a line says whose it is: a friend, or a foe with its side and a rival starred', () => {
  const b = createBoard();
  b.show(line('Xenon'));
  b.show(line('Direwolf', { foe: true, side: 'hegemony', rival: true }));
  const [friend, foe] = b.voices.map((v) => v.lines[0]);
  assert.deepEqual([friend.foe, friend.shape], [false, 'dot']);
  assert.deepEqual([foe.foe, foe.shape, foe.rival], [true, 'nabla', true]);
});

const arrive = (callsign) => ({ type: 'pilotArrive', callsign, tier: 'veteran', ship: 'gunship', rival: true, side: 'compact' });

test("a rival's hail takes the centre once a sector; another arrives as news; a new sector hails again", () => {
  const b = createBoard();
  say(b, arrive('DIREWOLF'));
  assert.deepEqual([card(b), b.centre.over, b.centre.under, b.centre.seconds], ['DIREWOLF ★', 'RIVAL · VETERAN', 'GUNSHIP', 3.5]);
  run(b, 4);
  say(b, arrive('SABLE'));
  assert.equal(card(b), null);
  assert.deepEqual(news(b), ['SABLE ARRIVES · VETERAN']);
  b.clear();
  say(b, arrive('SABLE'));
  assert.equal(card(b), 'SABLE ★');
});

test("the hail's card says which it is: a nemesis by their title, one sworn by whom they want", () => {
  const over = (more) => {
    const b = createBoard();
    say(b, { ...arrive('DIREWOLF'), ...more });
    return b.centre?.over ?? news(b)[0];
  };
  assert.equal(over({ title: 'the Closer' }), 'THE CLOSER · VETERAN');
  assert.equal(over({ sworn: 'YOU' }), 'RIVAL · SWORN · YOU');
  assert.equal(over({ title: 'the Closer', sworn: 'KITE' }), 'THE CLOSER · SWORN · KITE');
  // One with nothing between you and them, sworn to a squadmate, is news as ever; a card their words alone bring says it too.
  assert.equal(over({ rival: false, sworn: 'KITE' }), 'DIREWOLF ARRIVES · VETERAN');
  const b = createBoard();
  b.show(line('Direwolf', { foe: true, side: 'compact', rival: true, hail: true, title: 'the Closer', sworn: 'YOU' }));
  assert.equal(b.centre.over, 'THE CLOSER · SWORN · YOU');
  const late = createBoard();
  late.show(centre('BEAM', 3, { seconds: 10 }));
  say(late, { ...arrive('DIREWOLF'), title: 'the Closer' });
  run(late, 5);
  assert.deepEqual(news(late), ['DIREWOLF ARRIVES · THE CLOSER · VETERAN']);
});

test('an oath is news, whoever swears it; a nemesis goes down by their title and its count', () => {
  const said = (ev) => messageFor(ev, { player: { side: 'compact' } });
  const oath = said({ type: 'oath', callsign: 'DIREWOLF', to: 'YOU', foe: true });
  assert.deepEqual([oath.news.text, oath.news.tone, oath.centre], ['SWORN · DIREWOLF IS AFTER YOU', 'bad', undefined]);
  assert.equal(said({ type: 'oath', callsign: 'DIREWOLF', to: 'KITE', foe: true }).news.text, 'SWORN · DIREWOLF IS AFTER KITE');
  const back = said({ type: 'oath', callsign: 'KITE', to: 'DIREWOLF', foe: false });
  assert.deepEqual([back.news.text, back.news.tone], ['SWORN · KITE IS AFTER DIREWOLF', 'good']);
  const down = (more) => said({ type: 'pilotDown', callsign: 'DIREWOLF', name: 'A B', how: 'brokeUp', title: 'the Closer', ...more }).news.text;
  assert.equal(down({}), 'DIREWOLF DOWN · THE CLOSER · BROKE UP');
  assert.equal(down({ falls: 1 }), 'DIREWOLF DOWN · THE CLOSER · 1 OF 3');
  assert.equal(down({ falls: 3 }), 'DIREWOLF, THE CLOSER, IS FINISHED');
});

test('a hail callout speaks on the card, and its line goes to the voices as the card leaves', () => {
  const b = createBoard();
  say(b, arrive('DIREWOLF'));
  b.show(line('Direwolf', { foe: true, side: 'compact', rival: true, hail: true }));
  assert.deepEqual([b.centre.under, b.centre.over], ['“Direwolf says”', 'RIVAL · VETERAN']);
  assert.deepEqual(voices(b), []);
  run(b, 3.6);
  assert.deepEqual(voices(b), ['DIREWOLF']);
});

test("an answer to a hail still on the card puts the hail's line in the log first", () => {
  const b = createBoard();
  const talk = { id: '5:p1', last: false };
  say(b, arrive('DIREWOLF'));
  b.show(line('Direwolf', { foe: true, side: 'compact', rival: true, hail: true, talk }));
  b.show(line('Kite', { talk }));
  assert.deepEqual(voices(b), ['DIREWOLF', 'KITE']);
  run(b, 4);
  assert.equal(b.voices.filter((v) => v.name === 'DIREWOLF').length <= 1, true, 'and only once');
});

test("the Bloom's echo is a voice of its own: the lost pilot's name under the Bloom's mark", () => {
  const b = createBoard();
  b.show(line('Kite', { what: 'echo', echo: true }));
  b.show(line('Argent'));
  const [echo, mate] = b.voices.map((v) => v.lines[0]);
  assert.equal(echo.echo, true);
  assert.notEqual(echo.css, mate.css);
  assert.equal(mate.echo, undefined);
});

test('a hail that never gets the centre still says the pilot came', () => {
  const b = createBoard();
  b.show(centre('BEAM', 3, { seconds: 10 }));
  say(b, arrive('DIREWOLF'));
  run(b, 4.2);
  assert.deepEqual(news(b), ['DIREWOLF ARRIVES · VETERAN']);
});

test('spoken: at most one line in 2 s, the lightest dropped; joined counts, pickups and refusals are never read out', () => {
  const b = createBoard(), heard = [];
  let seq = 0;
  const listen = (seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.1) { b.step(0.1); if (b.spoken.seq !== seq) { seq = b.spoken.seq; heard.push(b.spoken.text); } } };
  say(b, { type: 'wingDown', callsign: 'TALLOW' });
  listen(0.2);
  say(b, { type: 'wingDown', callsign: 'BRINE' });
  say(b, { type: 'pickup', kind: 'credits', credits: 30 });
  say(b, { type: 'abilityRefused', id: 'tractorclamp', reason: 'none' });
  listen(3);
  assert.deepEqual(heard, ['TALLOW IS DOWN']);
  b.show(centre('WAVE 2/4', 1));
  say(b, { type: 'rogueRaid' });
  say(b, { type: 'stationWarn', share: 0.5 });
  listen(3);
  assert.deepEqual(heard.slice(1), ['WAVE 2/4'], 'the lighter of the two is dropped');
});

test('a wave starting puts up no card, and a screen reader hears it once', () => {
  for (const [ev, heard] of [
    [{}, 'WAVE 2/4'],
    [{ elite: true }, 'ELITE WAVE 2/4'],
    [{ finale: true }, 'FINAL WAVE 2/4'],
    [{ finale: true, elite: true }, 'ELITE FINAL WAVE 2/4'],
    [{ ambush: true }, 'AMBUSH · WAVE 2/4'],
    [{ from: 'left' }, 'ATTACK 2/4 · FROM THE LEFT'],
  ]) {
    const b = createBoard(), said = [];
    let seq = 0;
    say(b, { type: 'waveStart', index: 1, total: 4, ...ev });
    for (let t = 0; t < 8; t += 0.1) {
      b.step(0.1);
      assert.equal(b.centre, null);
      if (b.spoken.seq !== seq) { seq = b.spoken.seq; said.push(b.spoken.text); }
    }
    assert.deepEqual(said, [heard]);
  }
});

test('a wave is still heard when a card or the radio speaks in the same breath', () => {
  const b = createBoard(), said = [];
  let seq = 0;
  b.show(arrivalMessage(simOf({ sector: 5, twist: 'ambush' }))); // an ambush's first wave comes with the sector
  say(b, { type: 'waveStart', index: 0, total: 4, ambush: true });
  b.show({ voice: { name: 'Hawser', text: 'Here they come.', talk: null, weight: 1 } });
  for (let t = 0; t < 8; t += 0.1) {
    b.step(0.1);
    if (b.spoken.seq !== seq) { seq = b.spoken.seq; said.push(b.spoken.text); }
  }
  assert.deepEqual(said, ['Hawser: Here they come.. AMBUSH · WAVE 1/4']);
});

test('the log gives up news first, then the oldest voice, never the last line, until it fits', () => {
  const b = createBoard();
  say(b, { type: 'rogueRaid' });
  say(b, { type: 'wingLeaving' });
  for (const n of ['1', '2', '3']) b.show(line(n));
  const lines = () => b.news.length + voices(b).length;
  fitLog(b, () => 1000 - 100 * lines(), 800);
  assert.deepEqual([news(b), voices(b)], [[], ['2', '3']]);
  fitLog(b, () => 0, 800);
  assert.deepEqual(voices(b), ['3']);
});

test('what rides you and the bay you wait in are warned of while true', () => {
  const player = { side: 'compact' };
  const on = (role) => latchWarning(simOf({ player, enemies: [{ alive: true, role, latch: { host: player } }] }));
  assert.equal(on('leech'), 'LEECH · BOOST TO SHAKE IT OFF');
  assert.equal(on('rider'), 'RIDER · BOOST TO THROW IT OFF');
  assert.equal(latchWarning(simOf({ player })), '');
  assert.equal(launchWarning(simOf({ opening: { phase: 'bay' } })), 'FIRE TO LAUNCH');
  assert.equal(launchWarning(simOf({ opening: { phase: 'warp' } })), '');
});

test('a carrier with no bays left says its last stand, and each of its marks what now guards it', () => {
  const { head, over, under, style } = messageFor({ type: 'lastStand', role: 'carrier' }, {}).centre;
  assert.deepEqual([over, head, under, style], ['CARRIER', 'LAST STAND', 'Reserve scrambling', 'danger']);
  const note = (role, phase) => messageFor({ type: 'bossPhase', role, phase }, {}).boss.text;
  assert.deepEqual([note('carrier', 2), note('carrier', 3)], ['ITS BAYS ARE OPEN', 'ITS HULL IS BARE']);
  assert.deepEqual([note('dreadnought', 2), note('dreadnought', 3)], ['RACKS ON ITS SPINE', 'ITS BEAM IS OUT']);
});

test("a slot's hint is a kit note, a boss phase a tag for 3 seconds", () => {
  const b = createBoard();
  b.show(slotMessage(5, { secondarySlots: 1 }, 'gunship'));
  assert.equal(b.kit.length, 1);
  say(b, { type: 'bossPhase', role: 'ironmaw', phase: 3 });
  assert.equal(b.boss.text, 'JAWS UNLOCKED');
  run(b, 3.1);
  assert.equal(b.boss, null);
  assert.equal(CAPITAL_NAMES.bastion, 'BASTION');
});

test("a fleet battle says where it is on its opening's card, with no arrival card before it", () => {
  const sim = { sector: 9, plan: { environment: 'belt' }, ship: { side: 'compact' }, waveTotal: 0, mix: { kind: 'battle' } };
  assert.equal(arrivalMessage(sim, true).centre, undefined);
  assert.match(messageFor({ type: 'battleOpen', rival: 'hegemony' }, sim).centre.over, /^SECTOR 9 · /);
});

test("an exchange's late line goes under what was said meanwhile, and the log keeps to its lines", () => {
  const board = createBoard();
  const say = (text, talk) => board.show({ voice: { name: 'A', text, talk, weight: 1 } });
  say('one', 1);
  say('two', 1);
  board.step(2.6);
  say('interjection', null);
  say('three', 1);
  assert.deepEqual(board.voices.flatMap((b) => b.lines.map((l) => l.text)), ['one', 'two', 'three']);
});

test("a planet sector's next leg keeps the sector's one hail; the next sector has its own", () => {
  const board = createBoard();
  const hail = (who) => board.show({ centre: { head: who, style: 'hail', who, weight: 2, seconds: 3.5 } });
  board.clear('s3');
  hail('PYRE');
  board.clear('s3');
  hail('SABLE');
  assert.equal(board.centre, null);
  board.clear('s4');
  hail('SABLE');
  assert.equal(board.centre.head, 'SABLE');
});

const newsOf = (board) => board.news.map((n) => n.text);
const clearOf = () => messageFor({ type: 'sectorClear', battle: null, role: null, bonus: 1200, boss: 300, flawless: true }, {});
const turnBack = () => messageFor({ type: 'boundary', inside: false }, {});
const paid = 'SECTOR CLEAR · +1,500 · FLAWLESS';

test('a card with a total cut short, waiting or never shown says it as news, once; one that had its time says nothing more', () => {
  const uncut = createBoard();
  uncut.show(clearOf());
  uncut.step(3);
  uncut.show(turnBack());
  assert.ok(!newsOf(uncut).includes(paid));

  const cut = createBoard();
  cut.show(clearOf());
  cut.step(1);
  cut.show(turnBack());
  cut.show(turnBack());
  assert.equal(cut.centre.head, 'TURN BACK');
  assert.equal(newsOf(cut).filter((t) => t === paid).length, 1);
  assert.ok(!cut.news.some((n) => n.text.includes('×')));

  const under = createBoard(); // behind a danger already up, and death clears what waits
  under.show(turnBack());
  under.show(clearOf());
  under.show(messageFor({ type: 'playerDestroyed', by: null }, {}));
  assert.ok(newsOf(under).includes(paid));

  const targets = createBoard();
  targets.show(messageFor({ type: 'objectiveDone', bonus: 1200, deduction: 0 }, {}));
  targets.show(turnBack());
  assert.ok(newsOf(targets).includes('TARGETS DOWN · +1,200'));
});

test("a hail yields to a boss's turning points: neither a LAST STAND nor a boss inbound is hidden, held or cut by it", () => {
  for (const ev of [{ type: 'lastStand', role: 'carrier' }, { type: 'bossWarning', role: 'carrier' }]) {
    const hail = () => line('Direwolf', { foe: true, side: 'compact', rival: true, hail: true });
    const head = messageFor(ev, simOf()).centre.head;
    const upFirst = createBoard(); // the hail on the card as the boss's comes
    say(upFirst, arrive('DIREWOLF'));
    upFirst.show(hail());
    say(upFirst, ev);
    assert.deepEqual([card(upFirst), upFirst.centre.style, upFirst.centre.seconds], [head, 'danger', 2.5]);
    assert.deepEqual(voices(upFirst), ['DIREWOLF'], 'and the hail is in the log');

    const bossFirst = createBoard(); // the boss's card up as the hail comes, then another behind it
    say(bossFirst, { type: 'sectorClear', role: 'dreadnought', bonus: 10, boss: 10, flawless: false });
    say(bossFirst, ev);
    say(bossFirst, arrive('DIREWOLF'));
    bossFirst.show(hail());
    run(bossFirst, 2.6);
    assert.equal(card(bossFirst), head, 'what waited was not pushed out by the hail');
  }
});

test('a flight says its arrival once, by its leader with its count; pulling out and breaking off are said', () => {
  const b = createBoard();
  const flying = (callsign, lead) => ({ ...arrive(callsign), rival: false, flight: 3, lead });
  say(b, flying('DIREWOLF', true));
  say(b, flying('SABLE', false));
  assert.deepEqual(news(b), ['DIREWOLF ARRIVES · VETERAN · FLIGHT OF 3']);
  b.clear();
  say(b, { type: 'pilotPulls', id: 1, callsign: 'SABLE' });
  say(b, { type: 'flightBreaks', side: 'hegemony' });
  assert.deepEqual(news(b), ['SABLE PULLS OUT']);
  assert.equal(card(b), 'THEY BREAK OFF');
});

test("a duel's pilot falling back is not said to pull out", () => {
  const sim = simOf({ enemies: [{ id: 1, rally: {} }], wing: [{ id: 2, rally: null }] });
  assert.equal(messageFor({ type: 'pilotPulls', id: 1, callsign: 'SABLE' }, sim).news.text, 'SABLE FALLS BACK');
  assert.equal(messageFor({ type: 'pilotPulls', id: 2, callsign: 'KITE', mine: true }, sim).news.text, 'KITE PULLS OUT');
});

test('a squadron duel says itself at its opening and its end, and little between', () => {
  const sim = simOf({ duel: { over: null }, mix: { kind: 'squadron', role: 'attack', wing: 4, duel: { theirs: 5 } }, waveTotal: 1 });
  const at = (ev) => messageFor(ev, sim);
  assert.equal(arrivalMessage(sim).centre.head, 'SQUADRON DUEL');
  assert.equal(arrivalMessage(sim).centre.under, 'Break them before they break you');
  assert.equal(at({ type: 'waveStart', index: 0, total: 1 }), null);
  assert.equal(at({ type: 'flightBreaks' }), null, "the duel's end says it");
  assert.equal(at({ type: 'duelOver', result: 'won' }).centre.head, 'THEY BREAK OFF');
  assert.equal(at({ type: 'duelOver', result: 'lost' }).centre.head, 'WE BREAK OFF');
  assert.equal(at({ type: 'duelOver', result: 'lost' }).centre.under, 'The way out is open');
  assert.equal(at({ type: 'duelOver', result: 'drawn' }).centre, undefined);
  assert.equal(at({ type: 'duelOver', result: 'drawn' }).news.text, 'DRAWN · BOTH SQUADRONS BREAK OFF');
  assert.equal(at({ type: 'formUp', seconds: 20 }).news.text, 'WAVE DOWN · FORM UP, THEIR SQUADRON NEXT');
  assert.equal(at({ type: 'gateOpen', hole: true, breakOff: true }).news.text, 'BREAK OFF HOLE ASTERN · LEAVE IF YOU MUST');
  assert.match(at({ type: 'pilotDown', callsign: 'KITE', name: 'A B', how: 'gotOut' }).news.text, /KITE DOWN · A B · GOT OUT/);
  assert.match(at({ type: 'wingDown', callsign: 'WREN', name: 'C D', how: 'gotOut' }).news.text, /WREN DOWN · C D · GOT OUT/);
});

test("a charge's card goes when the ship that sent it dies, and stays its time while it lives", () => {
  for (const type of ['beamCharge', 'railCharge', 'leviathanCharge']) {
    const boss = { id: 7, alive: true }, sim = simOf({ enemies: [boss] }), b = createBoard();
    b.show(messageFor({ type, id: 7, role: 'dreadnought' }, sim));
    b.step(0.5);
    assert.ok(b.centre, type);
    boss.alive = false;
    b.step(0.1);
    assert.equal(b.centre, null, type);
  }
});
