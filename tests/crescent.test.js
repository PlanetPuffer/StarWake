// The Crescent, the Bloom's cruiser (src/sim/crescent.js; the rules of its fight: docs/mockups/bloom-cruiser/README.md):
// what it hauls, what goes through it and comes out awake, and every way of stopping it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { CRESCENT_PLAN } from '../src/gen/crescentplan.js';
import { DYING } from '../src/gen/cruiserplan.js';
import { MOUTHS, UNIT } from '../src/gen/warships/crescent.js';
import { hullGap, hullPoint, shipHit } from '../src/sim/boss.js';
import { CAPITAL_ARRIVAL, CAPITAL_SPEED } from '../src/sim/capital.js';
import { AT_ONCE, CRESCENT_FROM, IN_ALL, IN_THE_GATE, LINE, PASSAGE, bringsFor } from '../src/sim/crescent.js';
import { CRUISER_PACE } from '../src/sim/cruiser.js';
import { RING } from '../src/sim/ring.js';
import { closedBy } from '../src/sim/targeting.js';
import { SOLO } from '../src/sim/sectormix.js';
import { createRng } from '../src/core/rng.js';
import { CRESCENT_WAVE, FINALE_SCALE, WAVE_WEIGHT, planWaves, waveCount } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { dangerous, targetLine, wakingWrecks } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, arena, controls, openSpace, shoot as fire } from './simkit.js';

const step = (sim) => { sim.step(DT, controls(sim)); return sim.drainEvents(); };
/** `seconds` of the fight on, you unhurt; all that happened. */
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) { events.push(...step(sim)); if (each(i * DT) === false) break; }
  return events;
}
/** `ship` hit for `damage` by a shot of yours from the side of it away from the Crescent; what happened. */
const harm = (sim, ship, damage = 1e6) => { const at = ship.flight.position, off = at.clone().sub(sim.crescent.flight.position).setLength(ship.radius + 8); return fire(sim, at.clone().add(off), at, { damage }); };
/** A sector with nothing else in it and the Crescent in it, whole seconds after it has jumped in. */
function here({ bare = false, seed = 3, side = null } = {}) {
  const sim = openSpace(arena({}, {}, seed, side ? { ship: shipStats({ ...startingProgress(0), side }) } : {}));
  const c = sim.callCrescent(new Vector3(0, 0, -1));
  assert.ok(c);
  run(sim, CAPITAL_ARRIVAL + 0.1);
  c.beam.next = c.pack.next = Infinity; // it neither fires its beam nor bears pods: crescentbeam.test.js has those
  if (bare) for (const l of c.lines) if (l.wreck) harm(sim, l.wreck.husk, 1e6);
  if (bare) run(sim, 0.1);
  return { sim, c };
}
/** One of your shots at `to` from `off` it, going straight in. */
function shoot(sim, to, off, damage = 1e6) {
  const way = off.clone().normalize();
  sim.projectiles.spawn({ pos: to.clone().add(off), vel: way.multiplyScalar(-400), damage, owner: 'player', life: 2, radius: 0.6 });
  return run(sim, off.length() / 400 + 0.1);
}
/** Part `p` of `c`'s shot off by one shot, as if it did not harden (how it does is parthold.test.js's). */
const breakPart = (sim, p) => { if (p.dmg.staying) p.dmg.staying.weight = 0; return shoot(sim, p.flight.position, p.mount.up.clone().multiplyScalar(p.radius + 6)); };
/** A raider of the rival's killed `at` from the ship: its wreck. */
function kill(sim, c, at, role = 'strafer') {
  const [e] = sim.spawnGroup(role, c.flight.position.clone().add(at), 1, new Quaternion(), undefined, { side: 'hegemony' });
  harm(sim, e, 1e6);
  return c.wrecks.find((w) => w.of === e.id);
}

test('it jumps in with two wrecks on its lines, four winches, six spitters, two peaks, two engines to shoot at and a gate that is shut', () => {
  const { c } = here();
  assert.equal(c.vital.length, 4);
  assert.deepEqual(c.parts.map((p) => p.role).sort(), [...Array(4).fill('linewinch'), ...Array(6).fill('pdturret'), 'hornpeak', 'hornpeak', 'sterndrive', 'sterndrive', 'sterngate'].sort());
  assert.equal(c.lines.filter((l) => l.wreck).length, 2);
  assert.equal(closedBy({ domes: [] }, c.gate), 'shut');
});

