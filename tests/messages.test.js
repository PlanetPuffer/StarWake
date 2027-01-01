// Messages in flight (run-over and messages spec, Part 2): every message's home, the little the centre still takes, the
// log's turning points, news and voices, the kit notes and the one spoken line (src/ui/messages.js). Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_NAMES, BOSS_PHASE_NOTES, CAPITAL_NAMES, HEAD_MAX, UNDER_MAX, NEWS_TIME, TURN_TIME,
  arrivalGoal, arrivalMessage, createBoard, fitLog, latchWarning, launchWarning, messageFor, slotMessage, swapMessage,
  heldMessage,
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
  [{ type: 'shieldDown' }, ['news', 'flash']],
  [{ type: 'playerDestroyed', by: CALLSIGN }, ['centre']],
  [{ type: 'boundary', inside: false }, ['news', 'say']],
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
  [{ type: 'pilotArrive', callsign: CALLSIGN, tier: 'veteran', ship: 'interceptor', rival: true, side: 'compact' }, ['news', 'say']],
  [{ type: 'pilotArrive', callsign: 'VESPER', tier: 'veteran', ship: 'gunship', rival: false, side: 'compact' }, ['news']],
  [{ type: 'pilotDown', callsign: 'VESPER', name: 'A B', how: 'brokeUp' }, ['news']],
  [{ type: 'bayClear' }, ['news']],
  [{ type: 'launch', forced: true }, ['news']],
  [{ type: 'sectorClear', role: 'dreadnought', bonus: 900000, boss: 900000, flawless: true }, ['turn', 'news']],
  [{ type: 'sectorClear', battle: 'lost', role: 'meridian', bonus: 900000, boss: 900000 }, ['turn', 'news']],
  [{ type: 'capitalRaid', design: 'meridian' }, ['turn']],
  [{ type: 'fighterDocked', first: true }, ['news']],
  [{ type: 'fightersLost', count: 2 }, ['news']],
  [{ type: 'battleOpen', rival: 'compact' }, ['turn']],
  [{ type: 'battleOver', won: false }, ['turn', 'news']],
  ...Object.keys(BOSS_NAMES).map((role) => [{ type: 'bossWarning', role }, ['turn']]),
  ...Object.entries(BOSS_PHASE_NOTES).flatMap(([role, notes]) => [2, 3].filter((phase) => notes[phase]).map((phase) => [{ type: 'bossPhase', role, phase }, ['boss']])),
  [{ type: 'beamCharge', role: 'dreadnought' }, ['centre']],
  [{ type: 'prismLance', thick: true, fires: false }, []], [{ type: 'ramTell' }, []], // the line, and the glint, are the warning
  [{ type: 'covering' }, ['news']],
  [{ type: 'boost', stage: 'glow' }, ['centre']], [{ type: 'boost', stage: 'feed' }, []], [{ type: 'boost', stage: 'broken' }, []],
  [{ type: 'railCharge' }, ['centre']],
  [{ type: 'bossShatter', role: 'prism' }, ['turn']],
  [{ type: 'lockingUp' }, ['turn']],
  [{ type: 'bossFuse', role: 'prism' }, ['news']],
  [{ type: 'riderLatch', callsign: 'TALLOW' }, ['news']],
  [{ type: 'riderFree', callsign: 'TALLOW' }, ['news']],
  [{ type: 'riderFuse', callsign: 'TALLOW', name: 'a b' }, ['news']],
  [{ type: 'wakeClaim', callsign: null }, ['news']],
  [{ type: 'wakeRise' }, ['news']],
  [{ type: 'wakeStop', by: 'wing' }, ['news']],
  [{ type: 'targetDown', left: 3 }, ['news']],
  [{ type: 'vehicleEscaped', left: 2, kind: 'brood', first: true, cost: 500 }, ['news']],
  [{ type: 'domeHit', owner: 'player', relays: 0, generator: true }, ['kit', 'news']],
  [{ type: 'domeBreak' }, ['news']],
  [{ type: 'domeBack', guarding: true }, ['news']],
  [{ type: 'domeDown', guarding: true }, ['news']],
  [{ type: 'objectiveDone', bonus: 900000, deduction: 900000 }, ['turn']],
  [{ type: 'descent' }, ['turn']],
  [{ type: 'gateOpen', hole: false }, ['turn']],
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
  [{ type: 'courierCharge' }, ['turn']],
  [{ type: 'courierDown' }, ['news']],
  [{ type: 'courierJump' }, ['news']],
  [{ type: 'consumable', id: 'repairkit', amount: 40 }, ['kit']],
  [{ type: 'consumableRefused', reason: 'out', id: 'repairkit' }, ['kit']],
  [{ type: 'abilityRefused', id: 'tractorclamp', reason: 'none' }, ['kit']],
  [{ type: 'wingLeaving' }, ['news']],
  [{ type: 'wingDown', callsign: 'TALLOW' }, ['news']],
  [{ type: 'callout', what: 'kill', name: 'Kite', text: 'splash one' }, ['voice']],
];

