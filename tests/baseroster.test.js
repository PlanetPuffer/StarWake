// Who comes with the dropships in the attack on your base (src/sim/baseroster.js): a variety of that navy's ships, each with something to do, and no more of them than there were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { QUARRY_ROLES } from '../src/sim/ai.js';
import { drops, wavesOf } from '../src/sim/baseattack.js';
import { FLIERS_MOST, RAIDS } from '../src/sim/basefight.js';
import { BESIDE, ESCORT, KINDS, createRoster, weightOf } from '../src/sim/baseroster.js';
import { extraGroup, roleMix } from '../src/sim/run.js';
import { messageFor } from '../src/ui/messages.js';
import { BASES, baseSim, crossed } from './basefightkit.js';
import { DT, controls } from './simkit.js';

const NAVIES = ['compact', 'hegemony'], SECTORS = Array.from({ length: 12 }, (_, i) => i + 1), mixOf = (by, s) => roleMix(s, null, 1, { [by]: 1 });
const rosterOf = (by, s, seed = 1) => createRoster({ rng: createRng(seed), mix: mixOf(by, s), raids: RAIDS.roles });
/** `n` lots as an attack has them: a raid or two and an escort to every three of the rest; each `{ job, roles, weight }`. */
function dealt(by, s, seed, n = 40) {
  const roster = rosterOf(by, s, seed), out = [];
  for (let i = 0; i < n; i++) {
    const job = i % 6 < 2 ? 'raid' : i % 6 === 2 ? 'escort' : 'hunt', lots = job === 'escort' ? roster.escort([]) : [roster.next(job, [])];
    if (job === 'escort') roster.escorted(lots.flatMap(({ role, count }) => Array.from({ length: count }, () => ({ role }))));
    else roster.came(job, lots[0]);
    out.push({ job, roles: lots.map((l) => l.role), weight: lots.reduce((w, l) => w + weightOf(l), 0) });
  }
  return out;
}

test('four kinds at least come early on, or all that navy has; never the same kind of lot twice running', () => {
  for (const by of NAVIES) for (const s of SECTORS) for (let seed = 1; seed <= 20; seed++) {
    const lots = dealt(by, s, seed), has = mixOf(by, s).length;
    assert.ok(new Set(lots.slice(0, 8).flatMap((l) => l.roles)).size >= Math.min(KINDS, has), `${by} ${s} ${seed}: ${lots.slice(0, 8).map((l) => l.roles).join(' | ')}`);
    if (s < 3) continue; // (two or four kinds in all, of which two alone go for the base)
    lots.forEach((l, i) => { if (i) assert.notDeepEqual(l.roles, lots[i - 1].roles, `${by} ${s} ${seed}, lot ${i}`); });
  }
});

test("every role of the navy's mix comes, never another, and none without a job: only ships that take a quarry fly beside a dropship or go for the base", () => {
  for (const by of NAVIES) for (const s of SECTORS) {
    const mix = mixOf(by, s).map(([role]) => role), seen = new Set();
    for (let seed = 1; seed <= 60; seed++) for (const { job, roles } of dealt(by, s, seed)) for (const role of roles) {
      seen.add(role);
      if (job === 'raid') assert.ok(RAIDS.roles.includes(role), role);
      if (job === 'escort') assert.ok(ESCORT.leads[role] || ESCORT.mates[role], role);
    }
    assert.deepEqual([...seen].sort(), [...mix].sort(), `${by} ${s}`);
  }
  for (const role of [...RAIDS.roles, ...Object.keys(ESCORT.leads).filter((r) => r !== 'aegis'), ...Object.keys(ESCORT.mates)]) assert.ok(QUARRY_ROLES.includes(role), role);
});

test('as much comes as did: over a long while the ships of a lot, and the time till the next, weigh what the mix alone sent', () => {
  for (const by of NAVIES) for (const s of [5, 8, 12]) {
    const mix = mixOf(by, s), rng = createRng(4), was = Array.from({ length: 20000 }, () => weightOf(extraGroup(rng, mix, []))).reduce((a, b) => a + b, 0) / 20000;
    const roster = rosterOf(by, s, 9);
    let time = 0, weight = 0;
    for (let i = 0; i < 6000; i++) {
      const ships = i % 4 === 0 ? roster.escort([]) : [];
      if (ships.length) {
        roster.escorted(ships.flatMap(({ role, count }) => Array.from({ length: count }, () => ({ role }))));
        time += Math.max(0, roster.gap(1) - 1);
      }
      const lot = roster.next('hunt', []);
      roster.came('hunt', lot);
      time += roster.gap(1);
      weight += weightOf(lot) + ships.reduce((n, l) => n + weightOf(l), 0);
    }
    assert.ok(Math.abs(weight / time / was - 1) < 0.04, `${by} ${s}: ${(weight / time).toFixed(2)} a turn, ${was.toFixed(2)} before`);
  }
});

