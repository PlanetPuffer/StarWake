// Who comes with the dropships in the attack on your base (src/sim/baseroster.js): a variety of that navy's ships, each with something to do, by the clock they came by before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { QUARRY_ROLES } from '../src/sim/ai.js';
import { ATTACK_FROM, SIZES, drops, wavesOf } from '../src/sim/baseattack.js';
import { FLIERS_MOST, RAIDS } from '../src/sim/basefight.js';
import { BESIDE, ESCORT, ESCORT_FIRE, ESCORT_HULL, createEscorts, createRoster } from '../src/sim/baseroster.js';
import { GLIDE_TIME } from '../src/sim/dropships.js';
import { SOON, createFlierLots } from '../src/sim/groundfliers.js';
import { roleMix } from '../src/sim/run.js';
import { messageFor } from '../src/ui/messages.js';
import { BASES, baseSim, crossed } from './basefightkit.js';
import { DT, controls } from './simkit.js';

const NAVIES = ['compact', 'hegemony'], SECTORS = Array.from({ length: 12 }, (_, i) => i + 1), mixOf = (by, s) => roleMix(s, null, 1, { [by]: 1 });
const rosterOf = (by, s, seed = 1) => createRoster({ rng: createRng(seed), mix: mixOf(by, s), raids: RAIDS.roles });
/** `n` lots as an attack has them: a raid or two and an escort to every three of the rest; each `{ job, roles }`. */
function dealt(by, s, seed, n = 40) {
  const roster = rosterOf(by, s, seed), out = [];
  for (let i = 0; i < n; i++) {
    const job = i % 6 < 2 ? 'raid' : i % 6 === 2 ? 'escort' : 'hunt', lots = job === 'escort' ? roster.escort([]) : [roster.next(job, [])];
    if (job === 'escort') roster.escorted(lots.flatMap(({ role, count }) => Array.from({ length: count }, () => ({ role }))));
    else roster.came(lots[0]);
    out.push({ job, roles: lots.map((l) => l.role) });
  }
  return out;
}

test('three kinds at least come early on wherever a base is attacked; never the same kind of lot twice running', () => {
  for (const by of NAVIES) for (const s of SECTORS) for (let seed = 1; seed <= 20; seed++) {
    const lots = dealt(by, s, seed);
    if (s >= ATTACK_FROM) assert.ok(new Set(lots.slice(0, 12).flatMap((l) => l.roles)).size >= 3, `${by} ${s} ${seed}: ${lots.slice(0, 12).map((l) => l.roles).join(' | ')}`);
    if (s < 3) continue; // (two or four kinds in all, of which two alone go for the base)
    lots.forEach((l, i) => { if (i) assert.notDeepEqual(l.roles, lots[i - 1].roles, `${by} ${s} ${seed}, lot ${i}`); });
  }
});

test("whoever comes for you is as the navy's mix has it: none more often for not having been met", () => {
  for (const by of NAVIES) for (const s of [5, 8, 12]) {
    const mix = mixOf(by, s), first = {}, N = 4000;
    for (let seed = 1; seed <= N; seed++) { const { role } = rosterOf(by, s, seed).next('hunt', []); first[role] = (first[role] ?? 0) + 1; }
    const all = mix.reduce((n, [, p]) => n + p, 0);
    for (const [role, p] of mix) assert.ok(Math.abs((first[role] ?? 0) / N - p / all) < 0.03, `${by} ${s} ${role}: ${(first[role] ?? 0) / N} of ${p / all}`);
    const roster = rosterOf(by, s), drawn = {}; // …and as an attack goes on: only never two alike running, which takes from the commonest
    for (let i = 0; i < N; i++) { const lot = roster.next('hunt', []); roster.came(lot); drawn[lot.role] = (drawn[lot.role] ?? 0) + 1; }
    const order = mix.map(([, p]) => p / all), base = order.reduce((n, p) => n + p * (1 - p), 0);
    for (const [role, p] of mix) assert.ok(Math.abs(drawn[role] / N - (p / all) * (1 - p / all) / base) < 0.03, `${by} ${s} ${role}, on: ${drawn[role] / N}`);
  }
});