/** The events the table says drop: the screen says them another way. */
const SILENT = [
  { type: 'boundary', inside: true }, { type: 'boundary', inside: false, again: true }, { type: 'landing' }, { type: 'bayRefused' }, { type: 'ability', on: true, id: 'arcburst' },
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
  assert.ok(c.head.length <= HEAD_MAX, `${what}: head '${c.head}' over ${HEAD_MAX}`);
  assert.ok((c.over ?? '').length <= UNDER_MAX, `${what}: over '${c.over}'`);
  assert.ok((c.under ?? '').length <= UNDER_MAX, `${what}: under '${c.under}'`);
};

test("every boss's stages begin with its word for them on its bar, or in silence: never with an error", () => {
  for (const [role, phases] of Object.entries(BOSS_PHASES)) for (let phase = 2; phase <= phases.length; phase++) {
    const said = messageFor({ type: 'bossPhase', role, phase }, {});
    assert.equal(said?.boss.text, BOSS_PHASE_NOTES[role]?.[phase], `${role} ${phase}`);
  }
});

test("every card's and turning point's head and line is within its length over the longest names", () => {
  for (const [ev] of HOMES) {
    const msg = messageFor(ev, simOf());
    for (const c of [msg?.centre, msg?.turn]) if (c) within(c, JSON.stringify(ev));
  }
  for (const environment of Object.keys(ENVIRONMENT_NAMES)) {
    for (const mix of [null, { kind: 'squadron', role: 'defence' }, { kind: 'squadron', role: 'attack' }]) within(arrivalMessage(simOf({ plan: { environment }, mix })).turn, environment);
  }
  for (const biome of ['rocky', 'ice', 'desert', 'lava', 'ocean', 'alien', 'forest', 'city']) within(arrivalMessage(simOf({ terrain: { plan: { biome } }, stage: 'surface' })).turn, biome);
  for (const kind of ['escort', 'defend', 'intercept']) within(arrivalMessage(simOf({ mission: { kind } })).turn, kind);
  within(arrivalMessage(simOf({ stage: 'space' })).turn, 'planet');
  for (const id of Object.keys(SHIPS)) assert.equal(swapMessage(id).news.text, `${SHIPS[id].name.toUpperCase()} READY`);
});

test('the centre takes your death and a great shot winding up, and no other event', () => {
  const taken = HOMES.filter(([ev]) => messageFor(ev, simOf())?.centre).map(([ev]) => ev.type);
  assert.deepEqual([...new Set(taken)].sort(), ['beamCharge', 'boost', 'playerDestroyed', 'railCharge']);
});

