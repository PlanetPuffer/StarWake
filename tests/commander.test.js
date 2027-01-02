// A battle fleet's commander (the fleet war design, §6; src/sim/commander.js): from a table of what it saw ten seconds
// ago, the job it sends; its bombers kept out, no job over half, its last twelve, its tempers, its answer to you. Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import {
  BEHIND, BOMBERS_LEAST, HUNT_PARTS, HUNT_WITHIN, JOB_LEAST, LAST_BAYS, LAST_CALL, LOOK_EVERY, NAVY_AFTER, NAVY_WAIT, RUN_ROOM, SEE_LATE, TEMPERS, TURNING_POINT,
  broke, createCommander, order, scoreOf, viewOf, watch,
} from '../src/sim/commander.js';
import { ATTACKS, FLEET_OUT, GUARD_REACH, HEAVY, createTask, createWar, fleetGroups } from '../src/sim/fleetjobs.js';

/** A look across: an even fight, with nothing much about, but for `over`. */
const saw = (over) => ({ at: 0, heavy: 0, hunters: 0, near: 0, shut: 10, open: 20, bays: 8, bar: 1, mine: 1, landed: -Infinity, ...over });
/** The commander of a capital of `side`, or one with no temper, having seen that. */
const commander = (side, over) => {
  const c = createCommander(side ?? 'compact');
  if (!side) c.temper = { first: false };
  watch(c, saw(over));
  return c;
};
/** What is out by job, two breakers among them unless told (enough bombers), all told. */
const out = (jobs = {}, heavy = 2) => ({ ...jobs, heavy, all: Object.values(jobs).reduce((a, b) => a + b, 0) });
const EVEN = { interceptors: 3, swarm: 4, breakers: 2, guards: 3 };
const send = (c, { groups = fleetGroups('compact'), out: flying = out(EVEN), room = 14, now = 30, bays = 8 } = {}) => order(c, now, groups, flying, room, bays);
const job = (sent) => sent?.group.job ?? null;

test('the next group is the one its view asks for', () => {
  for (const [what, view, flying, want] of [
    ['their capital open', { shut: 0, open: 30 }, out(EVEN), 'bombing'],
    ['much of it shut', { shut: 30, open: 2 }, out({ interceptors: 3, swarm: 4, bombing: 4, guards: 3 }), 'breakers'],
    ['their bombers out', { heavy: 7 }, out({ swarm: 4, bombing: 4, breakers: 2 }), 'interceptors'],
    ['them at its own capital', { near: 12 }, out({ swarm: 4, bombing: 4, breakers: 2, interceptors: 3 }), 'guards'],
    ['nothing much', { open: 1, shut: 1 }, out({ bombing: 8, breakers: 2 }), 'swarm'],
    ['you landed a while ago with their other jobs well out', { landed: 0, shut: 0, open: 10 }, out({ swarm: 8, bombing: 8, interceptors: 3, breakers: 2, guards: 3 }), 'raiders'],
  ]) assert.equal(job(send(commander(null, view), { out: flying })), want, what);
});