test('it goes on round the middle, slowly, side on to it, and never stops', () => {
  const { sim, c } = here({ bare: true });
  run(sim, 60);
  let slow = Infinity, fast = 0;
  run(sim, 120, () => {
    const v = c.flight.velocity.length(), r = c.flight.position.length();
    slow = Math.min(slow, v); fast = Math.max(fast, v);
    assert.ok(Math.abs(r - RING) < 60, `${r} from the middle`);
    const nose = new Vector3(0, 0, -1).applyQuaternion(c.flight.quaternion);
    assert.ok(Math.abs(nose.dot(c.flight.position) / r) < 0.12, 'side on');
  });
  assert.ok(slow > 0.7 * CRUISER_PACE * CAPITAL_SPEED && fast <= CRUISER_PACE * CAPITAL_SPEED + 0.1, `${slow} to ${fast}`);
});

test('what dies near it is left whole, a line goes to it, and it comes out of the stern a raider awake', () => {
  const { sim, c } = here({ bare: true }), w = kill(sim, c, new Vector3(0, 300, 60));
  assert.ok(w, 'its wreck drifts');
  let clear = 0;
  const events = run(sim, 40, (t) => { if (c.raiders.length && !c.raiders[0].onStrip) { clear = t; return false; } });
  const of = (type) => events.find((e) => e.type === type);
  for (const type of ['lineThrown', 'lineHeld', 'cradleShut', 'raiderOut', 'raiderClear']) assert.ok(of(type), type);
  const [e] = c.raiders, astern = c.flight.quaternion.clone().invert();
  assert.ok(e.woken && e.fusion === 'hegemony' && e.side === 'bloom');
  assert.ok(e.flight.position.clone().sub(c.flight.position).applyQuaternion(astern).z > 200, 'behind it');
  const whole = LINE.gap + LINE.out + LINE.haul + LINE.into + PASSAGE.shut + PASSAGE.aft;
  assert.ok(clear > whole && clear < whole + 4, `${clear.toFixed(1)} s from the kill`);
});

test('a wreck too far off is left alone', () => {
  const { sim, c } = here({ bare: true });
  kill(sim, c, new Vector3(0, LINE.reach + 80, 0));
  const events = run(sim, 10);
  assert.ok(!events.some((e) => e.type === 'lineThrown'));
});

test('never more than two of its raiders at once, nor four in all', () => {
  const { sim, c } = here();
  let most = 0;
  run(sim, 170, (t) => {
    if (c.wrecks.filter((w) => !w.husk).length < 2 && Math.floor(t / DT) % 60 === 0) kill(sim, c, new Vector3(0, 260, 100));
    const alive = c.raiders.filter((e) => e.alive);
    most = Math.max(most, alive.length);
    if (alive.length === AT_ONCE && !alive[0].onStrip && t % 9 < DT) { harm(sim, alive[0], 1e6); }
  });
  assert.equal(most, AT_ONCE);
  assert.ok(c.out > 2 && c.out <= IN_ALL, `${c.out} woken`);
});

test('a wreck shot on its line is gone for good', () => {
  const { sim, c } = here(), line = c.lines.find((l) => l.wreck), { wreck } = line;
  const events = shoot(sim, wreck.pos, new Vector3(40, 0, 0).applyQuaternion(c.flight.quaternion));
  assert.ok(events.some((e) => e.type === 'wakeStop'));
  assert.ok(!c.wrecks.includes(wreck));
  assert.equal(line.wreck, null);
});

test('a winch off drops its line for good, and takes a quarter of the ship with it', () => {
  const { sim, c } = here(), line = c.lines.find((l) => l.wreck), { wreck } = line;
  breakPart(sim, line.winch);
  assert.ok(!line.winch.alive && line.wreck === null);
  assert.ok(wreck.loose && wreck.husk === null && c.wrecks.includes(wreck));
  assert.ok(Math.abs(c.dmg.hull / c.dmg.hullMax - 0.75) < 1e-6);
  run(sim, 8);
  assert.ok(!c.lines.some((l) => l.wreck === wreck), 'no other winch takes it');
});