test('an arrival is a turning point in the comms, who attacks and the twist as news, and the goal line what to do', () => {
  const squad = simOf({ sector: 9, plan: { environment: 'wrecks' }, mix: { kind: 'squadron', role: 'defence' }, twist: 'elite' });
  const m = arrivalMessage(squad);
  assert.deepEqual([m.turn.head, m.turn.under], ['SQUADRON DEFENCE', 'SECTOR 9 · WRECK FIELD']);
  assert.deepEqual(m.news.map((n) => n.text), ['THE HEGEMONY ATTACKS', 'ELITE WAVE AHEAD · +35% CREDITS IF CLEARED']);
  const plain = arrivalMessage(simOf({ sector: 9 }));
  assert.deepEqual([plain.turn.head, plain.turn.under, plain.news], ['SECTOR 9', 'RINGED GIANT', undefined]);
  assert.equal(arrivalGoal(squad), 'CLEAR 4 WAVES');
  assert.equal(arrivalGoal(simOf({ waveTotal: 1 })), 'CLEAR THE WAVE');
  assert.equal(arrivalGoal(simOf({ stage: 'space', waveTotal: 2 })), 'CLEAR 2 WAVES, THEN DESCEND');
  assert.equal(arrivalGoal(simOf({ stage: 'space', waveTotal: 0 })), 'DESCEND');
  assert.equal(arrivalGoal(simOf({ mission: { kind: 'escort' } })), 'GET THE CONVOY THROUGH');
  assert.equal(arrivalGoal(simOf({ mission: { kind: 'defend' } })), 'HOLD THE STATION 2:30');
  assert.equal(arrivalGoal(simOf({ mission: { kind: 'intercept' } })), 'STOP THE COURIER · 1:15');
});

test('the words of a turning point, the gate and the lost battle', () => {
  const at = (ev) => messageFor(ev, simOf()).turn;
  assert.equal(messageFor({ type: 'gateOpen', hole: true }, simOf()).news.text, 'WARP HOLE OPEN · OR STAY AND FIGHT'); // the lost battle has said so
  const lost = at({ type: 'sectorClear', battle: 'lost', role: 'bastion', bonus: 1000, boss: 2000 });
  assert.deepEqual([lost.head, lost.under], ['CAPITAL CRIPPLED', 'Half clear bonus · +3,000']);
  const clear = at({ type: 'sectorClear', role: 'dreadnought', bonus: 10000, boss: 2250, flawless: true });
  assert.deepEqual([clear.head, clear.under], ['SECTOR CLEAR', '+12,250 · FLAWLESS']);
  assert.equal(messageFor({ type: 'playerDestroyed', by: 'DIREWOLF' }, simOf()).centre.under, 'by Direwolf');
  assert.equal(at({ type: 'battleOpen', rival: 'compact' }).under, 'Hegemony against Compact');
});

const card = (board) => board.centre?.head ?? null;
const shot = (head, more = {}) => ({ centre: { head, seconds: 1.8, ...more } });
const turn = (head, rank, more = {}) => ({ turn: { key: head, head, rank, tone: 'plain', ...more } });
const turns = (b) => b.turns.map((t) => t.head);
const run = (board, seconds) => { for (let t = 0; t < seconds - 1e-9; t += 0.1) board.step(0.1); };

test('the centre shows the last great shot, and your death over everything, staying', () => {
  const b = createBoard();
  b.show(shot('BEAM'));
  b.show(shot('RAIL'));
  assert.equal(card(b), 'RAIL');
  run(b, 2);
  assert.equal(card(b), null);
  b.show(shot('BEAM'));
  say(b, { type: 'pickup', kind: 'hull' });
  b.show(messageFor({ type: 'playerDestroyed', by: null }, simOf()));
  b.show(shot('BEAM'));
  run(b, 30);
  assert.deepEqual([card(b), b.kit], ['SHIP DESTROYED', []]);
});

test('a turning point is its own line in the comms, up 5.5 s, which small news never pushes out', () => {
  const b = createBoard();
  b.show(turn('SECTOR CLEAR', 2, { under: '+1,500' }));
  for (const ev of [{ type: 'rogueRaid' }, { type: 'wingLeaving' }, { type: 'reaverArrive', credits: 9 }, { type: 'enemyAnswers' }]) say(b, ev);
  run(b, TURN_TIME - 0.1);
  assert.deepEqual([turns(b), b.centre], [['SECTOR CLEAR'], null]);
  run(b, 0.2);
  assert.deepEqual(turns(b), []);
});