test("the design's table: what each job is worth, less for each of its own out", () => {
  const score = (name, view, own = 0, side = 'compact', now = 100) => scoreOf(commander(side, view), name, own, now) - (TEMPERS[side][name] ?? 0);
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, not ${b}`);
  near(score('interceptors', { heavy: 4 }, 3), 0.5 * 4 - 0.3 * 3, 'interceptors');
  near(score('swarm', {}, 4), 1.5 - 0.3 * 4, 'swarm');
  near(score('bombing', { shut: 10, open: 30, hunters: 3 }, 2), 1.6 + 1.2 * 0.75 - 0.22 * 2 - 0.1 * 3, 'bombing');
  near(score('breakers', { shut: 30, open: 10 }, 2), 2 * 0.75 - 0.6 * 2, 'breakers');
  near(score('raiders', { bays: 6 }, 3), 0.8 - 0.6 * 3, 'raiders');
  near(score('raiders', { bays: 5, landed: 60 }), 0.4 + 0.6, 'you landed');
  near(score('raiders', { bays: 5, landed: 30 }), 0.4, 'more than a minute ago');
  near(score('guards', { near: 5 }, 3), 0.25 * 5 - 0.4 * 3, 'guards');
});

test('the two sides differ by their tempers alone: the Compact answers, the Hegemony hits first', () => {
  assert.ok(TEMPERS.compact.interceptors > 0 && TEMPERS.compact.guards > 0 && !TEMPERS.compact.first);
  assert.ok(TEMPERS.hegemony.bombing > 0 && TEMPERS.hegemony.first);
  const view = { heavy: 4, shut: 10, open: 20 }, flying = out({ swarm: 4, breakers: 2, bombing: 2 });
  assert.equal(job(send(commander('compact', view), { out: flying })), 'interceptors');
  assert.ok(ATTACKS.includes(job(send(commander('hegemony', view), { out: flying }))));
});

test('it sends nothing rather than what nobody needs, and only what there is room for', () => {
  const groups = fleetGroups('compact').filter((g) => ['interceptors', 'guards'].includes(g.job));
  assert.equal(send(commander('compact', {}), { groups, out: out({ interceptors: 3, guards: 3 }) }), null);
  const flying = out({ swarm: 4, bombing: 4 }, 4), c = commander(null, { heavy: 9 });
  assert.equal(job(send(c, { room: 3, out: flying })), 'interceptors');
  assert.equal(job(send(c, { room: 2, out: flying })), 'breakers', 'what fits two');
  assert.equal(send(c, { room: 0 }), null);
});

test(`bombers never go to zero: with fewer than ${BOMBERS_LEAST} out the next is an attack, breakers while more is shut than open`, () => {
  const flying = out({ swarm: 4, guards: 3 }, BOMBERS_LEAST - 1);
  assert.equal(job(send(commander('compact', { heavy: 20, shut: 12, open: 6 }), { out: flying })), 'breakers');
  assert.equal(job(send(commander('compact', { heavy: 20, shut: 6, open: 12 }), { out: flying })), 'bombing');
  const without = (...jobs) => fleetGroups('compact').filter((g) => !jobs.includes(g.job));
  assert.equal(job(send(commander('compact', { shut: 1 }), { out: flying, groups: without('bombing') })), 'breakers');
  assert.equal(job(send(commander('compact', { shut: 1 }), { out: flying, groups: without('bombing', 'breakers') })), 'raiders');
  assert.equal(send(commander('compact', { heavy: 20 }), { out: flying, room: 1 }), null, 'it keeps what room there is for one');
});

test(`with no more than ${BOMBERS_LEAST} out, ${RUN_ROOM} places are kept for the next run: only an attack takes them`, () => {
  const view = { heavy: 20 }, groups = fleetGroups('compact').filter((g) => ['interceptors', 'raiders'].includes(g.job));
  const flying = (heavy) => out({ swarm: 4, guards: 3, breakers: heavy }, heavy);
  assert.equal(job(send(commander('compact', view), { groups, out: flying(2), room: RUN_ROOM + 3 })), 'interceptors');
  assert.equal(job(send(commander('compact', view), { groups, out: flying(2), room: RUN_ROOM + 2 })), 'raiders');
  assert.equal(job(send(commander('compact', view), { groups, out: flying(3), room: RUN_ROOM + 2 })), 'interceptors');
});

test('…if need be one of its last twelve before the turning point, the rest still held', () => {
  const groups = fleetGroups('compact').filter((g) => g.last || !ATTACKS.includes(g.job)), c = commander('compact');
  const sent = send(c, { groups, out: out({ swarm: 4 }, 0) });
  assert.ok(sent.group.last && ATTACKS.includes(sent.group.job));
  assert.equal(c.spent, false);
  assert.ok(!send(c, { groups: groups.filter((g) => g !== sent.group) }).group.last);
});

test('with no attack that can go it does not stand still: over half, the next best goes; none aboard, no places are kept', () => {
  const only = (...jobs) => fleetGroups('compact').filter((g) => jobs.includes(g.job) && !g.last), view = { heavy: 20 };
  assert.equal(job(send(commander('compact', view), { groups: only('bombing', 'interceptors'), out: out({ bombing: 2, guards: 3 }, 0) })), 'interceptors');
  assert.equal(job(send(commander('compact', view), { groups: only('interceptors'), out: out({ swarm: 4, guards: 3, breakers: 2 }), room: 3 })), 'interceptors');
});

test(`no job is over half of what is out once its group has left, or ${JOB_LEAST}`, () => {
  for (const side of ['compact', 'hegemony']) for (const view of [{}, { heavy: 14 }, { near: 14 }, { open: 40, shut: 0 }, { shut: 40, open: 0 }]) {
    const groups = fleetGroups(side), c = commander(side, view), flying = out({}, 0);
    for (let sent; (sent = order(c, 90, groups, flying, FLEET_OUT - flying.all, 8));) {
      const gone = [sent.group, ...sent.along];
      for (const g of gone) {
        flying[g.job] = (flying[g.job] ?? 0) + g.ships.length;
        flying.all += g.ships.length;
        flying.heavy += g.ships.filter((s) => HEAVY.has(s.kind)).length;
        groups.splice(groups.indexOf(g), 1);
      }
      for (const { job: j } of gone) assert.ok(flying[j] <= Math.max(JOB_LEAST, flying.all / 2), `${flying[j]} of ${flying.all} ${j}`);
      assert.ok(flying.all <= FLEET_OUT);
    }
    assert.ok(flying.all > FLEET_OUT / 2, `${side}: ${flying.all} out`);
  }
});

test('the last twelve: at the turning point for a side that hits first, held by one that answers until it is behind or the end is near; both with their last bays going', () => {
  const spends = (side, view, bays) => { const c = commander(side, view); send(c, { bays }); return c.spent; };
  const half = { bar: TURNING_POINT, mine: TURNING_POINT };
  assert.equal(spends('hegemony', { bar: TURNING_POINT + 0.01, mine: TURNING_POINT + 0.01 }), false, 'never before it');
  assert.equal(spends('hegemony', half), true);
  assert.equal(spends('compact', half), false);
  assert.equal(spends('compact', { bar: TURNING_POINT, mine: TURNING_POINT - BEHIND - 0.01 }), true, 'behind');
  assert.equal(spends('compact', { bar: LAST_CALL, mine: TURNING_POINT }), true, 'the end is near');
  assert.equal(spends('compact', {}, LAST_BAYS), true, 'its last bays, before the turning point');
  assert.equal(spends('hegemony', {}, LAST_BAYS + 1), false);
  assert.ok(send(commander('hegemony', half)).group.last, 'and they leave before any other');
  assert.ok(!send(commander('compact', half)).group.last);
});

test(`it sees ${SEE_LATE} s late: what it acts on is the look taken then, the first until there is one`, () => {
  const c = createCommander('compact');
  for (let t = 0; t <= 25; t += LOOK_EVERY) {
    watch(c, saw({ at: t }));
    assert.equal(c.seen[0].at, Math.max(0, t - SEE_LATE), `at ${t}`);
  }
  assert.ok(c.seen.length <= SEE_LATE / LOOK_EVERY + 1);
});

test(`${HUNT_PARTS} of its parts broken by you within ${HUNT_WITHIN} s and its next interceptors are sent after you, once`, () => {
  const c = commander('compact', { heavy: 1 });
  for (let i = 0; i < HUNT_PARTS; i++) broke(c, i * HUNT_WITHIN);
  assert.equal(c.hunt, false, 'too far apart');
  for (let i = 1; i < HUNT_PARTS; i++) broke(c, (HUNT_PARTS - 1) * HUNT_WITHIN + i);
  assert.equal(c.hunt, true);
  const flying = out({ swarm: 4, bombing: 4, breakers: 2 }), sent = send(c, { out: flying });
  assert.equal(job(sent), 'interceptors', 'you are worth a group');
  assert.equal(sent.hunts, true);
  assert.equal(c.hunt, false);
  assert.equal(send(commander('compact', { heavy: 9 }), { out: flying }).hunts, false);
  c.hunt = true;
  const one = [{ job: 'interceptors', last: false, mended: true, ships: [{ job: 'interceptors', kind: 'hunt' }] }];
  assert.equal(send(c, { groups: one, out: flying }).hunts, false, 'not by one repaired ship');
  assert.equal(c.hunt, true, 'and still owed');
  const quiet = commander('compact', { heavy: 0 });
  quiet.hunt = true;
  assert.equal(send(quiet, { groups: one, out: out({ swarm: 4, bombing: 4, breakers: 2, interceptors: 1 }, 4) }), null, 'nor is one sent for it');
});

test(`its side's own warship goes with a bombing run after ${NAVY_AFTER} s, or with the next group while one is out, one at a time; they wait ${NAVY_WAIT} s at most for room for it, and not at all when the bombers have run out`, () => {
  const run = fleetGroups('compact').filter((g) => ['bombing', 'navy'].includes(g.job)), flying = { interceptors: 3, swarm: 4, breakers: 2 };
  const along = (options, over = {}) => send(commander('compact', { open: 30, shut: 0, heavy: 9 }), { groups: run, out: out({ ...flying, ...over }), ...options })?.along.map((g) => g.job) ?? null;
  assert.deepEqual(along({ now: NAVY_AFTER - 1 }), []);
  assert.deepEqual(along({ now: NAVY_AFTER }), ['navy']);
  assert.deepEqual(along({ now: NAVY_AFTER }, { navy: 1 }), []);
  const c = commander('compact', { open: 30, shut: 0, heavy: 9 }), tight = { groups: run, room: 4, out: out(flying) };
  assert.equal(send(c, { ...tight, now: NAVY_AFTER }), null);
  assert.equal(send(c, { ...tight, now: NAVY_AFTER + NAVY_WAIT - 1 }), null);
  assert.deepEqual(send(c, { ...tight, now: NAVY_AFTER + NAVY_WAIT }).along, []);
  assert.deepEqual(send(commander('compact', { open: 30, shut: 0 }), { groups: run, now: NAVY_AFTER, room: 4, out: out({ interceptors: 3, swarm: 4 }, 0) }).along, []);
  const hunters = fleetGroups('compact').filter((g) => ['interceptors', 'navy'].includes(g.job)), more = { interceptors: 0, swarm: 6 };
  assert.deepEqual(along({ now: NAVY_AFTER, groups: hunters }, more), []);
  assert.deepEqual(along({ now: NAVY_AFTER, groups: hunters }, { ...more, bombing: 2 }), ['navy']);
});