/** Shot down one way or another: it is dying, and in DYING seconds in three. */
function ends(sim, c) {
  assert.ok(!c.alive);
  assert.ok(!sim.enemies.some((e) => e.alive && (e.mount?.host === c || e.role === 'husk')), 'nothing of it is left to fight');
  run(sim, DYING + 0.1);
  assert.ok(c.apart && !sim.solidHulls.includes(c));
}
test('all four winches off, and it breaks up', () => {
  const { sim, c } = here();
  for (const p of c.vital) { assert.ok(c.alive); breakPart(sim, p); }
  ends(sim, c);
});
test('its hull alone breaks it too, slower, and every winch still pays', () => {
  const { sim, c } = here(), winches = CRESCENT_PLAN.parts.filter((p) => p.vital).reduce((s, p) => s + p.hull, 0);
  assert.ok(CRESCENT_PLAN.hull > 1.8 * winches);
  const side = () => hullPoint(c, new Vector3(0, 0, 80), new Vector3()), off = () => new Vector3(120, 0, 0).applyQuaternion(c.flight.quaternion);
  shoot(sim, side(), off(), c.dmg.hullMax * 0.6);
  assert.ok(c.alive && c.vital.every((p) => p.dmg.hull === p.dmg.hullMax));
  const score = sim.score;
  shoot(sim, side(), off(), c.dmg.hullMax * 0.6);
  ends(sim, c);
  assert.ok(sim.score > score);
});

/** With a wreck of its on the way out of the gate. */
function leaving() {
  const { sim, c } = here();
  run(sim, 30, () => !(c.load?.raider?.onStrip && c.gateOpen));
  return { sim, c, e: c.raiders[0] };
}
test('a raider in the gate takes twice the harm, and once clear it does not', () => {
  const { sim, e } = leaving(), was = e.dmg.flesh + e.dmg.hull;
  harm(sim, e, 8);
  const in1 = was - e.dmg.flesh - e.dmg.hull;
  run(sim, 4, () => Boolean(e.onStrip));
  const now = e.dmg.flesh + e.dmg.hull;
  harm(sim, e, 8);
  const clear = now - e.dmg.flesh - e.dmg.hull;
  assert.ok(Math.abs(in1 / clear - IN_THE_GATE) < 0.2, `${in1} in the gate, ${clear} out of it`);
});
test('the gate broken takes the raider in it, and from then on a wreck inside can be shot from astern', () => {
  const { sim, c, e } = leaving();
  assert.equal(closedBy({ domes: [] }, c.gate), null);
  shoot(sim, hullPoint(c, new Vector3(0, 38, 173), new Vector3()), new Vector3(0, 0, 60).applyQuaternion(c.flight.quaternion));
  assert.ok(!c.gate.alive && !e.alive && c.alive);
  assert.ok(Math.abs(c.dmg.hull / c.dmg.hullMax - 1) < 1e-6, 'it is no part of what keeps it alive');
  run(sim, 40, () => !(c.load && c.load.z > 1));
  const { husk } = c.load.wreck, stern = new Vector3(0, 0, 200).applyQuaternion(c.flight.quaternion);
  assert.ok(!husk.hidden);
  assert.equal(shipHit(c, husk.flight.position.clone().add(stern), husk.flight.position, 0.6, 1), null, 'the way up the passage is clear');
  shoot(sim, husk.flight.position, stern);
  assert.ok(!husk.alive && c.load === null);
});
test('while its gate is whole what is inside is safe', () => {
  const { sim, c } = here();
  run(sim, 30, () => !(c.load && c.load.z > 0));
  const { husk } = c.load.wreck;
  assert.ok(husk.hidden);
  harm(sim, husk, 1e6);
  assert.ok(husk.alive);
});
test('each winch stands clear of its hull, where a shot can meet it', () => {
  const { c } = here();
  c.vital.forEach((p, i) => assert.ok(hullGap(c, hullPoint(c, new Vector3(...MOUTHS[i]).multiplyScalar(UNIT), new Vector3())) > 0, p.of));
});