const kill = (sim, ship) => sim.projectiles.spawn({ pos: ship.flight.position.clone().setY(ship.flight.position.y + 12), vel: new Vector3(0, -900, 0), damage: 1e6, life: 1, radius: 2, owner: 'player' });
/** The attack as it comes, what has landed shot down at once and nobody near the rest: whoever comes, and beside which dropship. */
function watched({ size = 'assault', seconds = 260, ...o }) {
  const sim = baseSim({ base: BASES.start, size, ...o }), beside = new Map(), since = new Map(), near = [], events = [], kinds = new Set();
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
      if (k.t > 2 && k.t < 18) near.push(e.flight.position.distanceTo(k.ship.flight.position) - k.ship.radius);
    }
  }
  return { sim, beside, near, events, kinds };
}

test('every wave has a dropship with escorts beside it: they keep up with it on its way down, and go free as it settles', () => {
  for (const [by, sector, size, seed] of [['compact', 5, 'assault', 2], ['hegemony', 8, 'assault', 3], ['compact', 9, 'raid', 4]]) {
    const { sim, beside, near, events, kinds } = watched({ by, sector, size, seed, side: by === 'compact' ? 'hegemony' : 'compact' }), waves = new Set([...beside.keys()].map((k) => k.wave));
    assert.equal(sim.baseFight.landings.length, drops(sector, size));
    const [first, ...later] = [...beside.keys()];
    assert.equal(first.i, 0, 'the first wave: its first');
    for (const k of later) assert.equal(k.i, Math.min(1, wavesOf(sector, size)[k.wave].length - 1), 'then the second, where there is one: the raids come with the first');
    assert.deepEqual([...waves].sort(), [...new Set(sim.baseFight.landings.map((k) => k.wave))].sort(), `${by} ${sector} ${size}`);
    for (const ships of beside.values()) assert.ok(ships.size >= 2, 'two at least');
    assert.ok(near.filter((d) => d < 110).length > 0.9 * near.length, `beside it, ${near.map(Math.round).filter((_, i) => i % 60 === 0)}`);
    assert.ok(kinds.size >= KINDS, `${by} ${sector} ${size}: ${[...kinds]}, ${[...beside].map(([k, s]) => `${k.wave} ${s.size}`)}, ${sim.baseFight.over} ${sim.time}`);
    const told = events.filter((e) => e.type === 'dropEscort');
    assert.equal(told.length, 1, 'said once');
    assert.match(messageFor(told[0], sim).news.text, /BESIDE THE DROPSHIP$/);
  }
});

test('an escort turns on you as you come near its dropship, and only then', () => {
  let sim, kept = null;
  const at = (d) => { const { ship } = sim.baseFight.landings[0]; sim.player.flight.position.copy(ship.flight.position).setY(ship.flight.position.y + d); };
  for (let seed = 1; seed < 40 && !kept; seed++) { // (a Strafer, whose guns are in its nose: a frigate or a gunboat fights from off, its side to you)
    sim = baseSim({ base: BASES.start, seed });
    for (let t = 0; t < 40 && !sim.baseFight.fliers.some((e) => e.escorting); t += DT) { sim.player.flight.position.set(0, 1000, 0); sim.step(DT, controls(sim)); }
    kept = sim.baseFight.fliers.find((e) => e.escorting && e.role === 'strafer') ?? null;
  }
  assert.ok(kept);
  const nose = () => new Vector3(0, 0, -1).applyQuaternion(kept.flight.quaternion).dot(sim.player.flight.position.clone().sub(kept.flight.position).normalize());
  /** The nearest its nose comes to you in `seconds` with you `d` over its dropship. */
  const comes = (d, seconds) => { let most = -1; for (let t = 0; t < seconds; t += DT) { at(d); sim.step(DT, controls(sim)); most = Math.max(most, nose()); } return most; };
  const far = comes(BESIDE.reach + 300, 3), near = comes(250, 8);
  assert.ok(far < 0.85 && near > 0.97, `far off ${far}, near ${near}`);
});

test('fought above and below, the escorts go on where they were: none twice for a wave, and whoever has been met is remembered', () => {
  const o = { base: BASES.start, seed: 4, kind: 'both' }, high = (sim, seconds) => { for (let t = 0; t < seconds; t += DT) { sim.player.flight.position.set(0, 840, 0); sim.step(DT, controls(sim)); } };
  let sim = baseSim(o);
  for (let t = 0; t < 60 && !sim.baseFight.fliers.some((e) => e.escorting); t += DT) high(sim, DT);
  const { escorted, roster } = sim.baseFight.handBack();
  assert.equal(escorted, 0);
  assert.ok(roster.met.length >= 2 && roster.led);
  sim = crossed(crossed(sim, o), o);
  high(sim, 12);
  assert.ok(!sim.baseFight.fliers.some((e) => e.escorting), 'its first wave has had its own');
  const after = sim.baseFight.handBack();
  assert.equal(after.escorted, 0);
  assert.deepEqual(after.roster.met.slice(0, roster.met.length), roster.met);
});