test('repaired ships go with the next group on their own jobs, while there is room and no job is over half; a run\'s darts only with a run', () => {
  const mended = (name, kinds) => ({ job: name, last: false, mended: true, ships: kinds.map((kind) => ({ job: name, kind })) });
  const guards = mended('guards', ['guard']), darts = mended('bombing', ['screen']), swarm = mended('swarm', ['swarm', 'swarm']), escort = mended('escort', ['escort']);
  const c = () => commander('compact', { heavy: 9 }), whole = fleetGroups('compact').filter((g) => g.job === 'interceptors'), groups = [...whole, guards, darts, swarm, escort];
  const flying = out({ swarm: 4, bombing: 4, breakers: 2 }, 4);
  const sent = send(c(), { groups, out: flying });
  assert.deepEqual([job(sent), ...sent.along], ['interceptors', guards, swarm, escort]);
  assert.deepEqual(send(c(), { groups, out: flying, room: 4 }).along, [guards]);
  const run = fleetGroups('compact').find((g) => g.job === 'bombing'), floor = send(commander('compact', { shut: 0 }), { groups: [run, darts], out: out({ swarm: 4, guards: 6 }, 0) });
  assert.deepEqual([floor.group, ...floor.along], [run, darts]);
  assert.deepEqual(send(c(), { groups, out: out({ swarm: 10, bombing: 4, breakers: 2 }, 4) }).along, [guards, escort]);
});

