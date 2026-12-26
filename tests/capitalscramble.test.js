// The scramble (docs/superpowers/specs/2026-12-21-capital-raid-design.md §3): a raided capital's fighters come by
// alarm, one at a time out of a bay you are looking at, never more than eight out, from the bays still standing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { BAY_VIEW, BAY_WAIT, FLARE_TIME, LAUNCH_GAP, NAVY, SCRAMBLE, scrambleOf } from '../src/sim/capitalraid.js';
import { hullPoint } from '../src/sim/boss.js';
import { forwardOf } from '../src/sim/flight.js';
import { DT, controls } from './simkit.js';
import { breakPart, fell, fightersOf, opener, partsOf, raidSector, typed, watch } from './capitalkit.js';

const total = (groups) => groups.reduce((n, g) => n + g.count, 0);

const UP = new Vector3(0, 1, 0);
const lookRotation = (from, to, out) => out.setFromRotationMatrix(new Matrix4().lookAt(from, to, UP));

/** A raid arrived, its patrol out. */
function arrived(seed = 3, holder = 'compact') {
  const sim = raidSector(seed, 8, holder);
  watch(sim, CAPITAL_ARRIVAL + 1);
  return { sim, cap: sim.capitals[0] };
}

/** One light hit of yours on `part`: it damages it and leaves it standing. */
const graze = (sim, part) => breakPart(sim, part, 1);

/** Watch `seconds`, the field kept empty of the raid's fighters (they are removed as soon as seen): what came. */
function launches(sim, cap, seconds, { keep = false } = {}) {
  const known = new Set(sim.enemies.map((e) => e.id)), out = [], events = [];
  watch(sim, seconds, (ev) => {
    events.push({ ...ev, at: sim.time });
    for (const e of fightersOf(sim, cap)) {
      if (known.has(e.id)) continue;
      known.add(e.id);
      out.push({ role: e.role, elite: e.elite, at: sim.time, pos: e.flight.position.clone(), id: e.id });
      if (!keep) e.alive = false;
    }
  });
  return { out, events };
}

test('twenty-five in all: the patrol, three alarms of six, seven and eight, and the one that follows', () => {
  assert.deepEqual(SCRAMBLE.map(total), [3, 6, 7, 8]);
  assert.equal(SCRAMBLE.flat().reduce((n, g) => n + g.count, 1), 25);
  assert.equal(scrambleOf(3, 'compact').at(-1).role, NAVY.compact);
  assert.equal(scrambleOf(3, 'hegemony').at(-1).role, 'tether');
});

test('only the patrol is out as it warps in, and nothing more comes while you leave it be', () => {
  const { sim, cap } = arrived();
  assert.deepEqual(fightersOf(sim, cap).map((e) => e.role), ['strafer', 'strafer', 'strafer']);
  assert.equal(launches(sim, cap, 40).out.length, 0);
  assert.equal(sim.raidStatus().aboard, 21);
});

test('the first section attacked calls six: its bay flares, then they leave one at a time', () => {
  const { sim, cap } = arrived();
  const hit = graze(sim, opener(cap, 0)), rang = sim.time;
  assert.deepEqual(typed(hit, 'alarm').map((e) => e.count), [6]);
  const { out, events } = launches(sim, cap, 20);
  const flare = [...hit, ...events].find((e) => e.type === 'bayFlare');
  assert.ok(flare, 'the bay flared');
  assert.equal(out.length, 6);
  assert.equal(out.filter((o) => o.elite).length, 2);
  assert.equal(out.filter((o) => o.role === 'dart').length, 3);
  assert.ok(out[0].at - (flare.at ?? rang) >= FLARE_TIME - 2 * DT, `the flare leads the first by ${out[0].at - (flare.at ?? rang)}`);
  for (let i = 1; i < out.length; i++) assert.ok(out[i].at - out[i - 1].at >= LAUNCH_GAP - 1e-6, `${out[i].at - out[i - 1].at}`);
});

test('a shot on a closed part rings nothing, and a section rings once', () => {
  const { sim, cap } = arrived();
  const turret = partsOf(cap, 'pdturret')[0];
  assert.equal(typed(graze(sim, turret), 'alarm').length, 0, 'shielded');
  assert.equal(typed(graze(sim, opener(cap, 0)), 'alarm').length, 1);
  assert.equal(typed(graze(sim, opener(cap, 0)), 'alarm').length, 0);
});