/** The last wave of a Bloom incursion with no boss, just begun: sector `number`. */
function incursion({ number = 8, seed = 4, side = 'compact' } = {}) {
  const sim = createSim({
    seed, environment: 'nebula', ship: shipStats({ ...startingProgress(1), side }),
    sector: { number, boss: null, planet: false, twist: null, capital: null, battle: null, territory: { kind: 'rival', sides: ['bloom'] }, mix: SOLO },
  });
  sim.invincible = true;
  for (let i = 0; i < 60 * 240 && !sim.crescent; i++) {
    step(sim);
    if (i % 60 === 0) sim.skipWave();
  }
  return sim;
}
test('it leads the last wave of a Bloom incursion with no boss, in place of an elite, and the wave is over when it and its ships are down', () => {
  const sim = incursion(), c = sim.crescent;
  assert.ok(c && sim.waveIndex === sim.waveTotal - 1);
  assert.equal(c.wave, sim.waveIndex);
  const early = run(sim, 8);
  assert.ok(!early.some((e) => e.type === 'eliteArrive'));
  for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk') harm(sim, e);
  run(sim, 2);
  assert.ok(!sim.cleared, 'not while it is here');
  for (const p of c.vital) breakPart(sim, p);
  const events = [];
  for (let i = 0; i < 90 && !sim.cleared; i++) {
    for (const e of sim.enemies) if (e.alive && !e.mount) harm(sim, e);
    events.push(...run(sim, 0.5));
  }
  assert.ok(sim.cleared);
});
test('it brings more of its own where its wave has little to wake: four with none, never under two', () => {
  assert.deepEqual([0, 2, 3, 5, 12].map((n) => bringsFor(n).length), [4, 2, 2, 2, 2]);
});
test('no sector but such a one brings it, and none before CRESCENT_FROM', () => {
  assert.ok(!incursion({ number: CRESCENT_FROM - 1 }).crescent);
});

// Every weapon, from close by, at each thing there is to shoot at: its hull, a winch, a spitter, its open gate.
const NOSE = ['pulse', 'scatter', 'rail', 'needlegun', 'arccaster', 'ricochet', 'beamcarbine', 'massdriver', 'acidsprayer'];
const RACK = ['seeker', 'penetrator', 'swarm', 'lance', 'flak', 'mines', 'siegemortar', 'sporepod']; // an EMP harms nothing by itself
const HOMES = ['seeker', 'penetrator', 'swarm']; // at its gate from dead astern, where what they home on is
/** The abilities that harm by themselves (called ships' shots are the wing's: see below). */
const TRICKS = { arcburst: 'compact', beamsurge: 'compact', mortarstrike: 'hegemony', ramprow: 'hegemony' };
/** What stands to be shot at: where a shot at it lands, the way off it that is clear, and what it has left. */
const MARKS = {
  hull: (c) => ({ at: hullPoint(c, new Vector3(1.92 * UNIT, 0, 4 * UNIT), new Vector3()), off: new Vector3(1, 0, 0).applyQuaternion(c.flight.quaternion), left: () => c.dmg.hull }),
  winch: (c) => ofPart(c.lines[0].winch),
  spitter: (c) => ofPart(c.parts.find((p) => p.role === 'pdturret')),
  gate: (c, id) => ({ at: hullPoint(c.gate, new Vector3(HOMES.includes(id) ? 0 : 1.75 * UNIT, 0, -0.3 * UNIT), new Vector3()), off: new Vector3(0, 0, 1).applyQuaternion(c.flight.quaternion), left: () => c.gate.dmg.hull }),
};
const ofPart = (p) => ({ at: p.flight.position.clone(), off: p.mount.up.clone(), left: () => p.dmg.hull });
/** Weapon `id` used on `mark` for up to `most` s from `gap` off, you held there: what `mark` lost. */
function use(id, mark, most = 9) {
  const slot = NOSE.includes(id) ? { primary: { id, level: 3 } } : RACK.includes(id) ? { secondarySlots: 1, secondaries: [{ id, level: 3 }] } : { abilities: { [TRICKS[id]]: { id, level: 3 } } };
  const sim = openSpace(arena({ primary: { id: 'pulse', level: 1 }, ...slot }, {}, 3, TRICKS[id] ? { ship: shipStats({ ...startingProgress(0), side: TRICKS[id] }) } : {})), c = sim.callCrescent(new Vector3(0, 0, -1)), p = sim.player;
  run(sim, CAPITAL_ARRIVAL + 0.1);
  if (mark === 'gate') { run(sim, 20, () => !c.gateOpen); assert.ok(c.gateOpen); }
  const held = c.load?.t, was = MARKS[mark](c, id).left();
  for (const e of c.parts) e.fireCooldown = 99;
  const gap = id === 'ramprow' ? 0 : id === 'mines' ? p.radius + 6 : ['seeker', 'penetrator', 'swarm', 'lance'].includes(id) ? 140 : id === 'mortarstrike' ? 480 : 34;
  for (let t = 0; t < most; t += DT) {
    if (mark === 'gate' && c.load) c.load.t = held; // it stands open
    const { at, off, left } = MARKS[mark](c, id);
    p.flight.position.copy(at).addScaledVector(off, gap + p.radius);
    p.flight.velocity.copy(c.flight.velocity);
    p.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), id === 'mines' ? off : off.clone().negate());
    sim.step(DT, controls(sim, { fire: NOSE.includes(id) || id === 'beamsurge', secondary: RACK.includes(id) && t % 2.5 < 2, ability: Boolean(TRICKS[id]) && t < 0.1, boost: id === 'ramprow' }));
    sim.drainEvents();
    if (left() < was) return was - left();
  }
  return 0;
}
for (const mark of Object.keys(MARKS)) {
  test(`every weapon there is harms its ${mark}`, () => {
    const none = [...NOSE, ...RACK, ...Object.keys(TRICKS)].filter((id) => !(use(id, mark) > 0));
    assert.deepEqual(none, []);
  });
}