test('beside the dropships comes a new kind each time, till every one that navy has has led an escort; and it goes on so after you have been above', () => {
  for (const by of NAVIES) for (const s of SECTORS) for (let seed = 1; seed <= 40; seed++) {
    const has = ESCORT.leads.filter((role) => mixOf(by, s).some(([r]) => r === role)), leads = [];
    let roster = rosterOf(by, s, seed);
    for (let i = 0; i < 3 * has.length; i++) {
      const [lead, mate] = roster.escort([]);
      assert.notEqual(lead.role, mate.role);
      roster.escorted([lead, mate]);
      leads.push(lead.role);
      roster = createRoster({ rng: createRng(100 * seed + i), mix: mixOf(by, s), raids: RAIDS.roles, from: roster.kept });
    }
    if (s >= ATTACK_FROM) assert.ok(has.length >= 3, `${by} ${s}: ${has}`);
    assert.deepEqual(leads.slice(0, has.length).sort(), [...has].sort(), `${by} ${s} ${seed}: ${leads}`);
  }
});

test("every role of the navy's mix comes, never another, and none without a job: only ships that take a quarry, or an Aegis, fly beside a dropship or go for the base", () => {
  for (const by of NAVIES) for (const s of SECTORS) {
    const mix = mixOf(by, s).map(([role]) => role), seen = new Set();
    for (let seed = 1; seed <= 60; seed++) for (const { job, roles } of dealt(by, s, seed)) for (const role of roles) {
      seen.add(role);
      if (job === 'raid') assert.ok(RAIDS.roles.includes(role), role);
      if (job === 'escort') assert.ok(ESCORT.leads.includes(role) || ESCORT.mates[role], role);
    }
    assert.deepEqual([...seen].sort(), [...mix].sort(), `${by} ${s}`);
  }
  for (const role of [...RAIDS.roles, ...ESCORT.leads.filter((r) => r !== 'aegis'), ...Object.keys(ESCORT.mates)]) assert.ok(QUARRY_ROLES.includes(role), role);
});

const EVERY = SIZES.assault.fliers, JOBS = { reach: 0, every: 4, flies: 2 };
/** The lots alone over three waves of 60 s with a breath of 36 after each, two raids with every wave; ships come beside a dropship at each of `beside` (s), and with `post` a group is sent at an outpost: each lot's `{ t, job }`, and when that group was told of. */
function clocked(seed, { beside = [], post = false } = {}) {
  const rng = createRng(seed), mix = mixOf('hegemony', 8), out = [], up = [];
  let t = 0, told = null;
  const ships = (n) => { const all = Array.from({ length: n }, () => ({ role: 'dart', alive: true, ai: {}, since: t })); up.push(...all); return all; };
  const lots = createFlierLots({
    sim: {}, rng, mix, most: FLIERS_MOST, first: 3, every: EVERY, tell: 10, lob() {}, roster: createRoster({ rng: rng.fork('roster'), mix, raids: RAIDS.roles }),
    far: () => { if (!post || told !== null || t < 100) return null; told = t; return { shells: 3 }; },
    raid: { roles: RAIDS.roles, load: 6, bomb: JOBS, aim: () => null }, fly: (_role, n) => ships(n), came: (_ships, raid, far) => out.push({ t, job: far ? 'post' : raid ? 'raid' : 'hunt' }),
  });
  lots.owe(2);
  for (; t < 288; t += DT) {
    for (const e of up) if (t - e.since > 15) e.alive = false;
    if (beside.some((at) => at >= t && at < t + DT)) { lots.beside(ships(3)); out.push({ t, job: 'escort' }); }
    lots.step(DT);
    if (t % 96 < 60) lots.next(DT);
    else {
      if (t % 96 < 60 + DT) lots.owe(2);
      lots.hold(96 - (t % 96));
    }
  }
  return { lots: out, told };
}
const at = ({ lots }, ...jobs) => lots.filter((l) => jobs.includes(l.job)).map((l) => l.t);

test('one clock: a raid comes when it would with no escorts at all, no wave has fewer lots for them, and none waits long for the next', () => {
  let instead = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const lone = clocked(seed), one = createRng(seed).fork('when').range(8, 45), beside = [one, 96 + one, 192 + one], all = clocked(seed, { beside });
    const raids = at(all, 'raid'), would = at(lone, 'raid');
    assert.ok(raids.length === 6 && raids.every((t, i) => Math.abs(t - would[i]) < 0.1), `seed ${seed}: ${raids}, without ${would}`);
    for (const w of [0, 1, 2]) {
      const inWave = (l) => l.t >= 96 * w && l.t < 96 * w + 60, [was, now] = [lone, all].map(({ lots }) => lots.filter(inWave)), ts = now.map((l) => l.t);
      assert.ok(now.length >= was.length && now.length <= was.length + 1, `seed ${seed}, wave ${w}: ${now.length} lots, ${was.length} without`);
      instead += now.length === was.length;
      ts.slice(1).forEach((t, i) => assert.ok(t - ts[i] <= EVERY[1] + SOON + 2 * DT, `seed ${seed}, wave ${w}: ${t - ts[i]} s with nobody`));
    }
  }
  assert.ok(instead > 40, `in the next one's place ${instead} times of 120`);
});