test('the second section calls seven and the third eight, whichever they are', () => {
  const { sim, cap } = arrived(3, 'hegemony');
  const rang = [];
  for (const s of [2, 0, 1]) rang.push(...typed(graze(sim, opener(cap, s)), 'alarm').map((e) => e.count));
  assert.deepEqual(rang, [6, 7, 8]);
  for (const e of fightersOf(sim, cap)) e.alive = false; // the patrol: one of it hurt, repaired and sent out again would count as called
  const { out } = launches(sim, cap, 60);
  assert.equal(out.length, 21);
  assert.equal(out.filter((o) => o.role === 'tether').length, 1);
});

test('never more than eight out', () => {
  const { sim, cap } = arrived();
  for (const s of [0, 1, 2]) graze(sim, opener(cap, s));
  let most = 0;
  watch(sim, 60, () => { most = Math.max(most, fightersOf(sim, cap).length); });
  most = Math.max(most, fightersOf(sim, cap).length);
  assert.equal(most, 8);
});

/** Turn the pilot, held where they are, to look along `dir`. */
const look = (sim, dir) => { sim.player.flight.quaternion.copy(lookRotation(sim.player.flight.position, sim.player.flight.position.clone().add(dir), new Quaternion())); };
const openOf = (cap, part) => new Vector3().fromArray(cap.plan.bays[part.mount.bay].open).applyQuaternion(cap.flight.quaternion);
const mouthOf = (cap, part) => {
  const slot = cap.plan.bays[part.mount.bay], open = new Vector3().fromArray(slot.open);
  const depth = Math.abs(open.dot(new Vector3().fromArray(slot.half)));
  return hullPoint(cap, new Vector3().fromArray(slot.center).addScaledVector(open, depth), new Vector3());
};

/** Hold the pilot 200 out of bay `part`'s mouth, looking at it (or, `away`, from it). */
function holdAt(sim, cap, part, away = false) {
  const open = openOf(cap, part), pos = mouthOf(cap, part).addScaledVector(open, 200), dir = open.clone().multiplyScalar(away ? 1 : -1);
  sim.player.flight.position.copy(pos);
  sim.player.flight.velocity.set(0, 0, 0);
  look(sim, dir);
  return { pos, dir };
}

/** Step until a bay flares, the pilot held at `at`: the flare and how long it took. */
function flareHeld(sim, at, seconds = 12) {
  for (let t = 0; t < seconds; t += DT) {
    sim.player.flight.position.copy(at.pos);
    sim.player.flight.velocity.set(0, 0, 0);
    look(sim, at.dir);
    sim.step(DT, controls(sim));
    const flare = typed(sim.drainEvents(), 'bayFlare')[0];
    if (flare) return { flare, after: t };
  }
  return null;
}

test('they come out of a bay you are looking at, at once', () => {
  const { sim, cap } = arrived();
  const bay = partsOf(cap, 'bay').at(-1);
  const at = holdAt(sim, cap, bay);
  graze(sim, opener(cap, 0));
  const got = flareHeld(sim, at);
  assert.ok(got.after < 0.2, `${got.after}`);
  const to = got.flare.pos.clone().sub(at.pos).normalize();
  assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).angleTo(to) <= BAY_VIEW, 'in view');
});

test(`with none in view they wait ${BAY_WAIT} s, then take the bay facing you best`, () => {
  const { sim, cap } = arrived();
  const bay = partsOf(cap, 'bay')[0];
  const at = holdAt(sim, cap, bay, true);
  graze(sim, opener(cap, 0));
  const got = flareHeld(sim, at);
  assert.ok(got.after >= BAY_WAIT - 0.2 && got.after < BAY_WAIT + 0.5, `${got.after}`);
  assert.ok(openOf(cap, cap.parts.find((p) => p.id === got.flare.id)).dot(openOf(cap, bay)) > 0.9, 'facing you');
});

test('no bay standing, no one comes', () => {
  const { sim, cap } = arrived();
  for (const p of partsOf(cap, 'bay')) p.alive = false;
  graze(sim, opener(cap, 0));
  assert.equal(launches(sim, cap, 20).out.length, 0);
});

