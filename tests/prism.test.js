// The Prism (docs/superpowers/specs/2026-11-27-prism-boss-design.md): a faceted crystal boss with mirror plates on its
// front facets, hanging off you, its face turned to you, and a lance it splits into a fan of beams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { POINTS } from '../src/sim/world.js';
import { BEAMS, BOSS_PHASES, emitterOf, hullGap, hullOf, hullPoint } from '../src/sim/boss.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { HYPERSPACE_TIME } from '../src/sim/hyperspace.js';
import { bossPool } from '../src/sim/run.js';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls, landed } from './simkit.js';

const DEG = Math.PI / 180;
const Y = new Vector3(0, 1, 0);
const ofType = (events, type) => events.filter((e) => e.type === type);
const nose = (ship) => new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion);
/** The facet normals of its front: -Z, and 60° to either side of it about its upright axis. */
const FRONT = [0, 60, -60].map((a) => new Vector3(0, 0, -1).applyAxisAngle(Y, a * DEG));

// ---------- the plan ----------

test('a prism plan: radius 74–82, two designs, an emitter on its front facet, three mirror mounts on its front facets', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'prism');
    designs.add(p.design);
    assert.ok(p.radius >= 74 && p.radius <= 82, `radius ${p.radius}`);
    const mirrors = p.mounts.filter((m) => m.kind === 'reflector');
    assert.equal(mirrors.length, 3);
    assert.equal(p.mounts.length, 3, 'nothing else mounted');
    for (const n of FRONT) assert.ok(mirrors.some((m) => new Vector3(...m.normal).distanceTo(n) < 1e-9), `a mirror facing ${n.toArray().map((v) => v.toFixed(2))}`);
    const [x, y, z] = p.emitter;
    assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9 && z < 0, 'on its front, on its upright axis');
  }
  assert.deepEqual([...designs].sort(), ['crowned', 'spurred']);
});

test('its column is boxed as three boxes turned 0° and 60° either way, whose union is its hexagon', () => {
  const p = planShip(createRng(3), 'prism');
  const column = p.boxes.filter((b) => b[1] === 0);
  assert.deepEqual(column.map((b) => Math.round((b[6] ?? 0) / DEG)).sort((a, b) => a - b), [-60, 0, 60]);
  const ship = { flight: { position: new Vector3(), quaternion: new Quaternion() }, hull: hullOf(p) };
  const apothem = Math.max(...p.mounts.map((m) => Math.hypot(...m.pos))), half = column[0][4];
  const rng = createRng(9);
  for (let i = 0; i < 400; i++) { // points inside the hexagonal column
    const a = rng.range(0, 2 * Math.PI), dir = new Vector3(Math.sin(a), 0, Math.cos(a));
    const edge = apothem / Math.max(...[0, 60, 120].map((k) => Math.abs(dir.dot(new Vector3(Math.sin(k * DEG), 0, Math.cos(k * DEG))))));
    const pt = dir.multiplyScalar(rng.range(0, 0.98) * edge).setY(rng.range(-0.98, 0.98) * half);
    assert.ok(hullGap(ship, pt) <= 1e-6, `inside at ${pt.toArray().map(Math.round)}`);
  }
  for (const n of FRONT) assert.ok(hullGap(ship, n.clone().multiplyScalar(apothem * 1.05)) > 0, 'just off a facet is outside');
});

test("its parts: three mirror plates, one design, each face out along its facet and standing up the column, covering most of it", () => {
  const host = planShip(createRng(4), 'prism');
  const parts = bossParts(host, 4);
  assert.deepEqual(parts.map((x) => x.role), ['reflector', 'reflector', 'reflector']);
  assert.equal(new Set(parts.map((x) => x.plan.design)).size, 1);
  const column = host.boxes.find((b) => b[1] === 0 && !b[6]);
  const side = 2 * column[3], height = 2 * column[4]; // a facet's width and the column's height
  for (const x of parts) {
    const w = (2 * x.plan.radius) / Math.hypot(1, 2), h = 2 * w; // a plate is a pane twice as tall as wide, its radius its half-diagonal
    assert.ok(Math.abs(w / side - 0.85) < 0.02, `covers ${(w / side).toFixed(2)} of its facet's width`);
    assert.ok(Math.abs(h / height - 0.7) < 0.02, `and ${(h / height).toFixed(2)} of its height`);
  }
});

// ---------- the fight ----------