test('two turning points at most: the least gives way, the oldest of equals, and is said as news; a lesser one never gets in', () => {
  const b = createBoard();
  b.show(turn('TARGETS DOWN', 1, { under: '+500' }));
  b.show(turn('SECTOR CLEAR', 2));
  b.show(turn('WARP GATE OPEN', 1));
  assert.deepEqual([turns(b), news(b)], [['SECTOR CLEAR', 'WARP GATE OPEN'], ['TARGETS DOWN · +500']]);
  b.show(turn('LAST STAND', 2));
  assert.deepEqual([turns(b), news(b).at(-1)], [['SECTOR CLEAR', 'LAST STAND'], 'WARP GATE OPEN']);
  b.show(turn('DESCEND', 1, { under: 'Defend the nests' }));
  assert.deepEqual([turns(b), news(b).at(-1)], [['SECTOR CLEAR', 'LAST STAND'], 'DESCEND · Defend the nests']);
  b.show(turn('LAST STAND', 2)); // the same again is one line
  assert.deepEqual(turns(b), ['SECTOR CLEAR', 'LAST STAND']);
  b.clear();
  assert.deepEqual(turns(b), []);
});

test('shields down flashes the deck and is a line in the comms, not read out', () => {
  const msg = messageFor({ type: 'shieldDown' }, simOf()), b = createBoard();
  b.show(msg);
  b.step(0.1);
  assert.deepEqual([msg.flash, news(b), b.spoken.seq], [true, ['SHIELDS DOWN'], 0]);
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

test('short of room the log gives up news, the lesser turning point, older voices, then the turning point: the voices stay', () => {
  const b = createBoard();
  b.show(turn('CLEAR', 2));
  b.show(turn('GATE', 1));
  say(b, { type: 'rogueRaid' });
  for (const n of ['1', '2']) b.show(line(n));
  const left = [];
  while (b.trim()) left.push([news(b).length, turns(b), voices(b)]);
  assert.deepEqual(left, [[0, ['CLEAR', 'GATE'], ['1', '2']], [0, ['CLEAR'], ['1', '2']], [0, ['CLEAR'], ['2']], [0, [], ['2']]]);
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

test("a rival's arrival is news with their star and what they are to you, never a card", () => {
  const said = (more) => messageFor({ ...arrive('DIREWOLF'), ...more }, simOf()).news.text;
  assert.equal(said({}), 'DIREWOLF ★ ARRIVES · RIVAL · VETERAN');
  assert.equal(said({ title: 'the Closer' }), 'DIREWOLF ★ ARRIVES · THE CLOSER · VETERAN');
  assert.equal(said({ sworn: 'YOU' }), 'DIREWOLF ★ ARRIVES · RIVAL · SWORN · YOU');
  assert.equal(said({ title: 'the Closer', sworn: 'KITE' }), 'DIREWOLF ★ ARRIVES · THE CLOSER · SWORN · KITE');
  assert.equal(said({ rival: false, sworn: 'KITE' }), 'DIREWOLF ARRIVES · VETERAN'); // nothing between you and them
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

test('a hail and its answer are one exchange in the voices, at once', () => {
  const b = createBoard(), talk = { id: '5:p1', last: false };
  b.show(line('Direwolf', { foe: true, side: 'compact', rival: true, hail: true, talk }));
  b.show(line('Kite', { talk }));
  assert.deepEqual([voices(b), b.voices.length, b.centre], [['DIREWOLF', 'KITE'], 1, null]);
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
  b.show(turn('WAVE 2/4', 1));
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

test('a wave is still heard when a turning point or the radio speaks in the same breath', () => {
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

test("a carrier's boss bar says its stage as it arrives and at each mark, and its reserve coming puts up no card", () => {
  assert.equal(messageFor({ type: 'lastStand', role: 'carrier' }, {}), null);
  assert.equal(messageFor({ type: 'bossArrive', role: 'carrier' }, {}).boss.text, 'TAKE ITS GUNS');
  const note = (role, phase) => messageFor({ type: 'bossPhase', role, phase }, {}).boss.text;
  assert.deepEqual([note('carrier', 2), note('carrier', 3)], ['ITS BAYS ARE OPEN', 'ITS BRIDGE IS BARE']);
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

test("a fleet battle has one opening line, with none for the arrival before it", () => {
  const sim = { sector: 9, plan: { environment: 'belt' }, ship: { side: 'compact' }, waveTotal: 0, mix: { kind: 'battle' } };
  assert.equal(arrivalMessage(sim, true).turn, undefined);
  assert.equal(messageFor({ type: 'battleOpen', rival: 'hegemony' }, sim).turn.head, 'THE FLEETS CLOSE');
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
  assert.deepEqual(turns(b), ['THEY BREAK OFF']);
});

test("a duel's pilot falling back is not said to pull out", () => {
  const sim = simOf({ enemies: [{ id: 1, rally: {} }], wing: [{ id: 2, rally: null }] });
  assert.equal(messageFor({ type: 'pilotPulls', id: 1, callsign: 'SABLE' }, sim).news.text, 'SABLE FALLS BACK');
  assert.equal(messageFor({ type: 'pilotPulls', id: 2, callsign: 'KITE', mine: true }, sim).news.text, 'KITE PULLS OUT');
});

test('a squadron duel says itself at its opening and its end, and little between', () => {
  const sim = simOf({ duel: { over: null }, mix: { kind: 'squadron', role: 'attack', wing: 4, duel: { theirs: 5 } }, waveTotal: 1 });
  const at = (ev) => messageFor(ev, sim);
  assert.equal(arrivalMessage(sim).turn.head, 'SQUADRON DUEL');
  assert.equal(arrivalMessage(sim).turn.under, 'Break them before they break you');
  assert.equal(at({ type: 'waveStart', index: 0, total: 1 }), null);
  assert.equal(at({ type: 'flightBreaks' }), null, "the duel's end says it");
  assert.equal(at({ type: 'duelOver', result: 'won' }).turn.head, 'THEY BREAK OFF');
  assert.equal(at({ type: 'duelOver', result: 'lost' }).turn.head, 'WE BREAK OFF');
  assert.equal(at({ type: 'duelOver', result: 'lost' }).turn.under, 'The way out is open');
  assert.equal(at({ type: 'duelOver', result: 'drawn' }).turn, undefined);
  assert.equal(at({ type: 'duelOver', result: 'drawn' }).news.text, 'DRAWN · BOTH SQUADRONS BREAK OFF');
  assert.equal(at({ type: 'formUp', seconds: 20 }).news.text, 'WAVE DOWN · FORM UP, THEIR SQUADRON NEXT');
  assert.equal(at({ type: 'gateOpen', hole: true, breakOff: true }).news.text, 'BREAK OFF HOLE ASTERN · LEAVE IF YOU MUST');
  assert.match(at({ type: 'pilotDown', callsign: 'KITE', name: 'A B', how: 'gotOut' }).news.text, /KITE DOWN · A B · GOT OUT/);
  assert.match(at({ type: 'wingDown', callsign: 'WREN', name: 'C D', how: 'gotOut' }).news.text, /WREN DOWN · C D · GOT OUT/);
});

test("a charge's card goes when the ship that sent it dies, and stays its time while it lives", () => {
  for (const type of ['beamCharge', 'railCharge']) {
    const boss = { id: 7, alive: true }, sim = simOf({ enemies: [boss] }), b = createBoard();
    b.show(messageFor({ type, id: 7, role: 'dreadnought' }, sim));
    b.step(0.5);
    assert.ok(b.centre, type);
    boss.alive = false;
    b.step(0.1);
    assert.equal(b.centre, null, type);
  }
});

test('a shielded dome\'s note outlives the pickups that follow it', () => {
  const board = createBoard();
  board.show(messageFor({ type: 'domeHit', generator: true, relays: 0 }, {}));
  board.step(0.1);
  board.show({ kit: { key: 'hull', text: 'HULL PATCHED' } });
  board.show({ kit: { key: 'credits', text: '+5 CREDITS' } });
  assert.deepEqual(board.kit.map((l) => l.key), ['shielded', 'credits']);
});

test('the edge of the sector and a rival arriving are read out whatever else is said then', () => {
  const rival = { type: 'pilotArrive', ship: 'gunship', tier: 'veteran', callsign: 'PYRE', rival: true, side: 'hegemony' };
  for (const [ev, said] of [[{ type: 'boundary', inside: false }, /Edge of the sector/i], [rival, /PYRE ★ ARRIVES/]]) {
    const board = createBoard();
    board.show(messageFor({ type: 'wingDown', callsign: 'KITE' }, {}));
    board.show(messageFor(ev, {}));
    board.step(0.1);
    assert.match(board.spoken.text, said);
  }
});

test('a boss\'s attack on a squadmate puts nothing in the middle, of any kind: one line in the comms says whose it is', () => {
  const sim = { wing: [{ id: 7, callsign: 'KITE' }], enemies: [{ id: 1, alive: true }] };
  for (const [ev, what] of [
    [{ type: 'beamCharge', role: 'dreadnought' }, 'BEAM'], [{ type: 'prismLance' }, 'LANCE'], [{ type: 'ramTell' }, 'RAM'], [{ type: 'railCharge' }, 'RAIL SHOT'],
    [{ type: 'gunsLaid' }, 'BROADSIDE'], [{ type: 'rocketLane' }, 'ROCKETS'], [{ type: 'missile' }, 'TORPEDO'],
    [{ type: 'klaxon', first: false }, 'MISSILES'],
  ]) {
    const board = createBoard();
    board.show(messageFor({ ...ev, id: 1, mate: 7 }, sim));
    assert.equal(board.centre, null, what);
    assert.deepEqual([board.turns, board.news.map((l) => l.text)], [[], [`${what} ON KITE`]]);
  }
});

test("a great walker's words: the Keep's own as it turns on you, a side of it gone blind, the gantry's and its beam gun gone", () => {
  const said = (ev) => messageFor({ type: 'walker', ...ev }, simOf())?.news?.text;
  assert.match(said({ what: 'woken', walker: 'siege' }), /KNEES FIRST/);
  assert.match(said({ what: 'woken', walker: 'keep' }), /KNEES, OR ITS GUNS/);
  assert.match(said({ what: 'gun', blind: true }), /BLIND/);
  assert.equal(said({ what: 'gun', blind: false }), undefined);
  assert.match(said({ what: 'woken', walker: 'gantry' }), /BEAM GUN/);
  assert.match(said({ what: 'gun', gun: 'beam', blind: false }), /NO MORE SWEEPS/);
  assert.equal(said({ what: 'gun', gun: 'turret-1', blind: false }), undefined);
});

test('an attack skipped is told of with what broke, and the vehicles lost apart', () => {
  const told = (o) => heldMessage({ by: 'hegemony', ...o }).news;
  assert.deepEqual([told({ broken: 0 }).tone, told({ broken: 0, wrecks: 1 }).tone], ['good', 'bad']);
  assert.match(told({ broken: 0, wrecks: 1 }).text, /HEGEMONY · 1 VEHICLE LOST$/);
  assert.match(told({ broken: 3, wrecks: 2 }).text, /3 BROKEN · 2 VEHICLES LOST$/);
  assert.match(told({ broken: 3 }).text, /3 BROKEN$/);
});

test("the Hegemony's destroyer's charge is warned of in the comms, once, and never in the middle", () => {
  const sim = simOf(), roll = { type: 'destroyerCharge', id: 3, friendly: false, first: true };
  const said = messageFor(roll, sim);
  assert.deepEqual(Object.keys(said), ['news']);
  assert.equal(said.news.tone, 'bad');
  assert.match(said.news.text, /CLIMB OR DIVE/);
  assert.equal(messageFor({ ...roll, first: false }, sim), null);
  assert.match(messageFor({ ...roll, friendly: true }, sim).news.text, /^OUR /);
});