test('escorts leave the room there is to the raids still to come, and one alone takes no place on the clock', () => {
  const ship = { alive: true, radius: 20, flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } }, some = (n, role) => Array.from({ length: n }, () => ({ role, alive: true, raid: {}, ai: {}, dmg: {}, flight: { position: new Vector3() } }));
  for (let owing = 0; owing <= 3; owing++) for (let up = 0; up <= FLIERS_MOST; up++) {
    const came = { beside: null, join: null }, lots = { fliers: some(up, 'dart'), owing, beside(e) { came.beside = e; }, join(e) { came.join = e; } }, room = FLIERS_MOST - up - 3 * owing;
    createEscorts({ roster: rosterOf('hegemony', 8), lots, fly: (role, n) => some(n, role), most: FLIERS_MOST, which: () => 0, power: () => 1, told() {} }).step([{ ship, phase: 'glide', t: 0, wave: 0, i: 0 }], true);
    const n = (came.beside ?? came.join)?.length ?? 0;
    assert.ok(n <= Math.max(0, room) && (n > 0) === (room > 0), `${n} came, ${up} up, ${owing} raids to come`);
    assert.equal(came.beside !== null, n > 1);
  }
});

test('a raid told of, at an outpost, comes when it was said to, whoever comes beside a dropship meanwhile', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { told } = clocked(seed, { post: true });
    for (const beside of [[], [told + 1], [told + 9]]) {
      const all = clocked(seed, { post: true, beside }), [came] = at(all, 'post');
      assert.equal(all.told, told);
      assert.ok(Math.abs(came - told - 10) < 2 * DT, `seed ${seed}, ${beside}: ${came - told} s after`);
    }
  }
});