test("your squadron's shots and beams wear its hull down, and count as harm of theirs", () => {
  const { sim, c } = here({ bare: true });
  const { at, off } = MARKS.hull(c), was = c.dmg.hull;
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(off, 60), vel: off.clone().multiplyScalar(-400), damage: 40, owner: 'wing', life: 1, radius: 0.6, source: 77 });
  run(sim, 0.3);
  assert.ok(c.dmg.hull < was - 30);
  assert.ok(c.harm.has(77));
});

test('a shot of anything else stops on its hull and does it no harm', () => {
  const { sim, c } = here({ bare: true });
  const { at, off } = MARKS.hull(c), was = c.dmg.hull, from = at.clone().addScaledVector(off, 60);
  sim.projectiles.spawn({ pos: from, vel: off.clone().multiplyScalar(-400), damage: 40, owner: 'enemy', side: null, life: 1, radius: 0.6 });
  sim.ordnance.spawn({ kind: 'flak', pos: from, vel: off.clone().multiplyScalar(-200), damage: 40, blast: 20, fuse: 5, life: 2, owner: 'enemy' });
  run(sim, 0.6);
  assert.equal(c.dmg.hull, was);
});

test("a squadmate's wreck is hauled as any other, and wakes as what it flew, against you", () => {
  const { sim, c } = here({ bare: true, side: 'compact' });
  sim.callWing();
  const mate = sim.wing.find((w) => w.alive), { radius, plan } = mate;
  mate.arrival = 0;
  mate.flight.position.copy(c.flight.position).add(new Vector3(0, 0, 260).applyQuaternion(c.flight.quaternion));
  const at = mate.flight.position;
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, radius + 8, 0)), vel: new Vector3(0, -400, 0), damage: 1e6, owner: 'enemy', side: null, life: 2, radius: 0.6 });
  run(sim, 0.1);
  assert.equal(mate.alive, false);
  assert.ok(c.wrecks.find((w) => w.of === mate.id), 'its wreck is left whole');
  const events = run(sim, 40, () => c.out < 1), out = events.find((e) => e.type === 'raiderOut');
  assert.ok(events.some((e) => e.type === 'lineThrown'));
  const raider = sim.enemies.find((e) => e.id === out?.raider);
  assert.ok(raider, 'it comes out');
  assert.equal(raider.plan.radius, plan.radius);
  assert.ok(raider.woken && !raider.friendly && !raider.wing);
});