/** A quiet arena with a prism `at` ahead of the player, its face to them, its lance resting; the player mortal and deep-hulled. */
function prismArena({ seed = 5, at = new Vector3(0, 0, -420) } = {}) {
  const sim = arena({}, {}, seed);
  const face = new Quaternion().setFromAxisAngle(Y, Math.PI);
  const boss = landed(sim.spawnBoss(at, 'prism'));
  boss.flight.quaternion.copy(face);
  for (const p of boss.parts) p.flight.quaternion.copy(face); // re-pinned on the first step
  boss.ai.beam.timer = Infinity;
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  d.shield = d.shieldMax = 0;
  const home = sim.player.flight.position.clone();
  const hold = () => {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.copy(face);
  };
  hold();
  sim.step(DT, controls(sim)); // its plates pinned to it
  sim.drainEvents();
  return { sim, boss, hold, plates: boss.parts.filter((p) => p.role === 'reflector') };
}

/** Step `seconds`, holding the prism and the player and calling `each` first; returns every event. */
function fly(sim, hold, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    each();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A player bolt of 10 from the prism's local point `from` toward its local point `to`; it flies 0.8 s. */
function shot(sim, boss, hold, from, to) {
  const a = hullPoint(boss, from, new Vector3()), b = hullPoint(boss, to, new Vector3());
  sim.projectiles.spawn({ pos: a, vel: b.sub(a).normalize().multiplyScalar(800), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  return fly(sim, hold, 0.8);
}

const backs = (sim) => { let n = 0; sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') n++; }); return n; };

test('a prism arrives by hyperspace, its plates on its clock; it reads PRISM, unarmoured, with no shield', () => {
  const sim = arena();
  const boss = sim.spawnBoss(new Vector3(0, 0, -600), 'prism');
  assert.equal(boss.arrival, HYPERSPACE_TIME);
  assert.ok(boss.parts.length === 3 && boss.parts.every((p) => p.arrival === HYPERSPACE_TIME));
  assert.equal(bossBar(sim).name, 'PRISM');
  assert.equal(bossBar(sim).armored, false);
  assert.deepEqual(bossBar(sim).marks, [0.6, 0.3]);
  assert.equal(bossBar(sim).shield, 0);
  assert.deepEqual([ROLE_STATS.prism.class, ROLE_STATS.prism.hull, ROLE_STATS.prism.shield, POINTS.prism], ['structure', 1700, 0, 4000]);
});

test('its plates stand out of its body on its front facets, facing out, standing up the column', () => {
  const { boss, plates } = prismArena();
  const up = Y.clone().applyQuaternion(boss.flight.quaternion);
  for (const p of plates) {
    assert.ok(hullGap(boss, p.flight.position.clone().addScaledVector(p.mount.up, 1)) > 0, 'its face is out of the body');
    assert.ok(new Vector3(0, 0, 1).applyQuaternion(p.flight.quaternion).distanceTo(up) < 1e-6, 'its height runs up the column');
    assert.ok(Math.abs(p.mount.up.dot(up)) < 1e-9, 'its face is level');
  }
});

test('a bolt at its face comes back off the mirror; the body is not hurt', () => {
  const { sim, boss, hold, plates } = prismArena();
  const hull = boss.dmg.hull, mirror = plates.map((p) => p.dmg.hull);
  const ev = shot(sim, boss, hold, new Vector3(0, 0, -300), new Vector3(0, 0, 0));
  assert.equal(boss.dmg.hull, hull);
  assert.ok(plates.some((p, i) => p.dmg.hull < mirror[i]), 'a plate took its share');
  assert.equal(backs(sim) + ofType(ev, 'playerHit').length, 1, 'the bolt came back');
});

test('bolts at the edge between two plates, at its points, and at its back land on the body', () => {
  for (const [what, from, to] of [
    ['an edge', new Vector3(Math.sin(30 * DEG), 0, -Math.cos(30 * DEG)).multiplyScalar(300), new Vector3()],
    ['its top point', null, null],
    ['its back', new Vector3(0, 0, 300), new Vector3()],
  ]) {
    const { sim, boss, hold, plates } = prismArena();
    const tip = 0.8 * boss.radius;
    const a = from ?? new Vector3(0, tip, -300), b = to ?? new Vector3(0, tip, 0);
    const hull = boss.dmg.hull, mirror = plates.map((p) => p.dmg.hull);
    shot(sim, boss, hold, a, b);
    const took = hull - boss.dmg.hull;
    assert.ok(took > 9.5 && took <= 10, `${what}: the body took the bolt (${took.toFixed(2)}: it hardens from the first)`);
    assert.deepEqual(plates.map((p) => p.dmg.hull), mirror, `${what}: no mirror touched`);
    assert.equal(backs(sim), 0, `${what}: nothing came back`);
  }
});

test('the lance: its numbers, and its phases fanning 3, 3 and 5 beams over 200°, 240° and 300°', () => {
  assert.deepEqual(BEAMS.prism, { charge: 2, sweep: 4, track: 55, range: 1200, damage: 30, width: 8, fan: 4 * DEG });
  assert.deepEqual(BOSS_PHASES.prism.map(({ at, split, arc, passes, cooldown, range }) => [at, split, Math.round(arc / DEG), passes, cooldown, range]),
    [[1, 3, 200, 1, 6, 420], [0.6, 3, 240, 2, 5, 400], [0.3, 5, 300, 2, 5, 380]]);
  for (const [phase, split, arc] of [[1, 3, 200], [3, 5, 300]]) {
    const { sim, boss, hold } = prismArena();
    boss.phase = phase;
    boss.whole = Infinity; // the third phase's fan, fired whole between its shatters
    boss.ai.beam.timer = 0;
    const ev = fly(sim, hold, DT);
    assert.deepEqual(ofType(ev, 'beamCharge').map((e) => e.role), ['prism'], 'the charge is announced as its own');
    assert.equal(boss.ai.beam.aims.length, split, `phase ${phase}: a fan of ${split}`);
    assert.ok(Math.abs(boss.ai.beam.arc - arc * DEG) < 1e-9);
    fly(sim, hold, BEAMS.prism.charge + 0.1);
    assert.equal(boss.ai.beam.mode, 'sweep');
  }
});

test('a pass over a still player lands each beam of its fan once', () => {
  const { sim, boss, hold } = prismArena();
  boss.ai.beam.timer = 0;
  const before = sim.player.dmg.hull;
  const ev = fly(sim, hold, BEAMS.prism.charge + BEAMS.prism.sweep + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 3);
  assert.ok(Math.abs(before - sim.player.dmg.hull - 3 * BEAMS.prism.damage * sim.difficulty.damage) < 1e-9);
});

test('a rock on one beam of the fan stops that beam alone', () => {
  const { sim, boss, hold } = prismArena();
  boss.ai.beam.timer = 0;
  fly(sim, hold, DT);
  const from = emitterOf(boss, new Vector3()), rock = sim.asteroids[0];
  rock.pos.copy(from).addScaledVector(boss.ai.beam.aims[0], 150);
  rock.radius = 4;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  fly(sim, hold, DT);
  assert.ok(boss.ai.beam.reach[0] < 150, `beam 0 stops at ${boss.ai.beam.reach[0].toFixed(0)}`);
  for (const i of [1, 2]) assert.equal(boss.ai.beam.reach[i], BEAMS.prism.range, `beam ${i} runs on`);
});

test('it hangs off the player, turning its face onto them at no more than its turn rates', () => {
  const { sim, boss } = prismArena();
  boss.ai.beam.timer = Infinity;
  sim.invincible = true;
  const params = ROLE_STATS.prism.flight, p = sim.player.flight;
  assert.deepEqual([params.yawRate, params.pitchRate], [0.28, 0.28]);
  p.position.copy(boss.flight.position).add(new Vector3(300, 0, 0));
  const toward = () => p.position.clone().sub(boss.flight.position).normalize();
  let fastest = 0, was = nose(boss);
  for (let i = 0; i < 12 / DT; i++) {
    p.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    const now = nose(boss);
    fastest = Math.max(fastest, now.angleTo(was) / DT);
    was = now;
  }
  assert.ok(fastest <= Math.hypot(params.yawRate, params.pitchRate) * 1.05, `turned at most ${fastest.toFixed(3)} rad/s`);
  assert.ok(nose(boss).angleTo(toward()) < 0.15, `its face on them: ${nose(boss).angleTo(toward()).toFixed(3)}`);
  assert.ok(boss.flight.velocity.length() < 1, 'holding');
});

// ---------- where it comes in ----------

test('the prism joins the boss pool from sector 7', () => {
  assert.ok(!bossPool(6).includes('prism'));
  assert.ok(bossPool(7).includes('prism'));
});

test('the Encounters tab lists it after the ovarch, with its mirror plates and the shards it breaks into as its parts, in four variants', () => {
  const ids = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;
  assert.equal(ids.indexOf('prism'), ids.indexOf('ovarch') + 1);
  const facts = encounterFacts('prism');
  assert.equal(facts.name, 'Prism');
  assert.deepEqual(facts.parts.map((x) => x.role), ['reflector', 'shard']);
  assert.deepEqual(facts.parts.map((x) => x.name), ['Mirror plate', 'Prism shard']);
  assert.match(facts.tip, /behind/);
  assert.match(facts.description, /shatters into three shards/);
  assert.match(facts.tip, /before they fuse/);
  const variants = encounterVariants('prism', {});
  assert.equal(variants.length, 4);
  for (const v of variants) assert.match(v.label, /^(Spurred|Crowned) crystal · (pane|framed) mirrors$/);
});