test('a section says its shield is down and that it is dark, and one follows you as the last falls', () => {
  const { sim, cap } = arrived();
  const first = fell(sim, cap, 0);
  assert.deepEqual(typed(first, 'sectionShield').map((e) => e.section), [0]);
  assert.deepEqual(typed(first, 'sectionDark').map((e) => [e.name, e.count]), [['FORE SECTION', 1]]);
  const second = fell(sim, cap, 1);
  assert.deepEqual(typed(second, 'sectionDark').map((e) => e.count), [2]);
  for (const e of fightersOf(sim, cap)) e.alive = false;
  const third = fell(sim, cap, 2);
  assert.equal(typed(third, 'sectionDark').length, 0, 'the clear says it');
  const { out } = launches(sim, cap, 3, { keep: true });
  assert.deepEqual(out.map((o) => [o.role, o.elite]), [['strafer', true]]);
  const f = fightersOf(sim, cap).at(-1);
  assert.ok(f.flight.position.distanceTo(sim.player.flight.position) < 400, 'by you');
});

test('the same seed, the same raid', () => {
  const fly = () => {
    const { sim, cap } = arrived(11);
    graze(sim, opener(cap, 1));
    return launches(sim, cap, 15).out.map((o) => [o.role, o.pos.x.toFixed(3), o.pos.z.toFixed(3)]);
  };
  assert.deepEqual(fly(), fly());
});

test('turned from the bay mid-group, the next leaves the bay you now look at, flared first', () => {
  const { sim, cap } = arrived();
  const bays = partsOf(cap, 'bay'), one = bays[0], other = bays.find((b) => openOf(cap, b).dot(openOf(cap, one)) < -0.9);
  graze(sim, opener(cap, 0));
  let at = holdAt(sim, cap, one), first = null, moved = null;
  const known = new Set(sim.enemies.map((e) => e.id)), seen = [];
  for (let t = 0; t < 20; t += DT) {
    sim.player.flight.position.copy(at.pos);
    sim.player.flight.velocity.set(0, 0, 0);
    look(sim, at.dir);
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'bayFlare') seen.push({ id: ev.id, at: sim.time });
    const fresh = fightersOf(sim, cap).filter((e) => !known.has(e.id));
    for (const e of fresh) { known.add(e.id); if (first === null) { first = sim.time; at = holdAt(sim, cap, other); moved = sim.time; } else moved = moved ?? sim.time; e.alive = false; }
    if (seen.length === 2) break;
  }
  assert.ok(first !== null, 'one left the first bay');
  assert.equal(seen.length, 2, 'a second flare, at another bay');
  const next = cap.parts.find((p) => p.id === seen[1].id);
  assert.ok(openOf(cap, next).dot(openOf(cap, other)) > 0.9, 'on the side you look at');
});

test('held back by the cap of eight, they are flared again before they leave', () => {
  const { sim, cap } = arrived();
  graze(sim, opener(cap, 0)); // three out and six called: the sixth waits
  watch(sim, 30);
  assert.equal(fightersOf(sim, cap).length, 8);
  fightersOf(sim, cap)[0].alive = false;
  const { out, events } = launches(sim, cap, 12, { keep: true });
  const flare = events.find((e) => e.type === 'bayFlare');
  assert.ok(flare && out.length === 1, `${out.length}`);
  assert.ok(out[0].at - flare.at >= FLARE_TIME - 2 * DT, `${out[0].at - flare.at}`);
});

test('a section attacked with no bay standing calls no card and no one', () => {
  const { sim, cap } = arrived();
  for (const p of partsOf(cap, 'bay')) p.alive = false;
  assert.equal(typed(graze(sim, opener(cap, 0)), 'alarm').length, 0);
});

test("the guard's minelayer lays across the mouth of a bay", () => {
  const near = [];
  for (const seed of [2, 3, 4, 5]) { // one guard's flight is a matter of luck: a sixth of it by a mouth to half
    const { sim, cap } = arrived(seed);
    for (const s of [0, 1]) graze(sim, opener(cap, s));
    const mouths = partsOf(cap, 'bay');
    watch(sim, 90, () => {
      for (const e of fightersOf(sim, cap)) if (e.role !== 'minelayer') e.alive = false;
      for (const ev of sim.drainEvents()) void ev;
      const layer = fightersOf(sim, cap)[0];
      if (layer?.ai.mode === 'lay') near.push(Math.min(...mouths.map((p) => mouthOf(cap, p).distanceTo(layer.flight.position))));
    });
  }
  assert.ok(near.length > 0 && near.filter((d) => d < 140).length > near.length / 4, `${near.length} laying, nearest ${Math.min(...near).toFixed(0)}`);
});