test('the HUD: a wreck on its line is said to be hauled and counts no seconds, and the ship is a mark on the radar', () => {
  const { sim, c } = here();
  const { husk } = c.lines.find((l) => l.wreck).wreck;
  assert.equal(targetLine(husk, sim), 'WRECK · BEING HAULED');
  assert.deepEqual(wakingWrecks(sim), []);
  assert.equal(dangerous(husk), false);
  const out = createBlips(), n = radarBlips(sim, sim.player.flight, [], out);
  assert.ok(out.slice(0, n).some((b) => b.shape === 'diamond' && b.pinned === (c.flight.position.distanceTo(sim.player.flight.position) > 800)));
});

test('the comms say it has come, and only the first raider out', () => {
  const sim = openSpace(arena({}, {}, 3));
  sim.callCrescent(new Vector3(0, 0, -1));
  const events = run(sim, 60).map((e) => [e.type, messageFor(e, sim)]);
  const said = (type) => events.filter(([t, m]) => t === type && m).map(([, m]) => Object.keys(m).join());
  assert.deepEqual(said('crescentIn'), ['news']);
  assert.ok(events.filter(([t]) => t === 'raiderOut').length > 1);
  assert.deepEqual(said('raiderOut'), ['news']);
});

test('its wave gives up the lead and the ships an incursion with no boss ends on besides: it is CRESCENT_WAVE of the same wave of a boss sector, less what its own flyers weigh', () => {
  // A gunner (6) and a striker (5) in place of two skimmers, from sector 5, where its packs first end in one.
  const PAID = 9, FLYERS = 5;
  const territory = { kind: 'rival', sides: ['bloom'] }, count = (groups) => groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0); // a wave's size is its weight
  for (const you of ['compact', 'hegemony']) for (const s of [CRESCENT_FROM, FLYERS, 7, 12]) for (let seed = 1; seed <= 12; seed++) {
    const plan = (over) => planWaves(createRng(seed), s, null, { eliteRng: createRng(seed).fork('elites'), territory, mix: SOLO, you, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), reaverRng: createRng(seed).fork('reaver'), ...over });
    const last = waveCount(s) - 1, led = plan({ finale: true, cruiser: 'crescent' })[last], unled = plan({})[last];
    const ships = (groups) => groups.filter((g) => g.role !== 'rider'); // a rider comes on top of a wave's size
    const unpaid = Math.round(CRESCENT_WAVE * count(ships(unled)));
    assert.equal(count(ships(led)), Math.max(1, unpaid - (s >= FLYERS ? PAID : 0)), `${you}, sector ${s}, seed ${seed}`);
    assert.ok(led.every((g) => !g.lead));
    assert.ok(count(ships(plan({ finale: true })[last])) >= unpaid, `the same wave without it is up to ${FINALE_SCALE} times the size`);
  }
});

test('it comes in clear of every body, though it is called from behind one', () => {
  let met = 0;
  for (const environment of ['belt', 'nebula', 'wrecks']) for (let seed = 1; seed <= 8; seed++) {
    const at = (n) => arena({}, {}, seed, { environment }).bodies[n]?.pos.clone(), bodies = arena({}, {}, seed, { environment }).bodies.length;
    for (let n = 0; n < bodies; n++) {
      const sim = arena({}, {}, seed, { environment }), c = sim.callCrescent(at(n));
      if (c === null) continue;
      met++;
      for (const b of sim.bodies) assert.ok(hullGap(c, b.pos) > b.harm, `${environment} ${seed}: ${hullGap(c, b.pos) - b.harm} clear of a body`);
    }
  }
  assert.ok(met > 8);
});

test('a raider still in the gate holds its fire: it is flown by the ship until it is clear', () => {
  const { sim, c } = here();
  const inside = new Set(), at = new Vector3();
  let fired = 0;
  for (let i = 0; i < 60 / DT; i++) {
    sim.player.flight.position.copy(hullPoint(c, at.set(0, 0, 420), new Vector3())); // astern of it, in every raider's way
    const e = c.load?.raider;
    if (e?.alive && e.onStrip) inside.add(e.id);
    for (const ev of step(sim)) if (ev.type === 'shot' && e?.onStrip && ev.id === e.id) fired++;
  }
  assert.ok(inside.size >= 1);
  assert.equal(fired, 0);
});