const kill = (sim, ship) => sim.projectiles.spawn({ pos: ship.flight.position.clone().setY(ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, life: 1, radius: 2, owner: 'player' });
/** The attack as it comes, what has landed shot down at once and nobody near the rest: whoever comes, and beside which dropship. */
function watched({ size = 'assault', seconds = 260, ...o }) {
  const sim = baseSim({ base: BASES.start, size, ...o }), beside = new Map(), since = new Map(), near = [], there = new Set(), turned = new Set(), events = [], kinds = new Set();
  for (let t = 0; t < seconds; t += DT) {
    sim.player.flight.position.set(0, 1000, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
    const { fliers, landings, vehicles } = sim.baseFight;
    for (const { ship } of vehicles) kill(sim, ship);
    for (const k of landings) if (k.phase === 'landed' && k.ship.alive) kill(sim, k.ship);
    for (const e of fliers) { // (each lasts half a minute, so that there is room for the next)
      if (!since.has(e)) since.set(e, t);
      if (t - since.get(e) > 30) kill(sim, e);
    }
    assert.ok(fliers.length <= FLIERS_MOST);
    for (const e of fliers) {
      kinds.add(e.role);
      if (!e.escorting) continue;
      const k = landings.find((l) => l.ship === e.escorting);
      assert.equal(k.phase, 'glide');
      beside.set(k, (beside.get(k) ?? new Set()).add(e.id));
      const gap = e.flight.position.distanceTo(k.ship.flight.position) - k.ship.radius;
      if (gap < 60) there.add(e); // (one that was up already has some way to come)
      if (e.ai.quarry?.flight.position.distanceTo(k.ship.flight.position) <= BESIDE.reach) turned.add(e); // (on a flak gun it comes by, say)
      if (k.t > 2 && k.t < 18 && there.has(e) && !turned.has(e)) near.push(gap);
    }
  }
  return { sim, beside, near, events, kinds };
}

test('every wave has a dropship with escorts beside it: they keep up with it on its way down while nobody is near, and go free as it settles', () => {
  for (const [by, sector, size, seed] of [['compact', 5, 'assault', 2], ['hegemony', 8, 'assault', 3], ['compact', 9, 'raid', 4]]) {
    const { sim, beside, near, events, kinds } = watched({ by, sector, size, seed, side: by === 'compact' ? 'hegemony' : 'compact' }), waves = new Set([...beside.keys()].map((k) => k.wave));
    assert.equal(sim.baseFight.landings.length, drops(sector, size));
    const [first, ...later] = [...beside.keys()];
    assert.equal(first.i, 0, 'the first wave: its first');
    for (const k of later) assert.equal(k.i, Math.min(1, wavesOf(sector, size)[k.wave].length - 1), 'then the second, where there is one: the raids come with the first');
    assert.deepEqual([...waves].sort(), [...new Set(sim.baseFight.landings.map((k) => k.wave))].sort(), `${by} ${sector} ${size}`);
    for (const ships of beside.values()) assert.ok(ships.size >= 2, 'two at least');
    assert.ok(near.filter((d) => d < 110).length > 0.9 * near.length, `beside it, ${near.map(Math.round).filter((_, i) => i % 60 === 0)}`);
    assert.ok(kinds.size >= 3, `${by} ${sector} ${size}: ${[...kinds]}, ${[...beside].map(([k, s]) => `${k.wave} ${s.size}`)}, ${sim.baseFight.over} ${sim.time}`);
    const told = events.filter((e) => e.type === 'dropEscort');
    assert.equal(told.length, 1, 'said once');
    const text = messageFor(told[0], sim).news.text, darts = told[0].roles.filter((r) => r === 'dart').length;
    assert.match(text, /BESIDE THE DROPSHIP$/);
    assert.equal(/\bDARTS\b/.test(text), darts > 1, text);
  }
});

/** The attack from `seed` with its tower held up and each of theirs gone 25 s after it came, all of its dropships as `they` have it: by wave, the lots `{ t, job, n }` from its beginning, and how long it was on. */
function lotsOf({ they = () => {}, ...o }) {
  const sim = baseSim({ base: BASES.start, sector: 8, ...o }), f = sim.baseFight, since = new Map(), waves = [], high = o.kind === 'both' ? 840 : 1000;
  for (let t = 0; t < 600 && !f.over; t += DT) {
    for (const k of f.landings) they(k, sim);
    sim.player.flight.position.set(0, high, 0);
    sim.step(DT, controls(sim));
    f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax;
    if (!f.breath) waves[f.wave] ??= { from: t, lots: [], lasts: 0 };
    const w = waves[f.wave] ?? waves.at(-1), fresh = f.fliers.filter((e) => !since.has(e));
    if (!f.breath) w.lasts = t - w.from;
    for (const [job, is] of [['escort', (e) => e.escorting], ['raid', (e) => e.raid], ['hunt', (e) => !e.escorting && !e.raid]]) if (fresh.some(is)) w.lots.push({ t: t - w.from, job, n: fresh.filter(is).length });
    for (const ship of [...f.fliers, ...f.vehicles.map((v) => v.ship), ...f.landings.filter((k) => k.phase === 'landed').map((k) => k.ship)]) {
      if (!since.has(ship)) since.set(ship, t);
      if (ship.alive && t - since.get(ship) > 25) kill(sim, ship);
    }
  }
  assert.equal(f.over, 'won');
  return waves;
}
const FIGHTS = [{ size: 'assault' }, { size: 'siege' }, { size: 'assault', kind: 'both' }, { size: 'siege', kind: 'both' }], countOf = (lots, job) => lots.filter((l) => l.job === job).length;
/** In each of `waves` those that come for whoever flies, the escort among them, come as often as the clock has them, and its raids with it. */
function byTheClock(waves, size, name) {
  const [, most] = SIZES[size].fliers;
  waves.forEach(({ lots, lasts }, w) => {
    const says = `${name}, wave ${w + 1} of ${Math.round(lasts)} s: ${lots.map((l) => `${l.job} ${Math.round(l.t)}`).join(', ')}`, raid = lots.findLast((l) => l.job === 'raid').t, on = lots.filter((l) => l.t < lasts), ts = [...on.map((l) => l.t), lasts];
    assert.ok(raid <= most + 1, `its raids late: ${says}`);
    assert.ok(on.filter((l) => l.job !== 'raid').length >= Math.floor((lasts - raid) / (most + 1)), `too few: ${says}`);
    ts.slice(1).forEach((t, i) => assert.ok(t - ts[i] <= most + SOON + 1, `nobody for ${t - ts[i]} s: ${says}`));
  });
}

test('on the ground and in both places each wave has its raids, one lot of escorts, and others for you by the clock', () => {
  for (const o of FIGHTS) {
    let hunts = 0, lots = 0, n = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const waves = lotsOf({ ...o, seed }), name = `${o.kind ?? 'ground'} ${o.size} ${seed}`;
      byTheClock(waves, o.size, name);
      for (const w of waves) {
        assert.equal(countOf(w.lots, 'escort'), 1, name);
        [hunts, lots, n] = [hunts + countOf(w.lots, 'hunt'), lots + w.lots.length, n + 1];
      }
    }
    assert.ok(hunts / n >= 1, `${o.kind ?? 'ground'} ${o.size}: ${hunts} lots for you in ${n} waves`);
  }
});

test('an escort has half the hull and shield of another of its kind, its shots do less, and it stays so once its dropship is down', () => {
  const sim = baseSim({ base: BASES.start, sector: 8, seed: 3 }), seen = new Set();
  for (let t = 0; t < 60; t += DT) {
    sim.player.flight.position.set(0, 1000, 0);
    sim.step(DT, controls(sim));
    for (const e of sim.baseFight.fliers) if (e.escortMade && e.alive && !seen.has(e)) {
      const other = sim.spawnEnemy(e.role, new Vector3(0, 3000, 0));
      for (const k of ['hullMax', 'shieldMax']) assert.ok(Math.abs(e.dmg[k] - ESCORT_HULL * other.dmg[k]) < 1e-6, `${e.role} ${k}`);
      other.alive = false;
      seen.add(e);
    }
    for (const e of seen) assert.equal(e.ai.power, ESCORT_FIRE * sim.difficulty.damage, `${e.role}, ${e.escorting ? 'beside it' : 'free'}`);
  }
  assert.ok(seen.size >= 2 && [...seen].some((e) => !e.escorting));
});

test('nobody waits for an escort: whoever comes for you comes by the clock where its dropship is shot down as it sets out, or has gone too far down for one', () => {
  for (const o of FIGHTS.filter(({ size }) => size === 'assault')) for (const [what, they, escorts] of [
    ['shot down', (k, sim) => { if (k.phase === 'glide' && k.ship.alive && k.t > 0.5) kill(sim, k.ship); }, null],
    ['too far down', (k) => { if (k.phase === 'glide') k.t = Math.max(k.t, GLIDE_TIME * BESIDE.early); }, 0],
  ]) for (let seed = 1; seed <= 3; seed++) {
    const waves = lotsOf({ ...o, seed, they }), name = `${what}, ${o.kind ?? 'ground'} ${seed}`;
    byTheClock(waves, o.size, name);
    if (escorts !== null) assert.equal(waves.reduce((n, w) => n + countOf(w.lots, 'escort'), 0), escorts, name);
  }
});

test('an escort turns on you as you come near its dropship, and only then', () => {
  let sim, kept = null;
  const at = (d) => { const { ship } = sim.baseFight.landings[0]; sim.player.flight.position.copy(ship.flight.position).setY(ship.flight.position.y + d); };
  for (let seed = 1; seed < 40 && !kept; seed++) { // (a Strafer, whose guns are in its nose: a frigate or a gunboat fights from off, its side to you)
    sim = baseSim({ base: BASES.start, seed });
    for (let t = 0; t < 40 && !sim.baseFight.fliers.some((e) => e.escorting); t += DT) { sim.player.flight.position.set(0, 1000, 0); sim.step(DT, controls(sim)); }
    const [lead] = sim.baseFight.fliers.filter((e) => e.escorting);
    kept = lead?.role === 'strafer' ? lead : null;
  }
  assert.ok(kept);
  const nose = () => new Vector3(0, 0, -1).applyQuaternion(kept.flight.quaternion).dot(sim.player.flight.position.clone().sub(kept.flight.position).normalize());
  /** The nearest its nose comes to you in `seconds` with you `d` over its dropship. */
  const comes = (d, seconds) => { let most = -1; for (let t = 0; t < seconds; t += DT) { at(d); sim.step(DT, controls(sim)); most = Math.max(most, nose()); } return most; };
  const far = comes(BESIDE.reach + 300, 3), near = comes(250, 8);
  assert.ok(far < 0.85 && near > 0.97, `far off ${far}, near ${near}`);
});

test('fought above and below, the escorts go on where they were: none twice for a wave, and who came last is remembered', () => {
  const o = { base: BASES.start, seed: 4, kind: 'both' }, high = (sim, seconds) => { for (let t = 0; t < seconds; t += DT) { sim.player.flight.position.set(0, 840, 0); sim.step(DT, controls(sim)); } };
  let sim = baseSim(o);
  for (let t = 0; t < 60 && !sim.baseFight.fliers.some((e) => e.escorting); t += DT) high(sim, DT);
  const { escorted, roster } = sim.baseFight.handBack();
  assert.equal(escorted, 0);
  assert.equal(roster.led.length, 1);
  sim = crossed(crossed(sim, o), o);
  high(sim, 12);
  assert.ok(!sim.baseFight.fliers.some((e) => e.escorting), 'its first wave has had its own');
  const after = sim.baseFight.handBack();
  assert.equal(after.escorted, 0);
  assert.deepEqual(after.roster.led, roster.led);
});