test("what it sees: their bombers and hunters out, whoever is near its capital, their parts shut and open, their bays, both bars, and your landing", () => {
  const capital = (side, x) => ({ side, alive: true, flight: { position: new Vector3(x, 0, 0), quaternion: new Quaternion() }, hullBar: { hp: 100, max: 100 }, parts: [], shields: new Set(), silent: new Set(), fallen: new Set(), doors: [], plan: { sections: [], bays: [] } });
  const ours = { cap: capital('compact', -900) }, theirs = { cap: capital('hegemony', 900) }, war = createWar(ours, theirs);
  const add = (name, kind, x) => {
    const e = { alive: true, flight: { position: new Vector3(x, 0, 0) }, berth: { job: name }, task: createTask(kind, theirs.cap, ours.cap) };
    theirs.ships.push(e);
    ours.foes.push(e);
  };
  add('bombing', 'bomb', 0);
  add('bombing', 'screen', 0);
  add('raiders', 'raid', -900 + GUARD_REACH - 1);
  add('interceptors', 'chase', 500);
  const part = (role, section, over = {}) => theirs.cap.parts.push({ role, alive: true, hidden: false, mount: { host: theirs.cap, section, bay: null, twin: null }, ...over });
  part('pdturret', 0);
  part('pdturret', 1);
  part('pdturret', 2);
  part('emitter', null);
  part('engine', null);
  part('pdturret', 0, { alive: false });
  theirs.cap.shields.add(1);
  theirs.cap.silent.add(2);
  ours.cap.hullBar.hp = 40;
  const v = viewOf(war.fleets[0], war.fleets[1], 7, { landing: { cap: theirs.cap } });
  assert.deepEqual(v, { at: 7, heavy: 2, hunters: 1, near: 1, shut: 1, open: 2, bays: 0, bar: 1, mine: 0.4, landed: 7 });
  assert.equal(viewOf(war.fleets[0], war.fleets[1], 9, null, v).landed, 7, 'remembered');
});
